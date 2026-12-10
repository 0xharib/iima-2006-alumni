// "Who did I hang with?": building one person's page from the snapshot must stay cheap at batch scale.
import test from 'node:test';
import assert from 'node:assert/strict';
import { scorePairs, calibrateTemperature, viewerSlice, batchSlice, hubCheck, layoutGalaxy } from '../galaxy.mjs';

function batch(n = 280) {
  let seed = 3; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ids = Array.from({length: n}, (_, i) => i + 1), m = [];
  for (let p = 0; p < 4000; p++) {                                   // small group shots
    const base = Math.floor(r() * n), k = 2 + Math.floor(r() * 5);
    for (let q = 0; q < k; q++) m.push({media: 'p' + p, member: 1 + (base + Math.floor(r() * 25)) % n});
  }
  for (let c = 0; c < 30; c++) for (let q = 0; q < 80; q++) m.push({media: 'c' + c, member: 1 + Math.floor(r() * n)});   // class photos
  const {pairs} = scorePairs(m, ids);
  return {version: 1, computed_at: 0, input: 'raw', temperature: calibrateTemperature(pairs, n),
    people: ids.map(id => ({id, name: 'P' + id, memorial: false, portrait: null})), pairs,
    layout: Object.fromEntries(ids.map(id => [id, [0.5, 0.5]])), groups: []};
}

test('a galaxy page slice costs well under 40 ms at batch scale', () => {
  const s = batch();
  viewerSlice(s, 1); batchSlice(s, 1);                                // first use may build caches
  const t = performance.now();
  for (let id = 2; id <= 11; id++) { viewerSlice(s, id); batchSlice(s, id); }
  const each = (performance.now() - t) / 10;
  assert.ok(each < 40, `${each.toFixed(1)} ms per page`);
});

test('the admin top-5 check stays under a second at batch scale', () => {
  const s = batch(); hubCheck(s);
  const t = performance.now(); hubCheck(s);
  assert.ok(performance.now() - t < 1000);
});

test('a refresh where nobody new joined lays out the batch in under half a second', () => {
  const s = batch(), ids = s.people.map(p => p.id);
  const first = layoutGalaxy(ids, s.pairs, null);
  const t = performance.now();
  layoutGalaxy(ids, s.pairs, first);
  const ms = performance.now() - t;
  assert.ok(ms < 500, `${ms.toFixed(0)} ms`);
});
