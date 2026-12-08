import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,body} from './fixture.mjs';

test('the Freshly completed profiles on Home get a light photo wash when the theme switch is used',async()=>{
  const {call,session}=fixture();
  const cookie=await session(1,'dade');
  const dark=await body(await call('/',cookie));
  assert.match(dark,/data-theme="dark"/);
  const toggle=await call('/theme',cookie,{});
  assert.equal(toggle.status,303);
  assert.match(toggle.headers.get('set-cookie'),/^theme=light;/);
  const light=await body(await call('/',cookie+'; theme=light'));
  assert.match(light,/data-theme="light"/);
  assert.match(light,/class="home-classmates home-fresh"/);
  const css=await body(await call(light.match(/href="(\/styles\/site-[a-z0-9]+\.css)"/)[1]));
  assert.match(css,/:root\[data-theme=light\] \.home-fresh\{[^}]*linear-gradient\(120deg,#f4efe6fa,#f4efe6df\)[^}]*steps\.webp/);
  assert.match(css,/:root\[data-theme=light\] \.home-fresh \.section-head h2\{color:var\(--ink\)/);
  assert.match(css,/:root\[data-theme=light\] \.home-fresh \.fresh-browse button\{background:var\(--paper\)/);
  assert.match(css,/\.home-classmates\{background-image:linear-gradient\(120deg,#1c1816f2,#1c1816c2\)/);
  const toggleBack=await call('/theme',cookie+'; theme=light',{});
  assert.match(toggleBack.headers.get('set-cookie'),/^theme=dark;/);
});

test('light mode also lights the shared masthead and Home campus banner without altering the dark photo treatment',async()=>{
  const {call,session}=fixture();
  const cookie=await session(1,'ace1');
  const home=await body(await call('/',cookie+'; theme=light'));
  assert.match(home,/<html lang="en" data-theme="light"/);
  assert.match(home,/<header class="bar">/);
  assert.match(home,/<section class="campus-hero">/);
  const url=home.match(/href="(\/styles\/site-[a-z0-9]+\.css)"/)[1];
  const people=await body(await call('/people',cookie+'; theme=light'));
  assert.match(people,/<html lang="en" data-theme="light"/);
  assert.match(people,/<header class="bar">/);
  assert.ok(people.includes(url));
  const css=await body(await call(url));
  assert.match(css,/:root\[data-theme=light\] \.bar[^\n]*\.nav-more-panel[^\n]*background-color:var\(--paper\)/);
  assert.match(css,/:root\[data-theme=light\] \.alumni-home \.campus-hero\{[^}]*linear-gradient\(90deg,#f4efe6ff[^}]*arches\.webp/);
  assert.match(css,/:root\[data-theme=light\] \.alumni-home \.campus-hero\{[^}]*linear-gradient\(180deg,#f4efe6fa[^}]*arches\.webp/);
  assert.match(css,/:root\[data-theme=light\] \.alumni-home \.campus-hero \.hero-lede\{color:var\(--ink\)!important/);
  assert.match(css,/\.alumni-home \.campus-hero\{position:relative;background-image:linear-gradient\(90deg,#1c1816f0/);
});
