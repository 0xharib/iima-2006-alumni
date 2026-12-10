// "Who did I hang with?": the snapshot in R2, refreshed after each face-tagging run.
import test from 'node:test';
import assert from 'node:assert/strict';
import { galaxyWorld } from './galaxy-world.mjs';
import { finishRun } from '../faces.mjs';
import worker from '../worker.mjs';
import { refreshGalaxy, loadSnapshot, SNAPSHOT_KEY, SNAPSHOT_VERSION, MIN_GAP_MS, GALAXY_INPUT } from '../galaxy.mjs';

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

test('a corrupt snapshot is treated as missing and the next refresh replaces it', async () => {
  const w = galaxyWorld(); w.shot(1, 2);
  w.objects.set(SNAPSHOT_KEY, '{not json');
  assert.equal(await loadSnapshot(w.env), null);
  const logged = console.error; console.error = () => {};
  try { assert.equal(await refreshGalaxy(w.env), 'written'); } finally { console.error = logged; }
  assert.equal((await loadSnapshot(w.env)).version, 1);
});

test('a corrupt snapshot does not break the galaxy page', async () => {
  const w = galaxyWorld(); w.shot(1, 2);
  w.objects.set(SNAPSHOT_KEY, '{not json');
  const r = await w.call('/galaxy', await w.session(2, 'ab02'));
  assert.equal(r.status, 200);
});

test('page views reuse the snapshot for a minute instead of reading storage each time', async () => {
  const w = galaxyWorld(); w.shot(1, 2);
  await refreshGalaxy(w.env, {force: true, now: 1_800_000_000_000});
  const get = w.env.MEDIA.get; let reads = 0;
  w.env.MEDIA.get = async key => { reads++; return get(key); };
  const t = 1_800_000_100_000;
  await loadSnapshot(w.env, {now: t}); await loadSnapshot(w.env, {now: t + 30e3}); await loadSnapshot(w.env, {now: t + 59e3});
  assert.equal(reads, 1);
  await loadSnapshot(w.env, {now: t + 61e3});
  assert.equal(reads, 2);
  await loadSnapshot(w.env, {now: t + 62e3, fresh: true});
  assert.equal(reads, 3);
});

test('a refresh always reads storage, so a newer snapshot from another worker is seen', async () => {
  const w = galaxyWorld(); w.shot(1, 2); const t = 1_800_000_000_000;
  await refreshGalaxy(w.env, {now: t});
  await loadSnapshot(w.env, {now: t + 1000});                       // cached
  w.shot(2, 3);
  assert.equal(await refreshGalaxy(w.env, {now: t + 5 * 60e3}), 'written');
  assert.equal((await loadSnapshot(w.env, {now: t + 5 * 60e3 + 1})).computed_at, t + 5 * 60e3);   // a write replaces the cache
});

test('the batch layout is laid out on strong ties, and an older layout is not reused', async () => {
  const w = galaxyWorld(); for (let k = 0; k < 3; k++) w.shot(1, 2, 3); w.shot(4, 5);
  const t = 1_800_000_000_000;
  w.objects.set(SNAPSHOT_KEY, JSON.stringify({version: 1, computed_at: 0, fingerprint: 'x', people: [], pairs: [],
    layout: {1: [0.9, 0.9], 2: [0.9, 0.9], 3: [0.9, 0.9]}, groups: []}));
  await refreshGalaxy(w.env, {now: t, force: true});
  const s = await loadSnapshot(w.env, {fresh: true});
  assert.equal(s.layoutVersion, 3);
  assert.ok(Math.hypot(s.layout[1][0] - 0.9, s.layout[1][1] - 0.9) > 0.05, 'old positions were not reused');
});
