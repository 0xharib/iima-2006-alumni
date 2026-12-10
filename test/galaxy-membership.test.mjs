// "Who did I hang with?": who is in which photo must mean exactly what "Photos of you" means.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './fixture.mjs';
import { photosOfYou } from '../faces.mjs';
import { photoMembership, galaxyPeople, albumTitles } from '../galaxy.mjs';

function world() {
  const fx = fixture(); const {sqlite, objects} = fx;
  sqlite.exec(`INSERT INTO roster VALUES(3,'Third Person','D3','TP'),(4,'Fourth Person','D4','FP'),
    (5,'Fifth Person','D5','FiP'),(6,'Sixth Person','D6','SP')`);
  fx.post = (post, {author = 1, hidden = 0, origin = null} = {}) =>
    sqlite.prepare('INSERT OR IGNORE INTO posts(id,author,body,created,hidden,origin) VALUES(?,?,?,?,?,?)').run(post, author, 'x', 1, hidden, origin);
  fx.photo = (post, id, opts) => {
    fx.post(post, opts);
    objects.set('social/' + id, new Uint8Array([1]));
    sqlite.prepare('INSERT INTO uploads VALUES(?,?,?,?,?,?,?,?)').run(id, 1, 'social/' + id, 'image/jpeg', 'h' + id, '', post, 1);
    return 'post/' + id;
  };
  fx.tag = (post, media, member, origin = 'manual') =>
    sqlite.prepare("INSERT INTO photo_tags(post,media,kind,target,origin) VALUES(?,?,'person',?,?)").run(post, media, String(member), origin);
  fx.about = (post, member) => sqlite.prepare("INSERT INTO memory_about VALUES(?,'person',?)").run(post, String(member));
  return fx;
}

function build(w) {
  const {sqlite} = w;
  const a = w.photo('p1', 'u1a'), b = w.photo('p1', 'u1b');
  w.tag('p1', a, 2); w.tag('p1', a, 3); w.tag('p1', b, 4, 'auto');
  w.photo('p2', 'u2'); w.about('p2', 5);
  w.photo('p3', 'u3a'); w.photo('p3', 'u3b'); w.about('p3', 6);                 // album: memory tag does not count
  w.photo('p4', 'u4'); sqlite.exec("INSERT INTO tags VALUES('p4',3,'pending')"); // pending: does not count
  w.photo('p4b', 'u4b'); sqlite.exec("INSERT INTO tags VALUES('p4b',6,'accepted')");
  const r = w.photo('p5', 'u5'); w.about('p5', 2);
  sqlite.prepare("INSERT INTO face_matches(media,member,post,face,score,state,created) VALUES(?,2,'p5',NULL,0,'removed',1)").run(r);
  const h = w.photo('p6', 'u6', {hidden: 1}); w.tag('p6', h, 3);
  const g = w.photo('p7', 'u7a'); w.photo('p7', 'u7b'); w.tag('p7', g, 4);
  sqlite.exec("INSERT INTO removed_album_photos VALUES('u7a',1)");
  w.post('p8', {origin: 'sub8'}); sqlite.exec("INSERT INTO photos VALUES('sub8','k8.jpg','then','x')"); w.about('p8', 3);
  w.photo('p9', 'u9', {author: 2}); sqlite.exec("UPDATE posts SET subject=4 WHERE id='p9'");
  w.photo('p10', 'u10'); w.about('p10', 5); sqlite.exec("INSERT INTO muted_subjects VALUES('p10')");
}

test('membership matches Photos of you for every member', async () => {
  const w = world(); build(w);
  const m = await photoMembership(w.env.DB);
  const of = id => m.filter(x => x.member === id).map(x => x.media);
  // The fixture's exclusions really are exercised:
  assert.deepEqual(of(6), ['post/u4b']);                          // album memory tag ignored, accepted tag counted
  assert.deepEqual(of(3), ['legacy/p8/1', 'post/u1a']);           // pending tag and hidden post ignored
  assert.deepEqual(of(2), ['post/u1a']);                          // "Not me" on p5 respected
  assert.deepEqual(of(4), ['post/u1b', 'post/u9']);               // removed album photo ignored; subject counted
  assert.deepEqual(of(5), ['post/u2']);                           // muted subject ignored
  for (const id of [1, 2, 3, 4, 5, 6]) {
    const mine = m.filter(x => x.member === id).map(x => x.media).sort();
    const theirs = [...new Set((await photosOfYou(w.env.DB, id)).map(x => x.media))].sort();
    assert.deepEqual(mine, theirs, 'member ' + id);
  }
});

test('membership rows are distinct and sorted by media, member', async () => {
  const w = world(); build(w);
  const a = w.photo('p11', 'u11'); w.about('p11', 2); w.tag('p11', a, 2);    // photo tag and memory tag on one photo
  const m = await photoMembership(w.env.DB);
  assert.equal(m.filter(x => x.media === a && x.member === 2).length, 1);
  const keys = m.map(x => x.media + '|' + String(x.member).padStart(6, '0'));
  assert.deepEqual(keys, [...keys].sort());
  assert.ok(m.every(x => typeof x.member === 'number'));
});

test('suspended members are not people and not in membership', async () => {
  const w = world(); build(w);
  w.sqlite.exec("INSERT INTO members(id,role,invited,suspended) VALUES(5,'member',1,1)");
  assert.ok(!(await galaxyPeople(w.env.DB)).some(p => p.id === 5));
  assert.ok(!(await photoMembership(w.env.DB)).some(x => x.member === 5));
});

test('people are the roster in id order, including those who never signed up', async () => {
  const w = world();
  const people = await galaxyPeople(w.env.DB);
  assert.deepEqual(people.map(p => p.id), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(Object.keys(people[2]).sort(), ['dorm', 'id', 'memorial', 'name', 'nickname']);
});

test('Sachin is a person with memorial true', async () => {
  const w = world();
  w.sqlite.exec("INSERT INTO roster VALUES(7,'Sachin Kumar Suman','D7','SKS')");
  const people = await galaxyPeople(w.env.DB);
  assert.equal(people.find(p => p.id === 7).memorial, true);
  assert.equal(people.find(p => p.id === 2).memorial, false);
});

test('album titles map each photo to its album', async () => {
  const w = world(); build(w);
  w.sqlite.exec(`INSERT INTO memory_albums VALUES('p1','Placecom','post/u1a','[]')`);
  const titles = await albumTitles(w.env.DB);
  assert.equal(titles.get('post/u1a'), 'Placecom');
  assert.equal(titles.get('post/u1b'), 'Placecom');
  assert.equal(titles.has('post/u2'), false);
});
