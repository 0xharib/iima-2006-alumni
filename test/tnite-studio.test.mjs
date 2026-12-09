import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,body} from './fixture.mjs';
import {readFileSync} from 'node:fs';
test('two editors share a versioned private draft and publish independently of signups',async()=>{
  const {call,sqlite,session}=fixture(),studio='/tnite/studio',preview='/tnite/preview',event='/tnite';
  sqlite.exec(readFileSync(new URL('../fixtures/tnite-preview.sql',import.meta.url),'utf8'));
  sqlite.exec("INSERT INTO tnite_editors VALUES(1),(4); UPDATE roster SET name=replace(name,' (preview)','') WHERE id>=3;");
  const [owner,organizer,ordinary]=await Promise.all([1,4,2].map(i=>session(i,'ace'+i)));
  const state=()=>sqlite.prepare('SELECT * FROM tnite_state').get();
  const write=(who,data)=>call(studio,who,{revision:String(state().revision),...data});
  for(const path of [studio,preview,event]){
    assert.equal((await call(path)).headers.get('Location'),'/signin?next='+encodeURIComponent(path));
    assert.equal((await call(path,ordinary)).status,404);
  }
  assert.equal((await call(studio,ordinary,{action:'unpublish',revision:'0'})).status,404);
  assert.doesNotMatch(await body(await call('/',ordinary)),/Enter T-NITE Wars/);
  assert.equal((await write(owner,{action:'publish',reviewed:'1'})).status,400);
  assert.equal((await write(owner,{action:'save',tab:'B',lead:'3'})).status,400);
  assert.equal((await write(owner,{action:'save',tab:'Event',hero:'unknown'})).status,400);
  for(const [i,section] of ['A','B','C','D'].entries()){
    assert.equal((await write(i%2?organizer:owner,{action:'save',tab:section,lead:String(i+3)})).status,303);
  }
  assert.equal((await write(owner,{revision:'0',action:'save',tab:'Event'})).status,409);
  const before=state().revision;
  const draft=await call(preview+'?section=D&width=mobile',organizer);assert.match(draft.headers.get('cache-control'),/no-store/);assert.match(await body(draft),/tn-mobile/);
  assert.equal((await call(preview,organizer,{action:'save'})).status,405);assert.equal(state().revision,before);
  assert.equal((await write(organizer,{action:'save',tab:'Event',rules:'Sample',signup:'on'})).status,303);
  assert.equal((await write(organizer,{action:'publish',reviewed:'1'})).status,400);
  assert.equal((await write(organizer,{action:'save',tab:'Event',rules:'Families welcome',signup:'on',homeBanner:'on'})).status,303);
  assert.equal((await write(organizer,{action:'publish',reviewed:'yes'})).status,303);
  const published=state().revision;
  assert.match(await body(await call(event,ordinary)),/Families welcome/);assert.match(await body(await call('/',ordinary)),/Enter T-NITE Wars/);
  assert.equal((await write(owner,{action:'save',tab:'Event',rules:'Later copy'})).status,303);
  assert.doesNotMatch(await body(await call(event,ordinary)),/Later copy/);
  assert.match(await body(await call('/',ordinary)),/Enter T-NITE Wars/);
  assert.equal((await write(owner,{action:'publish',reviewed:'yes'})).status,303);
  assert.doesNotMatch(await body(await call('/',ordinary)),/Enter T-NITE Wars/);
  assert.match(await body(await call(event,ordinary)),/Later copy/);
  assert.equal((await write(organizer,{action:'restore',reviewed:'yes',source:String(published)})).status,303);
  assert.match(await body(await call(event,ordinary)),/Families welcome/);
  assert.equal((await write(owner,{action:'unpublish'})).status,303);
  assert.equal((await call(event,ordinary)).status,404);assert.equal((await call(preview,organizer)).status,200);
  assert.equal(sqlite.prepare('select count(*) n from reunion_acts').get().n,2);
});

test('Studio sign-in return, protected photo eligibility, and same-origin edits',async()=>{
  const {call,sqlite,env}=fixture();
  const path='/tnite/studio',token='daba';
  sqlite.exec('INSERT INTO tnite_editors VALUES(1)');
  const digest=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))).toString('hex');
  sqlite.prepare('INSERT INTO login_links VALUES(?,?,?,?)').run(digest,1,Date.now()+60000,path);
  const signed=await call('/verify',null,{token});
  assert.equal(signed.headers.get('Location'),path);
  const cookie=signed.headers.get('set-cookie').split(';')[0];
  assert.equal((await call(path,cookie)).status,200);
  const worker=(await import('../worker.mjs')).default;
  const denied=await worker.fetch(new Request('https://test.example'+path,{method:'POST',headers:{Cookie:cookie,Origin:'https://elsewhere.example'},body:new URLSearchParams({revision:'0',action:'save',tab:'Event'})}),env);
  assert.equal(denied.status,403);
  const post='2dc153af-f608-4cbb-9bce-6d79facd5aeb';
  sqlite.prepare('INSERT INTO posts(id,author,body,created) VALUES(?,1,?,1)').run(post,'Class archive');
  sqlite.prepare('INSERT INTO memory_albums VALUES(?,?,?,?)').run(post,'T-NITE archive','eligible','["eligible"]');
  sqlite.prepare('INSERT INTO uploads(id,owner,object_key,type,digest,caption,post,created) VALUES(?,1,?,?,?,?,?,1)').run('eligible','class.jpg','image/jpeg','digest','On stage',post);
  let saved=await call(path,cookie,{revision:'0',action:'save',tab:'Event',hero:'eligible'});
  assert.equal(saved.status,303);
  assert.match(await body(await call('/tnite/preview',cookie)),/src="\/media\/post\/eligible\?w=768"/);
  sqlite.prepare('UPDATE posts SET hidden=1 WHERE id=?').run(post);
  assert.doesNotMatch(await body(await call('/tnite/preview',cookie)),/src="\/media\/post\/eligible/);
  saved=await call(path,cookie,{revision:'1',action:'save',tab:'Event',hero:'eligible'});
  assert.equal(saved.status,400);
});

test('Studio keeps commentary when adding a co-lead, and accepts fresh copy on replacement',async()=>{
  const {call,sqlite,session}=fixture();
  sqlite.exec("INSERT INTO tnite_editors VALUES(1); INSERT OR REPLACE INTO roster_sections(member,section) VALUES(1,'A'),(2,'A');");
  const organizer=await session(1,'face1');
  const state=()=>sqlite.prepare('SELECT revision,draft,live FROM tnite_state').get();
  const write=async(fields)=>{
    const result=await call('/tnite/studio',organizer,{revision:String(state().revision),action:'save',tab:'A',...fields});
    assert.equal(result.status,303);
    assert.equal(state().live,null);
    return JSON.parse(state().draft).teams.A.banter;
  };
  assert.equal(await write({lead:'1',banter:'An original joke'}),'An original joke');
  assert.equal(await write({lead:'1',colead:'2',banter:'An original joke'}),'An original joke');
  assert.equal(await write({lead:'2',banter:'A new joke'}),'A new joke');
});
