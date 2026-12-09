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
const values=(overrides={})=>({cause:'iima',amount:'5000',recognition:'anonymous',revision:'',action:'save',...overrides});
const location=r=>r.headers.get('Location');
const revision=(db,member=44,cause='iima')=>db.prepare('SELECT revision FROM fundraising_pledges WHERE member=? AND cause=?').get(member,cause)?.revision;

test('fundraising is listed for signed-in classmates; only the three named admins can see or modify the ledger',async()=>{
  const {call,owner,sujay,tahseen,ordinary,otherAdmin,sqlite}=await setup();
  assert.equal(location(await call('/fundraising')),'/signin?next=%2Ffundraising');
  assert.doesNotMatch(await body(await call('/')),/class="giving-teaser"|href="\/fundraising"/);
  assert.equal((await call('/fundraising',owner)).headers.get('Cache-Control'),'private, no-store');
  for(const cookie of [ordinary,otherAdmin]){
    for(const url of ['/fundraising/admin','/fundraising/admin/pledges.xlsx','/fundraising/missing']){
      assert.equal((await call(url,cookie)).status,404);
      assert.equal((await call(url,cookie,values())).status,404);
    }
    assert.doesNotMatch(await body(await call('/fundraising',cookie)),/id="fundraising-admin"|Download Excel/);
    assert.equal((await call('/fundraising/pledge',cookie)).status,404);

  }
  for(const cookie of [owner,sujay,tahseen,ordinary,otherAdmin]){
    const page=await body(await call('/fundraising',cookie));
    assert.doesNotMatch(page,/Pledged, not collected|No payment is taken here|Both options count toward the group total/);
    assert.match(page,/<h3>Make a pledge for IIM Ahmedabad<\/h3>/);
    assert.match(page,/<h3>Make a pledge for Sharanya Earth Foundation<\/h3>/);
    assert.match(page,/<span class="giving-amount"><strong>₹0<\/strong> <small>pledged<\/small><\/span><small class="giving-target">₹1 crore target<\/small>/);
    assert.match(page,/Sujay and Tahseen will use these details to follow up/);
    assert.doesNotMatch(page,/Arun, Tahseen and Sujay/);
    assert.match(page,/₹1 crore target/);assert.match(page,/₹25 lakh target/);
    const home=await body(await call('/',cookie));
    assert.match(home,/class="giving-teaser" href="\/fundraising"/);
    assert.match(home,/Let’s give back together/);
    assert.doesNotMatch(home,/Two causes|Batch-wide initiative/);
    assert.match(page,/A pledge of any size is welcome/);
    for(const path of ['/','/people','/reunion']){
      const html=await body(await call(path,cookie));
      const desktop=html.split('<div class="desktop-menu">')[1]?.split('<details class="nav-more">')[0];
      const mobile=html.split('aria-label="Mobile navigation">')[1]?.split('</nav>')[0]?.split('<details class="nav-more">')[1];
      assert.match(desktop,/href="\/fundraising">Giving Back<\/a>/);
      assert.match(mobile,/href="\/fundraising">Giving Back<\/a>/);
    }
  }
  assert.match(await body(await call('/fundraising/admin',owner)),/Download Excel/);
  assert.equal((await call('/fundraising/admin',owner,values())).status,400);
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
  assert.doesNotMatch(peerView.split('id="fundraising-admin"')[0],/Arun Devanathan|owner@example.test|value="5000"/);
  const first=revision(sqlite);
  assert.match(location(await call('/fundraising/pledge',owner,values({revision:first,amount:'8000',recognition:'credit'}))),/result=saved/);
  assert.match(location(await call('/fundraising/pledge',owner,values({revision:first,action:'withdraw'}))),/result=stale/);
  assert.match(location(await call('/fundraising/pledge',owner,values({revision:revision(sqlite),action:'withdraw'}))),/result=withdrawn/);
  const remaining=await body(await call('/fundraising',owner));
  assert.match(remaining,/₹16,000/);assert.match(remaining,/Your pledge for Sharanya Earth Foundation: ₹2,000/);
  assert.doesNotMatch(remaining,/Your pledge for IIM Ahmedabad: ₹8,000/);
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
  for(const change of [{amount:'0'},{amount:'1.2'},{amount:'1e6'},{amount:'100000001'},{recognition:'hidden'}]){
    assert.match(location(await call('/fundraising/pledge',owner,values(change))),/result=invalid/);
  }
  assert.equal((await call("/fundraising/pledge",owner,values({cause:"unknown"}))).status,400);
  const {default:worker}=await import('../worker.mjs');
  const req=new Request('https://test.example/fundraising/pledge',{method:'POST',headers:{Cookie:owner,Origin:'https://different.example'},body:new URLSearchParams(values())});
  assert.equal((await worker.fetch(req,env)).status,403);
  assert.equal(sqlite.prepare('SELECT count(*) AS total FROM fundraising_pledges').get().total,0);
});

test('header shows pledge progress by cause; IIMA explains the Endowment Fund without asking for a preference',async()=>{
  const {call,owner,sujay,tahseen,sqlite}=await setup();
  const first=await call('/fundraising',owner);
  assert.doesNotMatch(first.headers.get('Content-Security-Policy'),/sharanyaearth\.org/);
  const html=await body(first);
  assert.match(html,/<header class="giving-hero">(?:(?!<\/header>)[\s\S])*class="giving-meters"(?:(?!<\/header>)[\s\S])*₹1 crore target(?:(?!<\/header>)[\s\S])*₹25 lakh target/);
  assert.match(html,/collective commitment of ₹100 crore/);
  assert.match(html,/The Class of 2001 set up a scholarship fund/);
  assert.match(html,/₹1\.4 crore in the first phase/);
  assert.match(html,/donation-campaigns\/pgp-2001\//);
  const sources=[...html.matchAll(/<a class="giving-source"[^>]*>/g)].map(m=>m[0]);
  assert.equal(sources.length,4);
  assert.ok(sources.every(link=>link.includes('target="_blank"')&&link.includes('rel="noopener noreferrer"')));
  assert.doesNotMatch(html,/>Scholarship<|>Research<|areas-of-support-scholarships-and-awards|areas-of-support-research-chairs/);
  assert.doesNotMatch(html,/name="preference"|IIMA preference|Individual amounts aren’t displayed/);
  assert.doesNotMatch(html,/Seminar hall|Classroom infrastructure|before asking anyone to pay/);
  assert.equal((html.match(/0 donors/g)||[]).length,2);
  assert.match(html,/src="\/fundraising\/photos\/animal-sanctuary-v1\.webp"/);
  assert.match(html,/<legend>Recognition<\/legend><div class="giving-choice-options">/);
  assert.match(html,/sharanyaearth\.org\/jimmy-joy\//);
  assert.doesNotMatch((await call('/',owner)).headers.get('Content-Security-Policy'),/sharanyaearth\.org/);
  assert.match(location(await call('/fundraising/pledge',owner,values({preference:'research'}))),/result=saved/);
  assert.equal(sqlite.prepare('SELECT preference FROM fundraising_pledges').get().preference,'');
  sqlite.exec("UPDATE fundraising_pledges SET preference='research'");
  await call('/fundraising/pledge',owner,values({amount:'6000',revision:revision(sqlite)}));
  assert.equal(sqlite.prepare('SELECT preference FROM fundraising_pledges').get().preference,'research');
  await call('/fundraising/pledge',sujay,values());
  await call('/fundraising/pledge',owner,values({cause:'sharanya',amount:'1000',preference:''}));
  const page=await body(await call('/fundraising',tahseen));
  assert.match(page,/href="#iima"[^]*?₹11,000[^]*?2 donors/);
  assert.match(page,/href="#sharanya"[^]*?₹1,000[^]*?1 donor</);
  assert.doesNotMatch(await body(await call('/fundraising/admin',sujay)),/Anonymous to classmates · Research/);
});
test('research migration preserves legacy preferences, amount, recognition and follow-up',async()=>{
  const {readFileSync}=await import('node:fs');
  const {sqlite}=fixture({skip:['0040_fundraising_research.sql']});
  sqlite.exec("INSERT INTO fundraising_pledges VALUES(1,'iima',5000,'credit','classroom',123,'original-revision',456,2)");
  const before=sqlite.prepare('SELECT * FROM fundraising_pledges').get();
  sqlite.exec(readFileSync(new URL('../migrations/0040_fundraising_research.sql',import.meta.url),'utf8'));
  assert.deepEqual(sqlite.prepare('SELECT * FROM fundraising_pledges').get(),before);
  sqlite.exec("UPDATE fundraising_pledges SET preference='research'");
  assert.equal(sqlite.prepare('SELECT preference FROM fundraising_pledges').get().preference,'research');
});

test('both same-origin Sharanya photos decode as WebP and inherit the fundraising access gate',async()=>{
  const {call,owner,sujay,ordinary,otherAdmin}=await setup();
  for(const file of ['animal-sanctuary-v1.webp','jimmy-joy-v1.webp']){
    const path='/fundraising/photos/'+file;
    assert.equal((await call(path)).status,303);
    assert.equal((await call(path,ordinary)).status,200);
    assert.equal((await call(path,otherAdmin)).status,200);
    assert.equal((await call(path,sujay)).status,200);
    const r=await call(path,owner);
    assert.equal(r.status,200);
    assert.equal(r.headers.get('Content-Type'),'image/webp');
    assert.equal(r.headers.get('Cache-Control'),'private, no-store');
    const bytes=Buffer.from(await r.arrayBuffer());
    assert.equal(bytes.subarray(0,4).toString(),'RIFF');
    assert.equal(bytes.subarray(8,12).toString(),'WEBP');
    assert.ok(bytes.length>1000);
  }
  assert.equal((await call('/fundraising/photos/unknown-v1.webp',owner)).status,404);
});

test('inline admin panel and Excel report contain pledges only, for the three named admins',async()=>{
  const {call,owner,sujay,tahseen,ordinary,otherAdmin,sqlite}=await setup();
  const url='/fundraising/admin/pledges.xlsx';
  assert.equal((await call(url)).status,303);
  for(const cookie of [ordinary,otherAdmin]){
    assert.equal((await call(url,cookie)).status,404);
    assert.equal((await call('/fundraising/admin',cookie)).status,404);
    assert.doesNotMatch(await body(await call('/',cookie)),/Download Excel/);
  }
  await call('/fundraising/pledge',owner,values({amount:'78654',preference:'research'}));
  await call('/fundraising/pledge',sujay,values({cause:'sharanya',amount:'34567',preference:'',recognition:'credit'}));
  for(const cookie of [owner,sujay,tahseen]){
    const html=await body(await call('/fundraising',cookie));
    const admin=html.slice(html.indexOf('id="fundraising-admin"'));
    assert.match(admin,/Download Excel[\s\S]*Arun Devanathan[\s\S]*₹78,654[\s\S]*Sujay Shah[\s\S]*₹34,567/);
    const r=await call(url,cookie);
    assert.equal(r.status,200);
    assert.match(r.headers.get('Content-Type'),/spreadsheetml\.sheet/);
    assert.equal(r.headers.get('Content-Disposition'),'attachment; filename="section-dhoom-pledges.xlsx"');
    assert.equal(r.headers.get('Cache-Control'),'private, no-store');
    const bytes=Buffer.from(await r.arrayBuffer());
    const file=bytes.toString('utf8');
    assert.equal(bytes.readUInt32LE(0),0x04034b50);
    assert.match(file,/sheet name="Pledges"/);
    assert.match(file,/Arun Devanathan/);
    assert.match(file,/<c r="C[2-9]"><v>78654<\/v>/);
    assert.match(file,/Sharanya Earth Foundation/);
    assert.doesNotMatch(file,/IIMA preference/);
    assert.doesNotMatch(file,/owner@example\.test|committee@example\.test/);
  }
  const rev=revision(sqlite);
  assert.equal(location(await call('/fundraising/admin',owner,{cause:'iima',member:'44',revision:rev,action:'contacted',return:'page'})),'/fundraising?followup=saved#fundraising-admin');
  assert.match(await body(await call('/fundraising?followup=saved',owner)),/Follow-up status updated/);
  await call('/fundraising/pledge',owner,values({revision:revision(sqlite),action:'withdraw'}));
  const saved=await call(url,tahseen);
  assert.doesNotMatch(Buffer.from(await saved.arrayBuffer()).toString('utf8'),/Arun Devanathan|78654/);
});

test('an ordinary classmate can save and withdraw their own pledge without seeing another donor',async()=>{
  const {call,sqlite,owner,ordinary}=await setup();
  assert.match(location(await call('/fundraising/pledge',owner,values({amount:'11223'}))),/result=saved/);
  assert.match(location(await call('/fundraising/pledge',ordinary,values({amount:'2200'}))),/result=saved/);
  const page=await body(await call('/fundraising',ordinary));
  assert.match(page,/Your pledge for IIM Ahmedabad: ₹2,200/);
  assert.match(page,/₹13,423/);
  assert.doesNotMatch(page,/Arun Devanathan|owner@example.test|₹11,223|value="11223"|Download Excel/);
  assert.match(location(await call('/fundraising/pledge',ordinary,values({action:'withdraw',revision:revision(sqlite,2)}))),/result=withdrawn/);
  assert.equal(sqlite.prepare('SELECT member FROM fundraising_pledges').get().member,44);
});

test('new pledges default to name credit, and saved anonymous choices stay selected',async()=>{
  const {call,ordinary}=await setup();
  const selected=(html,cause)=>html.match(new RegExp('id="pledge-'+cause+'"[\\s\\S]*?<input type="radio" name="recognition" value="(anonymous|credit)" checked>'))?.[1];
  const opening=await body(await call('/fundraising',ordinary));
  assert.equal(selected(opening,'iima'),'credit');
  assert.equal(selected(opening,'sharanya'),'credit');
  assert.match(location(await call('/fundraising/pledge',ordinary,values({recognition:'anonymous'}))),/result=saved/);
  const saved=await body(await call('/fundraising',ordinary));
  assert.equal(selected(saved,'iima'),'anonymous');
  assert.equal(selected(saved,'sharanya'),'credit');
});
