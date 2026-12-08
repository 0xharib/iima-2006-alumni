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
const participationCategories=[...categories,['outside','Moral support']];
export const outsideEligibility=(member='r.id')=>`NOT EXISTS(SELECT 1 FROM reunion_tracker yes WHERE yes.member=${member} AND yes.status='attending')`;
const attendanceTotal=s=>s.alumni+s.spouses+s.kids;
const total=s=>attendanceTotal(s)+(s.outside||0);
export const rateLabel=(have,eligible)=>eligible?`${Math.round(have/eligible*100)}%`:'–';
export function configuredLeaders(teams,people){
  return Object.entries(teams).flatMap(([section,t])=>[t.lead,t.colead].flatMap((id,i)=>{
    if(!id||i&&id===t.lead)return [];
    const leader=people.find(p=>String(p.id)===id&&p.section===section);
    return leader?[{...leader,role:i?'Co-lead':'Section lead'}]:[];
  }));
}
export async function standings(all,leaders=[]) {
  const [members,outside]=await Promise.all([all(`SELECT rs.section,t.member,t.spouse,t.children,l.details,
      v.alumni AS volunteered_alumni,v.spouse AS volunteered_spouse,v.kids AS volunteered_kids,v.ideas,
      o.member IS NOT NULL AS organizer
      FROM reunion_tracker t JOIN roster_sections rs ON rs.member=t.member
      LEFT JOIN reunion_logistics l ON l.member=t.member
      LEFT JOIN tnite_volunteers v ON v.member=t.member LEFT JOIN tnite_organizer_lineup o ON o.member=t.member
      WHERE t.status='attending' AND rs.section IN ('A','B','C','D')`),
    all(`SELECT rs.section,count(*) AS eligible,count(s.member) AS supporters FROM roster r JOIN roster_sections rs ON rs.member=r.id
      LEFT JOIN members m ON m.id=r.id LEFT JOIN tnite_outside_support s ON s.member=r.id
      WHERE rs.section IN ('A','B','C','D') AND coalesce(m.suspended,0)=0 AND lower(trim(r.name))<>'sachin kumar suman'
        AND ${outsideEligibility()} GROUP BY rs.section`)
  ]);
  const prevol=new Set(leaders.map(p=>Number(p.id)));
  return sections.map(section=>{
    const attendance={...zero},volunteers={...zero},volunteered=new Set();
    for(const r of members.filter(r=>r.section===section)){
      const family=volunteerFamily(r), signup=boundedVolunteer({alumni:r.volunteered_alumni,spouse:r.volunteered_spouse,kids:r.volunteered_kids,ideas:r.ideas},family);
      if(r.organizer||prevol.has(Number(r.member)))signup.alumni=1;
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
  const participation=key==='volunteers',labels=participation?participationCategories:categories;
  const supporters=participation?order.reduce((n,s)=>n+(s.volunteers.outside||0),0):0;
  return `<section class="tn-board"><p class="tn-label">${kicker}</p><div class="tn-board-top"><h3>${title}</h3><strong>${sum}</strong></div>
    ${participation?`<p class="tn-board-summary">${sum-supporters} in person · ${supporters} supporting from outside</p>`:''}
    ${sum===0?`<p class="tn-empty">${empty}</p>`:''}
    <ol>${order.map(s=>{const row=s[key],count=total(row),first=order.findIndex(x=>total(x[key])===count);
      return `<li data-board="${key}" data-section="${s.section}" data-total="${count}">
      <div class="tn-row"><span class="tn-rank">${count?'#'+(first+1):'·'}</span><span class="tn-letter flag-${s.section}">${s.section}</span><b>Section ${s.section}</b><strong>${count}</strong></div>
      <div class="tn-track" aria-hidden="true">${labels.map(([k])=>`<span class="tn-segment-${k}" style="width:${((row[k]||0)/max*100).toFixed(4)}%"></span>`).join('')}</div>
      <div class="tn-counts ${participation?'tn-participation-rates':''}">${labels.map(([k,label])=>{
        const n=row[k]||0,eligible=k==='outside'?s.outsideEligible:s.attendance[k];
        return participation?`<span class="tn-rate"><b><i class="tn-segment-${k}"></i>${label}</b><span>${n} of ${eligible} · <strong>${rateLabel(n,eligible)}</strong></span></span>`:`<span><i class="tn-segment-${k}"></i>${n} ${label}</span>`;
      }).join('')}</div></li>`;
    }).join('')}</ol>
    ${participation?'<p class="tn-rate-note">Rates are by section: alumni, spouses and kids out of those attending; moral support out of alumni not RSVP’d yes. A dash means nobody is eligible in that group.</p>':''}
    <p class="tn-board-banter">${e(leaderboardBanter(sections,key))}</p></section>`;
}
function rulesNotes(config){
  const lines=String(config.rules||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const bonus=lines.length&&/^bonus points:?$/i.test(lines[0]);
  const parts=(bonus?lines.slice(1):lines).map(line=>line.replace(/^[•*–-]\s+/,''));
  const asList=text=>String(text).split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map(x=>`<p>${e(x)}</p>`).join('');
  return `<section class="tn-rulebook" id="tn-rules"><header><p class="tn-label">02 / The fine print</p><h2>Rules of engagement.</h2><p>Twenty years older. Still absolutely capable of arguing about bonus points.</p></header>
    <div class="tn-rules-grid">
    ${parts.length?`<article class="tn-rule-card"><h3>${bonus?'Bonus points':'Ground rules'}</h3><ul>${parts.map(p=>`<li>${e(p)}</li>`).join('')}</ul></article>`:''}
    <article class="tn-rule-card"><h3>Pick your role</h3><p>In Jaipur? Volunteer for the stage or backstage. Not coming? Back your section from outside. Excellent for those who prefer heckling from a safe distance.</p><p>Outside support counts on the participation board, not as an act.</p></article>
    ${config.schedule?`<article class="tn-rule-card"><h3>Schedule</h3>${asList(config.schedule)}</article>`:''}
    ${config.showScore&&config.scoring?`<article class="tn-rule-card"><h3>Scoring</h3>${asList(config.scoring)}</article>`:''}
    </div></section>`;
}

function volunteer({own,attending,config,preview,family,selection,note,notice,previewFields,homePilot,names={},supportAllowed=false,supporting=false}){
  const simulationUI=preview&&!homePilot;
  const active=attending&&own&&(preview||config.signup), picked=total(selection)>0;
  const outside=!attending&&own&&supportAllowed&&(preview||config.signup||supporting);
  return `<section class="tn-volunteer" id="tn-volunteer"><div><p class="tn-label">03 / The call-up</p><h3>Get in on it.</h3>
  <p>${outside?`Can’t make Jaipur? Section ${own} could still use your moral support.`:own?`Section ${own} is your corner. Bring yourself, bring the family. No act idea needed.`:'Bring yourself, bring the family. No act idea needed.'}</p>
  <p>${active?'Every volunteer counts for their section as soon as they sign up. Your section lead can help you find a role.':outside?'No flight, no rehearsals, just one show of moral support for your section.':!attending?'Outside support isn’t open for this account yet.':!own?'A section must be assigned before you can sign up.':'Sign-ups aren’t open yet.'}</p>
  ${notice?`<p role="status" class="tn-notice">${e(notice)} <a href="#tn-standings">See the updated board ↑</a></p>`:''}</div>
  ${active?`<form class="tn-signup" action="${simulationUI?'/tnite/preview':'/tnite/volunteer'}#tn-volunteer" method="${simulationUI?'get':'post'}">
    ${simulationUI?(previewFields||'')+field('try','1'):homePilot?field('section',own):''}
    <fieldset><legend>Who’s in?</legend><div class="tn-picks">
    ${[
      ['self','Me','self','1',selection.alumni],
      ...(family.spouses?[['spouse',names.spouse||'My spouse','spouse','1',selection.spouses]]:[]),
      ...Array.from({length:family.kids},(_,i)=>['kid'+i,names.children?.[i]||(i===0?'My child':i===1?'My other child':'Another child'),'kid',i,selection.childSlots?.includes(i)])
    ].map(([k,label,fieldName,value,checked])=>`<div class="tn-vol-option">
      <input id="tn-pick-${k}" type="checkbox" name="${fieldName}" value="${value}" ${checked?'checked':''}>
      <label for="tn-pick-${k}">${e(label)}</label>${simulationUI?'':`<label class="tn-talent" for="tn-talent-${k}">Idea or talent <small>optional</small><input id="tn-talent-${k}" name="idea_${k}" maxlength="180" value="${e(selection.ideas?.[k]||'')}" placeholder="Dance, a dorm story, backstage help…"></label>`}
    </div>`).join('')}</div></fieldset>
    ${simulationUI?'<p class="tn-form-note">Try it here without signing anyone up. Family options in this preview are examples.</p>':
    `<details class="tn-extra-note" ${note?'open':''}><summary>Add a note for your section lead <small>(optional)</small></summary>
    <label class="tn-note" for="tn-family-note">Anything else?<textarea id="tn-family-note" name="note" rows="2" maxlength="300" placeholder="Anything your section lead should know?">${e(note||'')}</textarea></label></details>`}
    <div class="tn-form-actions"><button class="tn-join" name="action" value="save">${simulationUI?'Try sign-up':picked?'Update our sign-up':'Count us in'}</button>
    ${picked?`<button class="tn-remove" name="action" value="clear">${simulationUI?'Reset example':'Withdraw our sign-up'}</button>`:''}</div>
    ${simulationUI?'':'<p class="tn-form-note">Only counts appear on the leaderboard. <a href="/reunion#reunion-details">Edit your family details</a>.</p>'}
  </form>`:outside?`<form class="tn-signup tn-support-form" action="${simulationUI?'/tnite/preview':'/tnite/support'}#tn-volunteer" method="${simulationUI?'get':'post'}">
    ${simulationUI?previewFields:''}
    <p class="tn-label">From the outside benches</p><h3>Supporting my Govt from Outside</h3>
    <p>${supporting?`You’re backing Section ${e(own)} from outside.`:'Back your section without taking a spot on the Jaipur roster.'}</p>
    ${supporting?'<button class="tn-remove" name="support" value="remove">Withdraw my support</button>':`<button class="tn-join" name="support" value="add">${simulationUI?'Try outside support':'Count me in from outside'}</button>`}
  </form>`:''}</section>`;
}
function namePicker(id,label,options){
  return `<fieldset class="tn-name-picker" data-tn-pick><legend>${e(label)}</legend>
    <div class="tn-name-query"><label for="tn-name-${id}">Search by name or nickname</label><input id="tn-name-${id}" type="search" maxlength="100" autocomplete="off" aria-controls="tn-results-${id}" placeholder="Start typing a name…" aria-describedby="tn-status-${id}"></div>
    <p id="tn-status-${id}" class="tn-search-status" data-tn-pick-status aria-live="polite"></p>
    <p class="tn-search-selected" data-tn-selected hidden aria-live="polite"></p>
    <div class="tn-results" id="tn-results-${id}">${options.map((p,i)=>{
      const label=p.name+' · Section '+p.section;
      return `<label data-tn-result="${e(label+' '+(p.nickname||''))}" data-tn-label="${e(label)}"><input type="radio" name="member" value="${p.id}" ${i===0?'required':''}>
      <span>${e(p.name)} <small>Section ${e(p.section)}${p.nickname&&p.nickname.trim()!==p.name.trim()?' · '+e(p.nickname):''}</small></span></label>`;
    }).join('')||'<p>No eligible classmates.</p>'}</div></fieldset>`;
}
export function organizerPanel({options,entries,leaders,saved,leaderDraft,leaderOptions,revision,sectionSaved}){
  const names=new Map([...options,...leaders].map(p=>[Number(p.id),p]));
  const active=new Map(entries.map(p=>[Number(p.member),p]));
  const rows=[...new Set([...leaders.map(p=>Number(p.id)),...active.keys()])];
  return `<section class="tn-organizer" id="tn-organizer"><details ${saved?'open':''}><summary>Organizer tools · Pre-volunteer someone</summary>
    <p>Section leads already count. Add an attending classmate and an optional role. Names and notes stay in organizer tools. <a href="/tnite/volunteers">See full volunteer roster</a></p>
    ${saved?`<p role="status">${saved==='removed'?'Organizer entry removed. Any self-signup or leader spot still counts.':'Organizer entry saved.'}</p>`:''}
    <form action="/tnite/organizer" method="post" class="tn-organizer-form">${namePicker('attendee','Find an attendee',options)}
    <label>What are they doing? <input name="idea" maxlength="180" placeholder="Opening song, emcee, backstage…"></label><button type="submit" name="action" value="save">Pre-volunteer / update</button></form>
    ${rows.length?`<ul>${rows.map(id=>{const p=names.get(id);if(!p)return '';const entry=active.get(id),lead=leaders.some(l=>Number(l.id)===id);
      return `<li><b>${e(p.name)}</b> · Section ${e(p.section)}${lead?' · Lead':''}${entry?.idea?`<span> · ${e(entry.idea)}</span>`:''}
        ${entry?`<form action="/tnite/organizer" method="post">${field('member',id)}<button name="action" value="remove">Remove organizer entry</button></form>`:''}</li>`;
    }).join('')}</ul>`:''}
    </details>
    <details id="tn-leader-settings" ${sectionSaved?'open':''}><summary>Organizer tools · Section leaders</summary>
    <p>Add or remove up to two leaders per section. Changes save to the draft and don’t publish the page. Removing a leader doesn’t remove an existing volunteer sign-up.</p>
    ${sectionSaved?`<p role="status">Section ${e(sectionSaved)} leaders updated.</p>`:''}
    <div class="tn-leader-settings-grid">${sections.map(section=>{
      const current=leaderDraft.filter(p=>p.section===section), roster=leaderOptions.filter(p=>p.section===section&&!current.some(x=>Number(x.id)===Number(p.id)));
      const hidden=field('section',section)+field('revision',revision);
      return `<details class="tn-leader-settings-card" ${sectionSaved===section?'open':''}><summary>Section ${section} <small>${current.length}/2 leaders</small></summary>
        ${current.length?`<ul>${current.map(p=>`<li><b>${e(p.name)}</b> · ${e(p.role)} <form action="/tnite/organizer/leaders" method="post">${hidden}${field('member',p.id)}<button name="action" value="remove" aria-label="Remove ${e(p.name)} as Section ${section} leader">Remove</button></form></li>`).join('')}</ul>`:'<p>No leader yet.</p>'}
        ${current.length<2&&roster.length?`<form class="tn-leader-add" action="/tnite/organizer/leaders" method="post">${hidden}${namePicker('leader-'+section,'Find a Section '+section+' classmate',roster)}<button type="submit" name="action" value="add">Add leader</button></form>`:current.length===2?'<p>Remove a leader before adding another.</p>':''}
      </details>`;
    }).join('')}</div></details>
    <script src="/tnite/organizer-search.js?v=1" defer></script></section>`;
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
  const cards=sections.map(s=>`<article class="tn-team flag-${s.section}"><span class="tn-initial" aria-hidden="true">${s.section}</span>
    <h4>SECTION ${s.section}${own===s.section?' <small>YOUR SECTION</small>':''}</h4>${s.message?`<p class="tn-quote">“${e(s.message)}”</p>`:''}
    <div class="tn-leaders">${s.leaders?.length?s.leaders.map(p=>`<a class="tn-lead" href="/people/${p.id}">
      ${p.portrait?`<img src="/media/${e(p.portrait)}?w=256" alt="" loading="lazy">`:`<span class="tn-avatar" aria-hidden="true">${e(p.name.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join(''))}</span>`}
      <span><small>${e(p.role)}</small>${e(p.name)}</span></a>`).join(''):'<p>Lead to be announced</p>'}</div>${s.banter?`<p class="tn-leader-banter">${e(s.banter)}</p>`:''}</article>`).join('');
  return `<section class="tn-war" id="t-nite-wars" aria-labelledby="tn-title">
    <header class="tn-hero"><div class="tn-over"><span>IIMA · Class of ’06</span><span>Jaipur / 20-year reunion</span></div>
    <div class="tn-bill"><div><p class="tn-label">Four sections. One stage.</p><${heading} id="tn-title">T-NITE WARS<br><em>ARE BACK.</em></${heading}>
    <p class="tn-lede">Remember how seriously we took this? Good. A, B, C and D are back on the same stage. This time, the kids and spouses get to pick up the rivalry.</p>
    <nav class="tn-actions" aria-label="On this page"><a class="tn-hero-btn tn-hero-primary" href="#tn-volunteer">${canJoin?'Count me in':canSupport?'Back my section':'Sign-up info'}</a><a class="tn-hero-btn" href="#tn-standings">Leaderboards</a>${photos.length?'<a class="tn-hero-btn" href="#tn-archive">Old photos</a>':''}</nav></div>
    ${archiveFrame(config.heroPhoto,true)||'<div class="tn-stub" aria-hidden="true"><span>ADMIT<br>ALL FOUR</span><small>SECTION WARS / IIMA / ’06</small></div>'}</div>
    <div class="tn-chants" aria-hidden="true"><span>SECTION A</span><span>★</span><span>SECTION B</span><span>★</span><span>SECTION C</span><span>★</span><span>SECTION D</span></div></header>
    <div class="tn-paper" id="tn-standings"><p class="tn-label">01 / The scoreboards</p><h2>Who’s bringing the noise?</h2>
    <p>Two boards, two bragging rights. Reunion headcount on one, T-NITE participation on the other.</p>
    ${formState.sample?'<p class="tn-sample">Staging example · fictional counts</p>':''}
    <div class="tn-boards">${board(sections,'attendance','THE JAIPUR ROLL CALL','Reunion attendees','No confirmed attendees to show yet.')}${board(sections,'volunteers','THE T-NITE ROLL CALL','T-NITE participants','Clean slate. Who’s putting their section on the board first?')}</div></div>
    ${rulesNotes(config)}
    ${volunteer({own,attending,config,preview,family:zero,selection:zero,...formState})}
    <div class="tn-paper tn-sections" id="tn-sections"><p class="tn-label">04 / The section captains</p><h2>Know Your Leaders</h2><div class="tn-teams">${cards}</div>
    ${acts?`<section class="tn-lineup"><h3>On the bill</h3><ul class="tn-program">${acts}</ul></section>`:''}</div>
    ${photos.length?`<section id="tn-archive" class="tn-archive tn-archive-collection"><div><p class="tn-label">From the Memories archive</p><h3>Look what we found.</h3><p>Before the rematch, a look back at the original section wars. Tap a photo to open its album or memory.</p></div><div class="tn-archive-grid">${photos.map(p=>archiveFrame(p)).join('')}</div></section>`:''}
    ${formState.organizer?organizerPanel(formState.organizer):''}</section>`;
}
