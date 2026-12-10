// "Who did I hang with?": the batch galaxy's layout and its named groups.
import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutGalaxy, findGroups, groupLabel, strongTies } from '../galaxy.mjs';

// Two cliques of five (ids 1-5 and 6-10), one weak bridge 1-6, a lone pair 11-12, and a loner 13.
const ids = [1,2,3,4,5,6,7,8,9,10,11,12,13];
const at = id => ids.indexOf(id);
const pairs = [];
for (const clique of [[1,2,3,4,5],[6,7,8,9,10]])
  for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) pairs.push([at(clique[a]), at(clique[b]), 6, 3]);
pairs.push([at(1), at(6), 1, 0.1], [at(11), at(12), 2, 2]);
pairs.sort((x, y) => x[0] - y[0] || x[1] - y[1]);

const dist = (l, a, b) => Math.hypot(l[a][0] - l[b][0], l[a][1] - l[b][1]);
const meanDist = (l, group) => { let s = 0, n = 0;
  for (let a = 0; a < group.length; a++) for (let b = a + 1; b < group.length; b++) { s += dist(l, group[a], group[b]); n++; }
  return s / n; };

test('layout is deterministic, bounded and keeps close pairs close', () => {
  const a = layoutGalaxy(ids, pairs, null), b = layoutGalaxy(ids, pairs, null);
  assert.deepEqual(a, b);
  assert.deepEqual(Object.keys(a).map(Number).sort((x, y) => x - y), ids);
  for (const [x, y] of Object.values(a)) assert.ok(x >= 0 && x <= 1 && y >= 0 && y <= 1, `${x},${y}`);
  assert.ok(meanDist(a, [1,2,3,4,5]) < dist(a, 1, 6));
  assert.ok(meanDist(a, [6,7,8,9,10]) < dist(a, 5, 10));
});

test('warm start moves little when nothing changed', () => {
  const a = layoutGalaxy(ids, pairs, null), b = layoutGalaxy(ids, pairs, a);
  for (const id of ids) assert.ok(dist(a, id, id) === 0 && Math.hypot(a[id][0] - b[id][0], a[id][1] - b[id][1]) < 0.05, 'moved ' + id);
});

test('a new person starts beside their closest batchmate', () => {
  const before = layoutGalaxy(ids, pairs, null);
  const ids2 = [...ids, 14], pairs2 = [...pairs, [at(1), 13, 3, 3]];
  const after = layoutGalaxy(ids2, pairs2, before);
  // It joins its batchmate's part of the galaxy, not someone else's.
  for (const other of [6, 7, 8, 9, 10, 11, 12, 13]) assert.ok(dist(after, 14, 1) < dist(after, 14, other), 'nearer ' + other);
  for (const id of ids) assert.ok(Math.hypot(before[id][0] - after[id][0], before[id][1] - after[id][1]) < 0.05, 'old ' + id + ' moved');
});

test('layout copes with nobody and with one person', () => {
  assert.deepEqual(layoutGalaxy([], [], null), {});
  const one = layoutGalaxy([7], [], null);
  assert.ok(one[7][0] >= 0 && one[7][0] <= 1);
});

test('groups: two cliques found, small fragments dropped, everyone in at most one group', () => {
  const groups = findGroups(ids, pairs, null, members => 'G' + members[0]);
  assert.deepEqual(groups.map(g => g.members), [[1,2,3,4,5],[6,7,8,9,10]]);
  assert.deepEqual(groups.map(g => g.name), ['G1', 'G6']);
  assert.equal(new Set(groups.map(g => g.id)).size, 2);
});

test('class photos linking everyone weakly do not merge the cliques into one group', () => {
  // The two cliques plus 40 others, all 50 together in a few class photos (raw 0.5 for every pair).
  const many = [...ids, ...Array.from({length: 40}, (_, k) => 101 + k)];
  const web = new Map(pairs.map(([i, j, p, r]) => [i + ',' + j, [i, j, p, r]]));
  for (let i = 0; i < many.length; i++) for (let j = i + 1; j < many.length; j++) {
    const cell = web.get(i + ',' + j);
    if (cell) { cell[2] += 3; cell[3] += 0.5; } else web.set(i + ',' + j, [i, j, 3, 0.5]);
  }
  const list = [...web.values()].sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  const groups = findGroups(many, list, null, members => 'G' + members[0]);
  const home = id => groups.findIndex(g => g.members.includes(id));
  assert.ok([1,2,3,4,5].every(id => home(id) === home(1)) && home(1) >= 0);
  assert.ok([6,7,8,9,10].every(id => home(id) === home(6)) && home(6) >= 0);
  assert.notEqual(home(1), home(6));
});

test('a group keeping most members keeps its id and name', () => {
  const g1 = findGroups(ids, pairs, null, () => 'Old name');
  const g2 = findGroups(ids, pairs, g1, () => 'New name');
  assert.deepEqual(g2.map(g => [g.id, g.name]), g1.map(g => [g.id, g.name]));
  const g3 = findGroups(ids, pairs, [{id: 'gx', name: 'Gone', members: [11, 12, 13, 99]}], () => 'Fresh');
  assert.ok(g3.every(g => g.name === 'Fresh'));
});

const people = dorms => new Map([[1, {dorm: dorms[0], nickname: 'TC', name: 'Test Classmate'}],
  [2, {dorm: dorms[1], nickname: '', name: 'Ravi Kumar'}], [3, {dorm: dorms[2], nickname: 'Bunty', name: 'B'}]]);
const raw = (a, b) => (a === 2 || b === 2) ? 5 : 1;

test('labels: dorm majority first', () => {
  assert.equal(groupLabel([1,2,3], people(['D-14','D-14','D-3']), new Map([['Placecom', 9]]), raw), 'The D-14 gang');
});

test('labels: else the most shared album', () => {
  assert.equal(groupLabel([1,2,3], people(['D1','D2','D3']), new Map([['Fests', 2], ['Placecom', 9]]), raw), 'The Placecom crew');
});

test('labels: a long album title falls through to the nickname of the most connected member', () => {
  const long = new Map([['Placecom 2006 day one at the old campus', 9]]);
  assert.equal(groupLabel([1,2,3], people(['D1','D2','D3']), long, raw), "Ravi's gang");
  const p = people(['D1','D2','D3']); p.get(2).nickname = 'Rav';
  assert.equal(groupLabel([1,2,3], p, new Map(), raw), "Rav's gang");
});

test('labels are unique: a taken name falls through to the next rule, then gets a number', () => {
  const taken = new Set(['The D-14 gang']);
  assert.equal(groupLabel([1,2,3], people(['D-14','D-14','D-3']), new Map([['Placecom', 9]]), raw, taken), 'The Placecom crew');
  taken.add('The Placecom crew');
  assert.equal(groupLabel([1,2,3], people(['D-14','D-14','D-3']), new Map([['Placecom', 9]]), raw, taken), "Ravi's gang");
  taken.add("Ravi's gang");
  assert.equal(groupLabel([1,2,3], people(['D-14','D-14','D-3']), new Map([['Placecom', 9]]), raw, taken), 'The D-14 gang II');
});

test('people with no shared photos sit on the rim and do not squeeze everyone else', () => {
  const lonely = [...ids, 201, 202, 203, 204, 205, 206];
  const l = layoutGalaxy(lonely, pairs, null);
  const xs = ids.filter(id => id <= 12).map(id => l[id][0]), ys = ids.filter(id => id <= 12).map(id => l[id][1]);
  assert.ok(Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) >= 0.5, 'connected people span the map');
  for (const id of [201, 202, 203, 204, 205, 206]) {
    const r = Math.hypot(l[id][0] - 0.5, l[id][1] - 0.5);
    assert.ok(r >= 0.4 && r <= 0.5, 'loner ' + id + ' at radius ' + r);
  }
});

test('the batch is centred on the crowd, even with one weakly tied person far out', () => {
  const tail = [...ids, 301];
  const l = layoutGalaxy(tail, [...pairs, [at(13), 13, 1, 0.01]].sort((x, y) => x[0] - y[0] || x[1] - y[1]), null);
  const core = [1,2,3,4,5,6,7,8,9,10].map(id => l[id]);
  const mx = core.reduce((s, p) => s + p[0], 0) / core.length, my = core.reduce((s, p) => s + p[1], 0) / core.length;
  assert.ok(Math.hypot(mx - 0.5, my - 0.5) < 0.15, `crowd centre ${mx},${my}`);
});

test('strong ties keep each person\'s k strongest, so class photos do not glue everyone together', () => {
  const many = [...ids, ...Array.from({length: 40}, (_, k) => 101 + k)];
  const web = new Map(pairs.map(([i, j, p, r]) => [i + ',' + j, [i, j, p, r]]));
  for (let i = 0; i < many.length; i++) for (let j = i + 1; j < many.length; j++) {
    const cell = web.get(i + ',' + j); if (cell) cell[3] += 0.02; else web.set(i + ',' + j, [i, j, 1, 0.02]);
  }
  const list = [...web.values()].sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  const kept = strongTies(list, many.length, 5);
  assert.ok(kept.length < list.length / 5, 'far fewer ties than all pairs');
  for (const [i, j] of kept) assert.ok(i < j);
  // every clique tie survives; everyone with any photo keeps at least one tie
  for (const c of [[1,2,3,4,5],[6,7,8,9,10]]) for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++)
    assert.ok(kept.some(([i, j]) => i === at(c[a]) && j === at(c[b])));
  const touched = new Set(kept.flatMap(([i, j]) => [i, j]));
  for (let i = 0; i < many.length; i++) assert.ok(touched.has(i));
});

test('a far-off friend circle keeps its shape instead of being flattened onto the edge', () => {
  // a big crowd, plus a tight four-person island tied to it by one weak link
  const ids = Array.from({length: 40}, (_, i) => i + 1), pairs = [];
  for (let i = 0; i < 36; i++) for (let j = i + 1; j < 36; j++) if ((i * 7 + j) % 5 === 0) pairs.push([i, j, 1, 1]);
  for (let i = 36; i < 40; i++) for (let j = i + 1; j < 40; j++) pairs.push([i, j, 6, 6]);
  pairs.push([0, 36, 0.05, 0.05]);
  const out = layoutGalaxy(ids, pairs, null);
  const island = [37, 38, 39, 40].map(id => out[id]);
  let closest = Infinity;
  for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) closest = Math.min(closest, Math.hypot(island[a][0] - island[b][0], island[a][1] - island[b][1]));
  assert.ok(closest > 0.02, `island members overlap (closest ${closest.toFixed(4)})`);
  for (const [x, y] of island) assert.ok(Math.hypot(x - 0.5, y - 0.5) <= 0.4 + 1e-3);
});
