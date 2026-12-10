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

test('zoom-out dots are links, so keyboards can open a galaxy from there', () => {
  assert.match(galaxyScript, /el\('a',\{href:urlFor\(p\.id\),'class':'galaxy-bdot-link'/);
});

test('Back pressed during a hop is not lost', () => {
  assert.match(galaxyScript, /pending=/);
  assert.match(galaxyScript, /if\(pending!==null\)/);
});

test('a hop that lands after Back was pressed is dropped, not pushed onto history', () => {
  const landing = galaxyScript.slice(galaxyScript.indexOf("Promise.all([fetch(url"));
  assert.ok(landing.indexOf('if(pending!==null){busy=false;afterHop();return;}') >= 0);
  assert.ok(landing.indexOf('if(pending!==null){busy=false;afterHop();return;}') < landing.indexOf('history.pushState'));
});

test('the drawing labels no gangs', () => {
  assert.doesNotMatch(galaxyScript, /galaxy-arm|galaxy-bgroup|g\.name/);
});
