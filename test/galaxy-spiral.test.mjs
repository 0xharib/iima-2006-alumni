// "Who did I hang with?" as a spiral map: each galaxy is a spiral, and so is the whole batch.
import test from 'node:test';
import assert from 'node:assert/strict';
import { body } from './fixture.mjs';
import { galaxyWorld } from './galaxy-world.mjs';
import { refreshGalaxy, loadSnapshot, spiralSlice, batchSpiral, SPIRAL } from '../galaxy.mjs';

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

test('a galaxy is a spiral: centre at the core, closest first, everyone inside the disc', async () => {
  const w = await world();
  const s = spiralSlice(w.snap, 2);
  assert.equal(s.center, 2);
  const me = s.stars.find(p => p.id === 2); assert.deepEqual([me.x, me.y, me.rank], [0, 0, 0]);
  const others = s.stars.filter(p => p.id !== 2);
  assert.equal(others[0].id, 3);
  assert.deepEqual(others.map(p => p.rank), others.map((_, k) => k + 1));
  const dist = p => Math.hypot(p.x, p.y);
  for (const p of others) assert.ok(dist(p) >= SPIRAL.R0 - 1 && dist(p) <= SPIRAL.R1 + 1, `${p.id} at ${dist(p)}`);
  assert.ok(others.every((p, k) => k === 0 || dist(p) >= dist(others[k - 1]) - 1e-6), 'further out by rank');
  assert.ok(Math.abs(others.reduce((t, p) => t + p.share, 0) - 1) < 1e-9);
  assert.ok(s.arms >= 2 && s.twist > 0);
});

test('a big share opens a visible gap after it', async () => {
  const w = await world();
  const o = spiralSlice(w.snap, 2).stars.filter(p => p.id !== 2), d = p => Math.hypot(p.x, p.y);
  const gap01 = d(o[1]) - d(o[0]), typical = (d(o.at(-1)) - d(o[1])) / (o.length - 2);
  assert.ok(gap01 > typical, `${gap01} vs ${typical}`);
});

test('a more concentrated crowd winds tighter', async () => {
  const w = await world();
  const all = w.snap.people.map(p => spiralSlice(w.snap, p.id)).filter(s => s.stars.length > 2);
  const byConc = [...all].sort((a, b) => a.concentration - b.concentration);
  assert.ok(byConc.at(-1).concentration > byConc[0].concentration, 'fixture has different crowds');
  assert.ok(byConc.at(-1).twist > byConc[0].twist);
});

test('someone with no shared photos is a lone star', async () => {
  const w = await world();
  w.sqlite.exec("INSERT INTO roster VALUES(40,'Loner','D1','')"); await refreshGalaxy(w.env, {force: true});
  const s = spiralSlice(await loadSnapshot(w.env), 40);
  assert.deepEqual(s.stars.map(p => p.id), [40]);
  assert.deepEqual(spiralSlice(w.snap, 999).stars, []);
});

test('the whole batch is a spiral with everyone in it, most connected at the core', async () => {
  const w = await world();
  const b = batchSpiral(w.snap);
  assert.equal(Object.keys(b.positions).length, w.snap.people.length);
  const d = id => Math.hypot(...b.positions[id]);
  assert.ok(d(2) < d(29), 'the most connected sits nearer the core');
  assert.equal(batchSpiral(w.snap), b, 'computed once per snapshot');
});

test('/galaxy/<id>.json lazily serves one galaxy: positions and shares, no raw pairs', async () => {
  const w = await world();
  const r = await w.call('/galaxy/3.json', w.c2);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('Content-Type'), /application\/json/);
  const j = await r.json();
  assert.equal(j.center, 3);
  assert.ok(j.stars.length > 1 && j.stars.every(p => 'x' in p && 'share' in p && 'photos' in p));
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
  assert.equal(d.viewer, 2); assert.equal(d.spiral.center, 3);
  assert.equal(d.people.length, w.snap.people.length);
  assert.ok(d.people.every(p => Object.keys(p).sort().join() === 'id,memorial,name,portrait'));
  assert.equal(Object.keys(d.batch).length, w.snap.people.length);
  assert.equal(d.people.find(p => p.id === 31).memorial, true);
  assert.ok(Array.isArray(d.picked) && typeof d.catchup === 'boolean');
});
