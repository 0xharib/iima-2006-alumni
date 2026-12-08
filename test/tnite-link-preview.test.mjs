import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,body} from './fixture.mjs';

test('the T-NITE Wars share card uses fixed teaser copy, without opening the restricted pilot',async()=>{
  const {sqlite,call,session}=fixture();
  sqlite.exec('INSERT INTO tnite_editors VALUES(1); INSERT INTO tnite_reviewers VALUES(1)');
  sqlite.prepare('UPDATE tnite_state SET draft=?,revision=revision+1,actor=1,changed=1,action=\'save\' WHERE id=1')
    .run(JSON.stringify({teams:{A:{cry:'A private section detail'}}}));
  const response=await call('/tnite');
  assert.equal(response.status,303);
  assert.equal(response.headers.get('Location'),'/signin?next=%2Ftnite');
  const html=await body(await call(response.headers.get('Location'),null,null,{'User-Agent':'WhatsApp'}));
  assert.match(html,/og:title" content="T-NITE Wars"/);
  assert.match(html,/og:description" content="Four sections\. One stage\. Twenty years later, the rivalry is back\."/);
  assert.match(html,/og:url" content="https:\/\/iima-class-of-2006\.in\/tnite"/);
  assert.doesNotMatch(html,/A private section detail|Pre-volunteer someone/);
  for(const path of ['/tnite/studio','/tnite/preview','/tnite/volunteers']){
    const routed=await call(path);
    assert.doesNotMatch(await body(await call(routed.headers.get('Location'))),/og:title" content="T-NITE Wars"/);
  }
  const member=await session(2,'bbbb2');
  assert.equal((await call('/tnite',member)).status,404);
  const admin=await session(1,'aaaa1');
  const signedIn=await body(await call('/tnite',admin));
  assert.match(signedIn,/og:title" content="T-NITE Wars"/);
  assert.match(signedIn,/A private section detail/);
  assert.equal(sqlite.prepare('SELECT live FROM tnite_state').get().live,null);
});
