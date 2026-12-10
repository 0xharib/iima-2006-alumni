// "Who did I hang with?": the /galaxy page, its data slice and shared photos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { body } from './fixture.mjs';
import { galaxyWorld } from './galaxy-world.mjs';
import { refreshGalaxy, loadSnapshot, viewerSlice, batchSlice } from '../galaxy.mjs';
import { nextUpdateLabel, embedJSON } from '../galaxy-view.mjs';

// Member 2's photos: with 3 (three pair shots and a three-person shot with 1), with 4 once, with 5 once, with
// Sachin (6) once. Member 4 and 5 also appear together. Nobody else.
async function world({mode = 'on'} = {}) {
  const w = galaxyWorld();
  w.sqlite.exec("INSERT INTO roster VALUES(6,'Sachin Kumar Suman','D6','SKS'),(7,'Seventh Person','D7','SP')");
  w.env.GALAXY = mode;
  w.shot(2, 3); w.shot(2, 3); w.shot(2, 3); w.shot(1, 2, 3); w.shot(2, 4); w.shot(2, 5); w.shot(4, 5); w.shot(2, 6);
  await refreshGalaxy(w.env, {force: true});
  w.c1 = await w.session(1, 'aa01'); w.c2 = await w.session(2, 'aa02');
  w.page = async (path = '/galaxy', cookie = w.c2) => w.call(path, cookie);
  return w;
}
const data = html => JSON.parse(html.match(/<script type="application\/json" id="galaxy-data">([\s\S]*?)<\/script>/)[1]);

test('off is 404; admin mode shows admins only', async () => {
  const off = await world({mode: 'off'});
  assert.equal((await off.page()).status, 404);
  const admin = await world({mode: 'admin'});
  assert.equal((await admin.page('/galaxy', admin.c2)).status, 404);
  assert.equal((await admin.page('/galaxy', admin.c1)).status, 200);
});

test('signed-out visitors are sent to sign in', async () => {
  const w = await world();
  const r = await w.call('/galaxy');
  assert.notEqual(r.status, 200);
});

test('page shows title, upload button, ranked text list with shares and the data block', async () => {
  const w = await world();
  const html = await body(await w.page());
  assert.match(html, /Who did I hang with\?/);
  assert.match(html, /href="\/compose\?next=%2Fgalaxy"[^>]*>Don't agree with this\? Upload your photos!/);
  assert.match(html, /<ol class="galaxy-list">[\s\S]*\d+% of your crowd · \d+ photos? together/);
  assert.match(html, /<script type="application\/json" id="galaxy-data">/);
  assert.match(html, /<script src="\/galaxy.js" defer><\/script>/);
  const order = [...html.matchAll(/<li id="m(\d+)"/g)].map(m => Number(m[1]));
  assert.deepEqual(order.slice(0, 1), [3]);
  assert.deepEqual(order.sort(), [1, 3, 4, 5, 6]);
  assert.match(html, /1 batchmate you've never been caught in a frame with\. Yet\./);   // only 7
});

test('the slice: rings, shares adding to 100, positions inside the square, no-one unrelated', async () => {
  const w = await world();
  const s = viewerSlice(await loadSnapshot(w.env), 2);
  assert.equal(s.center, 2); assert.equal(s.thin, false);
  const others = s.people.filter(p => p.id !== 2);
  assert.deepEqual(others.map(p => p.id), [3, 4, 5, 6, 1]);   // by raw; ties by roster position
  assert.ok(Math.abs(others.reduce((t, p) => t + p.share, 0) - 1) < 1e-9);
  assert.equal(others[0].id, 3); assert.equal(others[0].ring, 0);
  assert.ok(s.people.every(p => p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1));
  const me = s.people.find(p => p.id === 2); assert.deepEqual([me.x, me.y, me.ring], [0.5, 0.5, null]);
  assert.ok(!s.people.some(p => p.id === 7));
  assert.equal(s.neverCount, 1);   // only 7
});

test('lines join people in your rings who are in each other\'s top 5', async () => {
  const w = await world();
  const s = viewerSlice(await loadSnapshot(w.env), 2);
  assert.ok(s.lines.some(([a, b]) => (a === 4 && b === 5) || (a === 5 && b === 4)));
  assert.ok(s.lines.every(([a, b]) => a !== 2 && b !== 2));
});

test('the batch slice has the layout and names but no scores', async () => {
  const w = await world();
  const b = batchSlice(await loadSnapshot(w.env), 2);
  assert.ok(b.layout['7']);
  assert.ok(b.people.every(p => !('share' in p) && !('photos' in p) && !('raw' in p)));
  assert.equal(b.people.find(p => p.id === 3).mine, true);
  assert.equal(b.people.find(p => p.id === 7).mine, false);
});

test('names cannot break out of the JSON block', async () => {
  const w = await world();
  w.sqlite.exec(`UPDATE roster SET name='</script><b>x' WHERE id=3`); await refreshGalaxy(w.env, {force: true});
  const html = await body(await w.page());
  assert.equal(html.split('</script>').length, html.split('<script').length);
  assert.equal(data(html).slice.people.find(p => p.id === 3).name, '</script><b>x');
  assert.equal(embedJSON({a: '<&>\u2028'}), '{"a":"\\u003c\\u0026\\u003e\\u2028"}');
});

test('no snapshot yet shows the drawing message', async () => {
  const w = galaxyWorld(); w.env.GALAXY = 'on';
  const html = await body(await w.call('/galaxy', await w.session(2, 'aa02')));
  assert.match(html, /Still joining the dots\. Check back in a bit\./);
});

test('a viewer missing from the snapshot, and a thin galaxy, show the thin message', async () => {
  const w = await world();
  w.sqlite.exec("INSERT INTO roster VALUES(8,'New Joiner','D8','NJ'); INSERT INTO members(id,role,invited) VALUES(8,'member',1)");
  const html = await body(await w.page('/galaxy', await w.session(8, 'aa08')));
  assert.match(html, /The photos haven't caught up with you yet\./);
  assert.match(html, /Don't agree with this\? Upload your photos!/);
  const s = viewerSlice(await loadSnapshot(w.env), 7);
  assert.equal(s.thin, true);
});

test('uploaded=1 shows the update time', async () => {
  const w = await world();
  assert.match(await body(await w.page('/galaxy?uploaded=1')),
    /Got them\. Give us till about \d\d:\d\d to spot everyone in there\./);
  assert.doesNotMatch(await body(await w.page()), /Got them\./);
});

test('nextUpdateLabel', () => {
  assert.equal(nextUpdateLabel(Date.parse('2026-12-10T16:52:00Z')), '22:40');   // 22:22 IST → 22:30 + 10
  assert.equal(nextUpdateLabel(Date.parse('2026-12-10T18:29:00Z')), '00:10');   // 23:59 IST → 00:00 + 10
  assert.equal(nextUpdateLabel(Date.parse('2026-12-10T17:00:00Z')), '22:55');   // 22:30 exactly → 22:45 + 10
});

test('shares are one-directional', async () => {
  const w = await world();
  const snap = await loadSnapshot(w.env);
  const from2 = viewerSlice(snap, 2).people.find(p => p.id === 3).share;
  const from3 = viewerSlice(snap, 3).people.find(p => p.id === 2).share;
  assert.notEqual(from2, from3);
  assert.equal(data(await body(await w.page('/galaxy?member=3'))).slice.center, 2);   // the query is ignored
});

test('tapping a person opens their galaxy: /galaxy/<id> is centred on them', async () => {
  const w = await world();
  const html = await body(await w.page('/galaxy/3'));
  assert.equal(data(html).slice.center, 3);
  assert.equal(data(html).viewer, 2);
  assert.match(html, /Who did Third hang with\?/);
  assert.match(html, /href="\/galaxy"[^>]*>Back to your galaxy/);
  assert.match(html, /\d+% of Third's crowd/);
  assert.doesNotMatch(html, /of your crowd/);
});

test('your own galaxy has no back link, and /galaxy/<you> is your galaxy', async () => {
  const w = await world();
  assert.doesNotMatch(await body(await w.page()), /Back to your galaxy/);
  assert.equal(data(await body(await w.page('/galaxy/2'))).slice.center, 2);
});

test('every row links to that person\'s galaxy; you appear as "You" with no catch-up form', async () => {
  const w = await world();
  const html = await body(await w.page('/galaxy/3'));
  const mine = html.match(/<li id="m2"[\s\S]*?<\/li>/)[0];
  assert.match(mine, />You</);
  assert.doesNotMatch(mine, /action="\/meet"/);
  const li1 = html.match(/<li id="m1"[\s\S]*?<\/li>/)[0];
  assert.match(li1, /href="\/galaxy\/1"[^>]*>Who did Test hang with\?/);
  assert.match(li1, /name="next" value="\/galaxy\/3#m1"/);
});

test('unknown or suspended people have no galaxy', async () => {
  const w = await world();
  assert.equal((await w.page('/galaxy/999')).status, 404);
  w.sqlite.exec("INSERT INTO members(id,role,invited,suspended) VALUES(5,'member',1,1)");
  assert.equal((await w.page('/galaxy/5')).status, 404);
});

test('a thin galaxy of someone else names them', async () => {
  const w = await world();
  assert.match(await body(await w.page('/galaxy/7')), /The photos haven't caught up with Seventh yet\./);
});

test('photos of two other people: /galaxy/<a>/with/<b>', async () => {
  const w = await world();
  const html = await body(await w.page('/galaxy/4/with/5'));
  assert.deepEqual([...html.matchAll(/href="\/media\/(post\/gu\d+)"/g)].map(m => m[1]), ['post/gu7']);
  assert.match(html, /href="\/galaxy\/4#m5"[^>]*>Back to Fourth's galaxy/);
  assert.equal((await w.page('/galaxy/4/with/4')).status, 404);
});

test('Sachin has a memorial mark, a link to his page and no catch-up form', async () => {
  const w = await world();
  const html = await body(await w.page());
  const li = html.match(/<li id="m6"[\s\S]*?<\/li>/)[0];
  assert.match(li, /href="\/remembering-sachin"/);
  assert.doesNotMatch(li, /action="\/meet"/);
  assert.equal(data(html).slice.people.find(p => p.id === 6).memorial, true);
});

test('catch-up form posts to /meet with next=/galaxy#m<id>, and shows status once picked', async () => {
  const w = await world();
  let li = (await body(await w.page())).match(/<li id="m3"[\s\S]*?<\/li>/)[0];
  assert.match(li, /action="\/meet"[\s\S]*name="action" value="add"[\s\S]*name="target" value="3"[\s\S]*name="next" value="\/galaxy#m3"[\s\S]*Catch up at the reunion/);
  w.sqlite.exec(`INSERT INTO meet_wishes(member,target,created) VALUES(2,3,1)`);
  li = (await body(await w.page())).match(/<li id="m3"[\s\S]*?<\/li>/)[0];
  assert.doesNotMatch(li, /action="\/meet"/);
  assert.match(li, /On your catch-up list/);
});

test('low-share batchmates get an upload link back to their row', async () => {
  const w = await world();
  const li = (await body(await w.page())).match(/<li id="m4"[\s\S]*?<\/li>/)[0];
  assert.match(li, /href="\/compose\?next=%2Fgalaxy%23m4"[^>]*>Have photos with Fourth\? Upload them/);
});

test('shared photos: only photos both are in, newest first; unknown or own id is 404', async () => {
  const w = await world();
  const html = await body(await w.page('/galaxy/with/4'));
  assert.match(html, /class="galaxy-shared"/);
  const media = [...html.matchAll(/href="\/media\/(post\/gu\d+)"/g)].map(m => m[1]);
  assert.deepEqual(media, ['post/gu5']);
  const with3 = [...(await body(await w.page('/galaxy/with/3'))).matchAll(/href="\/media\/(post\/gu\d+)"/g)].map(m => m[1]);
  assert.deepEqual(with3, ['post/gu4', 'post/gu3', 'post/gu2', 'post/gu1']);
  assert.equal((await w.page('/galaxy/with/2')).status, 404);
  assert.equal((await w.page('/galaxy/with/999')).status, 404);
  w.sqlite.exec("UPDATE posts SET hidden=1 WHERE id='gp5'");
  assert.doesNotMatch(await body(await w.page('/galaxy/with/4')), /post\/gu5/);
});

test('stars in the same ring never overlap, even when one group fills the galaxy', async () => {
  const w = galaxyWorld(); w.env.GALAXY = 'on';
  for (let id = 6; id <= 45; id++) w.sqlite.prepare('INSERT INTO roster VALUES(?,?,?,?)').run(id, 'P' + id, 'D1', '');
  for (let id = 3; id <= 45; id++) for (let k = 0; k <= (45 - id) % 4; k++) w.shot(2, id);
  for (let k = 0; k < 6; k++) w.shot(...Array.from({length: 44}, (_, i) => i + 2));
  await refreshGalaxy(w.env, {force: true});
  const s = viewerSlice(await loadSnapshot(w.env), 2);
  const minGap = [0.085, 0.065, 0.05];
  for (const ring of [0, 1, 2]) {
    const stars = s.people.filter(p => p.ring === ring);
    for (let a = 0; a < stars.length; a++) for (let b = a + 1; b < stars.length; b++)
      assert.ok(Math.hypot(stars[a].x - stars[b].x, stars[a].y - stars[b].y) >= minGap[ring] - 1e-6,
        `ring ${ring}: ${stars[a].id} and ${stars[b].id} overlap`);
  }
});

test('no gang names are shown anywhere: list, drawing data or zoom-out', async () => {
  const w = await world();
  const snap = await loadSnapshot(w.env);
  assert.ok(snap.groups.length > 0, 'the fixture has groups');
  const html = await body(await w.page());
  for (const g of snap.groups) assert.ok(!html.includes(g.name), 'shows ' + g.name);
  assert.doesNotMatch(html, /class="galaxy-group"/);
  const d = data(html);
  assert.ok(d.slice.groups.every(g => !('name' in g)));
  assert.ok(d.batch.groups.every(g => !('name' in g)));
});
