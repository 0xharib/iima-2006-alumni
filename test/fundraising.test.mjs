import assert from 'node:assert/strict';
import test from 'node:test';
import {fixture,body} from './fixture.mjs';

async function setup(){
  const f=fixture();
  f.env.ACCESS_MODE='batch';
  f.sqlite.exec(`INSERT INTO roster VALUES (44,'Arun Devanathan','D1',''),(240,'Sujay Shah','D2',''),(251,'Syeda Tahseen Quadri','D3','');
    INSERT INTO members(id,role) VALUES(44,'admin'),(240,'member'),(251,'admin');
    INSERT INTO reminder_contacts VALUES(44,'owner@example.test'),(240,'committee@example.test');
  `);
  const [owner,sujay,tahseen,otherAdmin,ordinary]=await Promise.all([44,240,251,1,2].map(n=>f.session(n,'a123'+n)));
  return {...f,owner,sujay,tahseen,otherAdmin,ordinary};
}
const values=(overrides={})=>({cause:'iima',amount:'5000',recognition:'anonymous',preference:'scholarship',revision:'',action:'save',...overrides});
const location=r=>r.headers.get('Location');
const revision=(db,member=44,cause='iima')=>db.prepare('SELECT revision FROM fundraising_pledges WHERE member=? AND cause=?').get(member,cause)?.revision;

test('fundraising page and all mutations are limited to the three named members; only Tahseen and Sujay see the ledger',async()=>{
  const {call,owner,sujay,tahseen,ordinary,otherAdmin,sqlite}=await setup();
  assert.equal(location(await call('/fundraising')),'/signin?next=%2Ffundraising');
  assert.equal((await call('/fundraising',owner)).headers.get('Cache-Control'),'private, no-store');
  for(const cookie of [ordinary,otherAdmin]){
    for(const url of ['/fundraising','/fundraising/admin','/fundraising/pledge','/fundraising/missing']){
      assert.equal((await call(url,cookie)).status,404);
      assert.equal((await call(url,cookie,values())).status,404);
    }
    assert.doesNotMatch(await body(await call('/',cookie)),/href="\/fundraising"/);
  }
  for(const cookie of [owner,sujay,tahseen]){
    const page=await body(await call('/fundraising',cookie));
    assert.match(page,/Pledged, not collected/);
    assert.match(page,/₹1 crore target/);assert.match(page,/₹25 lakh target/);
    assert.match(await body(await call('/',cookie)),/class="giving-teaser" href="\/fundraising"/);
  }
  assert.equal((await call('/fundraising/admin',owner)).status,404);
  assert.equal((await call('/fundraising/admin',owner,values())).status,404);
  assert.match(await body(await call('/fundraising/admin',sujay)),/No pledges yet/);
  assert.match(await body(await call('/fundraising/admin',tahseen)),/No pledges yet/);
  assert.equal(sqlite.prepare('SELECT count(*) AS total FROM fundraising_pledges').get().total,0);
});
test('signed-in members can pledge both causes, edit and withdraw; amounts sum per cause and identities do not appear on the pledge page',async()=>{
  const {call,owner,sujay,sqlite}=await setup();
  assert.match(location(await call('/fundraising/pledge',owner,values())),/result=saved/);
  const run=await call('/fundraising/pledge',owner,values({cause:'sharanya',amount:'2000',preference:'',recognition:'credit'}));
  assert.match(location(run),/result=saved/);
  assert.match(await body(await call(location(run),owner)),/Pledge saved/);
  assert.match(location(await call('/fundraising/pledge',sujay,values({amount:'16000'}))),/result=saved/);
  assert.match(location(await call('/fundraising/pledge',owner,values({amount:'9999'}))),/result=stale/);
  const peerView=await body(await call('/fundraising',sujay));
  assert.match(peerView,/₹21,000/);assert.match(peerView,/₹2,000/);
  assert.doesNotMatch(peerView,/Arun Devanathan|owner@example.test|value="5000"/);
  const first=revision(sqlite);
  assert.match(location(await call('/fundraising/pledge',owner,values({revision:first,amount:'8000',recognition:'credit'}))),/result=saved/);
  assert.match(location(await call('/fundraising/pledge',owner,values({revision:first,action:'withdraw'}))),/result=stale/);
  assert.match(location(await call('/fundraising/pledge',owner,values({revision:revision(sqlite),action:'withdraw'}))),/result=withdrawn/);
  const remaining=await body(await call('/fundraising',owner));
  assert.match(remaining,/₹16,000/);assert.match(remaining,/Your pledge: ₹2,000/);
  assert.doesNotMatch(remaining,/Your pledge: ₹8,000/);
});
test('committee can see recognition and mark follow-up; changing pledge terms reopens it but changing recognition alone does not',async()=>{
  const {call,owner,sujay,tahseen,sqlite}=await setup();
  await call('/fundraising/pledge',owner,values());
  assert.match(await body(await call('/fundraising/admin',sujay)),/Arun Devanathan[\s\S]*owner@example\.test[\s\S]*Anonymous to classmates[\s\S]*Needs follow-up/);
  const action=(cookie,action='contacted')=>call('/fundraising/admin',cookie,{action,cause:'iima',member:'44',revision:revision(sqlite)});
  assert.match(location(await action(sujay)),/result=saved/);
  assert.equal(sqlite.prepare('SELECT contacted_by FROM fundraising_pledges').get().contacted_by,240);
  await call('/fundraising/pledge',owner,values({revision:revision(sqlite),recognition:'credit'}));
  assert.match(await body(await call('/fundraising/admin',tahseen)),/May be credited[\s\S]*Contacted/);
  await call('/fundraising/pledge',owner,values({revision:revision(sqlite),recognition:'credit',amount:'5500'}));
  assert.equal(sqlite.prepare('SELECT contacted_by FROM fundraising_pledges').get().contacted_by,null);
  assert.match(await body(await call('/fundraising/admin',tahseen)),/Needs follow-up/);
  await action(tahseen);await action(sujay,'reopen');
  assert.equal(sqlite.prepare('SELECT contacted_at FROM fundraising_pledges').get().contacted_at,null);
});
test('invalid or cross-origin pledges cannot enter production data',async()=>{
  const {call,owner,env,sqlite}=await setup();
  for(const change of [{amount:'0'},{amount:'1.2'},{amount:'1e6'},{amount:'100000001'},{recognition:'hidden'},{cause:'sharanya'},{preference:'<script>'}]){
    assert.match(location(await call('/fundraising/pledge',owner,values(change))),/result=invalid/);
  }
  const {default:worker}=await import('../worker.mjs');
  const req=new Request('https://test.example/fundraising/pledge',{method:'POST',headers:{Cookie:owner,Origin:'https://different.example'},body:new URLSearchParams(values())});
  assert.equal((await worker.fetch(req,env)).status,403);
  assert.equal(sqlite.prepare('SELECT count(*) AS total FROM fundraising_pledges').get().total,0);
});
