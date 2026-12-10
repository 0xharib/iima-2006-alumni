import {fundraisingCSS} from './fundraising.mjs';
import {lsdCSS} from './lsd-style.mjs';
import {tnCSS} from './tnite-style.mjs';
import {reminderSubject,reminderBody} from './reunion-reminder.mjs';
import {isMemorial, memorialName, memorialPhotos, memorialCSS} from './memorial.mjs';
import { galaxyCSS } from './galaxy-client.mjs';
import {navigationLinks,mobileNavigation,mobileNavCSS} from './navigation.mjs';
import { agenda, missingReunionDetails, outings, partySummary, reunionValues } from './reunion.mjs';
import { socialScript } from './social.mjs';
import { fontFaces, theme, tokens } from './theme.mjs';
export const escape = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const e=escape;
const link=(href,label)=>`<a href="${e(href)}">${e(label)}</a>`;
const badge=text=>text?`<small>${e(text)}</small>`:'';
const checkbox=(name,label,checked=false)=>`<label class="check"><input type="checkbox" name="${e(name)}"${checked?' checked':''}> ${e(label)}</label>`;
const select=(name,label,options,selected='')=>`<label>${e(label)}<select name="${name}">${options.map(([value,text])=>`<option value="${e(value)}"${String(value)===String(selected)?' selected':''}>${e(text)}</option>`).join('')}</select></label>`;
const input=(name,label,value='',extra='')=>`<label>${e(label)}<input name="${e(name)}" value="${e(value)}" ${extra}></label>`;
const area=(name,label,value='',extra='')=>`<label>${e(label)}<textarea name="${e(name)}" ${extra}>${e(value)}</textarea></label>`;
export const field=(name,value)=>`<input type="hidden" name="${e(name)}" value="${e(value)}">`;
export const form=(action,body,label,extra='')=>`<form method="post" action="${e(action)}" ${extra}>${body}<button type="submit">${e(label)}</button></form>`;
// "Not me" on the viewer's own automatic tag on a photo: the only control over automatic face tagging.
function notMe(photo,me){
  const mine=JSON.parse(photo.linked_tags||'[]').some(tag=>tag.kind==='person'&&tag.member===me&&tag.origin==='auto');
  return mine?`<div class="face-not-me"><span>You were found in this photo automatically.</span>${form('/faces/not-me',field('media',photo.media)+field('next','/posts/'+String(photo.source||'').split('/').pop()+'#photo-'+photo.media.replaceAll('/','-')),'Not me')}</div>`:'';
}
const action=(url,name,label,values={})=>form(url,field('action',name)+Object.entries(values).map(([key,val])=>field(key,val)).join(''),label,'class="inline"');
const report=(type,target)=>`<details><summary>Report ${e(type)}</summary>${form('/report',field('type',type)+field('target',target)+area('reason','What needs checking?','','required maxlength="1000"'),'Send report')}</details>`;
const list=(items,empty)=>items.length?`<ul class="plain">${items.map(item=>`<li>${item}</li>`).join('')}</ul>`:`<p>${e(empty)}</p>`;
const labelFor=key=>({dorm:'Dorm number',nickname:'Dorm name',city:'Current city',life:'Life, Lately',professionalFocus:'Professional focus',researchHighlight:'Selected work and achievements',firstDayAdvice:'Advice to my first-day self',outsideWork:'Outside work',reunionStory:'Reunion story',anythingElse:'Anything else',printName:'Yearbook name',moment:'A memorable moment'}[key]||key[0].toUpperCase()+key.slice(1));

const profilePrompts = {
  life: ['What has life looked like since WIMWI?', 'Where has life taken you over the last twenty years? Share a few sentences about work, unexpected turns, and what matters to you these days.'],
  family: ['Tell us about your family and life outside work', 'Who shares your world these days? Tell us about your partner, children, parents, pets—or the people and pursuits that make life yours. Add a small detail your batchmates wouldn’t know.'],
  outsideWork: ['What could your batchmates happily talk to you about for hours?', 'A hobby, a passion, a side project, or your latest obsession—give someone a reason to start a conversation.'],
  moment: ['What’s a WIMWI memory that still makes you smile?', 'Take us back to a particular moment: where were you, who was there, and what happened?'],
  firstDayAdvice: ['What would you tell your first-day-at-WIMWI self?', 'With twenty years of hindsight, what advice—or unexpected news—would you share?'],
  anythingElse: ['What else would you like your batchmates to know?', 'An unexpected turn, a proud moment, or something we haven’t asked about.']
};
const profileControl = (name,key,value='') => {
  const prompt=profilePrompts[key], label=prompt?.[0]||labelFor(key);
  return `<label>${e(label)}${prompt?`<small style="display:block;font-weight:400;line-height:1.5;margin:.4rem 0;text-transform:none;letter-spacing:normal">${e(prompt[1])}</small>`:''}<textarea name="${e(name)}" maxlength="4000" rows="${prompt?4:2}" style="min-height:${prompt?'7':'3.5'}rem" placeholder="${prompt?'A few sentences will help your batchmates catch up with you.':''}">${e(value)}</textarea></label>`;
};
const generatedLifeNote="<div class=\"profile-generated-review\" style=\"margin:.8rem 0;padding:.8rem;border:1px solid var(--brick-fired);border-radius:var(--r);background:var(--brick-wash)\"><strong>Make your introduction your own</strong><p style=\"margin:.35rem 0\">This Life, Lately introduction was auto-generated. We encourage you to rewrite it in your own words—tell your classmates what life looks like for you today.</p></div>";
const moreYouIntro = '<h2>A little more you</h2><p>Pick one—or answer them all. These are often the best parts to read.</p>';

const mediaSrc = (media,width) => `/media/${e(media)}?w=${width}`;
const mediaSet = (media,widths) => widths.map(width=>`${mediaSrc(media,width)} ${width}w`).join(', ');
const images=items=>items.length?`<div class="photos">${items.map(row=>`<figure><a href="/media/${e(row.media)}"><img src="${mediaSrc(row.media,256)}" srcset="${mediaSet(row.media,[256,480])}" sizes="(max-width: 520px) 45vw, 200px" loading="lazy" alt="${e(row.caption||'Batch photo')}"></a>${row.caption?`<figcaption>${e(row.caption)}</figcaption>`:''}</figure>`).join('')}</div>`:'<p>No published photos yet.</p>';
const portrait=(person,lazy=true,width=96,sizes='')=>person.portrait
  ? `<img src="${mediaSrc(person.portrait,width)}" ${sizes?`srcset="${mediaSet(person.portrait,[256,480,768])}" sizes="${sizes}"`: ''}alt="" ${lazy?'loading="lazy"':''}>`
  : `<span class="initials" aria-hidden="true">${e(person.name.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join(''))}</span>`;
const reunionTitle='Kal • Aaj • Aur Kal';
const titleCreative=()=>`<span>Kal</span><span aria-hidden="true">•</span><span>Aaj</span><span aria-hidden="true">•</span><span>Aur Kal</span>`;
const shareTitle = 'Kal · Aaj · Aur Kal | IIMA Class of 2006';
const shareDescription = 'Reconnect with classmates, revisit campus memories, and get ready for the IIMA Class of 2006 reunion.';
const shareMeta = (preview={}) => {
  const title=preview.title||shareTitle,description=preview.description||shareDescription;
  return `<meta name="description" content="${e(description)}">
    <meta property="og:type" content="website"><meta property="og:title" content="${e(title)}">
    <meta property="og:description" content="${e(description)}"><meta name="twitter:card" content="summary">
    <meta property="og:site_name" content="IIMA Class of 2006">
    ${preview.url?`<meta property="og:url" content="${e(preview.url)}">`:''}
    <meta property="og:image" content="https://iima-class-of-2006.in/campus/logo.png">
    <meta property="og:image:alt" content="IIM Ahmedabad logo">`;
};
const paths={like:'M20 8c0 4-8 9-8 9S4 12 4 8a4 4 0 0 1 8-1 4 4 0 0 1 8 1Z',comment:'M5 5h14v10h-7l-4 4v-4H5z',tag:'M4 5h9l7 7-7 7-9-9z M8 8h.1',edit:'M3 21l2-6L17 3a2.8 2.8 0 0 1 4 4L9 19z M5 15l4 4 M15 5l4 4',close:'m6 6 12 12M18 6 6 18'};
const iconGraphic = kind => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[kind]}"/></svg>`;
const icon = (kind,label,attrs='') => `<button type="button" class="icon-action" aria-label="${e(label)}" data-tooltip="${e(label)}" ${attrs}>${iconGraphic(kind)}</button>`;
const dormLabel = dorm => /^\d+$/.test(dorm) ? 'Dorm '+dorm : dorm;
const classmate = (row,extra=[]) => {
  const registry = [row.dorm&&dormLabel(row.dorm),...extra].filter(Boolean).join(' · ');
  return `<strong>${e(row.name)}</strong>${row.nickname?`<small class="nickname">“${e(row.nickname)}”</small>`:''}${registry?`<small class="registry">${e(registry)}</small>`:''}`;
};
const completionLabel = timestamp => {
  const day=value=>Math.floor((value+19800000)/86400000);
  const days=Math.max(0,day(Date.now())-day(Number(timestamp)));
  return days===0?'Completed today':days===1?'Completed yesterday':`Completed ${days} days ago`;
};
// Catch-up requests reveal the sender to the recipient and can be accepted.
const checkIcon = '<svg class="icon-inline" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5 9.5 18 20 6"/></svg>', extIcon = '<svg class="icon-inline icon-ext" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M9 7h8v8"/></svg>';
export const themeSwitch = (cls='') => `<form method="post" action="/theme" class="theme-switch ${cls}"><button type="submit" aria-label="Switch between dark and light mode"><span class="to-light">☀ Light mode</span><span class="to-dark">☾ Dark mode</span></button></form>`;
const plural = (n,one,many) => n===1 ? one : many;
const meetCountLine = count => count>0
  ? `<strong class="meet-number">${count}</strong> <span>${plural(count,'WIMWIan is','WIMWIans are')} looking to catch up with you</span>`
  : '<span>Which WIMWIans are you looking to catch up with?</span>';
const meetForm = (action,target,next,label,cls='',request='') => `<form method="post" action="/meet" class="meet-form ${cls}">${field('action',action)}${field('target',target)}${field('next',next)}${request?field('request',request):''}<button type="submit">${label}</button></form>`;
const meetFaces = people => people.slice(0,6).map(person=>`<a class="meet-face" href="/people/${person.id}" title="${e(person.name)}">${portrait(person,true,96)}</a>`).join('');
// Days until the reunion opens in Jaipur (IST); a seal counts down on Home and Reunion.
const reunionStart = Date.parse('2026-12-26T00:00:00+05:30');
const countdown = () => {
  const days = Math.ceil((reunionStart - Date.now()) / 86400000);
  if (days > 0) return `<span class="seal" role="img" aria-label="${days} ${days===1?'day':'days'} to the reunion in Jaipur"><b>${days}</b><small>${days===1?'day':'days'} to Jaipur</small></span>`;
  if (days > -3) return '<span class="seal"><small>Together in Jaipur</small></span>';
  return '';
};
const memoryTags=(post)=> {
  const tags=JSON.parse(post.linked_tags||'[]');
  const item=tag=>link(tag.href,(tag.kind==='person'?'@':'#')+tag.label);
  return tags.length?`<div class="memory-tags">${tags.slice(0,3).map(item).join('')}${tags.length>3?`<details><summary>View ${tags.length-3} more</summary><div>${tags.slice(3).map(item).join('')}</div></details>`:''}</div>`:'';
};
// A memory card: the memory's own tags plus, when it has a single photo, the tags on that photo, each shown once.
const cardTags=post=>{
  const seen=new Set(),tags=[...JSON.parse(post.linked_tags||'[]'),...JSON.parse(post.single_photo_tags||'[]')]
    .filter(tag=>!seen.has(tag.href)&&seen.add(tag.href)).sort((a,b)=>a.kind.localeCompare(b.kind)||a.label.localeCompare(b.label));
  return memoryTags({linked_tags:JSON.stringify(tags)});
};
const tagPanel=()=>`<div class="memory-inline" data-panel-content="tags" hidden>
  <input type="search" data-tag-search aria-label="Add a tag" placeholder="@classmate or #place or event" autocomplete="off">
  <div data-tag-results></div></div>`;
const tagControls=(scope)=>`${icon('tag','Tag '+scope,'data-panel="tags" aria-expanded="false"')}${tagPanel()}
  <div class="memory-result" role="status"></div>`;
const memoryAuthor=post=>`<div class="memory-author"><a href="/people/${post.author}">${portrait({name:post.author_name,portrait:post.author_portrait})}${e(post.author_name)}</a></div>`;

export function profileMemoryRows(rows,person){
  return rows.flatMap(post=>{
    if(post.author===person||post.profile_album_tag)return [post];
    const photos=JSON.parse(post.collage_photos||'[]');
    const links=JSON.parse(post.profile_photo_links||'[]');
    const tagged=[...new Set(links.filter(tag=>tag.kind==='person'&&tag.href==='/people/'+person&&photos.includes(tag.media)).map(tag=>tag.media))];
    return tagged.map(media=>({...post,photo_scope:media,album_photo_total:photos.length,
      collage_photos:JSON.stringify([media]),album_cover:null,
      linked_tags:JSON.stringify(links.filter(tag=>tag.media===media))}));
  });
}

const memoryVideo=(post,preload='none')=>post.video_label
  ?`<video class="memory-video" controls playsinline preload="${preload}" aria-label="${e(post.video_label)}" src="/media/video/${encodeURIComponent(post.id)}">Your browser does not support video playback.</video>`
  :'';

const memoryCards = (rows,priority=false) => rows.map((post,index)=>{
  const photos=JSON.parse(post.collage_photos||'[]');
  const scoped=!!post.photo_scope;
  const album=!scoped&&photos.length>1, photo=post.album_cover?'post/'+post.album_cover:photos[0];
  const title=post.album_title||'Photo album';
  const video=memoryVideo(post);
  const previews=album?[photo,...photos.filter(media=>media!==photo)].slice(0,3):[];
  const albumImages=previews.map((media,slot)=>`<span class="album-preview-tile"><img src="${mediaSrc(media,slot===0?480:256)}" srcset="${mediaSet(media,slot===0?[256,480,768]:[96,256,480])}" sizes="${slot===0?'(max-width: 490px) 63vw, (max-width: 850px) 30vw, 270px':'(max-width: 490px) 32vw, (max-width: 850px) 15vw, 135px'}" alt="" decoding="async" ${priority&&index<3&&slot===0?'fetchpriority="high"':'loading="lazy"'}>${slot===2&&photos.length>3?`<span class="album-more"><strong>+${photos.length-3}</strong><span>more photos</span></span>`:''}</span>`).join('');
  const image=photo?`<img src="${mediaSrc(photo,480)}" srcset="${mediaSet(photo,[480,768,1200])}" sizes="(max-width: 490px) 95vw, (max-width: 850px) 45vw, 400px" data-full-src="/media/${e(photo)}" alt="${e(album?title:'Memory shared by '+post.author_name)}" decoding="async" ${priority&&index<3?'fetchpriority="high"':'loading="lazy"'}>`:'';
  return `<article class="collage-card${photo||video?'':' text-memory'}" data-post="${e(post.id)}"${!scoped&&photos.length===1?` data-single-photo="${e(photo)}"`:''}${scoped?` data-photo-scope="${e(post.photo_scope)}"`:''}>
    ${memoryAuthor(post)}
    <div class="collage-visual">
      ${video|| (album?`<a class="album-cover album-collage album-collage-${previews.length}" href="/posts/${e(post.id)}" aria-label="Open ${e(title)}, ${photos.length} photos">${albumImages}</a>`:
        `<button type="button" class="memory-enlarge" data-enlarge aria-label="View memory from ${e(post.author_name)}">
        ${photo?image:`<span class="memory-quote">${e(post.body)}</span>${post.body.length>240?'<span class="memory-read-more">Read full memory</span>':''}`}</button>`)}
    </div>
    <div class="memory-card-footer">
    ${scoped?`<p class="registry">Photo from ${e(title)}</p>`:''}
    ${album?`<h3 class="memory-album-title">${link('/posts/'+post.id,title)}</h3>`:''}
    ${(photo||video)&&post.body&&!['Shared a yearbook photo.','Shared a photo.'].includes(post.body)?`<p class="memory-caption">${e(post.body)}</p>`:''}
    ${album?`<a class="album-open-link" href="/posts/${e(post.id)}">Tap to open album · ${photos.length} photos <span aria-hidden="true">→</span></a>`:''}
    ${video?`<a class="album-open-link" href="/posts/${e(post.id)}">Open memory <span aria-hidden="true">→</span></a>`:''}
    ${scoped?`<a class="album-open-link" href="/posts/${e(post.id)}#photo-${e(post.photo_scope.replaceAll('/','-'))}">Tap to open album · ${post.album_photo_total} photos <span aria-hidden="true">→</span></a><small style="display:block">Likes and comments are shared with the original memory.</small>`:''}
    <div data-memory-tags>${scoped?memoryTags(post):cardTags(post)}</div>
    <div class="collage-actions">
      <div class="memory-like">${icon('like',post.liked?'Unlike':'Like','data-like aria-pressed="'+!!post.liked+'"')}<span data-count>${post.likes||''}</span></div>
      ${icon('comment','Comment','data-panel="comments" aria-expanded="false"')}
      ${icon('tag','Add tags','data-panel="tags" aria-expanded="false"')}
    </div>
    </div>
    <div class="memory-inline" data-panel-content="comments" hidden><div data-comments></div>
      <form data-social><textarea name="body" aria-label="Comment" placeholder="Write a comment…" maxlength="1200" required></textarea>
      ${field('action','comment')}<button>Post</button></form><button type="button" data-comment-again hidden>Add another comment</button></div>
    <div class="memory-inline" data-panel-content="tags" hidden>
      <input type="search" data-tag-search aria-label="Add a tag" placeholder="@classmate or #place or event" autocomplete="off">
      <div data-tag-results></div></div>
    <div class="memory-result" role="status"></div>

  </article>`;
}).join('');
export const memoryDialog=()=>`<dialog class="memory-dialog" aria-label="Memory">${icon('close','Close','data-close')}<div data-dialog-content></div></dialog>`;
export const memoryBatch=(rows,priority=false)=>`<div class="memory-collage">${memoryCards(rows,priority)||'<p>No memories here yet.</p>'}</div>`;
const collage=(rows,next,priority=false)=>`<div data-feed>${memoryBatch(rows,priority)}</div>
${next?`<a class="feed-more" data-feed-next href="${e(next)}" aria-label="Load more memories">Load more memories</a>`:''}
${memoryDialog()}`;

export function reunionCatchups(rows,wishes,me,unlocked,filter='') {
  const byPerson=new Map();
  for(const wish of wishes){
    const outgoing=wish.member===me;
    if(!outgoing&&!unlocked)continue;
    const key=outgoing?wish.target:wish.member;
    const state=byPerson.get(key)||{confirmed:false,incoming:null,outgoing:false};
    state.confirmed ||= wish.accepted_at!==null && wish.accepted_at!==undefined;
    if(!wish.accepted_at){if(outgoing)state.outgoing=true;else state.incoming=wish.request_id;}
    byPerson.set(key,state);
  }
  const enriched=rows.map(row=>{
    const state=byPerson.get(row.id);
    const catchup=row.id===me?'none':state?.confirmed?'confirmed':state?.incoming?'incoming':state?.outgoing?'outgoing':'none';
    return {...row,catchup,catchup_request:catchup==='incoming'?state.incoming:null};
  });
  const rank={incoming:0,confirmed:1,outgoing:2,none:3};
  return enriched.filter(row=>!filter||(filter==='requested'?['incoming','outgoing'].includes(row.catchup):row.catchup===filter))
    .sort((a,b)=>rank[a.catchup]-rank[b.catchup]||a.name.localeCompare(b.name));
}

// Shared site styles: one static stylesheet served from a content-versioned URL and cached for a year.
// Pages link to it instead of inlining ~80 KB of CSS in every private, uncacheable HTML response.
export const siteCSS = `
  ${tokens}*{box-sizing:border-box}body{margin:0;background:var(--lime);color:var(--ink);font:1rem/1.55 var(--sans)}a{color:var(--brick);text-underline-offset:.18em}button,input,textarea,select{font:inherit}button{cursor:pointer;border:0;border-radius:2rem;background:var(--brick);color:var(--on-brick);padding:.55rem 1rem;margin-block:.4rem}input:not([type=checkbox]),textarea,select{display:block;width:100%;padding:.5rem;border:1px solid var(--line);border-radius:.5rem;background:var(--paper);color:var(--ink)}textarea{min-height:6rem}input[type=checkbox]{margin-right:.35rem}label{display:block;margin:.6rem 0}.check{display:flex;align-items:center}.bar{background:#f1e0cf;border-bottom:1px solid var(--line)}.bar div,main,footer{max-width:960px;margin:auto;padding:1rem clamp(1rem,4vw,2.3rem)}.wordmark{font:700 1.25rem var(--serif);text-decoration:none}nav{display:flex;flex-wrap:wrap;gap:.35rem 1rem;margin-top:.65rem}nav a{font-weight:600}h1,h2,h3{line-height:1.14;font-family:var(--serif)}h1{font-size:clamp(2.3rem,7vw,4.5rem);margin:.65em 0 .3em}h2{font-size:1.65rem}article,fieldset,.panel{background:var(--tile);border:1px solid var(--line);border-radius:.9rem;padding:1rem;margin:1rem 0;min-width:0}article header{display:flex;gap:.5rem 1rem;justify-content:space-between;flex-wrap:wrap}time,small{color:var(--muted)}.plain{list-style:none;padding:0}.plain li{padding:.45rem 0;border-bottom:1px solid var(--line)}.photos{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(145px,100%),1fr));gap:1rem}figure{margin:0}img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:.6rem;display:block;background:var(--tint)}figcaption{font-size:.9rem}.inline{display:inline-block;margin-right:.4rem}.story{white-space:pre-wrap;overflow-wrap:anywhere}.new{font-weight:700}:focus-visible{outline:2px solid var(--brick-fired);outline-offset:2px}summary{cursor:pointer;margin:.5rem 0}dd{margin:0 0 .8rem;white-space:pre-wrap;overflow-wrap:anywhere}dt{font-weight:650}
  ${fontFaces}
  ${theme}
  .bar .account-menu{position:absolute;right:0;top:100%;z-index:5;min-width:10rem;padding:.8rem;background:var(--tile);border:1px solid var(--line);border-radius:.8rem;box-shadow:0 12px 28px #24161030}
  .account{position:relative;margin-left:auto}.account summary{list-style:none;margin:0}.account summary::-webkit-details-marker{display:none}.account summary img,.account summary .initials{width:2.4rem;height:2.4rem;border-radius:50%;aspect-ratio:1;display:grid;place-items:center;background:var(--tint)}
  .account-menu a{display:block;margin-bottom:.4rem}.directory-controls{display:grid;grid-template-columns:2fr 1fr auto;align-items:end;gap:.75rem;margin-bottom:1.25rem}
  .directory-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(10rem,100%),1fr));gap:1rem}.directory-card{display:block;overflow:hidden;background:var(--tile);border:1px solid var(--line);border-radius:1rem;text-decoration:none}.directory-card img,.directory-card .initials{width:100%;aspect-ratio:1;display:grid;place-items:center;background:var(--tint);border-radius:0;font-size:2rem}.directory-card div{padding:.75rem}.directory-card small{display:block}
  .memory-nav{display:flex;flex-wrap:wrap;gap:.6rem 1.3rem;align-items:center;margin-bottom:1rem}.memory-feed{max-width:44rem}
  @media(max-width:600px){.directory-controls{grid-template-columns:1fr 1fr}.directory-controls label:first-child{grid-column:1/-1}}
  ${tnCSS}
  ${lsdCSS}
  ${fundraisingCSS}
  .alumni-home :is(.tn-studio-teaser,.lsd-teaser){position:relative;isolation:isolate;cursor:pointer}
  .alumni-home :is(.tn-tease-btn,.lsd-teaser .lsd-action){position:static}
  .alumni-home :is(.tn-tease-btn,.lsd-teaser .lsd-action)::after{content:"";position:absolute;inset:0;z-index:2}
  .alumni-home :is(.tn-studio-teaser,.lsd-teaser):focus-within{outline:2px solid var(--brick-fired);outline-offset:3px}

  ${mobileNavCSS}
  ${memorialCSS}
  ${galaxyCSS}
  .profile-picture-editor{display:flex;align-items:center;gap:1rem}.profile-picture-editor [data-portrait-preview]{width:92px;flex:0 0 92px;aspect-ratio:1}.profile-picture-editor [data-portrait-preview] img,.profile-picture-editor [data-portrait-preview] .initials{width:100%;height:100%;aspect-ratio:1;border-radius:50%;object-fit:cover;background:var(--tint);display:grid;place-items:center;font-size:1.7rem}.profile-photo-change{display:block;margin:.5rem 0}.profile-picture-editor p{margin:0 0 .5rem}.profile-picture-editor input{max-width:100%}@media(max-width:420px){.profile-picture-editor{align-items:flex-start}.profile-picture-editor [data-portrait-preview]{width:70px;flex-basis:70px}}
  `;
// FNV-1a over the stylesheet: any style change produces a new URL, so immutable caching is safe.
export const siteCSSVersion = (() => {
  let a=0x811c9dc5,b=0x01000193^0x5bd1e995;
  for (let i=0;i<siteCSS.length;i++){const c=siteCSS.charCodeAt(i);a=Math.imul(a^c,0x01000193)>>>0;b=Math.imul(b^c,0x5bd1e995)>>>0;}
  return a.toString(36)+b.toString(36);
})();
export const siteStylesheet = '/styles/site-'+siteCSSVersion+'.css';
export function render(title,body,member,{home=false,active=null,features,sharePreview}={}) {
  const sectionOf = {Memories:'/memories',Classmates:'/people','December reunion':'/reunion',Gallery:'/gallery',Notifications:'/notifications',WhatsApp:'/wa/','WhatsApp Insights':'/wa/','Edit profile':'/people'};
  const current = active || (title===reunionTitle ? '/' : sectionOf[title]);
  const menu=navigationLinks(current,features);
  const slug = current==='/' ? 'home' : current ? current.slice(1).replace(/\/$/,'')||'other' : 'other';
  const banded = ['memories','people','gallery'].includes(slug);
  const footer = member ? `<footer class="site-footer"><div><div class="footer-brand"><p class="reunion-title" aria-label="${reunionTitle}">${titleCreative()}</p>
    <p><span>IIM Ahmedabad · PGP 2004–06</span><span class="footer-tagline">Twenty years on</span></p></div>
    <div class="footer-controls">${themeSwitch('footer-theme')}</div></div></footer>` : '';
  const nav=member?`<nav aria-label="Main navigation"><details class="mobile-menu"><summary aria-label="Menu"><span class="menu-glyph" aria-hidden="true"></span></summary><div>${navigationLinks(current,features)}</div></details><div class="desktop-menu">${menu}</div>
    <a class="notification-bell" href="/notifications" aria-label="Notifications${member.unread?' ('+member.unread+' unread)':''}">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>
      ${member.unread?`<span aria-hidden="true">${member.unread>99?'99+':member.unread}</span>`:''}</a>
    <details class="account"><summary aria-label="My profile menu">${portrait(member,false)}</summary>
      <div class="account-menu">${link('/people/'+member.id,'View profile')}
      ${member.role==='admin'?link('/admin','Admin View'):''}${themeSwitch('in-menu')}${form('/logout','','Log out')}</div></details></nav>`:'';
  return new Response(`<!doctype html><html lang="en" data-theme="dark"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${e(title)} · IIMA ’06</title><link rel="icon" href="/campus/logo.png"><link rel="preload" href="/fonts/source-serif-4.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/source-sans-3.woff2" as="font" type="font/woff2" crossorigin>${shareMeta(sharePreview)}<link rel="stylesheet" href="${siteStylesheet}"><body class="${home?'home ':''}${member?'member-site has-mobile-nav ':''}page-${slug}${banded?' page-band':''}"><header class="bar"><div class="mast"><a class="wordmark" href="/" aria-label="IIMA Class of 2006, home"><img src="/campus/logo.png" alt=""><span class="wm-iima">IIMA</span><span class="wm-class">Class of 2006</span></a>${nav}</div></header><main>${home?'':'<h1>'+e(title)+'</h1>'}${body}</main>${footer}${member?mobileNavigation(current,features):''}${member?'<script data-member="'+member.id+'" src="/social.js?v=27" defer></script>':''}</body></html>`,{headers:{'Content-Type':'text/html; charset=utf-8'}});
}
export function whatsappRequirements(details, photos={}) {
  return [['dorm','Dorm number'],['nickname','Dorm name'],['city','Current city'],['life','Life, Lately'],['family','Family']]
    .map(([key,label])=>({key,label,complete:!!String(details[key]??'').trim()}))
    .concat(['then','now'].map(slot=>({key:slot,label:slot==='then'?'Then photo (2006)':'Now photo (2026)',complete:!!photos[slot]})));
}
export function whatsappUnlock(checks, me, own=false, details={}) {
  const missing=checks.filter(check=>!check.complete), complete=!missing.length;
  if(own){
    const extraKeys=['company','education','outsideWork','moment','firstDayAdvice','anythingElse'];
    const extra=extraKeys.map(key=>({key,label:profilePrompts[key]?.[0]||labelFor(key),complete:!!String(details[key]??'').trim()}));
    const extraDone=extra.filter(item=>item.complete).length;
    const firstExtra=extra.find(item=>!item.complete);
    return `<div class="profile-completion-scores">
    <section class="panel profile-completion-summary" id="whatsapp-unlock" aria-labelledby="profile-progress-title">
      <div class="profile-progress-heading"><h2 id="profile-progress-title">Minimum requirements completion</h2><strong>${checks.length-missing.length} / ${checks.length}</strong></div>
      <progress max="${checks.length}" value="${checks.length-missing.length}" aria-label="Minimum requirements completion"></progress>
      ${complete?'<p><strong>Your essentials are all set.</strong> Memories, WhatsApp Insights and incoming catch-up names are unlocked. Enjoy reconnecting!</p><a href="/wa/">Explore WhatsApp Insights</a>':`<p>You’re on your way. These five details and two photos unlock memories, WhatsApp Insights and the names of classmates who want to catch up with you.</p><a class="cta profile-primary" href="/profile#profile-field-${missing[0].key}">Continue your profile</a>`}
      ${details.lifeGenerated?`${generatedLifeNote}<a href="/profile#profile-field-life">Rewrite my introduction</a>`:''}
      <details class="profile-all-requirements"><summary>${complete?'Your seven essentials':'What’s left to add?'}</summary><ul class="unlock-checklist">${checks.map(check=>`<li><span aria-hidden="true">${check.complete?'✓':'○'}</span><a href="/profile#profile-field-${check.key}">${e(check.label)}</a><small>${check.complete?'Complete':'Required'}</small></li>`).join('')}</ul></details>
    </section>
    <section class="panel profile-completion-summary" aria-labelledby="additional-progress-title">
      <div class="profile-progress-heading"><h2 id="additional-progress-title">Additional info completion</h2><strong>${extraDone} / ${extra.length}</strong></div>
      <progress max="${extra.length}" value="${extraDone}" aria-label="Additional info completion"></progress>
      <p>${extraDone===extra.length?'<strong>There’s so much more of you here now.</strong> Thank you for giving your classmates more stories and conversation starters.':extraDone?'<strong>Your story is taking shape.</strong> Another memory, a passion, or an unexpected turn helps classmates get to know the person you are today.':'<strong>A little more you goes a long way.</strong> Share a memory, a passion, or a little about your journey. Give your classmates something to smile about—or ask you about.'}</p>
      <p><small>Always optional. Your access is unlocked by the minimum requirements alone. This score counts details shared, not how much you write.</small></p>
      <a href="/profile#${firstExtra?'profile-field-'+firstExtra.key:'a-little-more-you'}">${extraDone===extra.length?'Revisit your stories':'Add a little more you'}</a>
      <details class="profile-all-requirements"><summary>Six ways to share more</summary><ul class="unlock-checklist">${extra.map(item=>`<li><span aria-hidden="true">${item.complete?'✓':'○'}</span><a href="/profile#profile-field-${item.key}">${e(item.label)}</a><small>${item.complete?'Shared':'Optional'}</small></li>`).join('')}</ul></details>
    </section></div>`;
  }
  const target=key=>'/profile#profile-field-'+key;
  return `<section class="panel whatsapp-unlock" id="whatsapp-unlock" aria-labelledby="whatsapp-unlock-title">
    <h2 id="whatsapp-unlock-title">${complete?'Your WhatsApp Insights are unlocked':own?'Complete these 7 items to unlock everything':'Complete your profile to unlock WhatsApp Insights'}</h2>
    <p>${complete?'Your memories, WhatsApp Insights and catch-up requests are unlocked.':own?'Unlock memories, WhatsApp Insights and the names of classmates who want to catch up. Only the five details and two photos below are required.':'Discover your WhatsApp story and the batch’s years together. Complete these five details and both photos.'}</p>
    ${complete?'':`<p><strong>${checks.length-missing.length} of ${checks.length} requirements complete</strong></p><ul class="unlock-checklist">${checks.map(check=>`<li class="${check.complete?'is-complete':'is-required'}"><span aria-hidden="true">${check.complete?'✓':'○'}</span> ${check.complete?`<span>${e(check.label)}</span>`:`<a href="${target(check.key)}">Add ${e(check.label)}</a>`} <small>${check.complete?'Complete':'Required'}</small></li>`).join('')}</ul><p class="unlock-optional-note">Your profile picture, company, education and optional questions are not required.</p>`}
    <a class="cta profile-primary" href="${complete?'/wa/':target(missing[0].key)}">${complete?'View WhatsApp Insights':own?'Edit profile':'Complete my profile'}</a>
  </section>`;
}
export function catchupLocked(count,me,compact=false) {
  if(compact)return `<div class="catchup-inline-mask"><div class="catchup-mask" inert aria-hidden="true"><span class="catchup-mask-person"><i></i><b>A classmate</b></span></div><p>Names unlock when your profile is complete. <a href="#whatsapp-unlock">View requirements</a></p></div>`;
  return `<div class="catchup-locked"><div class="catchup-mask" inert aria-hidden="true">${Array.from({length:Math.min(count,3)},()=>'<span class="catchup-mask-person"><i></i><b>A classmate</b></span>').join('')}</div><p><strong>${count} ${count===1?'classmate wants':'classmates want'} to catch up with you</strong></p><p>Complete your profile to see who and respond.</p><a class="cta profile-primary" href="/people/${me}?complete=whatsapp#whatsapp-unlock">Complete my profile</a></div>`;
}
export function memoriesCompletionPrompt(content,checks,me) {
  const missing=checks.filter(item=>!item.complete);
  if(!missing.length)return content;
  return `<section class="memories-gate" aria-label="Memories available after profile completion">
    <div class="memories-gate-content" inert aria-hidden="true">${content}</div>
    <div class="memories-gate-prompt" role="region" aria-labelledby="memories-gate-title">
      <span class="registry">Your batch’s stories await</span>
      <h2 id="memories-gate-title">Complete your profile to access memories</h2>
      <p>Add your details and Then / Now photos to explore the batch’s stories, photos and WhatsApp Insights.</p>
      <p class="memories-gate-progress"><strong>${checks.length-missing.length} of ${checks.length} complete</strong></p>
      <progress max="${checks.length}" value="${checks.length-missing.length}" aria-label="Profile completion"></progress>
      <a class="cta profile-primary" href="/people/${me}?complete=whatsapp#whatsapp-unlock">Complete my profile</a>
      <p class="memories-gate-needed">Still needed</p>
      <ul class="memories-gate-requirements">${missing.map(item=>`<li>${e(item.label)}</li>`).join('')}</ul>
    </div>
  </section>`;
}
// "From the 2006 yearbook": the printed photo, heading and write-up. The owner can hide it; an admin can too (audited).
function iimagesSection(row,entry,own,isAdmin){
  if(!entry)return '';
  const ownerForm=(action,label)=>form('/profile',field('action',action),label);
  const adminForm=(action,label)=>`<details class="iimages-admin"><summary>Admin</summary>${form('/admin',field('action',action)+field('target',String(row.id))+input('reason','Reason','','required'),label)}</details>`;
  if(entry.hidden)return `<section class="profile-section profile-iimages is-hidden" id="iimages-2006"><p>${own?'Your 2006 write-up is hidden from batchmates.':'This 2006 write-up is hidden from batchmates.'}</p>
    ${own?ownerForm('iimages-show','Show it again'):isAdmin?adminForm('iimages-show','Show it again'):''}</section>`;
  const paras=String(entry.writeup).split(/\n\s*\n/).map(p=>p.trim()).filter(Boolean).map(p=>'<p>'+e(p).replace(/\n/g,'<br>')+'</p>').join('\n');
  return `<section class="profile-section profile-iimages" id="iimages-2006"><div class="profile-section-head"><h2>From the 2006 yearbook</h2><span class="registry">iimages 2006</span></div>
    <div class="iimages-body${entry.hasPhoto?'':' no-photo'}">${entry.hasPhoto?`<a class="iimages-photo" href="/media/iimages/${row.id}"><img src="/media/iimages/${row.id}?w=480" alt="${e(row.name)} in the 2006 yearbook" loading="lazy"></a>`:''}
    <div class="iimages-text"><h3>${e(entry.heading)} <span>· ${e(entry.dorm)}</span></h3>
${paras}</div></div>
    ${own?ownerForm('iimages-hide','Hide my 2006 write-up'):isAdmin?adminForm('iimages-hide','Hide this 2006 write-up'):''}</section>`;
}

export const page={
  socialScript,
  pickerScript:`const box=document.querySelector('#name-search'); const results=document.querySelector('#name-results'); let revision=0;
    let timer=0, pending=null;
    // Debounce typing and cancel the previous lookup; a stale answer never replaces a newer one.
    box.addEventListener('input',()=>{clearTimeout(timer); pending?.abort(); const request=++revision; const q=box.value.trim(); results.replaceChildren(); if(q.length<2)return;
    timer=setTimeout(async()=>{ const controller=pending=new AbortController(); const deadline=setTimeout(()=>controller.abort(),8000);
    try { const response=await fetch('/names?q='+encodeURIComponent(q),{signal:controller.signal}); const names=await response.json(); if(request!==revision)return;
    for(const item of names){ const li=document.createElement('li'), a=document.createElement('a'); a.textContent=item.name; a.href='/signin?id='+item.id+'&next='+encodeURIComponent(box.dataset.next); li.append(a); results.append(li); }
    if(!names.length) results.textContent='No matching names.'; } catch { if(request===revision)results.textContent='Search unavailable. Try again.'; } finally { clearTimeout(deadline); } },180);});
    document.addEventListener('submit',async event=>{
      const form=event.target;
      if (form.getAttribute('action')!=='/request-link') return;
      event.preventDefault();
      const button=form.querySelector('button'), feedback=form.previousElementSibling;
      button.disabled=true;
      try {
        const response=await fetch(form.action,{method:'POST',body:new FormData(form)});
        if (!response.ok) throw new Error('Request failed');
        const result=new DOMParser().parseFromString(await response.text(),'text/html').querySelector('.selection');
        if (!result) throw new Error('Missing result');
        form.closest('.selection').replaceWith(result);
      } catch {
        feedback.textContent='Could not request a link. Please try again.';
        button.disabled=false;
      }
    });`,
  home(rows,next,key,me,meet={available:false},unlock=[],fresh=[],nudge=false,hasMemorial=false,tnite="",literary="",fundraising="",galaxy=""){
    return `<div class="alumni-home"><section class="campus-hero"><div>
      <p class="class-label">IIM Ahmedabad · Class of 2006</p><h1 class="reunion-title" aria-label="${reunionTitle}">${titleCreative()}</h1>
      <p class="hero-lede">Twenty years since LKP. Find your batchmates, trade the old stories, and see you in Jaipur.</p>
      <div class="hero-actions"><a class="cta cta-primary" href="/compose" data-compose-open>Share a memory</a><a class="cta cta-quiet" href="/people/${me}">Edit profile</a></div>
      </div>${countdown()?`<a class="seal-link" href="/reunion">${countdown()}</a>`:''}</section>
      ${tnite}
      ${fundraising}
      ${literary}
      ${nudge?`<p class="face-nudge"><a href="/people/${me}">Add a profile picture to be found in batch photos</a></p>`:''}
      ${galaxy}
      <section class="home-classmates home-fresh" aria-labelledby="fresh-profiles-title"><div class="section-head"><h2 id="fresh-profiles-title">Freshly completed profiles</h2>${link('/people','See all')}</div>
        ${fresh.length?`<div class="fresh-browse"><span>Latest first · ${fresh.length} profiles</span><div><button type="button" data-fresh-step="-1" aria-label="Previous completed profiles" disabled>←</button><button type="button" data-fresh-step="1" aria-label="Next completed profiles">→</button></div></div><div class="people-grid" role="region" aria-label="Freshly completed profiles, newest first. Swipe or use the arrows to browse" data-fresh-strip tabindex="0">${fresh.map(row=>`<a class="person-tile" href="/people/${row.id}">${portrait(row,true,256)}<div>${classmate(row,row.city?[row.city]:[])}${row.completed_at||row.completion_basis==='observed'?`<small class="completed-label">${row.completed_at?completionLabel(row.completed_at):'Recently completed'}</small>`:''}</div></a>`).join('')}</div>`:'<p class="fresh-empty">Completed profiles will appear here. Be one of the first to share your story.</p>'}
      </section>
      ${meet.available?`<section class="meet-banner" aria-label="Looking to catch up">
        <p class="meet-count">${meetCountLine(meet.count)}</p>
        <div class="meet-mine">${meet.picked.length?`<span class="meet-faces">${meetFaces(meet.picked)}</span><span class="registry">You’ve picked ${meet.picked.length}</span>`:'<span class="meet-hint">Send a catch-up request to the WIMWIans you want to meet in Jaipur. They’ll be notified and can accept it.</span>'}
          <a class="cta cta-primary" href="/people/${me}#meet">${meet.picked.length?'Add more':'Choose who to catch up with'}</a></div>
      </section>`:''}
      ${hasMemorial?`<a class="memorial-feature" href="/remembering-sachin"><img src="/memorial-photo/then" alt="" loading="lazy"><div><small class="memorial-label">Remembering Sachin</small><h2>Always one of us.</h2><p>A friend, a brother, a character. Read his story and share a memory.</p></div></a>`: ''}<section class="home-memories"><div class="section-head"><h2>Memories</h2><div class="memory-nav"><a href="/compose" data-compose-open>Add memory</a>${link('/memories','See all')}</div></div>${memoriesCompletionPrompt(collage(rows,next),unlock,me)}</section>
      ${page.composeDialog(key)}
    </div>`;
  },
  memorial(row,stories,key,tribute=[]){
    const pic=(name,alt='')=>`<img src="/memorial-photo/${name}" alt="${e(alt)}" loading="lazy">`;
    const figures={1:'college',2:'friends-1',3:'holi',4:'graduation',6:'family-1'};
    return `<div class="memorial"><header class="memorial-hero"><div class="memorial-portraits">${pic('then','Sachin in 2006')}${pic('now','Sachin in later years')}</div><div class="memorial-hero-copy"><p class="memorial-label">In loving memory</p><h1>Sachin Kumar Suman</h1><h2>A Friend, A Brother, A Character!</h2><p>D21 · Section C · Class of 2006</p><a class="cta" href="/compose?person=${row.id}">Share a memory of Sachin</a></div></header><div class="memorial-content"><article class="memorial-article">${tribute.map(([heading,body],i)=>`${heading?'<h2>'+e(heading)+'</h2>':''}${body.split('\n\n').map(p=>'<p>'+e(p)+'</p>').join('')}${figures[i]?'<figure>'+pic(figures[i])+'</figure>':''}`).join('')}</article><aside class="memorial-aside"><section class="profile-section profile-memories"><div class="section-head"><h2>Memories of Sachin</h2><a href="/compose?person=${row.id}">Add a memory</a></div>${stories.length?memoryBatch(profileMemoryRows(stories,row.id)):'<p>Share a story, photograph or a few words about Sachin.</p>'}</section><section><h2>Through the years</h2><div class="memorial-gallery">${memorialPhotos.map(name=>`<a href="/memorial-photo/${name}">${pic(name,'Photograph from Sachin’s life')}</a>`).join('')}</div></section></aside></div>${memoryDialog()}</div>`;
  },
  memories(rows,next,q,key,checks=[],me){return `<div class="memory-toolbar">
    <form method="get" action="/memories"><label><span class="memory-search-label">Search memories</span><input aria-label="Search memories" type="search" name="q" value="${e(q)}" placeholder="Search memories"></label><button>Search</button></form>
    <a href="/compose" class="profile-primary share-memory" data-compose-open>Add memory</a></div>
    ${memoriesCompletionPrompt(collage(rows,next,true),checks,me)}
    ${page.composeDialog(key)}`;},
  gallery(photos,memories=[],person=null){return `<div class="memory-nav">${link('/memories','Back to memories')}</div>${memoryBatch(person===null?memories:profileMemoryRows(memories,person))}${memoryDialog()}${photos.length?`<section class="panel"><h2>Profile and yearbook photos</h2><p>These are profile photos rather than posted memories.</p>${images(photos)}</section>`:''}`;},
  memoryCards, memoryTags, cardTags,
  performanceList(acts){
    return '<h1>T-Nite performance proposals</h1>'+ (acts.length ? acts.map(act=>
      `<article><h2>${e(act.title)}</h2><p>Section ${e(act.section)} · Submitted by <a href="/people/${act.member}">${e(act.name)}</a> · ${e(act.performer)} · ${act.minutes?e(act.minutes)+' min':'Duration undecided'}</p>${act.notes?`<p>Setup: ${e(act.notes)}</p>`:''}</article>`).join('') : '<p>No proposals yet.</p>');
  },
  tniteVolunteers(entries){
    return entries.length?entries.map(row=>`<article><h2><a href="/people/${row.id}">${e(row.name)}</a> · Section ${e(row.section)}</h2><p>${row.alumni} alumni · ${row.spouses} spouses · ${row.kids} kids</p>${row.note?`<p>${e(row.note)}</p>`:''}${row.ideaLines?.length?`<ul>${row.ideaLines.map(([k,v])=>`<li><b>${e(k)}:</b> ${e(v)}</li>`).join('')}</ul>`:''}</article>`).join(''):'<p>No volunteers yet.</p>';
  },
  reunion(member,tracker,saved,directory,showSaved,review=false,enabled=false,accepting=false){
    const values = reunionValues(tracker,saved);
    const party = partySummary(values.spouse,values.children);
    const missing = missingReunionDetails(values), missingDetails = missing.length>0;
    // Same critical fields as missingReunionDetails: four for everyone, two more with a partner, two per child.
    const critical = 4 + (values.spouse==='1'?2:0) + 2*(Number(values.children)||0), done = critical-missing.length;
    const yesNo = [['','Choose an option'],['1','Yes'],['0','No']];
    const names = [['','Choose an option'],...Array.from({length:11},(_,i)=>[String(i),String(i)])];
    const performances = enabled ? `<section class="reunion-section" id="t-nite"><p class="class-label">Four sections. One stage.</p><h2 class="tn-form-title">T-NITE Wars are back.</h2>
      <p><a href="/tnite">See the section leaderboards</a></p>
      ${tracker&&accepting?'<p><a class="cta" href="/tnite#tn-volunteer">Volunteer for T-NITE</a></p>':''}
      ${review?'<p><a href="/tnite/volunteers">View section volunteers</a></p>':''}</section>` : '';
    const entries = rows => rows.map(([time,title,location])=>`<li><span>${e(time)}</span><div><strong>${e(title)}</strong>${location?`<small>${e(location)}</small>`:''}${enabled && accepting && tracker && title==='T-Nite Section Wars'?'<small><a href="/tnite#tn-volunteer">Volunteer for T-NITE</a></small>':''}</div></li>`).join('');
    const row = (key,label,value,options,type='text',prompt='') => {
      const shown=options && value ? options.find(([id])=>id===value)?.[1] : value;
      const control=options?select('value',label,options,value):input('value',label,value,`type="${type}" maxlength="120"${type==='number'?' min="0" max="25"':''}`);
      return `<div class="editable-field${prompt&&!shown?' reunion-needs-detail':''}"><dt>${e(label)}</dt><dd class="field-display">${e(shown||prompt||'Not provided')}</dd>
        <details class="inline-edit"><summary aria-label="Edit ${e(label)}" title="Edit ${e(label)}">${iconGraphic('edit')}</summary>
        ${form('/reunion',field('field',key)+control,'Save')}</details></div>`;
    };
    const group = (title,rows,id='') => `<div class="reunion-group" id="${e(id||title.toLowerCase().replaceAll(' ','-'))}"><h3>${e(title)}</h3><dl class="reunion-fields">${rows}</dl></div>`;
    const kids = Array.from({length:Number(values.children)||0},(_,i)=>{
      const kid=values.kids?.[i]||{};
      return group('Child '+(i+1),
        row('kidName'+i,'Name',kid.name)+row('kidGender'+i,'Gender',kid.gender)+
        row('kidAge'+i,'Age',kid.age,null,'number','Add age for activity planning')+row('kidShirt'+i,'T-shirt size',kid.shirt,null,'text','Add size for the reunion kit'),i===0?'reunion-children':'');
    }).join('');
    return `<div class="reunion-page">
      <header class="reunion-cover"><p class="class-label">IIM Ahmedabad · Class of 2006</p>
        <h1 class="reunion-title" aria-label="${reunionTitle}">${titleCreative()}</h1>
        <p>20-year reunion · 26–28 December 2026 · Taj Amer, Jaipur</p>
        ${countdown()}
      </header>
      ${tracker?`<section class="reunion-confirmation" aria-label="Attendance confirmation">
        <strong>You’re confirmed for the reunion, ${e(member.name)}.</strong>
        ${party?`<p>${e(party)}</p>`:''}
        <div class="reunion-progress"><progress max="${critical}" value="${done}" aria-label="Reunion details complete">${done} of ${critical}</progress><span class="registry">${done} of ${critical} key details complete</span></div>
        ${missingDetails?'<p class="reunion-missing">Your attendance details are missing some important information. Please help us complete this.</p>':''}<a href="#reunion-details" data-reunion-details-open>Review your reunion details</a>
      </section>`:''}
      ${(!tracker||values.spouse!=='1'||Number(values.children)<2)? `<section class="reunion-section" id="memorabilia-sizes"><h2>${tracker?'Optional family T-shirts':'Memorabilia Kit – T-shirt Sizes'}</h2>
        <p>${tracker?'Ordering T-shirts for family members who aren’t attending? Select their sizes below.':'If you are purchasing the reunion memorabilia kit separately, please provide your T-shirt sizes.'} All selections are optional and do not confirm an order.</p>
        ${showSaved?'<p class="reunion-saved" role="status">Your T-shirt preferences are saved.</p>':''}
        ${!tracker?group('Your T-shirt',row('merchShirt','Your T-shirt size',saved?.merch?.shirt)):''}
        ${group('Optional add-ons',(!tracker||values.spouse!=='1'?row('merchSpouse','Spouse T-shirt',saved?.merch?.spouse,yesNo)+
          (saved?.merch?.spouse==='1'?row('merchSpouseShirt','Spouse T-shirt size',saved?.merch?.spouseShirt):''):'')+
          (!tracker||Number(values.children)<2?row('merchChildren','Number of kids’ T-shirts',saved?.merch?.children,[['','Choose an option'],['0','None'],['1','1 child'],['2','2 children']].filter(([n])=>!tracker||!n||Number(n)<=2-Number(values.children)))+
          Array.from({length:Math.min(Number(saved?.merch?.children)||0,tracker?Math.max(0,2-Number(values.children)):2)},(_,i)=>row('merchKid'+i,'Child '+(i+1)+' T-shirt size',saved?.merch?.kids?.[i])).join(''):''))}
      </section>`:''}
      <section class="reunion-section" id="reunion-agenda"><h2>Reunion agenda</h2>
        <div class="reunion-days">${agenda.map(([date,theme,iso,rows,parallel])=>`<details>
          <summary><time datetime="${iso}">${e(date)}</time><span>${e(theme)}</span></summary>
          <ol class="reunion-timeline">${entries(rows)}</ol>
          ${parallel.length?`<h3>Activities for families and alumni</h3><ol class="reunion-timeline">${entries(parallel)}</ol>`:''}
        </details>`).join('')}</div>
      </section>
      ${performances}
      ${tracker?`<section class="reunion-section" id="reunion-details">
        <details class="reunion-details-panel"${missingDetails||showSaved?' open':''}><summary><h2>Your reunion details</h2><span>${missingDetails?missing.length+' details to complete':'Complete · review or edit'}</span></summary>
        ${missingDetails?'<p class="reunion-priority"><strong>Please complete the highlighted fields.</strong> The reunion team needs this information to plan for you and your guests.</p>':''}
        <p>Use the pencil next to a field to update it. Your responses are visible to you and the reunion admins.</p>
        ${showSaved&&saved?'<p class="reunion-saved" role="status">Your reunion details are saved.</p>':''}
        ${group('Your group',
          `<div class="editable-field"><dt>Your name</dt><dd>${e(member.name)}</dd></div>`+
          row('shirt','Your T-shirt size',values.shirt,null,'text','Add size for your reunion kit')+
          row('spouse','Is your spouse or partner joining?',values.spouse,yesNo,'text','Confirm who’s joining')+
          row('children','How many children are joining?',values.children,names,'text','Confirm number of children')+
          row('help','Is a nanny or helper joining?',values.help,yesNo))}
        ${values.spouse==='1'?group('Spouse or partner',
          row('spouseName','Name',values.spouseName)+row('spouseShirt','T-shirt size',values.spouseShirt,null,'text','Add size for the reunion kit')+
          row('outing','Sunday outing',values.outing,outings,'text','Choose an outing or select Skip the outing')):''}
        ${kids}
        ${group('Hotel arrival and departure',
          row('bothNights','Staying both reunion nights?',values.bothNights,yesNo,'text','Confirm your hotel stay')+
          row('arrivalDate','Arrival date',values.arrivalDate,null,'date')+
          row('arrivalTime','Arrival time',values.arrivalTime,null,'time')+
          row('departureDate','Departure date',values.departureDate,null,'date')+
          row('departureTime','Departure time',values.departureTime,null,'time'))}
        </details>
      </section>`:''}
      <section class="reunion-section" id="reunion-attendees"><h2>Classmates attending</h2>${directory}</section>

    </div>`;
  },
  directory(rows,statuses,q,status,dorms,dorm,reunion=false,sections=[],section='',catchup='',next='/reunion#reunion-attendees',total=rows.length,more=''){
    return `<div class="classmates-directory"><form class="directory-controls" data-directory-filters method="get" action="${reunion?'/reunion#reunion-attendees':'/people'}">
      ${input('q','Name, nickname or dorm',q)}${reunion?'':select('status','Attendance',[['','All classmates'],...Object.entries(statuses).filter(([,label])=>label)],status)}
      ${dorms.length?select('dorm','Dorm',[['','All dorms'],...dorms.map(({dorm})=>[dorm,/^\\d+$/.test(dorm)?'Dorm '+dorm:dorm])],dorm):''}
      ${select('section','Section',[['','All sections'],...sections.map(({section})=>[section,section])],section)}
      ${reunion?select('catchup','Catch up status',[['','Everyone attending'],['confirmed','Confirmed'],['requested','Requested · either direction'],['incoming','Awaiting your confirmation'],['outgoing','Awaiting their confirmation'],['none','No request']],catchup):''}<button>Search</button></form>
      ${reunion?'<p class="registry">Awaiting your confirmation first, then confirmed catch-ups, then requests you’ve sent.</p>':''}
      ${rows.length?`<p class="registry directory-count">${total} ${reunion?'attending':total===1?'classmate':'classmates'}</p><div class="directory-grid">${page.directoryCards(rows,statuses,reunion,next)}</div>${more?`<p class="directory-more"><a class="cta" href="${e(more)}" data-directory-more>Show more classmates</a></p>`:''}`:status==='attending'?'<p>No classmates are marked as attending for these filters.</p>':'<p>No classmates match.</p>'}</div>`;
  },
  directoryCards(rows,statuses,reunion=false,next='/reunion#reunion-attendees'){
    const labels={confirmed:'Catch up confirmed',incoming:'Catch up requested',outgoing:'Catch up requested'};
    return `${rows.map(row=>{
        const content=`<a class="directory-card" href="/people/${row.id}"><span style="display:block;position:relative">${isMemorial(row.name)?'<img src="/memorial-photo/then" alt="" loading="lazy">':portrait(row,true,256,'(max-width:650px) 42vw, 220px')}${reunion&&labels[row.catchup]?`<span style="position:absolute;bottom:.4rem;left:.35rem;right:.35rem;padding:.3rem .4rem;border-radius:.35rem;background:${row.catchup==='confirmed'?'#244e40':'#29221f'};color:#fff;font-size:.75rem;line-height:1.3;text-align:center;font-weight:600">${labels[row.catchup]}</span>`:''}</span><div>${classmate(row,row.section?['Section '+row.section]:[])}${isMemorial(row.name)?'<small class="memorial-label">In Memoriam</small>':''}${!reunion&&!isMemorial(row.name)&&row.status==='attending'?`<small class="attend-yes">${e(statuses[row.status]||'Attending')}</small>`:''}</div></a>`;
        return reunion?`<div class="reunion-catchup-card" style="min-width:0">${content}${row.catchup==='incoming'?meetForm('accept',row.id,next,'Confirm catch up','reunion-confirm-catchup',row.catchup_request):row.catchup==='outgoing'?'<small style="display:block;padding:.3rem .5rem">Awaiting their confirmation</small>':''}</div>`:content;
      }).join('')}`;
  },
  person(row,status,details,photos,stories,me,pilot,composeKey,profilePhotos={},meet={available:false},faces=false,yearbook=null,isAdmin=false,galaxy=''){
    const own = me === row.id;
    stories=profileMemoryRows(stories,row.id);
    const received = stories.filter(post=>post.author!==row.id);
    const shared = stories.filter(post=>post.author===row.id);
    const facts = ['dorm','nickname','city','country','company','education','section','family'];
    const hasValue = key => typeof details[key]==='string' && details[key].trim();
    const inHero = ['dorm','nickname','section'];
    // Visitors see only what is filled in, without repeating the hero's dorm, nickname and section.
    // Owners see their filled fields in place and every empty one gathered under "Complete your page".
    const factKeys = facts.filter(key=>hasValue(key)&&!inHero.includes(key));
    const allEntryKeys = Object.keys(details).filter(key=>!facts.includes(key)&&key!=='displayName'&&(hasValue(key)||(own&&key!=='researchHighlight')));
    const entryKeys = allEntryKeys.filter(key=>hasValue(key)&&key!=='life');
    const todoKeys = [];
    const requirements=whatsappRequirements(details,profilePhotos),requiredKeys=new Set(['dorm','nickname','city','life','family']);
    const requiredTodo=todoKeys.filter(key=>requiredKeys.has(key)),optionalTodo=todoKeys.filter(key=>!requiredKeys.has(key));
    const requiredMark=key=>own&&requiredKeys.has(key)&&!hasValue(key)?'<span class="required-badge">Required to unlock</span>':'';
    const linkedin = /^https:\/\/(?:www\.)?linkedin\.com\/in\//i.test(row.linkedin||'')
      ? `<a class="profile-secondary" href="${e(row.linkedin)}" rel="noreferrer">LinkedIn${extIcon}</a>` : '';
    const profileLinks = (Array.isArray(row.profileLinks) ? row.profileLinks : []).flatMap(item => {
      if (typeof item?.label !== 'string' || !item.label.trim() || typeof item.url !== 'string') return [];
      try {
        const url = new URL(item.url);
        return url.protocol === 'https:' && !url.username && !url.password
          ? [`<li><a href="${e(url.href)}" rel="noreferrer">${e(item.label)}${extIcon}</a></li>`]
          : [];
      } catch { return []; }
    });
    const edit = () => '';
    const entry = key => {
      const label = ({dorm:'Dorm number',nickname:'Dorm name'})[key] || labelFor(key);
      return `<div ${own?`id="profile-field-${key}" data-required-field="${key}" ${requiredKeys.has(key)&&!hasValue(key)?'data-required-missing':''}`:''} class="editable-field${key==='moment'?' entry-moment':''}${own&&requiredKeys.has(key)&&!hasValue(key)?' profile-required-missing':''}"><dt>${e(key==='city'?'Current city':label)}${requiredMark(key)}</dt><dd class="field-display">${details[key]?e(details[key]):'<span class="field-empty">Not added yet</span>'}</dd>${edit(key,label,details[key])}</div>`;
    };
    return `<div class="alumni-profile${own?' is-owner':''}">
      <header class="profile-header">
        <div class="profile-cover"></div>
        <div class="profile-identity">
          <div class="profile-portrait">${portrait(row,false,256)}
</div>
          <div class="profile-name editable-field"><h1 class="field-display">${e(details.displayName||row.name)}</h1>
            ${hasValue('nickname')?`<p class="nickname">“${e(details.nickname)}”</p>`:''}
            ${(()=>{const reg=[hasValue('section')&&'Section '+details.section,hasValue('dorm')&&dormLabel(details.dorm.trim()),'PGP 2004–06'].filter(Boolean).join(' · ');return `<p class="registry profile-registry">${e(reg)}</p>`;})()}
            ${hasValue('life')?`<div id="profile-field-life" data-required-field="life" class="editable-field profile-lede-field"><h2 class="profile-lede-label">Life, Lately</h2><p class="profile-lede field-display">${e(details.life)}</p>${edit('life',labelFor('life'),details.life)}</div>`:''}
            ${edit('displayName','Name',details.displayName||row.name)}
            <div class="editable-field profile-rsvp">
              ${status?`<span class="profile-status field-display">${e(status)}</span>`:''}
              ${edit('attendance','Reunion attendance','',select('value','Reunion attendance',[['unknown','Choose an option'],['attending','Attending'],['declined','Not attending']],row.own_attendance||''))}
            </div>
          </div>
          <div class="profile-actions">
            ${own?'<a class="edit-toggle" href="/profile">Edit profile</a>':''}
            ${!own&&meet.available?(meet.wanted
              ? meetForm('remove',row.id,'/people/'+row.id,checkIcon+(meet.accepted?'Catch-up accepted':'Request sent'),'is-on')
              : meetForm('add',row.id,'/people/'+row.id,'Ask to catch up with '+e((details.displayName||row.name).split(/\s+/)[0]))):''}
            ${linkedin}
          </div>
        </div>
      </header>
      ${own?whatsappUnlock(requirements,me,true,{...details,lifeGenerated:row.lifeGenerated}):''}
      ${pilot?'<p class="profile-pilot">Profiles are being checked during the pilot.</p>':''}
      <div class="profile-layout${factKeys.length||photos.length||todoKeys.length?'':' profile-layout-wide'}">
        ${factKeys.length||photos.length||todoKeys.length?`<aside class="profile-sidebar">
          ${factKeys.length?`<section class="profile-section"><h2>About</h2><dl class="profile-facts">${factKeys.map(entry).join('')}</dl></section>`:''}
          ${todoKeys.length?`<section class="profile-section profile-todo${requiredTodo.length?' has-required':''}"><details${requiredTodo.length?' open':''}><summary><h2>${requiredTodo.length?'The essentials':'More about you'}</h2><span class="registry">${requiredTodo.length?requiredTodo.length+' to add':'Only if you’d like to share more'}</span></summary>
            ${requiredTodo.length?`<dl class="profile-facts">${requiredTodo.map(entry).join('')}</dl>`:''}
            ${optionalTodo.length?`<details class="optional-profile-fields"><summary>More details to share</summary><dl class="profile-facts">${optionalTodo.filter(key=>!['outsideWork','moment','firstDayAdvice','anythingElse'].includes(key)).map(entry).join('')}</dl></details>`:''}</details></section>`:''}

        </aside>`:''}
        <div class="profile-main">
          ${own&&meet.available?`<section class="profile-section profile-meet" id="meet"><h2>Looking to catch up</h2>
            <p class="meet-count">${meetCountLine(meet.count)}</p>
            <p class="meet-hint">Send a request to a classmate to arrange a catch-up.</p>
            ${meet.incoming?.length&&!meet.unlocked?catchupLocked(meet.count,me,true):''}
            ${meet.unlocked&&meet.incoming?.length?`<h3>Requests received</h3><ul class="meet-list">${meet.incoming.map(person=>`<li><a href="/people/${person.id}">${portrait(person,true,96)}<span><strong>${e(person.name)}</strong><small>${person.accepted_at?'Accepted':'Wants to catch up with you'}</small></span></a>${person.accepted_at?'<span class="meet-status">Accepted</span>':meetForm('accept',person.id,'/people/'+me+'#meet','Accept request','',person.request_id)}</li>`).join('')}</ul>`:''}
            ${meet.picked.length?'<h3>Requests sent</h3>':''}
            ${meet.picked.length?`<ul class="meet-list">${meet.picked.map(person=>`<li><a href="/people/${person.id}">${portrait(person,true,96)}<span><strong>${e(person.name)}</strong><small>${person.accepted_at?'Accepted':'Awaiting response'}</small></span></a>${meetForm('remove',person.id,'/people/'+me+'#meet','Remove','meet-remove')}</li>`).join('')}</ul>`:''}
            <div class="meet-search" data-meet-picker data-picked="${meet.picked.map(person=>person.id).join(',')}">
              <label>Add a WIMWIan<input type="search" data-meet-search placeholder="Type a name or nickname" autocomplete="off"></label>
              <div data-meet-results role="listbox" aria-label="Matching classmates"></div>
              <form method="post" action="/meet" data-meet-add hidden>${field('action','add')}<input type="hidden" name="target" value="">${field('next','/people/'+me+'#meet')}</form>
              <noscript><p class="meet-hint">Or open any WIMWIan’s profile and press “Ask to catch up”.</p></noscript>
            </div></section>`:''}
          ${Object.keys(profilePhotos).length?`<section class="profile-section profile-then-now"><h2>Then / Now</h2>
            <div class="then-now-grid">${['then','now'].map(slot=>{
              const photo=profilePhotos[slot], label=slot==='then'?'Then':'Now';
              return `<div ${own?`id="profile-field-${slot}" data-required-field="${slot}" ${!photo?'data-required-missing':''}`:''} class="then-now-slot"><h3>${label} <span>${slot==='then'?'2006':'2026'}</span></h3>
                ${photo?`<a href="/media/${e(photo.media)}"><img src="${mediaSrc(photo.media,480)}" alt="${e(photo.caption||label+' photo of '+row.name)}" loading="lazy"></a>`:
                 `<p>No photo shared.</p>`}
</div>`;
            }).join('')}</div></section>`:''}
          ${iimagesSection(row,yearbook,own,isAdmin)}
          ${own&&faces?`<p class="profile-section face-photos-link"><a href="/photos-of-you">Photos of you</a></p>`:''}
          ${own?galaxy:''}

          ${entryKeys.length?`<section class="profile-section"><dl class="profile-entry">${entryKeys.map(entry).join('')}</dl></section>`:''}
          ${profileLinks.length?`<section class="profile-section"><h2>Selected links</h2><ul>${profileLinks.join('')}</ul></section>`:''}
          ${row.literary||''}
          <section class="profile-section profile-memories"><div class="profile-section-head"><h2>Memories featuring ${own?'you':e((details.displayName||row.name).split(/\s+/)[0])}</h2>${own?'':`<a class="profile-primary" href="/compose?person=${row.id}" data-compose-open>Add a memory about this classmate</a>`}</div>
            ${received.length?memoryBatch(received):'<p class="profile-empty">No memories have been shared about this classmate yet.</p>'}
          </section>
          ${shared.length?`<section class="profile-section profile-memories"><h2>Memories shared</h2>${memoryBatch(shared)}</section>`:''}
        </div>
      </div>
      ${memoryDialog()}
      ${own?'':page.composeDialog(composeKey,[{value:'person:'+row.id,label:row.name}])}
      ${own?'':`<div class="profile-report">${report('profile',row.id)}</div>`}
    </div>`;
  },
  editProfile(fields,member,checks=[],profilePhotos={}){
    const required=['dorm','nickname','city','life','family'],optional=['company','education'];
    const missing=key=>!checks.find(item=>item.key===key)?.complete;
    const rows=keys=>keys.map(key=>`<div id="profile-field-${key}" class="${required.includes(key)&&(missing(key)||(key==='life'&&fields._lifeGenerated))?'profile-required-missing':''}">${required.includes(key)?'<small>Required to unlock</small>':''}${key==='life'&&fields._lifeGenerated?generatedLifeNote:''}${profileControl(key,key,fields[key])}${required.includes(key)||optional.includes(key)?checkbox('hide_'+key,'Hide '+labelFor(key),fields[key]===''):''}</div>`).join('');
    const photos=['then','now'].map(key=>`<div id="profile-field-${key}" class="${missing(key)?'profile-required-missing':''}"><h3>${key==='then'?'Then photo (2006)':'Now photo (2026)'}</h3><small>${missing(key)?'Required to unlock':'Photo added · choose a file to replace it'}</small>${profilePhotos[key]?`<figure style="margin:.65rem 0"><a href="/media/${e(profilePhotos[key].media)}" target="_blank" rel="noopener" aria-label="View current ${key} photo"><img src="${mediaSrc(profilePhotos[key].media,480)}" alt="Your current ${key==='then'?'Then (2006)':'Now (2026)'} photo" loading="lazy" style="width:auto;max-width:100%;height:auto;max-height:18rem;aspect-ratio:auto;object-fit:contain"></a><figcaption>Current photo · tap to view full size</figcaption></figure>`:''}<label>${profilePhotos[key]?'Replace photo':'Choose photo'}<input type="file" name="${key}Photo" accept="image/jpeg,image/png"></label></div>`).join('');
    const more=Array.from(new Set(['country','professionalFocus',...Object.keys(fields)])).filter(key=>['country','professionalFocus','researchHighlight','interests','reunionStory','extra','prompt','printName'].includes(key));
    return `<p><a href="/people/${member.id}">Back to my profile</a></p><p>Complete the essentials to unlock memories, WhatsApp Insights and incoming catch-up names. Write a few sentences for the story questions so your batchmates can catch up with you. Highlighted items are still needed; you can save your progress at any time.</p>`+
      form('/profile',field('profile_form','all')+
      `<section class="panel" id="profile-field-portrait"><h2>Profile picture</h2><div class="profile-picture-editor"><div data-portrait-preview>${portrait({...member,portrait:fields.currentPortrait},false,256)}</div><div><p>Choose the photo shown throughout the site. This is separate from your Then and Now photos.</p><label class="profile-photo-change"><span>${fields.currentPortrait?'Change photo':'Add profile picture'}</span><input type="file" name="portraitPhoto" accept="image/jpeg,image/png"></label><small>Optional · Save profile to apply your change.</small></div></div></section>`+
      '<fieldset><legend>The essentials · 5 required details</legend>'+rows(['dorm','nickname'])+`<div id="profile-field-section">${input('section','Section',fields.section||'','maxlength="20" placeholder="Your section"')}<small>Optional · shown on your profile</small></div>`+rows(['city','life','family'])+'</fieldset>'+
      '<section class="panel"><h2>Then / Now · 2 required photos</h2><p>Choose a photo from your WIMWI days and one from your life today. Existing photos stay unless you choose replacements.</p>'+photos+'</section>'+
      '<section class="panel"><h2>Your work and studies</h2><p>Add these if you’d like to share more.</p>'+rows(optional)+'</section>'+
      `<section class="panel" id="a-little-more-you">${moreYouIntro}${rows(['outsideWork','moment','firstDayAdvice','anythingElse'])}</section>`+
      `<details class="panel"><summary>More profile details and settings</summary><div id="profile-field-displayName">${input('displayName','Name',fields.displayName||member.name,'maxlength="120"')}</div>
      ${select('attendance','Reunion attendance',[['unknown','Choose an option'],['attending','Attending'],['declined','Not attending']],fields.attendance||'unknown')}
      ${rows(more)}${checkbox('attendance_private','Hide my attendance status',!!member.attendance_private)}</details>
      <p>Your answers and selected photos will be saved together.</p>`,'Save profile','enctype="multipart/form-data" data-profile-form');
  },
  images,
  topics(rows,q){return `<form method="get">${input('q','Find a memory topic',q)}<button>Search</button></form><p>${link('/compose','Create a topic and add a memory')}</p>`+list(rows.map(r=>link('/topics/'+r.id,r.title)+' '+badge(r.kind)),'No topics yet.');},
  topic(row,rows){return `${badge(row.kind)}<p>${link('/compose?topic='+row.id,'Add your memory')}</p>${memoryBatch(rows)}${memoryDialog()}${report('topic',row.id)}`;},
  composeDialog(key,selected=[]){return `<dialog class="memory-dialog compose-dialog" aria-label="Add a memory">${icon('close','Close','data-close')}<h2>Add a memory</h2>${page.compose(key,selected)}</dialog>`;},
  compose(key,selected=[],next=''){
    const chip = ({value,label}) => `<span class="topic-chip">${field('about',value)}<span>${value.startsWith('person:')?'@':'#'}${e(label)}</span><button type="button" data-remove-topic aria-label="Remove ${e(label)}">×</button></span>`;
    return form('/compose',field('id',key)+(next?field('next',next):'')+area('body','What do you remember?','','maxlength="4000" placeholder="Share a story or add a caption…"')+
      `<label class="memory-file-picker">Add photos<input type="file" name="images" accept="image/jpeg,image/png" multiple></label>
      <div data-album-title hidden>${input('title','Album title','','maxlength="120"')}</div>
      <p data-cover-hint hidden>Tap a thumbnail to choose the album cover.</p>
      <p>Up to 300 photos. Originals are kept at full quality.</p><button type="button" data-remove-selected>Remove selected photos</button><ol class="photo-queue" data-photo-queue></ol><progress data-upload-progress hidden max="1" value="0" aria-label="Photo upload progress"></progress>
      <div class="memory-targets"><label>Add tags<input type="search" data-target-search placeholder="@classmate or #place or event" autocomplete="off"></label>
        <div data-target-results></div><div data-topic-chips>${selected.map(chip).join('')}</div>
      </div>
      <p data-compose-status role="status"></p>`,'Publish memory','enctype="multipart/form-data" data-compose');},
  albumEditor(item,photos,album,revision){
    const initial=JSON.stringify({photos:photos.map(p=>({id:p.id,name:p.caption||'Album photo',uploaded:true,existing:true})),cover:album?.cover||photos[0]?.id}).replaceAll('<','\u003c');
    return page.compose(item.id).replace('action="/compose"','action="/posts/'+e(item.id)+'/album"').replace('data-compose','data-compose data-album-edit').replace('Publish memory','Save album').replace('class="memory-targets"','class="memory-targets" hidden').replace('</form>',field('revision',revision)+'<script type="application/json" data-album-initial>'+initial+'</script></form>')
      .replace('name="body"','name="body" data-initial="'+e(item.body)+'"').replace('name="title" value=""','name="title" value="'+e(album?.title||'Photo album')+'"');
  },
  post(item,comments,tags,photos,me,commentPosted=false){
    const url='/posts/'+item.id;
    const isAlbum=photos.length>1;
    const caption=['Shared a yearbook photo.','Shared a photo.'].includes(item.body)?'':item.body;
    const gallery=isAlbum?`<section aria-label="Album photos" class="album-panels post-album-grid">${photos.map((photo,i)=>`<article class="album-photo-panel collage-card" data-post="${e(item.id)}" data-photo-scope="${e(photo.media)}" id="photo-${e(photo.media.replaceAll('/','-'))}">
      <a data-album-photo href="/media/${e(photo.media)}"><img src="${mediaSrc(photo.media,768)}" srcset="${mediaSet(photo.media,[480,768,1200])}" sizes="(max-width: 640px) calc(100vw - 3rem), (max-width: 1140px) calc(50vw - 3rem), min(31vw, 390px)" alt="${e(photo.caption||'Album photo '+(i+1))}" loading="${i<3?'eager':'lazy'}" ${i===0?'fetchpriority="high"':''} decoding="async"></a>
      <div class="album-photo-footer"><span>Photo ${i+1} of ${photos.length}</span>${photo.caption?`<p>${e(photo.caption)}</p>`:''}
        <div data-memory-tags>${memoryTags(photo)}</div>${notMe(photo,me)}${tagControls('this photo')}</div></article>`).join('')}</section>
      <dialog class="memory-dialog album-viewer" aria-label="Album photo">${icon('close','Close','data-close')}<img alt="" sizes="100vw"><div><button type="button" data-album-prev>Previous</button><span role="status"></span><button type="button" data-album-next>Next</button></div><p><a data-album-original target="_blank" rel="noopener">Open full-size original</a></p></dialog>`:photos.map(photo=>`<section data-post="${e(item.id)}" data-photo-scope="${e(photo.media)}" id="photo-${e(photo.media.replaceAll('/','-'))}" class="album-photo-panel memory-single-panel">
      <figure class="memory-single-photo">
        <a data-album-photo href="/media/${e(photo.media)}" aria-label="Enlarge memory photo"><img src="${mediaSrc(photo.media,768)}" srcset="${mediaSet(photo.media,[480,768,1200])}" sizes="(max-width: 640px) calc(100vw - 3rem), min(85vw, 62rem)" fetchpriority="high" decoding="async" alt="${e(photo.caption||'Batch photo')}"></a>
        <figcaption>${photo.caption?`<span>${e(photo.caption)}</span>`:''}<a href="/media/${e(photo.media)}" target="_blank" rel="noopener">Open full-size original ↗</a></figcaption>
      </figure>
      <div data-memory-tags>${memoryTags(photo)}</div>${notMe(photo,me)}${tagControls('this photo')}</section>
      <dialog class="memory-dialog album-viewer memory-single-viewer" aria-label="Memory photo">${icon('close','Close','data-close')}<img alt="" sizes="100vw"><div hidden><button type="button" data-album-prev hidden>Previous</button><span role="status"></span><button type="button" data-album-next hidden>Next</button></div><p><a data-album-original target="_blank" rel="noopener">Open full-size original</a></p></dialog>`).join('');
    return `<article class="memory-detail" data-post="${e(item.id)}">${memoryAuthor(item)}${caption?`<p class="story">${e(caption)}</p>`:''}
      ${memoryVideo(item,'metadata')}
      ${isAlbum?`<p>${photos.length} photos</p>`:gallery}
      <div data-memory-tags>${memoryTags(item)}</div>${tagControls(isAlbum?'the album':'this memory')}
      ${action(url,'like',item.liked?'Unlike':'Like',{liked:item.liked?0:1})} ${badge(item.likes+' likes')}</article>${isAlbum?gallery:''}`+
      (item.author===me?`${photos.length&&!item.origin?link(url+'/album','Edit album · add, remove or reorder photos'):''}<details><summary>Edit memory</summary>${form(url,field('action','edit')+area('body','Memory',caption,photos.length?'':'required'),'Save')}</details>${action(url,'delete','Delete memory')}`:'')+
      (item.subject===me||item.is_about_me?action(url,'unassociate','Remove from my profile'):'')+report('post',item.id)+
      (tags.length?'<h2>Tags</h2>'+list(tags.map(t=>link('/people/'+t.member,t.name)+' '+badge(t.status)+
       (t.member===me?(t.status==='pending'?action(url,'tag-accept','Accept tag'):'')+action(url,'tag-remove','Remove tag'):'')),''):'')+
      '<h2 id="comments">Comments</h2>'+list(comments.map(c=>`<div class="comment-row" id="comment-${e(c.id)}">${link('/people/'+c.author,c.name)}${c.author===me?
      `<details class="comment-menu"><summary aria-label="Comment options">⋯</summary><div>${action(url,'delete-comment','Delete comment',{comment:c.id})}</div></details><details><summary>Edit comment</summary>${form(url,field('action','edit-comment')+field('comment',c.id)+input('body','Comment',c.body,'required'),'Save')}</details>`:''}${report('comment',c.id)}<p class="story">${e(c.body)}</p></div>`),'No comments yet.')+
      (()=>{const composer=form(url,field('action','comment')+area('body','Add a comment','','required maxlength="1200"'),'Post comment');return commentPosted?`<details><summary>Add another comment</summary>${composer}</details>`:composer;})();
  },
  adminFaces(data,queued=0,published=NaN){
    const c=data.counts, modes={off:'Off: nothing is scanned',shadow:'Shadow: photos are scanned and matched, but nobody is tagged or told',on:'On: matches become tags and notifications'};
    const stat=(label,value)=>`<div><dt>${e(label)}</dt><dd>${e(String(value))}</dd></div>`;
    if(!data.ready) return `<p>${link('/admin?view=tools','Admin tools')}</p>
      <p>Not set up yet: run <code>migrations/0019_face_tagging.sql</code> against the database (see docs/operations.md, “Face tagging”). Until then face tagging stays hidden.</p>`;
    return `<p>${link('/admin?view=tools','Admin tools')}</p>
      <p><strong>Mode:</strong> ${e(modes[data.mode])}. Set <code>FACE_TAGGING</code> to off, shadow or on in the Cloudflare dashboard.</p>
      <p><strong>Members without a profile picture (2006 photos):</strong> ${e(data.ready2006?modes[data.mode2006]:'Off: run migrations/0021_face_refs_2006.sql first')}. Set <code>FACE_TAGGING_2006</code>; it never goes further than <code>FACE_TAGGING</code>.</p>
      ${queued?`<p class="notice">Queued ${queued} photos for scanning.</p>`:''}${Number.isFinite(published)?`<p class="notice">Published ${published} tags.</p>`:''}
      <dl class="face-stats">${stat('Photos on the site',c.photos)}${stat('Scanned',c.scanned)}${stat('Failed scans',c.failed)}${stat('Faces found',c.faces)}
        ${stat('Members with a profile picture',c.eligible)}${stat('Found through 2006 photos only',c.found2006)}${stat('Yearbook PDF faces imported',c.archive)}${stat('Shadow matches',c.shadow)}${stat('Automatic tags',c.auto)}${stat('Removed with Not me',c.removed)}</dl>
      <div class="face-admin-actions">${form('/admin/faces',field('action','scan-all'),'Scan all photos now')}
        ${data.mode==='on'&&c.shadow?form('/admin/faces',field('action','publish'),'Publish shadow matches as tags'):''}</div>
      <h2>Shadow matches, lowest scores first</h2>
      ${data.shadow.length?`<section class="photos-of-you">${data.shadow.map(m=>`<figure><a href="/posts/${e(m.post)}#photo-${e(m.media.replaceAll('/','-'))}"><img src="${mediaSrc(m.media,256)}" alt="Photo matched to ${e(m.name)}" loading="lazy"></a>
        <figcaption>${e(m.name)} <span>${Number(m.score).toFixed(2)}</span>${m.via2006?' <span>2006</span>':''}</figcaption></figure>`).join('')}</section>`:'<p>No shadow matches.</p>'}
      ${data.notes?.length?`<h2>Reference photos left out</h2><p class="sub">These did not look like the member's other reference photos (a different person, a logo, a hidden face or a poor scan), so they are not used. Fix the photo or the tag if it is wrong.</p>
        <table class="face-notes"><thead><tr><th>Member</th><th>Photo</th><th>Agreement</th></tr></thead><tbody>${data.notes.map(n=>{
          const what={yearbook:'Seed portrait',tagged:'Tagged photo',archive:'Yearbook PDF',portrait:'Profile picture',then:'Then photo',now:'Now photo'}[n.source]||n.source;
          const where=n.source==='tagged'?` <a href="${mediaSrc(n.object_key,480)}">view</a>`:'';
          return `<tr><td>${link('/people/'+n.member,n.name)}</td><td>${e(what)}${where}</td><td>${Number(n.agreement).toFixed(2)}</td></tr>`;}).join('')}</tbody></table>`:''}`;
  },
  photosOfYou(list,removed=0,galaxy=false){
    const galaxyLink=galaxy?'<p class="galaxy-link"><a href="/galaxy">Who were you always photographed with?</a></p>':'';
    if(!list.length)return galaxyLink+(removed>0?`<p role="status">Removed ${removed} ${removed===1?'tag':'tags'} from your gallery.</p>`:'')+'<p class="sub">No photos of you yet. When batchmates share photos you’re in, they’ll appear here.</p>';
    return `${galaxyLink}<section class="personal-gallery" data-personal-gallery><div class="personal-gallery-intro"><div><p class="personal-gallery-count">${list.length} ${list.length===1?'photo':'photos'} of you</p><p>Tap a photo to browse your memories in full size.</p></div></div>
      ${removed>0?`<p class="personal-gallery-feedback" role="status">Removed ${removed} ${removed===1?'tag':'tags'} from your gallery.</p>`:''}
      <form action="/faces/gallery-remove" method="post" data-gallery-form><div class="personal-gallery-toolbar"><p>Notice images in which you are not there? Select them and remove them.</p><div class="gallery-actions"><button type="button" data-gallery-group aria-pressed="false">By album</button><button type="button" data-gallery-select>Select photos</button><button type="button" data-gallery-cancel hidden>Cancel</button><button type="submit" data-gallery-remove hidden disabled>Remove selected</button></div><span class="gallery-selection-status" aria-live="polite"></span></div>
      <div class="personal-gallery-grid">${list.map((p,i)=>`<figure class="personal-gallery-photo" data-source-post="${e(p.post)}"><a data-album-photo data-album-label="${e(p.album_title||'')}" data-uploader="${e(p.uploader_name||'A batchmate')}" data-memory-href="/posts/${e(p.post)}" href="/media/${e(p.media)}"><img src="${mediaSrc(p.media,768)}" srcset="${mediaSrc(p.media,480)} 480w, ${mediaSrc(p.media,768)} 768w, ${mediaSrc(p.media,1200)} 1200w" sizes="(max-width:600px) 48vw, (max-width:1000px) 48vw, 33vw" alt="Photo ${i+1} of you" loading="lazy" decoding="async"></a><figcaption class="gallery-source"><strong>${e(p.album_title?'From: '+p.album_title:'From a batch memory')}</strong><div class="gallery-source-meta"><span>Uploaded by ${e(p.uploader_name||'A batchmate')}</span><a href="/posts/${e(p.post)}">${p.album_title?'View album':'View memory'} ↗</a></div></figcaption><label class="gallery-selection" hidden><input type="checkbox" name="media" value="${e(p.media)}" aria-label="Select photo ${i+1}"><span aria-hidden="true">✓</span></label></figure>`).join('')}</div></form>
      <dialog class="memory-dialog album-viewer personal-gallery-viewer" aria-label="Photos of you viewer">${icon('close','Close','data-close')}<img alt="" sizes="100vw"><div><button type="button" data-album-prev>Previous</button><span role="status"></span><button type="button" data-album-next>Next</button></div><p data-gallery-viewer-source></p><p><a data-album-memory>Open original memory</a> · <a data-album-original target="_blank" rel="noopener">Full-size photo</a></p></dialog></section>`;
  },
  notifications(rows,me,unlocked=true){
    const labels={mention:'mentioned you',like:'liked your memory',comment:'commented on your memory',tag:'added a tag to your memory',catchup_request:'wants to catch up with you',catchup_accepted:'accepted your catch-up request'};
    const dates=new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'});
    return `<div class="notification-actions">${rows.some(n=>!n.is_read)?form('/notifications',field('action','read-all'),'Mark all read'):''}
      ${rows.some(n=>n.sample)?form('/notifications',field('action','clear-samples'),'Remove test notifications'):''}</div>
      ${rows.length?`<section aria-label="Recent activity" class="notification-feed">${rows.map(n=>{
        if(n.kind==='catchup_request'&&!unlocked)return `<article class="notification-card${n.is_read?'':' new'}"><p class="notification-locked-label">${n.is_read?'Catch-up request':'New catch-up request'}</p>${catchupLocked(1,me)}</article>`;
        const url='/notifications?open='+n.id;
        const catchup=n.kind==='catchup_request'||n.kind==='catchup_accepted';
        const requestAction=n.kind==='catchup_request'?(n.meet_request?(n.meet_accepted?'<p class="meet-status">You accepted this request.</p>':meetForm('accept',n.actor,'/notifications','Accept request','notification-accept',n.meet_request)):'<p class="meet-hint">This request is no longer active.</p>'):'';
        const body=['Shared a yearbook photo.','Shared a photo.'].includes(n.memory_text)?'':n.memory_text;
        const photo=n.anchor.startsWith('photo-');
        const found=n.event_key?.startsWith('found:'), foundAll=n.event_key?.startsWith('found-all:');
        const foundLabel=foundAll?`We found you in ${Number(n.event_key.split(':')[1])} photo${Number(n.event_key.split(':')[1])===1?'':'s'}`
          :found?(n.found_count>1?`You're in ${n.found_count} photos`:`You're in a photo`):'';
        const summary=n.comment_text||body;
        return `<article class="notification-card${n.is_read?'':' new'}">
          <div class="notification-byline">
             ${n.actor_name?`<a href="/people/${n.actor}">${portrait({name:n.actor_name,portrait:n.actor_portrait})}${e(n.actor_name)}</a>`:`<strong>${n.sample?'Test activity':foundAll?'Batch photos':'A classmate'}</strong>`}
            <small>${n.sample?'Test · ':''}${dates.format(n.created*1000)}${n.is_read?'':' · Unread'}</small>
          </div>
          <a class="notification-preview" href="${url}">
            ${n.preview_media?`<img src="${mediaSrc(n.preview_media,256)}" srcset="${mediaSet(n.preview_media,[256,480])}" sizes="(max-width: 600px) 100px, 170px" alt="${photo?'Tagged photo':'Memory preview'}" loading="lazy">`:''}
            <div><strong>${foundLabel?e(foundLabel):labels[n.kind]+(photo?' on a photo':'')}</strong>
              ${n.album_title?`<span class="notification-album">${e(n.album_title)}</span>`:''}
              ${summary?`<p>${e(summary.slice(0,240))}${summary.length>240?'…':''}</p>`:''}
              <span class="notification-open">${foundAll?'See your photos':n.kind==='comment'&&!n.sample?'View comment':photo?'View photo':n.post?'Open memory':catchup?'View catch-up':'Mark as read'}</span>
            </div>
          </a>
          ${requestAction}
        </article>`;
      }).join('')}</section>`:'<p>No notifications yet.</p>'}`;
  },
  analytics(totals,pages,events,days,next){
    const labels={page_view:'Page view',sign_in:'Successful sign-in',email_accepted:'Email accepted by provider',email_failed:'Email request failed',link_invalid:'Invalid or expired link'};
    const time=new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'});
    return `<p>${link('/admin','Back to admin')} · ${link('/admin/analytics?days=30','30 days')} · ${link('/admin/analytics?days=90','90 days')} · ${link('/admin/analytics?days='+days+'&format=json','Export events')}</p>
      <h2>Last ${days} days</h2>${list(totals.map(r=>e(labels[r.event])+ ' · '+r.total+
        (r.event==='page_view'?' · '+r.members+' signed-in classmates · '+r.anonymous+' anonymous views':'')),'No activity yet.')}
      <h2>Most viewed pages</h2>${list(pages.map(r=>e(r.path)+' · '+r.total),'No page views yet.')}
      <h2>Recent activity (IST)</h2>${list(events.map(r=>e(time.format(r.occurred))+' · '+e(r.name||'Anonymous')+' · '+e(labels[r.event])+' · '+e(r.path)),'No activity yet.')}
      ${next?'<p>The export includes a link to the next batch of events.</p>':''}`;
  },
  adminSummary(coverage,attendees){
    const stats=[
      ['Yearbook submissions',coverage.filter(r=>r.submitted).length,coverage.length],
      ['Profile details saved on this site',coverage.filter(r=>r.edited).length,coverage.length],
      ['Photo available',coverage.filter(r=>r.portrait||r.has_photos).length,coverage.length],
      ['Enriched information',coverage.filter(r=>r.enriched).length,coverage.length],
      ['Attendees with all critical details',attendees.filter(r=>!r.missing.length).length,attendees.length],
      ['Attendees with all applicable T-shirt sizes',attendees.filter(r=>!r.missing.some(field=>/T-shirt|Spouse attendance|Number of children/.test(field))).length,attendees.length]
    ];
    const yes=value=>value?'Yes':'Missing';
    const table=(head,rows)=>`<div class="admin-table-wrap"><table class="admin-table"><thead><tr>${head.map(label=>`<th scope="col">${e(label)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(([person,...cells])=>`<tr><th scope="row">${link('/people/'+person.id,person.name)}</th>${cells.map(value=>`<td>${e(value)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    return `<p>${link('/admin?view=tools','Admin tools')} · ${link('/admin/analytics','Site analytics')} · ${link('/admin/memory-walls','Memory Wall Studio')} · ${link('/admin/image-orientation','Image Orientation')} · ${link('/admin/export?kind=reunion','Download attendee logistics (Excel)')}</p>
      <div class="admin-stats">${stats.map(([label,number,total])=>`<div><strong>${number} / ${total}</strong><span>${e(label)}</span></div>`).join('')}</div>
      <h2>Confirmed attendees</h2><p>See which critical details are missing, including sizes for everyone in the party.</p>
      <section id="reunion-reminders">
      <div style="display:flex;flex-wrap:wrap;align-items:end;gap:.8rem;margin:1rem 0">
        <label>Reunion Details<select data-filter><option value="all">All attendees (${attendees.length})</option><option value="pending">Not completed (${attendees.filter(r=>r.missing.length).length})</option><option value="complete">Completed (${attendees.filter(r=>!r.missing.length).length})</option></select></label>
        <label class="check"><input type="checkbox" data-select-all> Select all incomplete shown</label>
        <span data-count role="status"></span><button type="button" data-open disabled>Send reminder</button>
      </div>
      <div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Select</th><th>Classmate</th><th>Details saved</th><th>Missing critical details</th></tr></thead><tbody>
      ${attendees.map(row=>`<tr data-reunion-status="${row.missing.length?'pending':'complete'}"><td><input type="checkbox" value="${row.id}" data-name="${e(row.name)}" aria-label="Select ${e(row.name)}"${row.missing.length?'':' disabled'}></td><th scope="row">${link('/people/'+row.id,row.name)}</th><td>${row.saved?'Yes':'Tracker only'}</td><td>${e(row.missing.join(', ')||'Complete')}</td></tr>`).join('')}
      </tbody></table></div>
      <dialog aria-label="Reunion reminder composer" class="reunion-reminder-dialog" style="padding:1.2rem;color:var(--ink);background:var(--paper);border:1px solid var(--line);border-radius:12px;width:min(680px,92vw);max-height:90dvh;overflow:auto">
        <h2>Send reunion reminder</h2><p data-progress role="status" style="overflow-wrap:anywhere"></p>
        ${input('subject','Subject',reminderSubject,'maxlength="180"')}
        ${area('message','Email message',reminderBody,'maxlength="6000" rows="14"')}
        <p>Use {{firstName}} or {{name}} to personalize each email. Each person receives a separate email.</p>
        <details><summary>Preview first recipient</summary><pre data-preview style="white-space:pre-wrap;font:inherit"></pre></details>
        <ul data-results aria-live="polite"></ul>
        <div style="display:flex;flex-wrap:wrap;gap:.5rem"><button type="button" data-send>Send</button><button type="button" data-cancel>Cancel</button></div>
      </dialog><script src="/admin/reunion-reminder.js?v=2" defer></script>
      </section>
      <h2>Classmate profiles</h2>
      ${table(['Classmate','Yearbook submitted','Profile details saved','Photo','Enriched information'],coverage.map(row=>[row,yes(row.submitted),yes(row.edited),yes(row.portrait||row.has_photos),yes(row.enriched)]))}`;
  },
  admin(reports,seeds,topics,memories){const actions=['invite','revoke','approve-seed','hold-seed','resolve-report','hide-post','restore-post','hide-comment','restore-comment','rename-topic','hide-topic','merge-topic','publish-memory','iimages-hide','iimages-show'];
    return `<p>${link('/admin','Back to summary')} · ${link('/admin/analytics','Site analytics')} · ${link('/admin/faces','Face tagging')} · ${link('/admin/image-orientation','Image Orientation')}</p><h2>Reports</h2>${list(reports.map(r=>`<strong>${e(r.target_type)} ${e(r.target)}</strong><br>${e(r.reason)}<br>Report ID ${e(r.id)}`),'No open reports.')}
      <h2>Take action</h2>${form('/admin',select('action','Action',actions.map(a=>[a,a.replaceAll('-',' ')]))+input('target','Target ID','','required')+
      input('reason','Reason','','required')+input('into','Merge destination topic ID')+input('title','New topic title'),'Apply action')}
      <h2>Reunion tracker</h2><p>${link('/admin/export?kind=reunion','Download attendee logistics (Excel)')}</p>${form('/admin',field('action','attendance-preview')+area('rsvp','CSV with roster_id,status (attending, declined, unknown)','','required'),'Preview import')}
      <p>${link('/admin/export','Submission data')} · ${link('/admin/export?kind=pending','Pending contact data')}</p>
      <details><summary>Yearbook memories awaiting publication</summary>${list(memories.map(m=>e(m.name)+' · '+e(m.id)),'No pending memories.')}</details>
      <details><summary>Profile seeds</summary>${list(seeds.map(s=>`${link('/people/'+s.roster_id,s.name)} · ${e(s.roster_id)} · ${e(s.review_status)}`),'No seeds.')}</details>
      <details><summary>Topic IDs</summary>${list(topics.map(t=>link('/topics/'+t.id,t.title)+' · '+e(t.id)),'No topics.')}</details>`;
  },
  attendancePreview(rows,csv){return `<p>${rows.length} RSVP updates.</p>${list(rows.map(r=>e(r.join(' · '))),'')}${form('/admin',field('action','attendance-apply')+field('rsvp',csv),'Apply import')}`;}
};

export function signIn({ selected, maskedEmail, next, mailHelp, feedback, sharePreview }) {
  const selection = selected ? `
    <div class="selection">
      <strong>${e(selected.name)}</strong>
      <p>${e(maskedEmail || 'No usable email on file')}</p>
      <div class="request-feedback" role="status">${e(feedback)}</div>
      ${maskedEmail?'<p class="instructions">If your sign-in email doesn’t arrive, check your Spam or Junk folder.</p>':''}
      ${maskedEmail && !feedback.startsWith('Check your inbox') ? form('/request-link',field('id',selected.id)+field('next',next),'Email me a sign-in link') : ''}
      <p class="help">Need to edit this email or email unavailable? Email <a href="${e(mailHelp)}">Tahseen and Arun</a>.</p>
    </div>` : '';
  return new Response(`<!doctype html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${e(sharePreview?.title||shareTitle)}</title>
  <link rel="icon" href="/campus/logo.png">
  <link rel="preload" href="/fonts/source-serif-4.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/source-sans-3.woff2" as="font" type="font/woff2" crossorigin>
  ${shareMeta(sharePreview)}
  <style>
    ${fontFaces}
    ${tokens}
    :root { --accent:var(--brick); font:16px/1.55 var(--sans) }
    * { box-sizing:border-box }
    body { margin:0; background:var(--lime); color:var(--ink) }
    a { color:var(--accent); text-decoration:none }
    a:hover { text-decoration:underline }
    :focus-visible { outline:2px solid var(--brick-fired); outline-offset:2px }
    .shell { background:linear-gradient(90deg,#1c1816e6,#1c181670),url('/campus/arches.webp') center/cover; background-color:var(--night) }
    .masthead { min-height:47px; display:flex; align-items:center; justify-content:space-between; gap:16px; padding:5px clamp(16px,5vw,64px); position:sticky; top:0; z-index:3; background:var(--paper); border-bottom:3px solid var(--brick) }
    .brand { display:flex; align-items:center; gap:10px; color:var(--ink); font:700 1.05rem var(--serif) }
    .brand small { font:600 .72rem var(--sans); letter-spacing:.12em; text-transform:uppercase; color:var(--muted); padding-left:.6rem; border-left:1px solid var(--concrete) }
    .mark { width:29px; height:29px; object-fit:contain; mix-blend-mode:multiply }
    .sign-in-campus { min-height:calc(100svh - 47px); display:grid; align-items:center; padding:clamp(24px,7vw,100px) clamp(16px,7vw,100px) }
    .layout { width:min(1120px,100%); margin:auto; display:grid; grid-template-columns:minmax(0,1.35fr) minmax(300px,1fr); align-items:center; gap:clamp(20px,5vw,74px) }
    .intro { color:#fff3e3 }
    h1,h2 { margin:0; line-height:1.08 }
    html { font-synthesis:none; font-optical-sizing:auto }
    .reunion-title { font:700 clamp(2.8rem,6.7vw,6rem)/1 var(--serif); letter-spacing:-.018em; display:flex; flex-wrap:wrap; align-items:baseline; gap:0 .24em }
    .reunion-title [aria-hidden] { color:var(--brick-fired); font-size:.55em }
    .theme-switch { margin:0 } .theme-switch button { padding:.3rem .7rem; border-radius:999px; background:transparent; color:var(--ink); border:1px solid var(--concrete); font:600 .78rem var(--sans) }
    :root[data-theme=dark] .theme-switch .to-dark, :root:not([data-theme=dark]) .theme-switch .to-light { display:none }
    :root[data-theme=dark] .mark { mix-blend-mode:normal; background:#fffcf6; border-radius:50%; padding:2px }
    :root[data-theme=dark] .card { box-shadow:0 18px 50px #00000080 }
    .eyebrow { margin:0 0 .6rem; font:500 .75rem var(--mono); letter-spacing:.08em; text-transform:uppercase; color:#f3e4dc }
    .card { background:var(--paper); border:1px solid var(--line); border-top:3px solid var(--brick); border-radius:50% 50% var(--r) var(--r)/28px 28px var(--r) var(--r); padding-top:clamp(28px,4vw,44px)!important; padding:clamp(18px,3vw,35px); box-shadow:0 18px 50px #1c181650 }
    h2 { font:650 clamp(1.6rem,3vw,2.1rem)/1.1 var(--serif); letter-spacing:-.015em }
    p { margin:.65rem 0 }
    .instructions,.help,.selection p { color:var(--muted); font-size:.92rem }
    label { display:block; margin-top:20px; font-weight:600; font-size:.72rem; letter-spacing:.09em; text-transform:uppercase; color:var(--brick) }
    .search { display:flex; align-items:center; gap:10px; border:1px solid var(--concrete); background:var(--paper); border-radius:var(--r-sm); padding:0 12px; margin-top:7px }
    .search svg { flex:0 0 18px; color:var(--muted) }
    .search:focus-within { outline:2px solid var(--accent); outline-offset:2px }
    input { width:100%; min-width:0; outline:none; border:0; background:transparent; padding:12px 0; color:var(--ink); font:inherit }
    input:focus-visible { outline:none }
    ul { list-style:none; margin:6px 0 0; padding:0; font-size:.92rem }
    ul:empty { display:none }
    li a { display:block; padding:7px 9px; border-radius:7px }
    li a:hover { background:var(--brick-wash) }
    .selection { margin-top:16px; border-top:1px solid var(--line); padding-top:16px; overflow-wrap:anywhere }
    .selection p { margin:.15rem 0 .7rem }
    button { padding:11px 16px; border:0; border-radius:var(--r-sm); background:var(--brick); color:white; font:600 .92rem/1.4 var(--sans); cursor:pointer }
    button:hover { background:var(--brick-deep) }
    .help { margin:20px 0 0 }
    @media(max-width:750px) {
      .masthead { min-height:44px }
      .sign-in-campus { min-height:calc(100svh - 44px); align-items:start; padding:1rem .85rem }
      .layout { grid-template-columns:1fr; margin:0 auto; gap:.85rem }
      .reunion-title { font-size:clamp(1.9rem,8vw,3.4rem) }
    }
  </style>
</head>
<body>
  <div class="shell">
    <header class="masthead">
      <a href="/" class="brand"><img class="mark" src="/campus/logo.png" alt="">IIMA <small>Class of 2006</small></a>
      ${themeSwitch()}
    </header>
    <main class="sign-in-campus">
      <div class="layout">
        <div class="intro"><p class="eyebrow">IIM Ahmedabad · PGP 2004–06</p><h1 class="reunion-title" aria-label="${reunionTitle}">${titleCreative()}</h1></div>
        <section class="card" aria-labelledby="sign-in-title">
          <h2 id="sign-in-title">Sign in</h2>
          ${!selected&&feedback?`<p role="status" class="help">${e(feedback)}</p>`:''}
          <p class="instructions">Find your name and we’ll send a sign-in link to your email on the batch roster.</p>
          <label for="name-search">Find your name</label>
          <div class="search">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3"/><path d="m16 16 4.2 4.2"/></svg>
            <input id="name-search" type="search" autocomplete="off" placeholder="Start typing your name" data-next="${e(next)}">
          </div>
          <ul id="name-results" aria-live="polite"></ul>
          ${selection}

        </section>
      </div>
    </main>
  </div>
  <script src="/picker.js" defer></script>
</body>
</html>`,{headers:{'Content-Type':'text/html; charset=utf-8'}});
}
