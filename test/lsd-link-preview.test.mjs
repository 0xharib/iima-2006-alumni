import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,body} from './fixture.mjs';

test('the published LSD link unfurls distinct static metadata while signed out, without opening the private issue',async()=>{
  const {sqlite,call,session}=fixture();
  sqlite.exec(`INSERT INTO literary_articles VALUES('private-story',2,'Private title','','Essay','["PRIVATE STORY BODY"]','[]',1,1);
    INSERT INTO literary_review_articles VALUES('private-story');`);
  const redirect=await call('/lsd');
  assert.equal(redirect.status,303);
  assert.equal(redirect.headers.get('Location'),'/signin?next=%2Flsd');
  const crawler={'User-Agent':'WhatsApp'};
  const preview=async()=>body(await call(redirect.headers.get('Location'),null,null,{...crawler}));
  assert.doesNotMatch(await preview(),/og:title" content="Literary Symposium Desk"/);
  sqlite.exec("UPDATE literary_access SET audience='members' WHERE id=1");
  const html=await preview();
  assert.match(html,/og:title" content="Literary Symposium Desk"/);
  assert.match(html,/og:description" content="Stories from campus, told twenty years later\."/);
  assert.match(html,/og:url" content="https:\/\/iima-class-of-2006\.in\/lsd"/);
  assert.doesNotMatch(html,/PRIVATE STORY BODY|Private title|Test Classmate|Editors Area/);
  for(const target of ['/lsd/private-story','/lsd/review','/lsd/contribute','/people/2']){
    const redirected=await call(target);
    const generic=await body(await call(redirected.headers.get('Location'),null,null,{...crawler}));
    assert.match(generic,/og:title" content="Kal · Aaj · Aur Kal/);
    assert.doesNotMatch(generic,/og:url" content="https:\/\/iima-class-of-2006\.in\/lsd|Private title|PRIVATE STORY BODY/);
  }
  const member=await session(2,'ada2');
  const signedIn=await body(await call('/lsd',member));
  assert.match(signedIn,/og:title" content="Literary Symposium Desk"/);
  assert.match(signedIn,/Private title/);
  assert.equal((await call('/signin?next=%2Flsd',member)).headers.get('Location'),'/lsd');
});
