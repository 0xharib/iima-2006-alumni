// "Who did I hang with?" for admins: status, hub check, the N×N CSVs and a recompute button.
import test from 'node:test';
import assert from 'node:assert/strict';
import { body } from './fixture.mjs';
import { galaxyWorld } from './galaxy-world.mjs';
import { refreshGalaxy, loadSnapshot, galaxyCsv, hubCheck } from '../galaxy.mjs';

async function world() {
  const w = galaxyWorld(); w.env.GALAXY = 'admin';
  w.shot(2, 3); w.shot(2, 3); w.shot(2, 4); w.shot(3, 4, 5); w.shot(1, 2);
  await refreshGalaxy(w.env, {force: true});
  w.c1 = await w.session(1, 'ff01'); w.c2 = await w.session(2, 'ff02');
  w.snap = await loadSnapshot(w.env);
  return w;
}
const cells = row => row.match(/("([^"]|"")*"|[^,]*)(,|$)/g).filter(c => c !== '').map(c => c.replace(/,$/, ''));

test('CSV is N×N with names; share rows add up to 100', async () => {
  const w = await world();
  const rows = galaxyCsv(w.snap, 'share').trim().split('\n');
  assert.equal(rows.length, w.snap.people.length + 1);
  assert.equal(cells(rows[0]).length, w.snap.people.length + 1);
  assert.equal(cells(rows[0])[1], '"Test Admin"');
  for (const r of rows.slice(1)) {
    const v = cells(r).slice(1).map(Number);
    const t = v.reduce((a, b) => a + b, 0);
    assert.ok(t === 0 || Math.abs(t - 100) < 0.1, r);
  }
});

test('photos and raw CSVs are symmetric, with zeros on the diagonal', async () => {
  const w = await world();
  for (const kind of ['photos', 'raw']) {
    const m = galaxyCsv(w.snap, kind).trim().split('\n').slice(1).map(r => cells(r).slice(1).map(Number));
    for (let i = 0; i < m.length; i++) for (let j = 0; j < m.length; j++) assert.equal(m[i][j], m[j][i], `${kind} ${i},${j}`);
    m.forEach((r, i) => assert.equal(r[i], 0));
  }
  const photos = galaxyCsv(w.snap, 'photos').trim().split('\n');
  assert.equal(cells(photos[2])[3], '2');   // Test Classmate (2) and Third Person (3): two photos
});

test('a name starting with = is neutralised', async () => {
  const w = await world();
  w.sqlite.exec(`UPDATE roster SET name='=HYPERLINK("x")' WHERE id=3`); await refreshGalaxy(w.env, {force: true});
  assert.match(galaxyCsv(await loadSnapshot(w.env), 'photos'), /"'=HYPERLINK\(""x""\)"/);
});

test('hub check lists who appears in the most top-5 lists', async () => {
  const w = await world();
  const hubs = hubCheck(w.snap);
  assert.ok(hubs.length <= 10);
  assert.deepEqual(Object.keys(hubs[0]).sort(), ['id', 'inTop5Of', 'name']);
  assert.ok(hubs.every((h, k) => k === 0 || hubs[k - 1].inTop5Of >= h.inTop5Of));
});

test('CSV and refresh are admin only', async () => {
  const w = await world();
  assert.equal((await w.call('/admin/galaxy.csv?kind=photos', w.c2)).status, 404);
  assert.notEqual((await w.call('/admin/faces', w.c2, {action: 'galaxy-refresh'})).status, 303);
  const r = await w.call('/admin/galaxy.csv?kind=photos', w.c1);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('Content-Type'), /text\/csv/);
  assert.match(r.headers.get('Content-Disposition'), /attachment; filename="galaxy-photos\.csv"/);
  assert.equal((await w.call('/admin/galaxy.csv?kind=nope', w.c1)).status, 400);
});

test('admin page shows the galaxy status and hub list', async () => {
  const w = await world();
  const html = await body(await w.call('/admin/faces', w.c1));
  assert.match(html, /<section class="galaxy-admin">/);
  assert.match(html, /GALAXY=admin/);
  assert.match(html, /5 people · \d+ pairs/);
  assert.match(html, /href="\/admin\/galaxy.csv\?kind=share"/);
  assert.match(html, /Recompute galaxy now/);
});

test('recompute button forces a write and reports it', async () => {
  const w = await world();
  const r = await w.call('/admin/faces', w.c1, {action: 'galaxy-refresh'});
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('Location'), '/admin/faces?galaxy=written');
  assert.match(await body(await w.call('/admin/faces?galaxy=written', w.c1)), /Galaxy recomputed\./);
});

test('names starting with a tab or carriage return are neutralised too', async () => {
  const w = await world();
  w.sqlite.exec(`UPDATE roster SET name=char(9)||'=1+1' WHERE id=3`); await refreshGalaxy(w.env, {force: true});
  assert.match(galaxyCsv(await loadSnapshot(w.env), 'photos'), /"'\t=1\+1"/);
});
