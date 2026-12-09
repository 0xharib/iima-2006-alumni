import {boardPreview} from './tnite-board-preview.mjs';
import {escape as e,field} from './views.mjs';
import {reunionValues} from './reunion.mjs';

const sections=['A','B','C','D'];
const zero={alumni:0,spouses:0,kids:0};
const categories=[['alumni','Alumni'],['spouses','Spouses'],['kids','Kids']];
function kids(value){const n=Number(value);return Number.isInteger(n)&&n>0?Math.min(n,10):0;}
export function volunteerFamily(row) {
  const family=reunionValues(row,JSON.parse(row.details||'{}'));
  return {alumni:1,spouses:Number(String(family.spouse)==='1'),kids:kids(family.children)};
}
export function volunteerNames(row){
  const saved=JSON.parse(row?.details||'{}')||{};
  const first=value=>typeof value==='string'?value.trim().split(/\s+/)[0].slice(0,60):'';
  return {spouse:first(saved.spouseName),children:Array.isArray(saved.kids)?saved.kids.map(k=>first(k?.name)):[]};
}
export function boundedVolunteer(row,family){
  let ideas={};
  try{ideas=JSON.parse(row?.ideas||'{}')||{};}catch{}
  const available=Object.keys(ideas).filter(k=>/^kid[0-9]$/.test(k));
  const childSlots=(available.length?available.map(k=>Number(k.slice(3))):
    Array.from({length:kids(row?.kids)},(_,i)=>i)).filter(i=>i<family.kids).sort((a,b)=>a-b);
  return {alumni:Number(Number(row?.alumni)===1),spouses:Math.min(Number(Number(row?.spouse)===1),family.spouses),
    kids:childSlots.length,childSlots,ideas};
}
const attendanceTotal=s=>s.alumni+s.spouses+s.kids;
const total=s=>attendanceTotal(s)+(s.outside||0);
export const outsideEligibility=(member='r.id')=>`NOT EXISTS(SELECT 1 FROM reunion_tracker yes WHERE yes.member=${member} AND yes.status='attending')`;
export const rateLabel=(have,eligible)=>eligible?`${Math.round(have/eligible*100)}%`:'–';
export function organizerPeople(row){
  if(!row)return {};
  let people;
  try{people=JSON.parse(row.people||'{}');}catch{}
  if(people&&Object.keys(people).length)return people;
  return {self:row.idea||''};
}
export function mergeVolunteer(direct,manual,family){
  const signup=boundedVolunteer(direct,family),people=organizerPeople(manual);
  const organizer=boundedVolunteer({alumni:+Object.hasOwn(people,'self'),spouse:+Object.hasOwn(people,'spouse'),kids:0,ideas:JSON.stringify(people)},family);
  const childSlots=[...new Set([...signup.childSlots,...organizer.childSlots])].sort((a,b)=>a-b);
  return {...signup,alumni:Number(!!signup.alumni||!!organizer.alumni),spouses:Math.max(signup.spouses,organizer.spouses),kids:childSlots.length,childSlots,organizerIdeas:people};
}
export function configuredLeaders(teams,people){
  return Object.entries(teams).flatMap(([section,t])=>[t.lead,t.colead].flatMap((id,i)=>{
    if(!id||i&&id===t.lead)return [];
    const leader=people.find(p=>String(p.id)===id&&p.section===section);
    return leader?[{...leader,role:i?'Co-lead':'Section lead'}]:[];
  }));
}
export async function standings(all) {
  const [members,outside]=await Promise.all([all(`SELECT rs.section,t.member,t.spouse,t.children,l.details,
      v.alumni AS volunteered_alumni,v.spouse AS volunteered_spouse,v.kids AS volunteered_kids,v.ideas,
      o.member AS organizer,o.idea AS organizer_idea,o.people AS organizer_people
      FROM reunion_tracker t JOIN roster_sections rs ON rs.member=t.member
      LEFT JOIN reunion_logistics l ON l.member=t.member
      LEFT JOIN tnite_volunteers v ON v.member=t.member LEFT JOIN tnite_organizer_lineup o ON o.member=t.member
      WHERE t.status='attending' AND rs.section IN ('A','B','C','D')`),
    all(`SELECT rs.section,count(*) AS eligible,count(s.member) AS supporters FROM roster r JOIN roster_sections rs ON rs.member=r.id
      LEFT JOIN members m ON m.id=r.id LEFT JOIN tnite_outside_support s ON s.member=r.id
      WHERE rs.section IN ('A','B','C','D') AND coalesce(m.suspended,0)=0 AND lower(trim(r.name))<>'sachin kumar suman'
        AND ${outsideEligibility()} GROUP BY rs.section`)
  ]);
  return sections.map(section=>{
    const attendance={...zero},volunteers={...zero},volunteered=new Set();
    for(const r of members.filter(r=>r.section===section)){
      const family=volunteerFamily(r), signup=mergeVolunteer({alumni:r.volunteered_alumni,spouse:r.volunteered_spouse,kids:r.volunteered_kids,ideas:r.ideas},
        r.organizer?{idea:r.organizer_idea,people:r.organizer_people}:null,family);
      if(signup.alumni)volunteered.add(Number(r.member));
      for(const [key] of categories){attendance[key]+=family[key];volunteers[key]+=signup[key];}
    }
    const remote=outside.find(r=>r.section===section);
    volunteers.outside=Number(remote?.supporters)||0;
    return {section,attendance,volunteers,volunteered,outsideEligible:Number(remote?.eligible)||0};
  });
}
export function volunteerChoice(form,family){
  const raw=form.getAll('kid').map(String), legacy=String(form.get('kids')??'0');
  const alumni=form.has('self'),spouse=form.has('spouse');
  if((spouse&&!family.spouses)||!raw.every(i=>/^[0-9]$/.test(i))||new Set(raw).size!==raw.length||
    !/^(0|[1-9]|10)$/.test(legacy)||Number(legacy)>family.kids)return null;
  const slots=(raw.length?raw.map(Number):Array.from({length:Number(legacy)},(_,i)=>i)).sort((a,b)=>a-b);
  if(slots.some(i=>i>=family.kids))return null;
  const keys=[...(alumni?['self']:[]),...(spouse?['spouse']:[]),...slots.map(n=>'kid'+n)];
  const ideas=Object.fromEntries(keys.map(k=>[k,String(form.get('idea_'+k)??'').trim()]));
  if(Object.values(ideas).some(k=>k.length>180))return null;
  return {alumni:+alumni,spouses:+spouse,kids:slots.length,childSlots:slots,ideas};
}
const joinSections=rows=>rows.length===1?'Section '+rows[0].section:'Sections '+rows.map(x=>x.section).join(' & ');
export function leaderboardBanter(sections,key){
  const sorted=[...sections].sort((a,b)=>total(b[key])-total(a[key]));
  const high=total(sorted[0][key]),low=total(sorted.at(-1)[key]);
  const top=sorted.filter(r=>total(r[key])===high),last=sorted.filter(r=>total(r[key])===low);
  if(!high)return key==='attendance'?'An entire batch of MBAs and not one headcount. Impressive.':'The stage is empty. The WhatsApp opinions, presumably, aren’t.';
  if(high===low)return 'Four sections, one tie. Turns out we can agree on something. Horrifying.';
  if(top.length>1)return joinSections(top)+' are tied at '+high+'. '+joinSections(last)+(last.length===1?' is':' are')+' calling it a long game.';
  const next=total(sorted[1][key]),lead=high-next, tail=joinSections(last);
  if(key==='attendance')
    return joinSections(top)+' '+(lead>=8?'is treating Jaipur like a hostile takeover':'has the headcount lead')+' at '+high+'. '+tail+(last.length===1?' is':' are')+' apparently travelling light.';
  return joinSections(top)+' '+(lead>=5?'is running a landslide':'has first dibs on bragging rights')+' with '+high+' involved. '+tail+(last.length===1?' is':' are')+' still giving a masterclass in strategic silence.';
}
function archiveFrame(p,hero=false) {
  return p?`<figure class="tn-print"><a href="/posts/${e(encodeURIComponent(p.post))}" aria-label="Open ${e(p.title)}"><img ${hero?'fetchpriority="high"':'loading="lazy"'} src="/media/post/${e(encodeURIComponent(p.id))}?w=${hero?'768':'480'}" alt="${e(p.caption||p.title)}"></a><figcaption><a href="/posts/${e(encodeURIComponent(p.post))}">${e(p.title)}</a></figcaption></figure>`:'';
}
function board(sections,key,kicker,title,empty){
  const order=[...sections].sort((a,b)=>total(b[key])-total(a[key])||a.section.localeCompare(b.section));
  const max=total(order[0][key])||1, sum=order.reduce((n,s)=>n+total(s[key]),0);
  const participation=key==='volunteers';
  const supporters=participation?order.reduce((n,s)=>n+(s.volunteers.outside||0),0):0;
  const mixes=categories.map(([kind,label])=>[kind,label,order.reduce((n,s)=>n+s.attendance[kind],0)]);
  const legend=`<ul class="tn-attendance-legend" aria-label="Attendee mix">${mixes.map(([kind,label,n])=>`<li><i class="tn-segment-${kind}" aria-hidden="true"></i>${label} <b>${n}</b></li>`).join('')}</ul>`;
  return `<section class="tn-board tn-main-board"><p class="tn-label">${kicker}</p><div class="tn-board-top"><h3>${title}</h3><strong>${sum}</strong></div>
    ${participation?`<p class="tn-board-summary">${sum-supporters} in person · ${supporters} backing from outside</p>`:legend}
    <ol>${order.map(s=>{const row=s[key],count=total(row),first=order.findIndex(x=>total(x[key])===count);
      const mix=categories.map(([kind,label])=>`${row[kind]} ${row[kind]===1?{alumni:'alum',spouses:'spouse',kids:'kid'}[kind]:label.toLowerCase()}`).join(', ');
      const segments=participation?`<span class="tn-segment-alumni" style="width:${(count/max*100).toFixed(3)}%"></span>`:
        categories.filter(([kind])=>row[kind]>0).map(([kind])=>`<span class="tn-segment-${kind}" style="width:${(row[kind]/max*100).toFixed(3)}%"></span>`).join('');
      return `<li data-board="${key}" data-section="${s.section}" data-total="${count}">
      ${boardPreview({board:key,section:s.section,counts:row,alumni:s.previewAlumni,
        summary:`<span class="tn-row"><span class="tn-rank">${count?'#'+(first+1):'·'}</span><span class="tn-letter flag-${s.section}">${s.section}</span><b>Section ${s.section}</b><strong>${count}</strong></span>`})}
      <div class="tn-track${participation?'':' tn-attendance-track'}" ${participation?'aria-hidden="true"':`role="img" aria-label="${mix}" title="${mix}"`}>${segments}</div></li>`;
    }).join('')}</ol><p class="tn-board-banter">${e(leaderboardBanter(sections,key))}</p></section>`;
}
const races=[
  {key:'alumni',title:'Alumni Take the Mic',label:'01 / THE ORIGINAL CAST',empty:'The original cast is still negotiating its appearance fees.',lead:'has dibs on the mic',tail:'is apparently waiting for an encore before making an entrance.'},
  {key:'spouses',title:'Spouses Are In the Game',label:'02 / THE WILD CARDS',empty:'The spouses have wisely declined to pick a side. For now.',lead:'is letting the spouses do the heavy lifting',tail:'is still explaining twenty years of section politics over dinner.'},
  {key:'kids',title:'Baccha Party',label:'03 / THE NEXT GENERATION',empty:'The baccha party is still in rehearsals. Or at snack time.',lead:'has unleashed the next generation',tail:'may need to renegotiate the terms of snack time.'},
  {key:'outside',title:'Govt from Outside',label:'04 / MORAL SUPPORT',empty:'The outside benches are quiet. Has anyone checked WhatsApp?',lead:'has the loudest opposition benches',tail:'is still typing…'}
];
export function rankRace(sections,key){
  const rows=sections.map(s=>({section:s.section,count:s.volunteers[key]||0,eligible:(key==='outside'?s.outsideEligible:s.attendance[key])||0}));
  const compare=(a,b)=>b.count*a.eligible-a.count*b.eligible;
  return rows.sort((a,b)=>Number(!!b.eligible)-Number(!!a.eligible)||compare(a,b)||a.section.localeCompare(b.section))
    .map((row,i,order)=>({...row,rank:row.eligible&&row.count?1+order.findIndex(r=>r.eligible&&compare(row,r)===0):null}));
}
function raceJoke(rows,race){
  const active=rows.filter(r=>r.eligible);
  if(!active.some(r=>r.count))return race.empty;
  const heads=active.filter(r=>r.rank===1);
  if(heads.length===active.length)return 'Everyone’s level. Enjoy this rare moment of cross-section harmony.';
  if(heads.length>1)return joinSections(heads)+' are level. Someone blink first.';
  const tail=active.at(-1);
  return joinSections(heads)+' '+race.lead+'.'+(tail&&tail.section!==heads[0].section?' Section '+tail.section+' '+race.tail:'');
}
function raceBoard(sections,race){
  const rows=rankRace(sections,race.key),sum=rows.reduce((n,r)=>n+r.count,0);
  return `<section class="tn-board tn-race-board" id="tn-race-${race.key}"><p class="tn-label">${race.label}</p>
    <div class="tn-board-top"><h3>${race.title}</h3><strong aria-label="${sum} across all sections">${sum}</strong></div>
    <ol>${rows.map(r=>{
      const s=sections.find(x=>x.section===r.section);
      return `<li data-race="${race.key}" data-section="${r.section}" data-count="${r.count}" data-rank="${r.rank??''}">
      ${boardPreview({board:race.key,section:r.section,counts:s.volunteers,alumni:s.previewAlumni,
        summary:`<span class="tn-race-row"><span class="tn-rank">${r.rank?'#'+r.rank:'·'}</span><span class="tn-letter flag-${r.section}">${r.section}</span><b>Section ${r.section}</b><small>${r.count}/${r.eligible}</small><strong>${rateLabel(r.count,r.eligible)}</strong></span>`})}
      <div class="tn-track" aria-hidden="true"><span class="tn-segment-${race.key}" style="width:${r.eligible?(r.count/r.eligible*100).toFixed(3):0}%"></span></div></li>`;
    }).join('')}</ol>
    <p class="tn-board-banter">${e(raceJoke(rows,race))}</p></section>`;
}
function rulesNotes(config){
  const lines=String(config.rules||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const bonus=lines.length&&/^bonus points:?$/i.test(lines[0]);
  const parts=(bonus?lines.slice(1):lines).map(line=>line.replace(/^[•*–-]\s+/,''));
  const asList=text=>String(text).split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map(x=>`<p>${e(x)}</p>`).join('');
  return `<section class="tn-rulebook" id="tn-rules"><header><p class="tn-label">01 / The fine print</p><h2>Rules of engagement.</h2><p>Twenty years older. Still absolutely capable of arguing about bonus points.</p></header>
    <div class="tn-rules-grid">
    ${parts.length?`<article class="tn-rule-card"><h3>${bonus?'Bonus points':'Ground rules'}</h3><ul>${parts.map(p=>`<li>${e(p)}</li>`).join('')}</ul></article>`:''}
    <article class="tn-rule-card"><h3>Pick your role</h3><p>Perform on stage, help backstage, or back your section from outside if you can’t make Jaipur. Excellent for those who prefer heckling from a safe distance.</p><p>Outside support counts on the participation board, not as an act.</p></article>
    ${config.schedule?`<article class="tn-rule-card"><h3>Schedule</h3>${asList(config.schedule)}</article>`:''}
    ${config.showScore&&config.scoring?`<article class="tn-rule-card"><h3>Scoring</h3>${asList(config.scoring)}</article>`:''}
    </div></section>`;
}

function volunteer({own,attending,config,preview,family,selection,note,notice,previewFields,homePilot,names={},supportAllowed=false,supporting=false}){
  const simulationUI=preview&&!homePilot;
  const active=attending&&own&&(preview||config.signup), picked=total(selection)>0;
  const outside=!attending&&own&&supportAllowed&&(preview||config.signup||supporting);
  const saved=picked&&!simulationUI;
  const people=[
    ['self','Me','self','1',selection.alumni],
    ...(family.spouses?[['spouse',names.spouse||'My spouse','spouse','1',selection.spouses]]:[]),
    ...Array.from({length:family.kids},(_,i)=>['kid'+i,names.children?.[i]||(i===0?'My child':i===1?'My other child':'Another child'),'kid',i,selection.childSlots?.includes(i)])
  ];
  const summary=saved?`<div class="tn-saved-signup ${active?'':'tn-signup'}">
    <h4>Your signup is saved</h4><ul>${people.filter(p=>p[4]).map(([key,label])=>`<li><strong>${e(label)}</strong>${selection.ideas?.[key]?` <span>${e(selection.ideas[key])}</span>`:''}</li>`).join('')}</ul>
    ${note?`<p><strong>Note for your section lead</strong><br><span>${e(note)}</span></p>`:''}
  </div>`:'';
  return `<section class="tn-volunteer" id="tn-volunteer"><div><p class="tn-label">02 / The call-up</p><h3>${active?'Bring a talent to T-NITE.':outside?'Back your section.':'Get in on it.'}</h3>
  ${active?`<p>Give your spouse or kids a moment on stage. A song, a dance, a magic trick or a quick family skit is plenty. Solo, together, or with the rest of Section ${e(own)}.</p>
  <p class="tn-family-nudge"><strong>A rough idea is enough.</strong> Your section lead can help you fit it into the show. Backstage help is welcome too.</p>`
  :outside?`<p>Can’t make Jaipur? Section ${e(own)} could still use your moral support. No flight, no rehearsals.</p>`
  :`<p>${!attending?'Outside support isn’t open for this account yet.':!own?'A section must be assigned before you can sign up.':'Sign-ups aren’t open yet.'}</p>`}
  ${notice?`<p role="status" class="tn-notice">${e(notice)} <a href="#tn-standings">See the updated board ↑</a></p>`:''}</div>
  ${active?`<div class="tn-signup">${summary}${saved?'<details class="tn-edit-signup"><summary>Edit signup</summary>':''}<form action="${simulationUI?'/tnite/preview':'/tnite/volunteer'}#tn-volunteer" method="${simulationUI?'get':'post'}">
    ${simulationUI?(previewFields||'')+field('try','1'):''}
    <fieldset><legend>Who’s in?</legend><p class="tn-pick-hint">Sign up yourself, your spouse, your kids, or any combination.</p><div class="tn-picks">
    ${people.map(([k,label,fieldName,value,checked])=>`<div class="tn-vol-option">
      <input id="tn-pick-${k}" type="checkbox" name="${fieldName}" value="${value}" ${checked?'checked':''}>
      <label for="tn-pick-${k}">${e(label)}</label>${simulationUI?'':`<label class="tn-talent" for="tn-talent-${k}">Idea or talent <small>optional</small><input id="tn-talent-${k}" name="idea_${k}" maxlength="180" value="${e(selection.ideas?.[k]||'')}" placeholder="${k==='self'?'Emcee, a dorm story, backstage help…':k==='spouse'?'A song, dance or family duet…':'A tune, dance or magic trick…'}"></label>`}
    </div>`).join('')}</div></fieldset>
    ${simulationUI?'<p class="tn-form-note">Try it here without signing anyone up. Family options in this preview are examples.</p>':
    `<details class="tn-extra-note" ${note?'open':''}><summary>${note?'Edit your note for your section lead':'Add a note for your section lead'} <small>(optional)</small></summary>
    <label class="tn-note" for="tn-family-note">Anything else?<textarea id="tn-family-note" name="note" rows="2" maxlength="300" placeholder="Anything your section lead should know?">${e(note||'')}</textarea></label></details>`}
    <div class="tn-form-actions"><button class="tn-join" name="action" value="save">${simulationUI?'Try sign-up':picked?'Update our sign-up':'Save our signup'}</button>
    ${picked?`<button class="tn-remove" name="action" value="clear">${simulationUI?'Reset example':'Withdraw our sign-up'}</button>`:''}</div>
    ${simulationUI?'':'<p class="tn-form-note">Other attendees see counts only. Your section leaders and T-NITE admins can see signup details. <a href="/reunion#reunion-details">Edit your family details</a>.</p>'}
  </form>${saved?'</details>':''}</div>`:outside?`<form class="tn-signup tn-support-form" action="${simulationUI?'/tnite/preview':'/tnite/support'}#tn-volunteer" method="${simulationUI?'get':'post'}">
    ${simulationUI?previewFields:''}
    <p class="tn-label">From the outside benches</p><h3>Supporting my Govt from Outside</h3>
    <p>${supporting?`You’re backing Section ${e(own)} from outside.`:'Back your section without taking a spot on the Jaipur roster.'}</p>
    ${supporting?'<button class="tn-remove" name="support" value="remove">Withdraw my support</button>':`<button class="tn-join" name="support" value="add">${simulationUI?'Try outside support':'Count me in from outside'}</button>`}
  </form>`:summary}</section>`;
}
function namePicker(id,label,options,households=null){
  return `<fieldset class="tn-name-picker" data-tn-pick><legend>${e(label)}</legend>
    <div class="tn-name-query"><label for="tn-name-${id}">Search by name or nickname</label><input id="tn-name-${id}" type="search" maxlength="100" autocomplete="off" aria-controls="tn-results-${id}" placeholder="Start typing a name…" aria-describedby="tn-status-${id}"></div>
    <p id="tn-status-${id}" class="tn-search-status" data-tn-pick-status aria-live="polite"></p>
    <p class="tn-search-selected" data-tn-selected hidden aria-live="polite"></p>
    <div class="tn-results" id="tn-results-${id}">${options.map((p,i)=>{
      const label=p.name+' · Section '+p.section;
      const household=households?` data-tn-family="${e(JSON.stringify({spouse:p.spouses,kids:p.kids,people:organizerPeople(households.get(Number(p.id)))}))}"`:'';
      return `<label data-tn-result="${e(label+' '+(p.nickname||''))}" data-tn-label="${e(label)}"${household}><input type="radio" name="member" value="${p.id}" ${i===0?'required':''}>
      <span>${e(p.name)} <small>Section ${e(p.section)}${p.nickname&&p.nickname.trim()!==p.name.trim()?' · '+e(p.nickname):''}</small></span></label>`;
    }).join('')||'<p>No eligible classmates.</p>'}</div></fieldset>`;
}
function householdEditor(){
  const rows=[['self','Alum','self','1'],['spouse','Spouse','spouse','1'],
    ...Array.from({length:10},(_,i)=>['kid'+i,'Child '+(i+1),'kid',i])];
  return `<fieldset class="tn-organizer-household" data-tn-household><legend>Who has volunteered?</legend>
    <p data-tn-household-hint>Search for a classmate to see their household.</p><div class="tn-picks">
    ${rows.map(([slot,label,fieldName,value])=>`<div class="tn-vol-option" data-family-slot="${slot}" hidden>
      <input type="checkbox" name="${fieldName}" id="tn-org-${slot}" value="${value}" disabled>
      <label for="tn-org-${slot}">${label}</label>
      <label class="tn-talent" for="tn-org-idea-${slot}">What are they doing? <small>optional</small><input id="tn-org-idea-${slot}" name="idea_${slot}" maxlength="180" placeholder="Emcee, dance, backstage…" disabled></label>
    </div>`).join('')}</div></fieldset>`;
}
function rosterSection(section,entries,open){
  const rows=entries.flatMap(row=>{
    const slots=[
      ...(row.alumni?[['self','Self',row.name]]:[]),
      ...(row.spouses?[['spouse','Spouse',row.familyNames?.spouse]]:[]),
      ...row.childSlots.map(i=>['kid'+i,'Kid',row.familyNames?.children?.[i],i+1])
    ];
    return slots.map(([slot,kind,name,childNumber],i)=>{
      const isSelf=slot==='self';
      const member=`<a href="/people/${row.id}">${e(row.name)}</a>`;
      const relative=kind==='Kid'&&row.childSlots.length>1?'Kid '+childNumber:kind;
      const label=isSelf?member:name?`<strong>${e(name)}</strong><small>with ${member}</small>`:
        `<span>${relative} of ${member}</span>`;
      const roles=[isSelf&&row.leader?'Leader':'',row.ideas[slot],row.organizerIdeas[slot]].filter(Boolean);
      const rolesHtml=[...new Set(roles)].map(role=>`<span>${e(role)}</span>`).join('');
      const note=i===0&&row.note?`<small class="tn-roster-note">Signup note: ${e(row.note)}</small>`:'';
      return `<tr><th scope="row">${label}</th><td>${kind}</td><td>${rolesHtml||(!note?'<span class="tn-roster-empty" aria-label="No role specified">—</span>':'')}${note}</td></tr>`;
    });
  });
  return `<details class="tn-leader-settings-card" ${open?'open':''}><summary>Section ${e(section)} <small>${rows.length} ${rows.length===1?'signup':'signups'}</small></summary>
    ${rows.length?`<table class="tn-roster-table" aria-label="Section ${e(section)} signups"><thead><tr><th scope="col">Name</th><th scope="col">Who</th><th scope="col">What they’re doing</th></tr></thead><tbody>${rows.join('')}</tbody></table>`:'<p>No one has signed up yet.</p>'}</details>`;
}
export function organizerPanel({options,entries,leaders,manageEntries=[],scope='',admin=true,saved,leaderDraft=[],leaderOptions=[],revision,sectionSaved}){
  const names=new Map([...options,...leaders].map(p=>[Number(p.id),p]));
  const active=new Map(entries.map(p=>[Number(p.member),p]));
  const rows=[...active.keys()];
  return `<section class="tn-organizer" id="tn-organizer" aria-labelledby="tn-leaders-title">
    <p class="tn-label">Performance planning</p><h2 id="tn-leaders-title">Leaders</h2>
    <p>${scope?'Coordinate Section '+e(scope)+'’s lineup.':'Coordinate lineups by section.'} Open a classmate’s profile to get in touch. Signup ideas and notes are only shown to section leaders and T-NITE admins.</p>
    <div class="tn-leader-settings-grid">${(scope?[scope]:sections).map(section=>rosterSection(section,manageEntries.filter(row=>row.section===section),!!scope)).join('')}</div>
    <details ${saved?'open':''}><summary>Pre-volunteer someone</summary>
    <p>Section leaders aren’t signed up automatically. After you’ve spoken to an attendee, add them or someone in their confirmed household and note what they plan to do.</p>
    ${saved?`<p role="status">${saved==='removed'?'Organizer entry removed. Any separate self-signup still counts.':'Organizer entry saved.'}</p>`:''}
    <form action="/tnite/organizer" method="post" class="tn-organizer-form tn-organizer-household-form">
      ${field('household','1')}${namePicker('attendee','Find an attendee',options,active)}${householdEditor()}
      <noscript><p>Enable JavaScript to choose household members in Organizer tools.</p></noscript>
      <button type="submit" name="action" value="save">Save pre-volunteers</button></form>
    ${rows.length?`<table class="tn-roster-table tn-prevolunteer-table" aria-label="Organizer signups"><thead><tr><th scope="col">Name</th><th scope="col">Role &amp; note</th><th scope="col">Action</th></tr></thead><tbody>${rows.map(id=>{
      const p=names.get(id);if(!p)return '';
      const entry=active.get(id),lead=leaders.some(l=>Number(l.id)===id);
      return `<tr><th scope="row">${e(p.name)}<small>Section ${e(p.section)}${lead?' · Lead':''}</small></th>
        <td>${Object.entries(organizerPeople(entry)).map(([slot,idea])=>`<span><strong>${slot==='self'?'Alum':slot==='spouse'?'Spouse':'Child '+(Number(slot.slice(3))+1)}</strong>${idea?' · '+e(idea):''}</span>`).join('')}</td>
        <td><form action="/tnite/organizer" method="post">${field('member',id)}<button type="submit" name="action" value="remove" aria-label="Remove organizer entry for ${e(p.name)}">Remove</button></form></td></tr>`;
    }).join('')}</tbody></table>`:''}
    </details></section>
    ${admin?`<section class="tn-organizer" id="tn-admins" aria-labelledby="tn-admins-title"><p class="tn-label">Section access</p><h2 id="tn-admins-title">Admins</h2>
    <details id="tn-leader-settings" ${sectionSaved?'open':''}><summary>Add or remove section leaders</summary>
    <p>Add or remove up to two leaders per section. Changes save to the draft and don’t publish the page. Removing a leader doesn’t remove an existing volunteer sign-up.</p>
    ${sectionSaved?`<p role="status">Section ${e(sectionSaved)} leaders updated.</p>`:''}
    <div class="tn-leader-settings-grid">${sections.map(section=>{
      const current=leaderDraft.filter(p=>p.section===section), roster=leaderOptions.filter(p=>p.section===section&&!current.some(x=>Number(x.id)===Number(p.id)));
      const hidden=field('section',section)+field('revision',revision);
      return `<details class="tn-leader-settings-card" ${sectionSaved===section?'open':''}><summary>Section ${section} <small>${current.length}/2 leaders</small></summary>
        ${current.length?`<ul>${current.map(p=>`<li><b>${e(p.name)}</b> · ${e(p.role)} <form action="/tnite/organizer/leaders" method="post">${hidden}${field('member',p.id)}<button name="action" value="remove" aria-label="Remove ${e(p.name)} as Section ${section} leader">Remove</button></form></li>`).join('')}</ul>`:'<p>No leader yet.</p>'}
        ${current.length<2&&roster.length?`<form class="tn-leader-add" action="/tnite/organizer/leaders" method="post">${hidden}${namePicker('leader-'+section,'Find a Section '+section+' classmate',roster)}<button type="submit" name="action" value="add">Add leader</button></form>`:current.length===2?'<p>Remove a leader before adding another.</p>':''}
      </details>`;
    }).join('')}</div></details></section>`:''}
    <script src="/tnite/organizer-search.js?v=2" defer></script>`;
}
export function invitation(sections,own,attending,standalone,config,preview=false,formState={}) {
  const heading=standalone?'h1':'h2';
  const canJoin=attending&&own&&(preview||config.signup),canSupport=!attending&&own&&formState.supportAllowed&&(preview||config.signup);
  const gallery=new Map();
  for(const p of [...sections.flatMap(s=>s.pictures),...config.archive||[]]){
    if(p.id!==config.heroPhoto?.id&&!gallery.has(p.post))gallery.set(p.post,p);
  }
  const photos=[...gallery.values()].slice(0,6);
  const acts=sections.filter(s=>s.featured).map(s=>`<li><b>${e(s.section)}</b><span>${e(s.featured).replaceAll('\n','<br>')}</span></li>`).join('');
  const captainLines={A:"Section A calls it rehearsal. The rest of us call it a noise complaint.",B:"Section B has dibs on the stage. The other sections are welcome to appeal.",C:"Section C is taking pledges: one chorus per household.",D:"Section D calls it a friendly rivalry. The fine print says otherwise."};
  const cards=sections.map(s=>{
    const banter=s.banter || (s.leaders?.length?captainLines[s.section]:"");
    return `<article class="tn-team flag-${s.section}"><span class="tn-initial" aria-hidden="true">${s.section}</span>
    <h4>SECTION ${s.section}${own===s.section?' <small>YOUR SECTION</small>':''}</h4>${s.message?`<p class="tn-quote">“${e(s.message)}”</p>`:''}
    <div class="tn-leaders">${s.leaders?.length?s.leaders.map(p=>`<a class="tn-lead" href="/people/${p.id}">
      ${p.portrait?`<img src="/media/${e(p.portrait)}?w=256" alt="" loading="lazy">`:`<span class="tn-avatar" aria-hidden="true">${e(p.name.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join(''))}</span>`}
      <span><small>${e(p.role)}</small>${e(p.name)}</span></a>`).join(''):'<p>Lead to be announced</p>'}</div>${banter?`<p class="tn-leader-banter">${e(banter)}</p>`:''}</article>`;
  }).join('');
  return `<section class="tn-war" id="t-nite-wars" aria-labelledby="tn-title">
    <header class="tn-hero"><div class="tn-over"><span>IIMA · Class of ’06</span><span>Jaipur / 20-year reunion</span></div>
    <div class="tn-bill"><div><p class="tn-label">Four sections. One stage.</p><${heading} id="tn-title">T-NITE WARS<br><em>ARE BACK.</em></${heading}>
    <p class="tn-lede">A, B, C and D are back on the same stage. <strong>Spouses and kids, the mic is yours too.</strong> Bring a song, a dance, a magic trick, or whatever makes your family cheer.</p>
    <nav class="tn-actions" aria-label="On this page"><a class="tn-hero-btn tn-hero-primary" href="#tn-volunteer">${canJoin?(total(formState.selection||zero)>0&&!preview?'My signup':'Sign up'):canSupport?'Back my section':'Sign-up info'}</a><a class="tn-hero-btn" href="#tn-standings">Leaderboards</a>${photos.length?'<a class="tn-hero-btn" href="#tn-archive">Old photos</a>':''}</nav></div>
    ${archiveFrame(config.heroPhoto,true)||'<div class="tn-stub" aria-hidden="true"><span>ADMIT<br>ALL FOUR</span><small>SECTION WARS / IIMA / ’06</small></div>'}</div>
    <div class="tn-chants" aria-hidden="true"><span>SECTION A</span><span>★</span><span>SECTION B</span><span>★</span><span>SECTION C</span><span>★</span><span>SECTION D</span></div></header>
    ${rulesNotes(config)}
    ${volunteer({own,attending,config,preview,family:zero,selection:zero,...formState})}
    <div class="tn-paper" id="tn-standings"><p class="tn-label">03 / The scoreboards</p><h2>Who’s bringing the noise?</h2>
    <p>Six races. Six chances for a different section to get insufferable. Tap a section to see the breakdown.</p>
    ${formState.sample?'<p class="tn-sample">Staging example · fictional counts</p>':''}
    <div class="tn-boards">${board(sections,'attendance','01 / WHO’S COMING','Jaipur Roll Call')}${board(sections,'volunteers','02 / WHO’S IN','T-NITE Roll Call')}</div>
    <div class="tn-race-intro"><h3>More ways to win</h3><p>The four races below rank sections by the share of each group taking part. Outside support is out of alumni not RSVP’d yes.</p><p class="tn-swipe-hint">Swipe for the next race ›</p></div>
    <div class="tn-race-deck" tabindex="0" role="region" aria-label="Four separate participation leaderboards">${races.map(r=>raceBoard(sections,r)).join('')}</div></div>
    <div class="tn-paper tn-sections" id="tn-sections"><p class="tn-label">04 / The section captains</p><h2>Know Your Leaders</h2><div class="tn-teams">${cards}</div>
    ${acts?`<section class="tn-lineup"><h3>On the bill</h3><ul class="tn-program">${acts}</ul></section>`:''}</div>
    ${photos.length?`<section id="tn-archive" class="tn-archive tn-archive-collection"><div><p class="tn-label">From the Memories archive</p><h3>Look what we found.</h3><p>Before the rematch, a look back at the original section wars. Tap a photo to open its album or memory.</p></div><div class="tn-archive-grid">${photos.map(p=>archiveFrame(p)).join('')}</div></section>`:''}
    ${formState.organizer?organizerPanel(formState.organizer):''}</section>`;
}
