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
export function boundedVolunteer(row,family){
  return {alumni:Number(Number(row?.alumni)===1),spouses:Math.min(Number(Number(row?.spouse)===1),family.spouses),kids:Math.min(kids(row?.kids),family.kids)};
}
const total=s=>s.alumni+s.spouses+s.kids;
export async function standings(all) {
  const members=await all(`SELECT rs.section,t.spouse,t.children,l.details,
      v.alumni AS volunteered_alumni,v.spouse AS volunteered_spouse,v.kids AS volunteered_kids
      FROM reunion_tracker t JOIN roster_sections rs ON rs.member=t.member
      LEFT JOIN reunion_logistics l ON l.member=t.member
      LEFT JOIN tnite_volunteers v ON v.member=t.member
      WHERE t.status='attending' AND rs.section IN ('A','B','C','D')`);
  return sections.map(section=>{
    const attendance={...zero},volunteers={...zero};
    for(const r of members.filter(r=>r.section===section)){
      const family=volunteerFamily(r), signup=boundedVolunteer({alumni:r.volunteered_alumni,spouse:r.volunteered_spouse,kids:r.volunteered_kids},family);
      for(const [key] of categories){attendance[key]+=family[key];volunteers[key]+=signup[key];}
    }
    return {section,attendance,volunteers};
  });
}
export function volunteerChoice(form,family){
  const kidValue=String(form.get('kids')??'0');
  const alumni=form.has('self'),spouse=form.has('spouse');
  if(!/^(0|[1-9]|10)$/.test(kidValue)||Number(kidValue)>family.kids||(spouse&&!family.spouses))return null;
  return {alumni:+alumni,spouses:+spouse,kids:Number(kidValue)};
}
function archiveFrame(p,hero=false) {
  return p?`<figure class="tn-print"><a href="/posts/${e(encodeURIComponent(p.post))}" aria-label="Open ${e(p.title)}"><img ${hero?'fetchpriority="high"':'loading="lazy"'} src="/media/post/${e(encodeURIComponent(p.id))}?w=${hero?'768':'480'}" alt="${e(p.caption||p.title)}"></a><figcaption><a href="/posts/${e(encodeURIComponent(p.post))}">${e(p.title)}</a></figcaption></figure>`:'';
}
function board(sections,key,kicker,title,empty){
  const order=[...sections].sort((a,b)=>total(b[key])-total(a[key])||a.section.localeCompare(b.section));
  const max=total(order[0][key])||1, sum=order.reduce((n,s)=>n+total(s[key]),0);
  return `<section class="tn-board"><p class="tn-label">${kicker}</p><div class="tn-board-top"><h3>${title}</h3><strong>${sum}</strong></div>
    ${sum===0?`<p class="tn-empty">${empty}</p>`:''}
    <ol>${order.map(s=>{const row=s[key], count=total(row),first=order.findIndex(x=>total(x[key])===count);
      return `<li data-board="${key}" data-section="${s.section}" data-total="${count}">
      <div class="tn-row"><span class="tn-rank">${count?'#'+(first+1):'·'}</span><span class="tn-letter flag-${s.section}">${s.section}</span><b>Section ${s.section}</b><strong>${count}</strong></div>
      <div class="tn-track" aria-hidden="true">${categories.map(([k])=>`<span class="tn-segment-${k}" style="width:${(row[k]/max*100).toFixed(4)}%"></span>`).join('')}</div>
      <div class="tn-counts">${categories.map(([k,label])=>`<span><i class="tn-segment-${k}"></i>${row[k]} ${label}</span>`).join('')}</div></li>`;
    }).join('')}</ol></section>`;
}
function volunteer({own,attending,config,preview,family,selection,note,notice,previewFields,homePilot}){
  const simulationUI=preview&&!homePilot;
  const active=attending&&own&&(preview||config.signup), picked=total(selection)>0;
  return `<section class="tn-volunteer" id="tn-volunteer"><div><p class="tn-label">02 / The call-up</p><h3>Get in on it.</h3>
  <p>${own?`Section ${own} is your corner. Bring yourself, bring the family. No act idea needed.`:'Bring yourself, bring the family. No act idea needed.'}</p>
  <p>${active?'Every volunteer counts for their section as soon as they sign up. Your section lead can help you find a role.':!attending?'Volunteer sign-ups are for confirmed reunion attendees.':!own?'A section must be assigned before you can sign up.':'Sign-ups aren’t open yet.'}</p>
  ${notice?`<p role="status" class="tn-notice">${e(notice)} <a href="#tn-standings">See the updated board ↑</a></p>`:''}</div>
  ${active?`<form class="tn-signup" action="${simulationUI?'/tnite/preview':'/tnite/volunteer'}#tn-volunteer" method="${simulationUI?'get':'post'}">
    ${simulationUI?(previewFields||'')+field('try','1'):homePilot?field('section',own):''}
    <fieldset><legend>Who’s in?</legend><div class="tn-picks"><label><input type="checkbox" name="self" value="1" ${selection.alumni?'checked':''}> Me <small>Alum</small></label>
    ${family.spouses?`<label><input type="checkbox" name="spouse" value="1" ${selection.spouses?'checked':''}> My spouse</label>`:''}
    ${family.kids?`<label>Kids <select name="kids" aria-label="Number of kids volunteering">${Array.from({length:family.kids+1},(_,i)=>`<option value="${i}" ${selection.kids===i?'selected':''}>${i}</option>`).join('')}</select></label>`:''}</div></fieldset>
    ${simulationUI?'<p class="tn-form-note">Try it here without signing anyone up. Family options in this preview are examples.</p>':
    `<label class="tn-note">Anything you’d like to do? <small>Optional · shared with your section lead and organizers</small><textarea name="note" rows="2" maxlength="300" placeholder="Sing, dance, help backstage…">${e(note||'')}</textarea></label>
    <p class="tn-form-note">Only counts appear on the leaderboard. Family options come from <a href="/reunion#reunion-details">your reunion details</a>.</p>`}
    <div class="tn-form-actions"><button class="tn-join" name="action" value="save">${simulationUI?'Try sign-up':picked?'Update our sign-up':'Count us in'}</button>
    ${picked?`<button class="tn-remove" name="action" value="clear">${simulationUI?'Reset example':'Withdraw our sign-up'}</button>`:''}</div>
  </form>`:''}</section>`;
}
export function invitation(sections,own,attending,standalone,config,preview=false,formState={}) {
  const heading=standalone?'h1':'h2';
  const canJoin=attending&&own&&(preview||config.signup);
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
      <span><small>${e(p.role)}</small>${e(p.name)}</span></a>`).join(''):'<p>Lead to be announced</p>'}</div></article>`).join('');
  return `<section class="tn-war" id="t-nite-wars" aria-labelledby="tn-title">
    <header class="tn-hero"><div class="tn-over"><span>IIMA · Class of ’06</span><span>Jaipur / 20-year reunion</span></div>
    <div class="tn-bill"><div><p class="tn-label">Four sections. One stage.</p><${heading} id="tn-title">T-NITE WARS<br><em>ARE BACK.</em></${heading}>
    <p class="tn-lede">Remember how seriously we took this? Good. A, B, C and D are back on the same stage. This time, the kids and spouses get to pick up the rivalry.</p>
    <div class="tn-actions">${canJoin?'<a class="tn-join" href="#tn-volunteer">Count me in</a>':''}<a href="#tn-standings">Leaderboards ↓</a>${photos.length?'<a href="#tn-archive">Old T-NITE photos ↓</a>':''}</div></div>
    ${archiveFrame(config.heroPhoto,true)||'<div class="tn-stub" aria-hidden="true"><span>ADMIT<br>ALL FOUR</span><small>SECTION WARS / IIMA / ’06</small></div>'}</div>
    <div class="tn-chants" aria-hidden="true"><span>SECTION A</span><span>★</span><span>SECTION B</span><span>★</span><span>SECTION C</span><span>★</span><span>SECTION D</span></div></header>
    <div class="tn-paper" id="tn-standings"><p class="tn-label">01 / The scoreboards</p><h2>Who’s bringing the noise?</h2>
    <p>Two boards, two bragging rights. Reunion headcount on one, T-NITE volunteers on the other.</p>
    ${formState.sample?'<p class="tn-sample">Staging example · fictional counts</p>':''}
    <div class="tn-boards">${board(sections,'attendance','THE JAIPUR ROLL CALL','Reunion attendees','No confirmed attendees to show yet.')}${board(sections,'volunteers','THE T-NITE ROLL CALL','T-NITE participants','Clean slate. Who’s putting their section on the board first?')}</div></div>
    ${volunteer({own,attending,config,preview,family:zero,selection:zero,...formState})}
    <div class="tn-paper tn-sections" id="tn-sections"><p class="tn-label">03 / Know your corner</p><h2>Same rivalries. New recruits.</h2><div class="tn-teams">${cards}</div>
    ${acts?`<section class="tn-lineup"><h3>On the bill</h3><ul class="tn-program">${acts}</ul></section>`:''}</div>
    ${photos.length?`<section id="tn-archive" class="tn-archive tn-archive-collection"><div><p class="tn-label">From the Memories archive</p><h3>Look what we found.</h3><p>Before the rematch, a look back at the original section wars. Tap a photo to open its album or memory.</p></div><div class="tn-archive-grid">${photos.map(p=>archiveFrame(p)).join('')}</div></section>`:''}
    ${config.schedule||config.rules||(config.showScore&&config.scoring)?`<section class="tn-finale" id="tn-rules"><h3>Backstage notes.</h3>${config.schedule?`<p><b>Schedule</b> · ${e(config.schedule)}</p>`:''}${config.rules?`<p><b>Rules</b><br>${e(config.rules).replaceAll('\n','<br>')}</p>`:''}${config.showScore&&config.scoring?`<p><b>Scoring</b><br>${e(config.scoring).replaceAll('\n','<br>')}</p>`:''}</section>`:''}
    </section>`;
}
