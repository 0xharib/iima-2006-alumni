import test from 'node:test';
import assert from 'node:assert/strict';
import {orientationRoute,reconcile,summary} from '../orientation-admin.mjs';
const refs=[{object_key:'a',media:'portrait/1',category:'profile'},{object_key:'a',media:'post/1',category:'memory'},{object_key:'b',media:'post/2',category:'memory'}];
const objects=new Map([['a',{etag:'one',size:5}],['b',{etag:'two',size:5}]]);
test('deduplicates shared images, preserves cross-scope hits, invalidates changed ETags',()=>{
 let state=reconcile(refs,objects,null,'profile');
 assert.equal(summary(state).total,1);
 state.rows[0].status='candidate';state.rows[0].angle=90;
 let next=reconcile(refs,objects,state,'all');
 assert.equal(summary(next).total,2);assert.equal(summary(next).done,1);
 assert.equal(summary(next).items[0].angle,90);
 objects.set('a',{etag:'changed',size:5});
 next=reconcile(refs,objects,state,'all');assert.equal(summary(next).done,0);
 objects.set('a',{etag:'one',size:5});
});
function fixture(){
 const store=new Map();let serial=0,calls=0,status=200;
 const put=(key,data,opts={})=>{
  const prev=store.get(key),cond=opts.onlyIf;
  if(cond?.etagMatches&&prev?.etag!==cond.etagMatches)return null;
  if(cond?.etagDoesNotMatch==='*'&&prev)return null;
  const value={etag:'v'+(++serial),raw:data};store.set(key,value);return value;
 };
 const env={DB:{prepare:()=>({all:async()=>({results:refs})})},MEDIA:{
  list:async()=>({objects:[...objects].map(([key,o])=>({key,...o})),truncated:false}),
  get:async(key,opts)=>{if(objects.has(key)){const o=objects.get(key);return {...o,body:opts?.onlyIf?.etagMatches===o.etag?true:undefined,arrayBuffer:async()=>new ArrayBuffer(5)};}
   const o=store.get(key);return o?{etag:o.etag,json:async()=>JSON.parse(o.raw)}:null;},
  put:async(...a)=>put(...a)},
  FACES:{idFromName:x=>x,get:()=>({fetch:async()=>{calls++;return Response.json({model:'scrfd-orientation-v1',status:'candidate',angle:90},{status});}})}
 };
 const call=async body=>orientationRoute(new Request('https://example.test/admin/image-orientation/api',body?{method:'POST',body:JSON.stringify(body)}:{}),env);
 return {call,store,env,calls:()=>calls,setStatus:v=>{status=v;}};
}
test('busy detector yields, resume saves results, unchanged rescan skips detector',async()=>{
 const f=fixture();
 assert.equal((await (await f.call({action:'start',scope:'all'})).json()).total,2);
 f.setStatus(429);let result=await (await f.call({action:'step'})).json();
 assert.equal(result.done,0);assert.equal(result.retry,true);
 f.setStatus(200);result=await (await f.call({action:'step'})).json();
 assert.equal(result.done,2);assert.equal(result.items.length,2);
 const calls=f.calls();await f.call({action:'start',scope:'all'});await f.call({action:'step'});assert.equal(f.calls(),calls);
 assert.equal(f.store.size,1);
});
test('concurrent batch requests only acquire one lease',async()=>{
 const f=fixture();await f.call({action:'start',scope:'all'});
 await Promise.all([f.call({action:'step'}),f.call({action:'step'})]);
 assert.equal(f.calls(),2);
});
test('admin script is valid JavaScript',async()=>{
 const r=await orientationRoute(new Request('https://example.test/admin/image-orientation.js'),{},()=>{});
 const script=await r.text();assert.doesNotThrow(()=>new Function(script));
});

test('missing endpoint reports actionable failure without losing pending images',async()=>{
 const f=fixture();await f.call({action:'start',scope:'all'});
 f.setStatus(404);const result=await (await f.call({action:'step'})).json();
 assert.equal(result.blocked,true);assert.match(result.detail,/404/);assert.equal(result.done,0);
 f.setStatus(200);assert.equal((await (await f.call({action:'step'})).json()).done,2);
});
test('single image detector failure does not stall subsequent photos',async()=>{
 const f=fixture();await f.call({action:'start',scope:'all'});
 f.setStatus(500);const result=await (await f.call({action:'step'})).json();
 assert.equal(result.done,2);assert.equal(result.counts.error,2);assert.equal(result.retry,false);
});

test('old manifest resumes without rescanning completed images',async()=>{
 const f=fixture();await f.call({action:'start',scope:'all'});
 const [key,entry]=[...f.store][0],state=JSON.parse(entry.raw);
 delete state.mode;state.rows[0].status='upright';state.rows[0].angle=0;
 f.store.set(key,{...entry,raw:JSON.stringify(state)});
 const result=await (await f.call({action:'step'})).json();
 assert.equal(result.done,2);assert.equal(f.calls(),1);
 const calls=f.calls();await f.call({action:'start',scope:'all',mode:'thorough'});
 await f.call({action:'step'});assert.equal(f.calls(),calls);
});
test('two matcher shards run concurrently, while a busy shard stays pending',async()=>{
 const f=fixture();await f.call({action:'start',scope:'all'});
 let active=0,peak=0;const paths=[];
 f.env.FACES.get=shard=>({fetch:async url=>{
  paths.push(url);active++;peak=Math.max(peak,active);
  await new Promise(r=>setTimeout(r,10));active--;
  return Response.json({model:'scrfd-orientation-v1',status:'upright',angle:0},{status:shard==='matcher-1'?429:200});
 }});
 const result=await (await f.call({action:'step'})).json();
 assert.equal(peak,2);assert.equal(result.done,1);assert.equal(result.retry,false);
 assert.ok(paths.every(p=>p.endsWith('?scan=quick')));
});
test('thorough mode passes through without invalidating unchanged results',async()=>{
 const f=fixture();await f.call({action:'start',scope:'all',mode:'thorough'});let paths=[];
 f.env.FACES.get=()=>({fetch:async url=>{paths.push(url);return Response.json({model:'scrfd-orientation-v1',status:'upright',angle:0});}});
 const result=await (await f.call({action:'step'})).json();assert.equal(result.mode,'thorough');assert.equal(result.done,2);
 assert.ok(paths.every(p=>p.endsWith('?scan=thorough')));
});
