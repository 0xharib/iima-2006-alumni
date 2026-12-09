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
  assert.match(first,/href="#tn-volunteer">Sign up<\/a>/);
  assert.match(first,/Spouses and kids, the mic is yours too/);
  assert.match(first,/Sign up yourself, your spouse, your kids, or any combination/);
  assert.match(first,/A tune, dance or magic trick/);
  assert.ok(first.indexOf('id="tn-rules"') < first.indexOf('id="tn-volunteer"'));
  assert.ok(first.indexOf('id="tn-volunteer"') < first.indexOf('id="tn-standings"'));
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

test('organizer pilot advertises on their homepage only, finds eligible archive albums and shows portrait/co-lead',async()=>{
  const {sqlite,session,call}=setup();
  sqlite.exec("UPDATE tnite_state SET live=NULL,revision=revision+1; INSERT INTO tnite_editors VALUES(2),(3),(4); INSERT INTO tnite_reviewers VALUES(2),(3),(4);");
  sqlite.prepare('INSERT INTO reunion_logistics(member,details,updated) VALUES(2,?,1)').run(JSON.stringify({spouse:'1',children:'2',spouseName:'Taylor Example',kids:[{name:'Riley Example'},{name:'Sam Example'}]}));
  const draft={teams:{A:{lead:'3',colead:'2'}},hero:'newTnite'};
  sqlite.prepare("UPDATE tnite_state SET draft=?,revision=revision+1,action='save'").run(JSON.stringify(draft));
  sqlite.prepare("INSERT INTO profile_fields(member,field,value) VALUES(3,'portraitObject','existing.jpg')").run();
  const posts=[
    ['archive-new','TNite as Tucchas','newTnite',0],
    ['archive-old','T-Nite 2005','oldTnite',0],
    ['archive-hidden','T-Nite hidden','noTnite',1],
    ['archive-other','Sports Day','otherPhoto',0]
  ];
  for(const [id,title,photo,hidden] of posts){
    sqlite.prepare('INSERT INTO posts(id,author,body,created,hidden) VALUES(?,1,?,1,?)').run(id,title,hidden);
    sqlite.prepare('INSERT INTO memory_albums VALUES(?,?,?,?)').run(id,title,photo,JSON.stringify([photo]));
    sqlite.prepare("INSERT INTO uploads(id,owner,object_key,type,digest,caption,post,created) VALUES(?,1,?,'image/jpeg',?,?,?,1)").run(photo,photo+'.jpg',photo,title,id);
  }
  const [guest,ordinaryAdmin,...reviewers]=await Promise.all([5,1,2,3,4].map(i=>session(i,'cccc'+i)));
  for(const cookie of reviewers){
    const home=await call('/',cookie);
    assert.match(home.headers.get('cache-control'),/private.*no-store/);
    const homepage=await body(home);
    assert.ok(homepage.indexOf('campus-hero')<homepage.indexOf('tn-studio-teaser'));
    assert.ok(homepage.indexOf('tn-studio-teaser')<homepage.indexOf('home-classmates'));
    assert.match(homepage,/Enter T-NITE Wars/);
    assert.doesNotMatch(homepage,/private preview|organizers only/i);
    const event=await call('/tnite',cookie),html=await body(event);
    assert.equal(event.status,200);assert.doesNotMatch(html,/private preview|private test|organizers only|Try sign-up/i);
    assert.match(html,/\/media\/portrait\/3\?w=256/);assert.match(html,/Co-lead/);
    assert.match(html,/\/media\/post\/newTnite\?w=768/);assert.match(html,/\/media\/post\/oldTnite\?w=480/);
    assert.doesNotMatch(html,/noTnite|otherPhoto/);
    assert.match(html,/action="\/tnite\/volunteer#tn-volunteer" method="post"/);assert.match(html,/Save our signup/);
    const nav=html.match(/<nav class="tn-actions"[^>]*>(.*?)<\/nav>/)?.[1];
    assert.equal((nav?.match(/class="tn-hero-btn/g)||[]).length,3);
    if(cookie===reviewers[0]){
      for(const name of ['Taylor','Riley','Sam'])assert.match(html,new RegExp('>'+name+'</label>'));
      assert.doesNotMatch(html,/Taylor Example|Riley Example|Sam Example/);
    }else assert.doesNotMatch(html,/Taylor|Riley/);

  }
  for(const cookie of [guest,ordinaryAdmin]){
    assert.doesNotMatch(await body(await call('/',cookie)),/Enter the private preview|T-NITE WARS/);
    for(const path of ['/tnite','/tnite/preview','/tnite/studio','/tnite/volunteers'])assert.equal((await call(path,cookie)).status,404);
  }
  assert.equal((await call('/tnite')).headers.get('location'),'/signin?next=%2Ftnite');
  const demo=await body(await call('/tnite?try=1&section=B&self=1&spouse=1&kids=2&action=save',reviewers[0]));
  row(demo,'volunteers','A',0);row(demo,'volunteers','B',0);
  assert.doesNotMatch(demo,/Your signup is saved/);
  const posted=await call('/tnite/volunteer',reviewers[0],{action:'save',section:'B',self:'1',spouse:'1',kid:'0',idea_self:'A song',idea_spouse:'Costumes',idea_kid0:'A dance',note:'Keep the first rehearsal short'});
  assert.equal(posted.status,303);
  const after=posted.headers.get('location');
  assert.equal(after,'/tnite?volunteer=saved#tn-volunteer');
  const saved=await body(await call(after,reviewers[0]));
  row(saved,'volunteers','A',3);row(saved,'volunteers','B',0);
  assert.match(saved,/You’re on the board for Section A/);
  const revisit=await body(await call('/tnite',reviewers[0]));
  assert.match(revisit,/<h4>Your signup is saved<\/h4>[\s\S]*A song[\s\S]*Costumes[\s\S]*A dance[\s\S]*Keep the first rehearsal short[\s\S]*<summary>Edit signup<\/summary>/);
  const leaderView=await body(await call('/tnite',reviewers[1]));
  const leadersPanel=leaderView.slice(leaderView.indexOf('id="tn-organizer"'));
  assert.match(leadersPanel,/\/people\/2[\s\S]*A song[\s\S]*Keep the first rehearsal short[\s\S]*Costumes[\s\S]*A dance/);
  assert.doesNotMatch(leaderView.slice(0,leaderView.indexOf('id="tn-organizer"')),/Keep the first rehearsal short/);
  assert.equal((await call('/tnite/volunteer',guest,{action:'save',section:'B',self:'1'})).status,404);
  assert.equal((await call('/tnite/volunteer',ordinaryAdmin,{action:'save',self:'1'})).status,404);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM tnite_volunteers').get().n,1);
  assert.equal((await call('/tnite/volunteer',reviewers[0],{action:'save',self:'1',note:'Updated rehearsal note'})).status,303);
  const updated=await body(await call('/tnite',reviewers[0]));
  row(updated,'volunteers','A',1);assert.match(updated,/Updated rehearsal note/);assert.doesNotMatch(updated,/Keep the first rehearsal short/);
  assert.equal((await call('/tnite/volunteer',reviewers[0],{action:'clear'})).status,303);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM tnite_volunteers').get().n,0);
  assert.doesNotMatch(await body(await call('/tnite',reviewers[0])),/Your signup is saved|Updated rehearsal note/);
  assert.equal((await call('/tnite/studio',reviewers[0],{revision:'3',action:'publish',reviewed:'1'})).status,403);
  assert.equal(sqlite.prepare('SELECT live FROM tnite_state').get().live,null);
});

test('organizer entries require permission, deduplicate live signups and preserve individual talent notes',async()=>{
  const {sqlite,session,call}=setup();
  const [reviewer,attendee,lead,nonSectionLead]=await Promise.all([1,2,3,4].map(i=>session(i,'deed'+i)));
  const url='/tnite/organizer';
  const data={action:'save',member:'2',idea:'Talk about the library'};
  const a=await body(await call('/tnite',attendee));
  assert.doesNotMatch(a,/Organizer tools/);
  assert.match(a,/id="tn-pick-kid1" type="checkbox" name="kid" value="1"/);
  assert.match(a,/name="idea_kid1"/);
  assert.equal((await call(url,attendee,data)).status,404);
  assert.equal((await call(url,lead,data)).status,303);
  assert.equal((await call(url,nonSectionLead,data)).status,404);
  assert.equal((await call(url,reviewer,{...data,member:'1'})).status,400);
  for(let i=0;i<2;i++)assert.equal((await call(url,reviewer,data)).status,303);
  row(await body(await call('/tnite',attendee)),'volunteers','A',1);
  assert.doesNotMatch(await body(await call('/tnite',attendee)),/Talk about the library/);
  assert.equal((await call(url,reviewer,{...data,member:'3',idea:'Emcee'})).status,303);
  row(await body(await call('/tnite',attendee)),'volunteers','A',2);
  const req=new URLSearchParams({action:'save',self:'1',spouse:'1',idea_self:'Guitar',idea_spouse:'Percussion',idea_kid0:'This unselected field must be ignored',idea_kid1:'Sing <loud>'});
  req.append('kid','1');
  assert.equal((await call(sign,attendee,req)).status,303);
  row(await body(await call('/tnite',attendee)),'volunteers','A',4);
  const r=await body(await call(roster,lead));
  assert.match(r,/Guitar/);assert.match(r,/Percussion/);assert.match(r,/Sing &lt;loud&gt;/);
  assert.match(r,/Talk about the library/);assert.match(r,/Emcee/);
  assert.doesNotMatch(r,/unselected field/);
  assert.doesNotMatch(await body(await call(roster,nonSectionLead)),/Sing|Talk about the library/);
  const saved=await body(await call('/tnite',attendee));
  assert.match(saved,/tn-pick-kid1" type="checkbox" name="kid" value="1" checked/);
  assert.doesNotMatch(saved,/tn-pick-kid0" type="checkbox" name="kid" value="0" checked/);
  assert.equal((await call(url,reviewer,{action:'remove',member:'2'})).status,303);
  row(await body(await call('/tnite',attendee)),'volunteers','A',4);
  assert.equal((await call(sign,attendee,{action:'clear'})).status,303);
  row(await body(await call('/tnite',attendee)),'volunteers','A',1);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM tnite_organizer_lineup').get().n,1);
});

test('leaderboard banter reacts to the latest ordering and does not invent a winner in a tie',async()=>{
  const {leaderboardBanter}=await import('../tnite.mjs');
  const build=(...all)=>all.map((alumni,i)=>({section:'ABCD'[i],volunteers:{alumni,spouses:0,kids:0}}));
  assert.match(leaderboardBanter(build(1,8,3,2),'volunteers'),/Section B is running a landslide.*Section A/);
  assert.match(leaderboardBanter(build(9,8,3,2),'volunteers'),/Section A has first dibs.*Section D/);
  assert.match(leaderboardBanter(build(5,5,5,5),'volunteers'),/one tie/);
});

test('section leader controls are organizer-only, revision-safe, section-bound and draft-only',async()=>{
  const {sqlite,session,call}=setup();
  sqlite.exec("INSERT INTO tnite_reviewers VALUES(1); UPDATE tnite_state SET live=NULL,revision=revision+1,action='unpublish';");
  const draft={teams:{A:{lead:'3',banter:'Only about the old leader',cry:'Bring the noise'},B:{lead:'4'}},rules:'Stay friendly'};
  sqlite.prepare("UPDATE tnite_state SET draft=?,revision=revision+1,action='save'").run(JSON.stringify(draft));
  const [organizer,attendee]=await Promise.all([1,2].map(n=>session(n,'face'+n)));
  const get=()=>sqlite.prepare('SELECT revision,draft,live FROM tnite_state').get();
  const write=(who,body)=>call('/tnite/organizer/leaders',who,{revision:String(get().revision),...body});
  const home=await body(await call('/tnite',organizer));
  assert.match(home,/Find an attendee/);
  assert.match(home,/Search by name or nickname/);
  assert.match(home,/Section leaders/);
  assert.doesNotMatch(home,/select name="member"/);
  assert.match(home,/src="\/tnite\/organizer-search.js\?v=2"/);
  const script=await call('/tnite/organizer-search.js?v=2');
  assert.equal(script.status,200);assert.match(script.headers.get('content-type'),/javascript/);
  assert.equal((await write(attendee,{action:'add',member:'2',section:'A'})).status,404);
  assert.equal((await write(organizer,{action:'add',member:'4',section:'A'})).status,400);
  assert.equal((await write(organizer,{action:'add',member:'3',section:'A'})).status,400);
  const added=await write(organizer,{action:'add',member:'2',section:'A'});
  assert.equal(added.status,303);
  let state=get(),d=JSON.parse(state.draft);
  assert.deepEqual(d.teams.A,{lead:'3',colead:'2',banter:'Only about the old leader',cry:'Bring the noise'});assert.equal(d.rules,'Stay friendly');
  assert.equal(state.live,null);
  assert.match(await body(await call('/tnite',organizer)),/Only about the old leader/);
  assert.equal((await write(organizer,{action:'remove',member:'3',section:'A',revision:'3'})).status,409);
  assert.equal((await write(organizer,{action:'remove',member:'3',section:'A'})).status,303);
  state=get();d=JSON.parse(state.draft);assert.equal(d.teams.A.lead,'2');assert.equal(d.teams.A.colead,'');
  const rendered=await body(await call('/tnite?leaders=A',organizer));
  assert.match(rendered,/Section A leaders updated/);
  assert.match(rendered,/The rest of us call it a noise complaint/);
  assert.doesNotMatch(rendered,/Only about the old leader/);
  assert.match(rendered,/Find a Section A classmate/);
  assert.equal((await write(organizer,{action:'remove',member:'2',section:'A'})).status,303);
  assert.equal(JSON.parse(get().draft).teams.A.lead,'');
  assert.equal((await call('/tnite/studio',organizer,{revision:String(get().revision),action:'publish',reviewed:'1'})).status,403);
});

test('organizer search matches partial names, nicknames and accents',async()=>{
  const {searchMatches,organizerSearchJS}=await import('../tnite-search.mjs');
  assert.equal(searchMatches('Étienne Rao · Section A · Lefty','et ra'),true);
  assert.equal(searchMatches('Étienne Rao · Section A · Lefty','left'),true);
  assert.equal(searchMatches('Étienne Rao · Section A · Lefty','rao section b'),false);
  assert.doesNotThrow(()=>new Function(organizerSearchJS));
});

test('outside support is separate from in-person participation, counts once and stops counting at RSVP yes',async()=>{
  const {sqlite,session,call}=setup();
  sqlite.exec("UPDATE roster_sections SET section='A' WHERE member=1");
  const [supporter,attendee]=await Promise.all([1,2].map(i=>session(i,'cafe'+i)));
  const route='/tnite/support';
  const first=await body(await call('/tnite',supporter));
  assert.match(first,/Supporting my Govt from Outside/);
  assert.ok(first.indexOf('id="tn-rules"')<first.indexOf('id="tn-volunteer"'));
  assert.match(first,/Know Your Leaders/);
  assert.equal((await call(route,attendee,{support:'add'})).status,403);
  for(let i=0;i<2;i++)assert.equal((await call(route,supporter,{support:'add'})).status,303);
  const shown=await body(await call('/tnite?support=saved',supporter));
  row(shown,'volunteers','A',1);row(shown,'attendance','A',5);
  assert.match(shown,/data-race="outside" data-section="A" data-count="1" data-rank="1"[\s\S]*?<small>1\/1<\/small><strong>100%/);
  assert.match(shown,/data-race="alumni" data-section="A" data-count="0"[\s\S]*?<small>0\/2<\/small><strong>0%/);
  assert.match(shown,/has your moral support/);
  assert.equal(sqlite.prepare('SELECT count(*) n FROM tnite_outside_support').get().n,1);
  assert.equal((await call(route,supporter,{support:'remove'})).status,303);
  row(await body(await call('/tnite',supporter)),'volunteers','A',0);
  assert.equal((await call(route,supporter,{support:'add'})).status,303);
  sqlite.exec("INSERT INTO reunion_tracker(member,status) VALUES(1,'attending')");
  row(await body(await call('/tnite',supporter)),'volunteers','A',0);
  assert.doesNotMatch(await body(await call('/tnite',supporter)),/Supporting my Govt from Outside/);
  assert.equal((await call(route,supporter,{support:'add'})).status,403);
});

test('outside support trial respects private preview and does not create a production signup',async()=>{
  const {sqlite,session,call}=setup();
  sqlite.exec("UPDATE tnite_state SET live=NULL,revision=revision+1,action='unpublish'; INSERT INTO tnite_reviewers VALUES(1);");
  const [organizer,other]=await Promise.all([1,2].map(i=>session(i,'acdc'+i)));
  assert.equal((await call('/tnite/support',other,{support:'add'})).status,404);
  const saved=await call('/tnite/support',organizer,{support:'add'});
  assert.equal(saved.status,303);
  const page=await body(await call(saved.headers.get('location'),organizer));
  row(page,'volunteers','D',1);
  assert.match(page,/Withdraw my support/);
  row(await body(await call('/tnite',organizer)),'volunteers','D',0);
  const example=await body(await call('/tnite/preview?section=B&audience=nonattendee&support=add',organizer));
  assert.match(example,/Nothing was saved/);
  assert.equal(sqlite.prepare('SELECT count(*) n FROM tnite_outside_support').get().n,0);
});

test('organizers can save roles per household member; merged signups union overlapping and disjoint children',async()=>{
  const {sqlite,session,call}=setup();
  const [organizer,alum,sectionLead,otherLead]=await Promise.all([1,2,3,4].map(i=>session(i,'faaa'+i)));
  const path='/tnite/organizer';
  const manual={action:'save',member:'2',household:'1',spouse:'1',kid:'0',idea_spouse:'Play tabla',idea_kid0:'Lead the warm-up'};
  assert.equal((await call(path,alum,manual)).status,404);
  assert.equal((await call(path,organizer,{...manual,kid:'2'})).status,400);
  for(let i=0;i<2;i++)assert.equal((await call(path,organizer,manual)).status,303);
  const stored=JSON.parse(sqlite.prepare('SELECT people FROM tnite_organizer_lineup WHERE member=2').get().people);
  assert.deepEqual(stored,{spouse:'Play tabla',kid0:'Lead the warm-up'});
  const organizerPage=await body(await call('/tnite',organizer));
  const table=organizerPage.match(/<table [^>]+aria-label="Organizer signups">([\s\S]*?)<\/table>/)?.[1];
  assert.ok(table,'organizer entries use an accessible table');
  assert.match(table,/<tbody><tr>[\s\S]*<strong>Spouse<\/strong> · Play tabla[\s\S]*<strong>Child 1<\/strong> · Lead the warm-up[\s\S]*name="action" value="remove"[\s\S]*<\/tr><\/tbody>/);
  assert.equal((table.match(/value="remove"/g)||[]).length,1);
  const sectionPage=await body(await call('/tnite',sectionLead));
  assert.match(sectionPage,/aria-label="Organizer signups"/);

  let html=await body(await call('/tnite',alum));
  row(html,'volunteers','A',2);
  assert.doesNotMatch(html,/Play tabla|Lead the warm-up/);
  assert.match(html,/data-race="spouses" data-section="A" data-count="1"/);
  assert.match(html,/data-race="kids" data-section="A" data-count="1"/);
  assert.equal((await call('/tnite/volunteer',alum,{action:'save',self:'1',spouse:'1',kid:'1',idea_kid1:'Dance'})).status,303);
  html=await body(await call('/tnite',alum));
  row(html,'volunteers','A',4);
  assert.match(html,/data-race="spouses" data-section="A" data-count="1"/);
  assert.match(html,/data-race="kids" data-section="A" data-count="2"/);
  const allowed=await body(await call('/tnite/volunteers',sectionLead));
  assert.match(allowed,/Play tabla/);assert.match(allowed,/Lead the warm-up/);assert.match(allowed,/Dance/);
  assert.doesNotMatch(await body(await call('/tnite/volunteers',otherLead)),/Play tabla|Lead the warm-up/);
  assert.equal((await call(path,organizer,{action:'remove',member:'2'})).status,303);
  row(await body(await call('/tnite',alum)),'volunteers','A',3);
});

test('the four category races rank independently by exact participation fraction',async()=>{
  const {rankRace}=await import('../tnite.mjs');
  const sample=[
    {section:'A',attendance:{alumni:28,spouses:9,kids:9},outsideEligible:40,volunteers:{alumni:2,spouses:8,kids:1,outside:3}},
    {section:'B',attendance:{alumni:19,spouses:8,kids:5},outsideEligible:20,volunteers:{alumni:1,spouses:1,kids:3,outside:1}},
    {section:'C',attendance:{alumni:14,spouses:7,kids:0},outsideEligible:30,volunteers:{alumni:1,spouses:0,kids:0,outside:27}},
    {section:'D',attendance:{alumni:19,spouses:6,kids:7},outsideEligible:52,volunteers:{alumni:2,spouses:0,kids:0,outside:0}}
  ];
  assert.deepEqual(['alumni','spouses','kids','outside'].map(k=>rankRace(sample,k)[0].section),['D','A','B','C']);
  assert.equal(rankRace(sample,'alumni').find(r=>r.section==='A').rank,rankRace(sample,'alumni').find(r=>r.section==='C').rank);
  assert.equal(rankRace(sample,'kids').at(-1).section,'C');
});

test('Jaipur Roll Call stacks the attendee mix on a shared scale without changing rank',async()=>{
  const {session,call}=setup();
  const voter=await session(2,'aaaa2');
  const page=await body(await call('/tnite',voter));
  const alpha=page.match(/<li data-board="attendance" data-section="A" data-total="5">[\s\S]*?<\/li>/)?.[0];
  assert.ok(alpha);
  assert.match(alpha,/aria-label="2 alumni, 1 spouse, 2 kids"/);
  assert.match(alpha,/tn-segment-alumni" style="width:40.000%".*tn-segment-spouses" style="width:20.000%".*tn-segment-kids" style="width:40.000%"/);
  assert.match(page,/class="tn-attendance-legend" aria-label="Attendee mix"/);
  assert.equal((page.match(/class="tn-track tn-attendance-track"/g)||[]).length,4);
  assert.match(page,/<li data-board="volunteers" data-section="A" data-total="0">[\s\S]*?<div class="tn-track" aria-hidden="true">/);
});

test('the Leaders area scopes roster details, clickable previews, and pre-volunteering to the active section',async()=>{
  const {sqlite,session,call,live}=setup();
  const [admin,attendee,leadA,leadB]=await Promise.all([1,2,3,4].map(i=>session(i,'caac'+i)));
  sqlite.prepare('INSERT INTO reunion_logistics(member,details,updated) VALUES(2,?,1)').run(JSON.stringify({spouse:'1',children:'2',spouseName:'Taylor Example',kids:[{name:'Riley Example'},{name:'Sam Example'}]}));
  assert.equal((await call(sign,attendee,{action:'save',self:'1',spouse:'1',idea_self:'A private duet',idea_spouse:'A private drum part'})).status,303);
  assert.equal((await call(sign,leadB,{action:'save',self:'1',idea_self:'B confidential role'})).status,303);
  sqlite.prepare("INSERT INTO profile_fields(member,field,value) VALUES(2,'portraitObject','participant.jpg')").run();
  const yours=await body(await call('/tnite',leadA));
  const privatePanel=yours.slice(yours.indexOf('id="tn-organizer"'));
  assert.match(privatePanel,/<h2 id="tn-leaders-title">Leaders/);
  assert.match(privatePanel,/\/people\/2[\s\S]*A private duet[\s\S]*A private drum part/);
  assert.doesNotMatch(yours,/B confidential role|id="tn-admins"/);
  assert.doesNotMatch(await body(await call('/tnite',leadB)),/A private duet|A private drum part/);
  const all=await body(await call('/tnite',admin));
  assert.match(all,/id="tn-leaders-title"[\s\S]*A private duet[\s\S]*B confidential role[\s\S]*<h2 id="tn-admins-title">Admins/);
  assert.match(privatePanel,/<table class="tn-roster-table" aria-label="Section A signups">/);
  assert.match(privatePanel,/<th scope="col">Name<\/th><th scope="col">Who<\/th><th scope="col">What they’re doing<\/th>/);
  assert.doesNotMatch(privatePanel,/<td>Self<\/td><td><span>Leader<\/span>/);
  assert.match(privatePanel,/<strong>Taylor<\/strong><small>with <a href="\/people\/2">Test Classmate<\/a><\/small><\/th><td>Spouse<\/td><td><span>A private drum part/);
  assert.match(privatePanel,/Section A <small>2 signups<\/small>/);
  assert.doesNotMatch(privatePanel,/Taylor Example/);
  const previewCounts=/<details class="tn-board-preview" data-tn-board-preview="volunteers" data-section="A">[\s\S]*?<\/details>/;
  const publicHTML=await body(await call('/tnite',attendee));
  assert.match(publicHTML,previewCounts);
  assert.doesNotMatch(publicHTML,/tn-roster-table\" aria-label|Taylor Example|B confidential role/);
  assert.doesNotMatch(publicHTML.match(previewCounts)[0],/Test Classmate|A private duet|A private drum part/);
  assert.match(yours.match(previewCounts)[0],/meet-faces[\s\S]*media\/portrait\/2\?w=96[\s\S]*Test Classmate/);
  assert.doesNotMatch(yours.match(previewCounts)[0],/href="\/people\/3"/);
  assert.doesNotMatch((await body(await call('/tnite',leadB))).match(previewCounts)[0],/meet-faces|Test Classmate/);
  assert.doesNotMatch(yours.match(previewCounts)[0],/A private duet|A private drum part/);

  const prevol={action:'save',member:'2',household:'1',kid:'1',idea_kid1:'A shared performance'};
  assert.equal((await call('/tnite/organizer',leadB,prevol)).status,404);
  assert.equal((await call('/tnite/organizer',leadA,{...prevol,member:'4'})).status,404);
  assert.equal((await call('/tnite/organizer',leadA,prevol)).status,303);
  assert.equal(sqlite.prepare("SELECT actor FROM tnite_organizer_lineup WHERE member=2").get().actor,3);
  assert.match(await body(await call('/tnite',leadA)),/<strong>Sam<\/strong>[\s\S]*?<td>Kid<\/td><td><span>A shared performance<\/span>/);
  assert.equal((await call('/tnite/organizer',leadB,{action:'remove',member:'2'})).status,404);
  assert.equal((await call('/tnite/organizer/leaders',leadA,{action:'add',member:'2',section:'A',revision:'1'})).status,404);
  const reassigned=JSON.parse(live);
  reassigned.teams.A.lead='2';
  sqlite.prepare("UPDATE tnite_state SET live=?,revision=revision+1 WHERE id=1").run(JSON.stringify(reassigned));
  assert.equal((await call('/tnite/organizer',leadA,{action:'remove',member:'2'})).status,404);
  assert.doesNotMatch(await body(await call('/tnite',leadA)),/A private duet|id="tn-organizer"/);
  assert.equal((await call('/tnite/organizer',attendee,{action:'remove',member:'2'})).status,303);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM tnite_volunteers WHERE member=2').get().n,1);
});

test('designated leaders do not widen the restricted T-NITE pilot',async()=>{
  const {sqlite,session,call,live}=setup();
  sqlite.exec('INSERT INTO tnite_reviewers VALUES(1)');
  sqlite.prepare('UPDATE tnite_state SET draft=?,live=NULL,revision=revision+1').run(live);
  const leader=await session(3,'dad3');
  for(const path of ['/tnite','/tnite/volunteers'])assert.equal((await call(path,leader)).status,404);
  assert.equal((await call('/tnite/organizer',leader,{action:'save',member:'2',idea:'Not permitted'})).status,404);
});

test('a captain is not signed up by their appointment, but can sign themselves up and withdraw normally',async()=>{
  const {call,sqlite,session}=setup();
  const [admin,lead]=await Promise.all([1,4].map(i=>session(i,'aaff'+i)));
  const preview=page=>page.match(/data-tn-board-preview="volunteers" data-section="B"[\s\S]*?<\/details>/)?.[0]||'';
  let html=await body(await call('/tnite',admin));
  row(html,'attendance','B',3);
  row(html,'volunteers','B',0);
  assert.doesNotMatch(preview(html),/Ravi Rhythm/);
  assert.match(html.slice(html.indexOf('id="tn-sections"')),/href="\/people\/4"[\s\S]*Ravi Rhythm/);
  assert.equal((await call(sign,lead,{action:'save',self:'1',idea_self:'Emcee'})).status,303);
  html=await body(await call('/tnite',admin));
  row(html,'volunteers','B',1);
  assert.match(preview(html),/href="\/people\/4"[\s\S]*Ravi Rhythm/);
  assert.match(await body(await call(roster,admin)),/Ravi Rhythm[\s\S]*Emcee/);
  assert.equal((await call(sign,lead,{action:'clear'})).status,303);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM tnite_volunteers WHERE member=4').get().n,0);
  const after=await body(await call('/tnite',admin));
  row(after,'volunteers','B',0);
  assert.match(after.slice(after.indexOf('id="tn-sections"')),/Ravi Rhythm/);
});
