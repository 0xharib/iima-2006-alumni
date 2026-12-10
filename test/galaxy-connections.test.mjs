// "Who did I hang with?" from the rest of the site: navigation, Home, Photos of you and your own profile.
import test from 'node:test';
import assert from 'node:assert/strict';
import { body } from './fixture.mjs';
import { galaxyWorld } from './galaxy-world.mjs';
import { refreshGalaxy } from '../galaxy.mjs';

async function world(mode = 'on') {
  const w = galaxyWorld(); w.env.GALAXY = mode; w.env.FACE_TAGGING = 'on';
  w.shot(2, 3); w.shot(2, 3); w.shot(2, 4); w.shot(2, 5); w.shot(1, 2, 3);
  await refreshGalaxy({...w.env, GALAXY: 'on'}, {force: true});
  w.c1 = await w.session(1, 'dd01'); w.c2 = await w.session(2, 'dd02');
  return w;
}
const navLink = /href="\/galaxy"[^>]*>Who did I hang with\?<\/a>/;

test('nav link appears only when the galaxy is visible to the viewer', async () => {
  for (const [mode, cookie, shown] of [['off', 'c2', false], ['admin', 'c2', false], ['admin', 'c1', true], ['on', 'c2', true]]) {
    const w = await world(mode);
    const html = await body(await w.call('/memories', w[cookie]));
    assert.equal(navLink.test(html), shown, `${mode} / ${cookie}`);
  }
});

test('Home card names the inner circle and links to the galaxy', async () => {
  const w = await world();
  const home = await body(await w.call('/', w.c2));
  assert.match(home, /class="galaxy-home"/);
  assert.match(home, /Your inner circle: Third, Fourth and Fifth\./);
  assert.match(home, /href="\/galaxy"[^>]*>See your galaxy/);
});

test('Home card is absent for a thin galaxy', async () => {
  const w = await world();
  assert.doesNotMatch(await body(await w.call('/', w.c1)), /class="galaxy-home"/);
});

test('Photos of you links to the galaxy', async () => {
  const w = await world();
  assert.match(await body(await w.call('/photos-of-you', w.c2)), /href="\/galaxy"[^>]*>Who were you always photographed with\?/);
});

test('own profile shows Hung out most with; another member\'s profile does not', async () => {
  const w = await world();
  const own = await body(await w.call('/people/2', w.c2));
  assert.match(own, /class="[^"]*galaxy-strip"[\s\S]*Hung out most with[\s\S]*href="\/galaxy#m3"/);
  assert.doesNotMatch(await body(await w.call('/people/2', w.c1)), /galaxy-strip/);
  assert.doesNotMatch(await body(await w.call('/people/3', w.c2)), /galaxy-strip/);
});

test('nothing appears with GALAXY=off', async () => {
  const w = await world('off');
  for (const path of ['/', '/photos-of-you', '/people/2']) {
    const html = await body(await w.call(path, w.c2));
    assert.doesNotMatch(html, /href="\/galaxy/, path);
  }
});

test('the hamburger menu has the galaxy link too', async () => {
  const w = await world();
  const html = await body(await w.call('/memories', w.c2));
  const burger = html.split('<details class="mobile-menu">')[1].split('</details>')[0];
  assert.match(burger, navLink);
});
