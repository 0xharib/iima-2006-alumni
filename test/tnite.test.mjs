import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fixture,body} from './fixture.mjs';

function setup(){
  const w=fixture();
  w.sqlite.exec("INSERT INTO reunion_tracker(member,status,spouse,children) VALUES (2,'attending',1,2)");
  w.sqlite.exec(readFileSync(new URL('../fixtures/tnite-preview.sql',import.meta.url),'utf8'));
  w.sqlite.exec('INSERT INTO tnite_editors VALUES(1)');
  const teams=Object.fromEntries(['A','B','C','D'].map((s,i)=>[s,{lead:String(3+i),cry:'Join us',acts:i===0?'Alumni choir':''}]));
  const live=JSON.stringify({teams,signup:true});
  w.sqlite.prepare("UPDATE tnite_state SET live=?,action='publish',changed=0,revision=1,actor=1").run(live);
  return {...w,live};
}
const row=(page,board,section,count)=>assert.match(page,new RegExp('data-board="'+board+'" data-section="'+section+'" data-total="'+count+'"'));
const sign='/tnite/volunteer',roster='/tnite/volunteers';

test('volunteer households count people, not acts, and can edit or withdraw',async()=>{
  const {sqlite,session,call,live}=setup();
  const [owner,lead,other,admin]=await Promise.all([2,3,4,1].map(i=>session(i,'aaa'+i)));
  const first=await body(await call('/tnite',owner));
  assert.match(first,/Count me in/);
  assert.match(first,/Alumni choir/);
  assert.doesNotMatch(first,/act proposals?|Looking for another dancer/);
  row(first,'attendance','A',5); row(first,'attendance','B',3);
  row(first,'volunteers','A',0);row(first,'volunteers','B',0);
  assert.match(await body(await call('/reunion',owner)),/href="\/tnite#tn-volunteer">Volunteer for T-NITE/);
  const idea={action:'save',self:'1',spouse:'1',kids:'2',note:'Bring a keyboard <no names>',section:'B'};
  assert.equal((await call(sign,admin,idea)).status,403);
  assert.equal((await call(sign,lead,{action:'save',spouse:'1',kids:'1'})).status,400);
  assert.equal((await call(sign,owner,{...idea,kids:'3'})).status,400);
  assert.equal((await call(sign,owner,{action:'save',kids:'0'})).status,400);
  for(let i=0;i<2;i++){
    const saved=await call(sign,owner,idea);
    assert.equal(saved.status,303);assert.equal(saved.headers.get('location'),'/tnite?volunteer=saved#tn-volunteer');
  }
  const shown=await body(await call('/tnite?volunteer=saved',owner));
  row(shown,'volunteers','A',4); row(shown,'volunteers','B',0);
  assert.match(shown,/You’re on the board for Section A/);
  assert.match(shown,/Bring a keyboard &lt;no names&gt;/);
  assert.doesNotMatch(await body(await call('/tnite',other)),/Bring a keyboard/);
  assert.match(await body(await call(roster,lead)),/Bring a keyboard &lt;no names&gt;/);
  assert.doesNotMatch(await body(await call(roster,other)),/Bring a keyboard/);
  assert.match(await body(await call(roster,admin)),/Bring a keyboard/);
  assert.equal((await call(roster,owner)).status,404);
  const edited=await call(sign,owner,{action:'save',kids:'1'});
  assert.equal(edited.status,303);row(await body(await call('/tnite',lead)),'volunteers','A',1);
  sqlite.exec("UPDATE reunion_tracker SET children=0 WHERE member=2");
  row(await body(await call('/tnite',lead)),'volunteers','A',0);
  sqlite.prepare('UPDATE tnite_state SET live=?,revision=revision+1').run(JSON.stringify({...JSON.parse(live),signup:false}));
  assert.equal((await call(sign,owner,idea)).status,403);
  assert.equal((await call(sign,owner,{action:'clear'})).status,303);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM tnite_volunteers').get().n,0);
  sqlite.exec('UPDATE tnite_state SET live=NULL,revision=revision+1');
  assert.equal((await call(sign,owner,idea)).status,404);
  assert.equal((await call('/tnite',owner)).status,404);
});

test('private interactive preview updates just the selected section, without saving participants',async()=>{
  const {sqlite,session,call}=setup();
  sqlite.exec('UPDATE tnite_state SET live=NULL,revision=revision+1');
  const [admin,attendee]=await Promise.all([1,2].map(i=>session(i,'bbbb'+i)));
  const preview='/tnite/preview?section=D&width=mobile&try=1&self=1&spouse=1&kids=2&action=save';
  const render=await body(await call(preview,admin));
  row(render,'volunteers','D',4);row(render,'volunteers','A',0);
  assert.match(render,/no sign-up was saved/);
  assert.match(render,/tn-mobile/);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM tnite_volunteers').get().n,0);
  assert.equal((await call(preview,attendee)).status,404);
  const declined=await body(await call(preview+'&audience=nonattendee',admin));
  row(declined,'volunteers','D',0);assert.doesNotMatch(declined,/Try sign-up/);
  row(await body(await call(preview.replace('action=save','action=clear'),admin)),'volunteers','D',0);
});
