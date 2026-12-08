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
