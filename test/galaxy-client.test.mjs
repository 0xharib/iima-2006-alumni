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

test('the card adds to the catch-up list without leaving the page', () => {
  assert.match(galaxyScript, /fetch\('\/meet',\{method:'POST'/);
});

test('the card itself opens their galaxy: its top is a button, with no separate "Open their galaxy"', () => {
  assert.doesNotMatch(galaxyScript, /Open their galaxy'/);
  assert.match(galaxyScript, /who=h\('button','gx-who'\)/);
  assert.match(galaxyScript, /See who they hung with/);
  assert.match(galaxyScript, /who\.onclick=function\(\)\{if\(selected!==null&&selected!==centre\)openGalaxy\(selected\);\};/);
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

test('a click opens that person\'s galaxy straight away and brings up your photos together', () => {
  assert.match(galaxyScript, /ev\.preventDefault\(\);ev\.stopPropagation\(\);if\(moved\)return;openGalaxy\(p\.id,true,true\);/);
  assert.match(galaxyScript, /if\(withCard&&id!==VIEWER\)showCard\(id\);/);
});

test('hovering with a mouse (or focusing with a keyboard) shows the card; touch does not hover', () => {
  assert.match(galaxyScript, /a\.addEventListener\('pointerenter',function\(ev\)\{if\(ev\.pointerType!=='mouse'\|\|!hoverReady\|\|pinned\)return;/);
  assert.match(galaxyScript, /addEventListener\('focus',function\(\)\{showCard\(p\.id\);\}\)/);
  assert.doesNotMatch(galaxyScript, /addEventListener\('dblclick',function\(ev\)\{ev\.preventDefault\(\);ev\.stopPropagation\(\);openGalaxy/);
});

test('lines run from the person at the centre to everyone in their galaxy, and bring up their photos together', () => {
  assert.match(galaxyScript, /function drawSpokes\(sp\)/);
  assert.match(galaxyScript, /'class':'gx-spoke ring-'/);
  assert.doesNotMatch(galaxyScript, /hit\.addEventListener\('pointerenter'/, 'lines bring up photos only on click');
  assert.match(galaxyScript, /hit\.addEventListener\('click',function\(ev\)\{ev\.stopPropagation\(\);if\(moved\)return;[^}]*showCard\(hinted!==null\?hinted:s\.id,true\);\}\)/);
});

test('stars gliding under a still mouse do not steal the card: hover waits for real mouse movement', () => {
  assert.match(galaxyScript, /hoverReady=false/);
  assert.match(galaxyScript, /if\(ev\.pointerType!=='mouse'\|\|!hoverReady\|\|pinned\)return;/);
});

test('hovering a line hints at the click: a small label says how many photos and to click', () => {
  assert.match(galaxyScript, /click to see them/);
  assert.match(galaxyScript, /hit\.addEventListener\('mousemove'/);
});

test('a line click opens whoever its hover hint named, and lines only respond away from the crowded centre', () => {
  assert.match(galaxyScript, /showCard\(hinted!==null\?hinted:s\.id,true\)/);
  assert.match(galaxyScript, /var f=Math\.min\(\.85,160\/Math\.max\(1,Math\.hypot\(s\.x,s\.y\)\)\)/);
});

test('a pinned card ignores passing hovers, and only the latest card fills the photo strip', () => {
  assert.match(galaxyScript, /if\(ev\.pointerType!=='mouse'\|\|!hoverReady\|\|pinned\)return;/);
  assert.match(galaxyScript, /var mineCard=\+\+cardTicket/);
  assert.match(galaxyScript, /if\(mineCard!==cardTicket\|\|!html\)return;/);
});

test('"See all" is a plain link, not a photo box', () => {
  assert.match(galaxyCSS, /\.gx-strip a\.gx-more\{[^}]*aspect-ratio:auto/);
});

test('the whole batch is drawn as bubbles and lines, not a spiral', () => {
  assert.doesNotMatch(galaxyScript, /function drawArms\(|batchShape|BSCALE/);
  assert.match(galaxyScript, /function drawBatch\(\)/);
  assert.match(galaxyScript, /'class':'gx-bedge'/);
});

test('the batch view is called the Dhoom Nebula', () => {
  assert.ok(galaxyScript.includes("'Dhoom Nebula'"));
  assert.ok(!/Whole batch|The whole batch/.test(galaxyScript));
});
