// "Who did I hang with?" as a spiral map: each galaxy is a spiral, and so is the whole batch.
import test from 'node:test';
import assert from 'node:assert/strict';
import { body } from './fixture.mjs';
import { galaxyWorld } from './galaxy-world.mjs';
import { refreshGalaxy, loadSnapshot, galaxySlice, batchMap, WORLD } from '../galaxy.mjs';

async function world({mode = 'on'} = {}) {
  const w = galaxyWorld();
  for (let id = 6; id <= 30; id++) w.sqlite.prepare('INSERT INTO roster VALUES(?,?,?,?)').run(id, 'P' + id, 'D' + (id % 4), '');
  w.sqlite.exec("INSERT INTO roster VALUES(31,'Sachin Kumar Suman','D1','')");
  w.env.GALAXY = mode;
  for (let k = 0; k < 6; k++) w.shot(2, 3); for (let k = 0; k < 3; k++) w.shot(2, 4, 5);
  for (let id = 6; id <= 30; id++) for (let k = 0; k <= id % 3; k++) w.shot(2, id);
  for (let id = 6; id <= 26; id += 4) w.shot(id, id + 1, id + 2, id + 3);
  w.shot(2, 31);
  await refreshGalaxy(w.env, {force: true});
  w.snap = await loadSnapshot(w.env);
  w.c2 = await w.session(2, 'ab12');
  return w;
}

test('a galaxy is rings around its centre: closest 5, then 10, then 25, then everyone else', async () => {
  const w = await world();
  const g = galaxySlice(w.snap, 2);
  assert.equal(g.center, 2);
  const me = g.stars.find(p => p.id === 2); assert.deepEqual([me.x, me.y, me.rank, me.ring], [0, 0, 0, null]);
  const others = g.stars.filter(p => p.id !== 2), d = p => Math.hypot(p.x, p.y);
  assert.equal(others[0].id, 3);
  assert.deepEqual(others.map(p => p.rank), others.map((_, k) => k + 1));
  for (const p of others) {
    const ring = p.rank <= 5 ? 0 : p.rank <= 15 ? 1 : p.rank <= 40 ? 2 : 3;
    assert.equal(p.ring, ring);
    const [lo, hi] = WORLD.rings[ring];
    assert.ok(d(p) >= lo - 1 && d(p) <= hi + 1, `${p.id} ring ${ring} at ${d(p)}`);
  }
  assert.ok(Math.abs(others.reduce((t, p) => t + p.share, 0) - 1) < 1e-9);
  assert.ok(others.every(p => typeof p.photos === 'number'));
});

test('stars in a ring never overlap', async () => {
  const w = await world();
  const g = galaxySlice(w.snap, 2);
  for (const ring of [0, 1, 2]) {
    const s = g.stars.filter(p => p.ring === ring);
    for (let a = 0; a < s.length; a++) for (let b = a + 1; b < s.length; b++)
      assert.ok(Math.hypot(s[a].x - s[b].x, s[a].y - s[b].y) >= WORLD.gap[ring] - 1, `ring ${ring}`);
  }
});

test('someone with no shared photos is a lone star, and an unknown id is empty', async () => {
  const w = await world();
  w.sqlite.exec("INSERT INTO roster VALUES(40,'Loner','D1','')"); await refreshGalaxy(w.env, {force: true});
  assert.deepEqual(galaxySlice(await loadSnapshot(w.env), 40).stars.map(p => p.id), [40]);
  assert.deepEqual(galaxySlice(w.snap, 999).stars, []);
});

test('the whole batch is a network: everyone placed, each person\'s strongest ties as lines, bubbles by connectedness', async () => {
  const w = await world();
  const b = batchMap(w.snap);
  assert.equal(Object.keys(b.positions).length, w.snap.people.length);
  for (const [x, y] of Object.values(b.positions)) assert.ok(Math.abs(x) <= WORLD.scale / 2 && Math.abs(y) <= WORLD.scale / 2);
  const ids = new Set(w.snap.people.map(p => p.id));
  assert.ok(b.edges.length > 0 && b.edges.every(([x, y, wt]) => ids.has(x) && ids.has(y) && x < y && wt > 0));
  const per = new Map(); for (const [x, y] of b.edges) { per.set(x, (per.get(x) || 0) + 1); per.set(y, (per.get(y) || 0) + 1); }
  assert.ok(b.edges.length <= 3 * w.snap.people.length, 'about three ties per person, not a hairball');
  assert.ok(Object.values(b.sizes).every(v => v >= 0 && v <= 1));
  assert.ok(b.sizes[2] > b.sizes[29], 'the most connected gets the bigger bubble');
  assert.equal(batchMap(w.snap), b, 'computed once per snapshot');
});

test('/galaxy/<id>.json lazily serves one galaxy: positions and shares, no raw pairs', async () => {
  const w = await world();
  const r = await w.call('/galaxy/3.json', w.c2);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('Content-Type'), /application\/json/);
  const j = await r.json();
  assert.equal(j.center, 3);
  assert.ok(j.stars.length > 1 && j.stars.every(p => 'x' in p && 'share' in p && 'photos' in p && 'ring' in p));
  assert.ok(!('pairs' in j) && !('layout' in j));
  assert.equal((await w.call('/galaxy/999.json', w.c2)).status, 404);
  assert.equal((await w.call('/galaxy/3.json')).status !== 200, true);
});

test('the json is hidden when the galaxy is off', async () => {
  const w = await world({mode: 'off'});
  assert.equal((await w.call('/galaxy/3.json', w.c2)).status, 404);
});

test('the page carries everyone once, the batch spiral and the opened galaxy', async () => {
  const w = await world();
  const html = await body(await w.call('/galaxy/3', w.c2));
  const d = JSON.parse(html.match(/<script type="application\/json" id="galaxy-data">([\s\S]*?)<\/script>/)[1]);
  assert.equal(d.viewer, 2); assert.equal(d.galaxy.center, 3);
  assert.equal(d.people.length, w.snap.people.length);
  assert.ok(d.people.every(p => Object.keys(p).sort().join() === 'id,memorial,name,portrait'));
  assert.equal(Object.keys(d.batch).length, w.snap.people.length);
  assert.ok(Array.isArray(d.batchEdges) && d.batchEdges.length > 0);
  assert.equal(Object.keys(d.batchSizes).length, w.snap.people.length);
  assert.equal(d.people.find(p => p.id === 31).memorial, true);
  assert.ok(Array.isArray(d.picked) && typeof d.catchup === 'boolean');
});
