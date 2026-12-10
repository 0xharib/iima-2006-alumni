// "Who did I hang with?": the /galaxy.js drawing script and its styles.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './fixture.mjs';
import { galaxyScript, galaxyCSS } from '../galaxy-client.mjs';
import { siteCSS } from '../views.mjs';

test('/galaxy.js is served as JavaScript and parses', async () => {
  const {call} = fixture();
  const r = await call('/galaxy.js');
  assert.equal(r.status, 200);
  assert.match(r.headers.get('Content-Type'), /javascript/);
  new Function(await r.text());
});

test('script reads only #galaxy-data and uses no eval, innerHTML or inline handlers', () => {
  assert.match(galaxyScript, /querySelector\('#galaxy-data'\)/);
  assert.doesNotMatch(galaxyScript, /\beval\(|new Function|innerHTML\s*=|outerHTML\s*=|insertAdjacentHTML|setAttribute\('on/);
});

test('script respects reduced motion and draws no ring legend', () => {
  assert.match(galaxyScript, /prefers-reduced-motion/);
  for (const name of ['Inner circle', 'Your gang', 'Their gang', 'Familiar faces', 'galaxy-legend']) assert.ok(!galaxyScript.includes(name), name);
});

test('siteCSS contains the galaxy styles', () => {
  assert.match(galaxyCSS, /\.galaxy-stage/);
  assert.ok(siteCSS.includes(galaxyCSS));
});

test('exploring: stars open that person\'s galaxy in place, and back/forward work', () => {
  assert.match(galaxyScript, /history\.pushState/);
  assert.match(galaxyScript, /addEventListener\('popstate'/);
  assert.match(galaxyScript, /data-galaxy-open/);
  assert.match(galaxyScript, /'\/galaxy\/'\+/);
});

test('the Home card and the profile strip are styled', () => {
  assert.match(galaxyCSS, /\.galaxy-home\{/);
  assert.match(galaxyCSS, /\.galaxy-strip ul\{/);
});

test('the drawing labels no gangs', () => {
  assert.doesNotMatch(galaxyScript, /galaxy-arm|galaxy-bgroup|g\.name/);
});

test('the map loads other galaxies lazily and keeps every star between galaxies', () => {
  assert.match(galaxyScript, /fetch\('\/galaxy\/'\+id\+'\.json'/);
  assert.match(galaxyScript, /function animate\(/);
});

test('the map moves like a map: drag, wheel, pinch, double-tap, zoom buttons, search', () => {
  for (const s of ["addEventListener('wheel'", "pinch", "addEventListener('dblclick'", "aria-label','Zoom in'", "Find a batchmate"]) assert.ok(galaxyScript.includes(s), s);
});

test('tapping selects; the card adds to the catch-up list without leaving the page', () => {
  assert.match(galaxyScript, /fetch\('\/meet',\{method:'POST'/);
  assert.match(galaxyScript, /Open their galaxy/);
});

test('only the latest navigation is drawn, so Back mid-load wins', () => {
  assert.match(galaxyScript, /var mine=\+\+ticket/);
  assert.match(galaxyScript, /if\(mine!==ticket\)return;/);
});

test('photos load only once a star is big enough on screen', () => {
  assert.match(galaxyScript, /p\.portrait&&!n\.img&&n\.o>\.5&&size>9/);
});

test('a tap reaches the star: the map only captures the pointer once a drag starts', () => {
  assert.doesNotMatch(galaxyScript, /pointerdown',function\(ev\)\{svg\.setPointerCapture/);
  assert.match(galaxyScript, /moved=true;svg\.classList\.add\('dragging'\);try\{svg\.setPointerCapture/);
});

test('animation progress never goes below zero (a frame can be stamped before the animation started)', () => {
  assert.doesNotMatch(galaxyScript, /var k=Math\.min\(1,\(now-t0\)\/ms\)/);
  assert.equal((galaxyScript.match(/var k=Math\.max\(0,Math\.min\(1,\(now-t0\)\/ms\)\)/g) || []).length, 2);
});

test('the breadcrumb is always You and the galaxy on screen, never a chain', () => {
  assert.match(galaxyScript, /trail=id===VIEWER\?\[VIEWER\]:\[VIEWER,id\]/);
  assert.doesNotMatch(galaxyScript, /trail\.concat/);
});

test('your galaxy is drawn as rings (5, 10, 25), not spiral arms', () => {
  assert.match(galaxyScript, /function drawRings\(/);
  assert.match(galaxyScript, /D\.galaxy/);
});
