import {escape as e} from './views.mjs';
import {reunionValues} from './reunion.mjs';

export async function standings(all,pilot) {
  const [sections,members,acts,photos]=await Promise.all([
    all('SELECT s.*,r.name FROM reunion_sections s LEFT JOIN roster r ON r.id=s.lead ORDER BY s.section'),
    all(`SELECT rs.section,t.member,t.spouse,t.children,l.details,st.complete_${pilot?'pilot':'public'} AS complete
      FROM roster_sections rs LEFT JOIN reunion_tracker t ON t.member=rs.member AND t.status='attending'
      LEFT JOIN reunion_logistics l ON l.member=rs.member LEFT JOIN profile_completion_state st ON st.member=rs.member`),
    all(`SELECT a.section,a.teaser FROM reunion_acts a JOIN reunion_tracker t ON t.member=a.member AND t.status='attending' ORDER BY a.id DESC`),
    all(`SELECT rs.section,count(DISTINCT a.object_key) AS n FROM active_uploads a JOIN posts p ON p.id=a.post
      JOIN roster_sections rs ON rs.member=a.owner LEFT JOIN topics t ON t.id=p.topic
      WHERE p.hidden=0 AND coalesce(t.hidden,0)=0 GROUP BY rs.section`)
  ]);
  return sections.map(s=>{
    const rows=members.filter(r=>r.section===s.section), attending=rows.filter(r=>r.member!=null);
    const family=attending.map(r=>reunionValues(r,JSON.parse(r.details||'{}')));
    return {...s,alumni:attending.length,spouses:family.reduce((n,r)=>n+(r.spouse==='1'),0),
      kids:family.reduce((n,r)=>n+(Number(r.children)||0),0),profiles:rows.filter(r=>r.complete).length,
      photos:photos.find(r=>r.section===s.section)?.n||0,acts:acts.filter(a=>a.section===s.section)};
  });
}

function archiveFrame(p) {
  return p?`<figure class="tn-print"><img loading="lazy" src="/media/post/${e(encodeURIComponent(p.id))}?w=480" alt="${e(p.caption||p.title)}"><figcaption><a href="/posts/${e(encodeURIComponent(p.post))}">${e(p.title)}</a></figcaption></figure>`:'';
}
export function invitation(sections,own,attending,standalone,config,preview=false) {
  const heading=standalone?'h1':'h2';
  const join=attending&&config.signup?(preview?'<span class="tn-join">Count me in · preview only</span>':'<a class="tn-join" href="/reunion#t-nite">Count me in</a>'): '';
  const photos=sections.flatMap(s=>s.pictures);
  const cards=sections.map(s=>`<article class="tn-team team-${e(s.section)}"><h4>Section ${e(s.section)}</h4><strong>${s.acts.length} act proposal${s.acts.length===1?'':'s'}</strong>
    <span class="tn-initial" aria-hidden="true">${e(s.section)}</span>
    ${s.message?`<p class="tn-quote">“${e(s.message)}”</p>`:''}<p>${e(s.name||'Lead to be announced')}${own===s.section?' · Your section':''}</p>${s.pictures.map(archiveFrame).join('')}</article>`).join('');
  const ranked=[...sections].sort((a,b)=>b.acts.length-a.acts.length);
  const acts=sections.filter(s=>s.featured).map(s=>`<li><b>${e(s.section)}</b><span>${e(s.featured).replaceAll('\n','<br>')}</span></li>`).join('');
  const teasers=sections.flatMap(s=>s.acts.filter(a=>a.teaser).map(a=>`<li><b>${e(s.section)}</b><span>${e(a.teaser)}</span></li>`)).join('');
  return `<section class="tn-war" id="t-nite-wars" aria-labelledby="tn-title">
    <header class="tn-hero"><div class="tn-over">IIM Ahmedabad / Class of ’06 <span>20-year reunion</span></div>
    <div class="tn-bill"><div><${heading} id="tn-title">T-NITE<br><em>Wars</em> Are Back</${heading}>
    <p>Twenty years after the first-year section wars, A, B, C and D take the stage again. This time, the whole family’s in.</p>
    <div class="tn-actions">${join}<a href="#tn-standings">See the standings ↓</a></div></div>
    ${archiveFrame(config.heroPhoto)}</div>
    <nav class="tn-nav" aria-label="T-NITE Wars"><a href="#tn-sections">Sections</a>${acts?'<a href="#tn-acts">Acts</a>':''}${photos.length?'<a href="#tn-archive">Archive</a>':''}<a href="#tn-rules">How to join</a></nav></header>
    <div class="tn-paper"><h3 id="tn-sections">Pick your corner.</h3><div class="tn-teams">${cards}</div>
    <div class="tn-mid">${acts?`<section><h3 id="tn-acts">On the bill</h3><ul class="tn-program">${acts}</ul></section>`:''}
    <section class="tn-score"><h3 id="tn-standings">The standings</h3><p>Active act proposals</p><ol>${ranked.map(s=>`<li><span>Section ${s.section}</span><i style="width:${Math.round((s.acts.length/(ranked[0].acts.length||1))*45)}%"></i><b>${s.acts.length}</b></li>`).join('')}</ol></section></div>
    <details class="tn-strength"><summary>Compare reunion strength</summary><div>${sections.map(s=>`<p><b>Section ${s.section} · ${s.alumni+s.spouses+s.kids} coming</b><br>Alumni ${s.alumni} / Spouses ${s.spouses} / Children ${s.kids}<br>Completed profiles ${s.profiles} / Photos contributed ${s.photos}</p>`).join('')}</div></details>
    ${teasers?`<section class="tn-ideas"><h3>Heard at rehearsal</h3><ul class="tn-program">${teasers}</ul></section>`:''}</div>
    ${photos.length?`<section id="tn-archive" class="tn-archive"><h3>Back on campus.</h3>${photos.slice(0,2).map(archiveFrame).join('')}</section>`:''}
    <section class="tn-finale" id="tn-rules"><div><h3>Your turn on stage.</h3><p>Come solo, bring your spouse or child, or put together a group. A rough idea is enough. Your section lead will follow up before the lineup is set.</p>${config.schedule?`<p><b>Schedule</b> · ${e(config.schedule)}</p>`:''}${config.rules?`<p><b>Rules</b><br>${e(config.rules).replaceAll('\n','<br>')}</p>`:''}${config.showScore && config.scoring?`<p><b>Scoring</b><br>${e(config.scoring).replaceAll('\n','<br>')}</p>`:''}</div>${join}</section>
    </section>`;
}
