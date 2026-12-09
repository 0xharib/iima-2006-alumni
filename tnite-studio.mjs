import {escape as e,field,form} from './views.mjs';
export const sections=['A','B','C','D'];
const albums=['2dc153af-f608-4cbb-9bce-6d79facd5aeb','79a5f2a2-dc90-4ce0-b152-882eab38955a','d4950be8-6dda-4abe-9a7d-80be218d5250'];
export async function catalog(all) {
  const [people,photos]=await Promise.all([
    all(`SELECT r.id,r.name,r.nickname,s.section FROM roster r JOIN roster_sections s ON s.member=r.id LEFT JOIN members m ON m.id=r.id
      WHERE coalesce(m.suspended,0)=0 AND s.section IN ('A','B','C','D') AND lower(trim(r.name))<>'sachin kumar suman' ORDER BY r.name`),
    all(`SELECT u.id,u.caption,p.id AS post,coalesce(a.title,'T-NITE memory') AS title,
        CASE WHEN a.cover=u.id THEN 1 ELSE 0 END AS cover
      FROM active_uploads u JOIN posts p ON p.id=u.post LEFT JOIN memory_albums a ON a.post=p.id LEFT JOIN topics t ON t.id=p.topic
      WHERE p.hidden=0 AND (p.topic IS NULL OR t.hidden=0) AND u.type IN ('image/jpeg','image/webp','image/png')
        AND (p.id IN (?,?,?) OR
          instr(replace(replace(lower(coalesce(a.title,'')),'-',''),' ',''),'tnite')>0 OR
          (a.post IS NULL AND (instr(lower(p.body||' '||coalesce(t.title,'')||' '||coalesce(u.caption,'')),'t-nite')>0 OR
            instr(lower(p.body||' '||coalesce(t.title,'')||' '||coalesce(u.caption,'')),'tnite')>0 OR
            instr(lower(p.body||' '||coalesce(t.title,'')||' '||coalesce(u.caption,'')),'t nite')>0)))
      ORDER BY CASE WHEN a.post IS NULL THEN 1 ELSE 0 END,a.title,cover DESC,u.created,u.id`,...albums)
  ]);
  return {people,photos};
}
export function settings(raw,photos) {
  const config=JSON.parse(raw);
  return {signup:false,homeBanner:true,listed:true,showScore:false,rules:'',scoring:'',schedule:'',hero:photos.find(p=>p.post===albums[0])?.id||'',...config,
    teams:Object.fromEntries(sections.map(section=>[section,{lead:'',colead:'',cry:'',banter:'',acts:'',photo:photos.find(p=>p.post===({B:albums[2],D:albums[1]})[section])?.id||'',second:'',...config.teams?.[section]}]))};
}
export function warnings(c) {
  return [!c.schedule&&'Schedule pending',!c.rules&&'Rules pending',!c.showScore&&'Scoring hidden',
    ...sections.filter(s=>!c.teams[s].acts).map(s=>'Section '+s+' has no announced acts')].filter(Boolean);
}
function validate(c,{people,photos},publish) {
  const allowedPhotos=new Set(photos.map(p=>p.id));
  for(const id of [c.hero,...sections.flatMap(s=>[c.teams[s].photo,c.teams[s].second])])
    if(id&&!allowedPhotos.has(id))return 'A selected photo is unavailable. Choose a current archive photo.';
  for(const section of sections){
    const t=c.teams[section];
    if(t.lead&&!people.some(p=>String(p.id)===t.lead && p.section===section))return 'Choose an eligible leader from Section '+section+'.';
    if(t.colead&&(t.colead===t.lead||!people.some(p=>String(p.id)===t.colead&&p.section===section)))return 'Choose a different eligible co-lead from Section '+section+'.';
    if(publish&&!t.lead)return 'Section '+section+' needs a leader before publication.';
  }
  if(c.showScore&&!c.scoring&&publish)return 'Add the scoring rules or hide scoring.';
  if(publish&&/\b(?:demo|sample|fake|placeholder|preview|fictional|lorem ipsum|tbd)\b/i.test([c.rules,c.schedule,c.scoring,...sections.flatMap(s=>[c.teams[s].acts,c.teams[s].cry,people.find(p=>String(p.id)===c.teams[s].lead)?.name])].join(' ')))return 'Remove demonstration or placeholder content before publishing.';
  return '';
}
const base='/tnite/studio',preview='/tnite/preview';
const tabs=['Dashboard',...sections,'Event'];
const area=(key,label,value,max)=>`<label>${label}<textarea aria-label="${label}" name="${key}" maxlength="${max}">${e(value)}</textarea></label>`;
function select(key,label,rows,selected){
  return `<label>${label}<select name="${key}"><option value="">Choose later</option>${rows.map(([id,text])=>`<option value="${e(id)}" ${String(id)===selected?'selected':''}>${e(text)}</option>`).join('')}</select></label>`;
}
export function teaser(href='/tnite'){
  return `<section class="tn-studio-teaser"><div><p class="tn-label">IIMA ’06 · Four sections. One stage.</p>
    <h2>T-NITE WARS <em>ARE BACK.</em></h2><p>A, B, C and D. Same rivalry, twenty years later. This time, bring the family.</p>
    <a class="tn-tease-btn" href="${e(href)}">Enter T-NITE Wars <span aria-hidden="true">↓</span></a></div>
    <div class="tn-tease-flags" aria-hidden="true"><b>A</b><b>B</b><b>C</b><b>D</b></div></section>`;
}
export async function studio({req,u,one,all,me,show,redirect,renderDraft,reviewOnly=false}){
  const state=await one('SELECT * FROM tnite_state WHERE id=1'), choices=await catalog(all),c=settings(state.draft,choices.photos);
  const version=field('revision',state.revision);
  const post=(action,body,label)=>form(base,field('action',action)+version+body,label);
  const active=tabs.includes(u.searchParams.get('tab'))?u.searchParams.get('tab'):'Dashboard';
  const fail=(msg,status=400)=>new Response(msg,{status,headers:{'Cache-Control':'private, no-store'}});
  if(req.method==='POST'){
    if(u.pathname!==base)return fail('Draft preview is read-only.',405);
    const f=await req.formData(),val=k=>String(f.get(k)||'').trim(),action=val('action');
    if(val('revision')!==String(state.revision))return fail('Someone saved a newer version. Reload Studio and review their changes.',409);
    let snapshot=c, target='draft';
    if(action==='save'){
      const tab=val('tab'), team=c.teams[tab];
      if(sections.includes(tab)){
        const existing=[team.lead,team.colead,team.banter];
        for(const [k,n] of Object.entries({lead:12,colead:12,cry:200,banter:300,acts:1500,photo:100,second:100})){team[k]=val(k);if(team[k].length>n)return fail('A section field is too long.');}
        if(existing.slice(0,2).some(id=>id && id!==team.lead && id!==team.colead) && team.banter===existing[2])team.banter='';
      }else if(tab==='Event'){
        for(const [k,n] of Object.entries({rules:3000,scoring:2000,schedule:200,hero:100})){c[k]=val(k);if(c[k].length>n)return fail('An event field is too long.');}
        c.signup=f.has('signup');c.showScore=f.has('showScore');c.homeBanner=f.has('homeBanner');c.listed=f.has('listed');
      }else return fail('Choose a section or Event.');
    }else if(['publish','restore','unpublish'].includes(action)){
      if(reviewOnly&&action!=='unpublish')return fail('T-NITE is in private testing. Publication is locked.',403);
      target='live';
      if(action==='restore'){const saved=await one("SELECT content FROM tnite_history WHERE revision=? AND action IN ('publish','restore')",val('source'));if(!saved)return fail('Published version unavailable.');snapshot=settings(saved.content,choices.photos);}
      if(action==='unpublish')snapshot=null;
      else if(!f.has('reviewed'))return fail('Review and confirm the version first.');
    }else return fail('Unknown action.');
    const error=snapshot&&validate(snapshot,choices,target==='live');if(error)return fail(error);
    const row=await one(`UPDATE tnite_state SET ${target}=?,revision=revision+1,actor=?,changed=?,action=? WHERE id=1 AND revision=? AND EXISTS(SELECT 1 FROM tnite_editors WHERE member=?) RETURNING revision`,snapshot?JSON.stringify(snapshot):null,me,Date.now(),action,state.revision,me);
    if(!row)return fail('Someone saved a newer version. Reload Studio.',409);
    return redirect(base+'?tab='+encodeURIComponent(action==='save'?val('tab'):'Dashboard')+'&saved=1');
  }
  if(u.pathname===preview){
    const attending=u.searchParams.get('audience')!=='nonattendee';
    const section=sections.includes(u.searchParams.get('section'))?u.searchParams.get('section'):'A',mobile=u.searchParams.get('width')==='mobile';
    return show('Private draft preview',`<p><strong>Draft · editors only · sign-up demo does not save</strong> · Revision ${state.revision}</p><p><a href="${base}">Return to Studio</a></p><form method="get"><label>View as section <select name="section">${sections.map(s=>`<option ${s===section?'selected':''}>${s}</option>`).join('')}</select></label><label>Attendance <select name="audience"><option value="attendee">Confirmed attendee</option><option value="nonattendee" ${attending?'':'selected'}>Other classmate</option></select></label><label>Width <select name="width"><option>Desktop</option><option value="mobile" ${mobile?'selected':''}>Mobile</option></select></label><button>Apply preview</button></form><div class="tn-preview-shell ${mobile?'tn-mobile':''}" style="${mobile?'max-width:390px;':''}margin:auto">${await renderDraft(c,choices,section,attending)}</div>${reviewOnly?'<p>Publication is locked during private testing.</p>':post('publish','<label><input type="checkbox" name="reviewed" required> I reviewed this draft and want to publish it to signed-in classmates.</label>','Publish reviewed revision')}`);
  }
  const photoOptions=choices.photos.map((p,i)=>[p.id,p.title+' · '+(p.caption||'Photo '+(i+1))]);
  let panel;
  if(sections.includes(active)){
    const t=c.teams[active];
    panel=post('save',field('tab',active)+select('lead','Section leader',choices.people.filter(p=>p.section===active).map(p=>[p.id,p.name]),t.lead)+select('colead','Co-lead (optional)',choices.people.filter(p=>p.section===active).map(p=>[p.id,p.name]),t.colead)+area('cry','Rallying cry',t.cry,200)+area('banter','Leader banter',t.banter,300)+area('acts','Confirmed marquee acts (one per line)',t.acts,1500)+select('photo','Section photo',photoOptions,t.photo)+select('second','Additional photo',photoOptions,t.second),'Save section draft');
  }else if(active==='Event'){
    panel=post('save',field('tab',active)+area('schedule','Schedule',c.schedule,200)+select('hero','Hero photograph',photoOptions,c.hero)+area('rules','Rules',c.rules,3000)+area('scoring','Scoring details',c.scoring,2000)+`<label><input type="checkbox" name="showScore" ${c.showScore?'checked':''}> Show scoring</label><label><input type="checkbox" name="signup" ${c.signup?'checked':''}> Open volunteer sign-ups once published</label><label><input type="checkbox" name="homeBanner" ${c.homeBanner?'checked':''}> Show the T-NITE banner on the homepage once published</label><label><input type="checkbox" name="listed" ${c.listed?'checked':''}> List T-NITE in site menus and on the Reunion page</label>`,'Save event draft');
  }else{
    const history=await all('SELECT h.revision,h.action,h.changed,r.name FROM tnite_history h JOIN roster r ON r.id=h.actor ORDER BY h.revision DESC');
    panel=`<h2>Draft readiness</h2><ul>${sections.map(s=>`<li><a href="?tab=${s}">Section ${s}</a> · ${c.teams[s].lead?(c.teams[s].cry?'Leader and message ready':'Leader ready; rallying cry optional'):'Needs a leader'}</li>`).join('')}</ul><p>${warnings(c).map(e).join(' · ')}</p><a class="cta" href="${preview}">Review draft for publication</a>
      ${state.live?post('unpublish','','Unpublish event'):''}<h2>Version history</h2>${history.map(h=>`<p>Revision ${h.revision} · ${e(h.action)} · ${e(h.name)} · ${new Date(h.changed).toISOString()}</p>${['restore','publish'].includes(h.action)?post('restore',field('source',h.revision)+'<label><input type="checkbox" name="reviewed" required> Restore this published version</label>','Restore revision '+h.revision):''}`).join('')||'<p>No changes saved yet.</p>'}`;
  }
  return show('T-NITE Studio',`<p><strong>${state.live?'Published':'Hidden from attendees'}</strong> · Draft revision ${state.revision}</p>${u.searchParams.has('saved')?'<p role="status">Changes saved.</p>':''}<nav>${tabs.map(t=>`<a href="?tab=${t}">${sections.includes(t)?'Section ':''}${t}</a>`).join('')}<a href="${preview}">Private preview</a></nav><section class="panel"><h2>${sections.includes(active)?'Section ':''}${active}</h2>${panel}</section>`);
}
