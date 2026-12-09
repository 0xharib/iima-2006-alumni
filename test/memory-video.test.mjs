import test from 'node:test';
import assert from 'node:assert/strict';
import {body,fixture} from './fixture.mjs';

test('inline video belongs to the original Memory and supports private byte ranges',async()=>{
  const {sqlite,call,session,env}=fixture();
  const viewer=await session(1,'baddad');
  const original=Uint8Array.of(1,2,3,4,5,6);
  const get=env.MEDIA.get;
  env.MEDIA.get=async(key,options)=>key==='section-b.mp4'
    ?{body:options?.range?original.slice(options.range.offset,options.range.offset+options.range.length):original}
    :get(key,options);
  sqlite.exec(`INSERT INTO posts(id,author,body,created,hidden) VALUES('early-days',2,'From Section B',0,0);
    INSERT INTO memory_videos VALUES('early-days','section-b.mp4',6,'The early days of Section B');`);
  const detailResponse=await call('/posts/early-days',viewer);
  assert.match(detailResponse.headers.get('content-security-policy'),/; media-src 'self';/);
  const detail=await body(detailResponse);
  assert.match(detail,/Test Classmate[\s\S]*From Section B[\s\S]*<video[^>]*controls[^>]*playsinline[^>]*src="\/media\/video\/early-days"/);
  const feedResponse=await call('/memories',viewer);
  assert.match(feedResponse.headers.get('content-security-policy'),/; media-src 'self';/);
  const feed=await body(feedResponse);
  assert.match(feed,/data-post="early-days"[\s\S]*<video[^>]*preload="none"/);
  assert.equal((await call('/media/video/early-days')).status,303);
  for(const [range,content,expected] of [['bytes=1-3','bytes 1-3/6',[2,3,4]],['bytes=-2','bytes 4-5/6',[5,6]],['bytes=4-','bytes 4-5/6',[5,6]]]){
    const r=await call('/media/video/early-days',viewer,null,{Range:range});
    assert.equal(r.status,206);
    assert.equal(r.headers.get('content-range'),content);
    assert.equal(r.headers.get('cache-control'),'private, no-store');
    assert.deepEqual([...new Uint8Array(await r.arrayBuffer())],expected);
  }
  assert.equal((await call('/media/video/early-days',viewer,null,{Range:'bytes=999-'})).status,416);
  sqlite.exec("UPDATE posts SET hidden=1 WHERE id='early-days'");
  assert.equal((await call('/media/video/early-days',viewer)).status,404);
  assert.doesNotMatch(await body(await call('/memories',viewer)),/\/media\/video\/early-days/);
});
