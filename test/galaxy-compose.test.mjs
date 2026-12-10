// The upload loop: "Don't agree with this? Upload your photos!" goes to /compose?next=/galaxy and comes back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture, body } from './fixture.mjs';

const uuid = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');

async function world() {
  const fx = fixture();
  fx.c = await fx.session(2, 'cc02');
  fx.post = (fields, headers) => fx.call('/compose', fx.c, {id: uuid(fields.n || 1), body: 'A memory', ...fields}, headers);
  return fx;
}

test('compose form carries next', async () => {
  const w = await world();
  assert.match(await body(await w.call('/compose?next=%2Fgalaxy', w.c)), /<input type="hidden" name="next" value="\/galaxy">/);
  assert.match(await body(await w.call('/compose?next=%2Fgalaxy%23m3', w.c)), /<input type="hidden" name="next" value="\/galaxy#m3">/);
});

test('an unsafe next never reaches the form', async () => {
  const w = await world();
  for (const next of ['https://evil.test', '//evil.test', '/\\evil.test'])
    assert.doesNotMatch(await body(await w.call('/compose?next=' + encodeURIComponent(next), w.c)), /name="next"/);
});

test('posting with next=/galaxy#m3 redirects to /galaxy?uploaded=1#m3', async () => {
  const w = await world();
  const r = await w.post({next: '/galaxy#m3'});
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('Location'), '/galaxy?uploaded=1#m3');
});

test('a next that already has a query gets &uploaded=1', async () => {
  const w = await world();
  const r = await w.post({next: '/galaxy?x=1', n: 2});
  assert.equal(r.headers.get('Location'), '/galaxy?x=1&uploaded=1');
});

test('the JSON response url honours next', async () => {
  const w = await world();
  const r = await w.post({next: '/galaxy'}, {Accept: 'application/json'});
  assert.equal((await r.json()).url, '/galaxy?uploaded=1');
});

test('external, protocol-relative or overlong next is ignored', async () => {
  const w = await world();
  let n = 10;
  for (const next of ['https://evil.test', '//evil.test', '/' + 'a'.repeat(400)]) {
    const r = await w.post({next, n: ++n});
    assert.equal(r.headers.get('Location'), '/posts/' + uuid(n), next.slice(0, 20));
  }
});

test('without next, behaviour is unchanged', async () => {
  const w = await world();
  const r = await w.post({n: 20});
  assert.equal(r.headers.get('Location'), '/posts/' + uuid(20));
});
