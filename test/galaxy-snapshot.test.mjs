// "Who did I hang with?": the snapshot in R2, refreshed after each face-tagging run.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './fixture.mjs';
import { finishRun } from '../faces.mjs';
import worker from '../worker.mjs';
import { refreshGalaxy, loadSnapshot, SNAPSHOT_KEY, SNAPSHOT_VERSION, MIN_GAP_MS, GALAXY_INPUT } from '../galaxy.mjs';

export function galaxyWorld() {
  const fx = fixture(); const {sqlite, objects, env} = fx;
  sqlite.exec(`INSERT INTO roster VALUES(3,'Third Person','D3','TP'),(4,'Fourth Person','D4','FP'),(5,'Fifth Person','D5','FiP')`);
  env.GALAXY = 'on';
  let n = 0;
  fx.shot = (...members) => {
    const post = 'gp' + (++n), id = 'gu' + n;
    sqlite.prepare('INSERT INTO posts(id,author,body,created) VALUES(?,?,?,?)').run(post, 1, 'x', n);
    objects.set('social/' + id, new Uint8Array([1]));
    sqlite.prepare('INSERT INTO uploads VALUES(?,?,?,?,?,?,?,?)').run(id, 1, 'social/' + id, 'image/jpeg', 'h' + id, '', post, n);
    for (const m of members) sqlite.prepare("INSERT INTO photo_tags(post,media,kind,target) VALUES(?,?,'person',?)").run(post, 'post/' + id, String(m));
    return {post, media: 'post/' + id};
  };
  return fx;
}

test('constants', () => {
  assert.equal(SNAPSHOT_KEY, 'galaxy/current.json'); assert.equal(SNAPSHOT_VERSION, 1);
  assert.equal(MIN_GAP_MS, 4 * 60 * 1000); assert.equal(GALAXY_INPUT, 'raw');
});

test('off writes nothing', async () => {
  const w = galaxyWorld(); w.shot(1, 2);
  assert.equal(await refreshGalaxy({...w.env, GALAXY: 'off'}), 'off');
  assert.equal(w.objects.has(SNAPSHOT_KEY), false);
});

test('first refresh writes; same data is unchanged; changed data within 4 minutes is recent; force writes', async () => {
  const w = galaxyWorld(); w.shot(1, 2); const t = 1_800_000_000_000;
  assert.equal(await refreshGalaxy(w.env, {now: t}), 'written');
  assert.equal(await refreshGalaxy(w.env, {now: t + 5 * 60e3}), 'unchanged');
  w.shot(2, 3); assert.equal(await refreshGalaxy(w.env, {now: t + 6 * 60e3}), 'written');
  w.shot(3, 4); assert.equal(await refreshGalaxy(w.env, {now: t + 7 * 60e3}), 'recent');
  assert.equal(await refreshGalaxy(w.env, {now: t + 7 * 60e3, force: true}), 'written');
});

test('a new roster member changes the fingerprint', async () => {
  const w = galaxyWorld(); w.shot(1, 2); const t = 1_800_000_000_000;
  await refreshGalaxy(w.env, {now: t});
  w.sqlite.exec("INSERT INTO roster VALUES(6,'Sixth','D6','S')");
  assert.equal(await refreshGalaxy(w.env, {now: t + 5 * 60e3}), 'written');
});

test('snapshot shape', async () => {
  const w = galaxyWorld(); w.shot(1, 2); w.shot(1, 2, 3); w.shot(4);
  w.sqlite.exec("UPDATE profile_seeds SET review_status='approved' WHERE roster_id=2");
  await refreshGalaxy(w.env, {now: 1_800_000_000_000});
  const s = await loadSnapshot(w.env);
  assert.equal(s.version, 1); assert.equal(s.input, 'raw'); assert.ok(s.temperature > 0);
  assert.equal(s.computed_at, 1_800_000_000_000); assert.match(s.fingerprint, /^[0-9a-f]{64}$/);
  assert.deepEqual(s.people.map(p => p.id), [1, 2, 3, 4, 5]);
  assert.ok(s.people.every(p => 'portrait' in p && s.layout[p.id]));
  assert.equal(s.people.find(p => p.id === 2).portrait, 'seed/2');
  assert.equal(s.people.find(p => p.id === 2).photos, 2);
  assert.equal(s.people.find(p => p.id === 4).photos, 1);
  assert.deepEqual(s.pairs, [[0, 1, 2, 1.5], [0, 2, 1, 0.5], [1, 2, 1, 0.5]]);
  assert.ok(Array.isArray(s.groups));
});

test('loadSnapshot is null before the first run and for a stale version', async () => {
  const w = galaxyWorld();
  assert.equal(await loadSnapshot(w.env), null);
  w.objects.set(SNAPSHOT_KEY, JSON.stringify({version: 0}));
  assert.equal(await loadSnapshot(w.env), null);
});

test('the next snapshot starts from the previous layout and keeps group names', async () => {
  const w = galaxyWorld(); for (let k = 0; k < 3; k++) w.shot(1, 2, 3);
  const t = 1_800_000_000_000;
  await refreshGalaxy(w.env, {now: t});
  const first = await loadSnapshot(w.env);
  w.shot(4, 5); await refreshGalaxy(w.env, {now: t + 10 * 60e3});
  const second = await loadSnapshot(w.env);
  for (const id of [1, 2, 3]) assert.ok(Math.hypot(first.layout[id][0] - second.layout[id][0], first.layout[id][1] - second.layout[id][1]) < 0.1);
  assert.deepEqual(second.groups.map(g => g.name), first.groups.map(g => g.name));
});

test('a failing refresh returns failed and does not break finishRun', async () => {
  const w = galaxyWorld(); w.shot(1, 2); w.env.FACE_TAGGING = 'on';
  w.env.MEDIA.put = async () => { throw new Error('r2 down'); };
  const logged = console.error; console.error = () => {};
  try {
    await finishRun(w.env);
    assert.equal(await refreshGalaxy(w.env, {force: true}), 'failed');
  } finally { console.error = logged; }
});

test('finishRun refreshes the galaxy', async () => {
  const w = galaxyWorld(); w.shot(1, 2); w.env.FACE_TAGGING = 'on';
  await finishRun(w.env);
  assert.ok(w.objects.has(SNAPSHOT_KEY));
});

test('the cron refreshes the galaxy even when face tagging is off', async () => {
  const w = galaxyWorld(); w.shot(1, 2);
  await worker.scheduled({}, w.env);
  assert.ok(w.objects.has(SNAPSHOT_KEY));
});
