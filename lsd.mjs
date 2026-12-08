import {escape as e} from './views.mjs';

const url = slug => '/lsd/'+encodeURIComponent(slug);
function author(row){
  const initials=row.name.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('');
  const avatar=row.portrait
    ? `<img src="/media/${e(row.portrait)}?w=256" width="48" height="48" alt="" loading="lazy">`
    : `<span class="lsd-avatar" aria-hidden="true">${e(initials)}</span>`;
  return `<a class="lsd-byline" rel="author" href="/people/${row.author}">${avatar}<span><b>${e(row.name)}</b><small>${row.nickname?e(row.nickname)+' · ':''}Class of 2006</small></span><span aria-hidden="true">↗</span></a>`;
}
export function literaryTeaser(){
  return `<section class="lsd-teaser" aria-label="Literary Symposium Desk">
    <span class="lsd-teaser-mark" aria-hidden="true"><svg viewBox="0 0 72 72" focusable="false">
      <path class="lsd-ink-scroll" d="M18 14h28a6 6 0 0 1 6 6v35a5 5 0 0 1-5 5H21a6 6 0 0 1-6-6V21"/>
      <path class="lsd-ink-scroll" d="M18 14a7 7 0 0 0-7 7v4h14v-4a7 7 0 0 0-7-7Zm29 46a5 5 0 0 0 5-5v-5H37v4a6 6 0 0 1-6 6"/>
      <path class="lsd-ink-lines" d="M23 32h15m-15 6h11m-11 6h7"/>
      <path class="lsd-ink-quill" d="M37 44c-1-8 2-18 10-25 5-4 11-6 18-6-1 6-3 13-8 18l-5 1 1 3-5 4c-4 3-8 4-11 5Z"/>
      <path class="lsd-ink-shaft" d="M31 51c7-11 16-20 28-32"/>
    </svg></span>
    <div><p class="lsd-kicker">The campus literary desk</p><h2>Literary Symposium Desk</h2><p>Two decades later, the batch has a few things to put in writing.</p></div>
    <a href="/lsd" class="lsd-action">Read the journal <span aria-hidden="true">→</span></a>
  </section>`;
}
const photoUrl = (id,width=768) => '/media/post/'+encodeURIComponent(id)+'?w='+width;
const folio = i => String(i+1).padStart(2,'0');
const readers = (count,cover=false) => {
  const n = Math.max(0,Number.isSafeInteger(count)?count:0);
  const value=n.toLocaleString('en-US');
  const label=cover?`Read by ${value} ${n===1?'Alum':'Alums'}`:`${value} ${n===1?'Reader':'Readers'}`;
  return `<span class="${cover?'lsd-cover-readers':'lsd-reader-count'}" title="Distinct signed-in classmates who opened this story">${label}</span>`;
};
function coverImage(row,i,featured){
  const photo=row.cover;
  if(!photo?.id)return `<div class="lsd-cover-fallback"><span aria-hidden="true">${folio(i)}</span><i aria-hidden="true">·</i><span aria-hidden="true">06</span>${readers(row.readerCount,true)}</div>`;
  return `<figure class="lsd-cover-figure"><img src="${photoUrl(photo.id,featured?1200:640)}" alt="${e(photo.caption||'')}" loading="${featured?'eager':'lazy'}"${featured?' fetchpriority="high"':''}>${readers(row.readerCount,true)}${photo.title?`<figcaption>From the archive <span>·</span> ${e(photo.title)}</figcaption>`:''}</figure>`;
}
function issueStory(row,i,featured=false){
  return `<article class="lsd-story ${featured?'lsd-story-featured':'lsd-story-brief'}">
    ${coverImage(row,i,featured)}
    <div class="lsd-story-copy">
      <p class="lsd-kicker"><span>${featured?'Cover story':folio(i)}</span> <b aria-hidden="true">/</b> ${e(row.category)}</p>
      <h3><a href="${url(row.slug)}">${e(row.title)}</a></h3>
      ${row.deck?`<p class="lsd-standfirst">${e(row.deck)}</p>`:''}
      ${author(row)}
      <a class="lsd-read" href="${url(row.slug)}" aria-label="Read ${e(row.title)}">Read the story <span aria-hidden="true">↗</span></a>
    </div>
  </article>`;
}
export function literaryDesk(entries,{canReview=false}={}){
  const [cover,...stories]=entries;
  return `<div class="lsd lsd-issue">
    <nav class="lsd-breadcrumb lsd-issue-nav" aria-label="Journal links"><a href="/">← Home</a><a href="#lsd-contribute">Contribute your writing</a></nav>
    <header class="lsd-masthead">
      <div class="lsd-masthead-rule"><span>IIM Ahmedabad · Class of ’06</span><span>December 2026</span></div>
      <div class="lsd-masthead-inner"><h1 aria-label="Literary Symposium Desk">LSD<span>.</span></h1>
        <div><p class="lsd-kicker">The reunion issue</p><h2>Literary Symposium Desk</h2>
        <p class="lsd-masthead-note">Stories from campus, told twenty years later.</p></div>
      </div>
    </header>
    <section class="lsd-contents" aria-labelledby="lsd-contents">
      <div class="lsd-section-hd"><h2 id="lsd-contents">In this issue</h2><span>2006 — 2026</span></div>
      ${cover?issueStory(cover,0,true):'<p>No stories are in this issue yet.</p>'}
      ${stories.length?`<div class="lsd-feature-list">${stories.map((row,i)=>issueStory(row,i+1)).join('')}</div>`:''}
    </section>
    <section class="lsd-contribute" id="lsd-contribute" aria-labelledby="lsd-contribute-title">
      <div><p class="lsd-kicker">Letters to the desk</p><h2 id="lsd-contribute-title">Contribute your writing</h2>
      <p>A dorm-room story, a campus ritual, or something you only understood years later. We’d love to read it.</p>
      <p class="lsd-contribute-rule"><strong>Only one rule: no AI.</strong> Write it yourself, in your own voice.</p></div>
      <div class="lsd-contribute-actions"><a class="lsd-submit-link" href="/lsd/contribute">Send us a piece <span aria-hidden="true">↗</span></a>
      ${canReview?'<a class="lsd-review-link" href="/lsd/review">Editorial queue</a>':''}</div>
    </section></div>`;
}
function gallery(photos){
  const groups=new Map();
  for(const p of photos) {
    if(!groups.has(p.post)) groups.set(p.post,{title:p.title,images:[]});
    groups.get(p.post).images.push(p);
  }
  return groups.size?`<section class="lsd-archive" aria-labelledby="lsd-archive"><p class="lsd-kicker">From the batch archive</p>
    <h2 id="lsd-archive">Related memories</h2><div class="lsd-albums">${[...groups].map(([post,album])=>`<figure class="lsd-album">
      <a class="lsd-filmstrip" href="/posts/${encodeURIComponent(post)}" aria-label="Open ${e(album.title)} in Memories">
        ${album.images.map(p=>`<img src="${photoUrl(p.id)}" alt="${e(p.caption||'')}" loading="lazy">`).join('')}
      </a><figcaption><a href="/posts/${encodeURIComponent(post)}">${e(album.title)} <span aria-hidden="true">↗</span></a></figcaption>
    </figure>`).join('')}</div></section>`:'';
}
function linkedGallery(memories){
  if(!memories.length)return '';
  return `<section class="lsd-archive lsd-linked-memories" aria-labelledby="lsd-linked-title">
    <p class="lsd-kicker">Alongside this story</p><h2 id="lsd-linked-title">Linked memories</h2>
    <div class="lsd-linked-grid">${memories.map(row=>{
      const media=typeof row.cover==='string'?row.cover:row.cover?.id;
      return `<a class="lsd-linked-card" href="/posts/${encodeURIComponent(row.post)}">
        ${media?`<img src="${photoUrl(media,640)}" alt="${e(row.caption||row.cover?.caption||'')}" loading="lazy" decoding="async">`:''}
        <span><span class="lsd-linked-type">From Memories</span><strong>${e(row.title||'Open memory')} <span aria-hidden="true">↗</span></strong></span>
      </a>`;
    }).join('')}</div>
  </section>`;
}
export function literaryArticle(row,photos,next){
  const linked=Array.isArray(row.linkedMemories)?row.linkedMemories:[];
  const linkedPosts=new Set(linked.map(memory=>memory.post));
  const issueLink=row.inIssue===0?'<a href="/">← Home</a>':'<a href="/lsd">← Literary Symposium Desk</a>';
  const paragraphs=JSON.parse(row.body),minutes=Math.max(1,Math.ceil(paragraphs.join(' ').trim().split(/\s+/).length/220));
  return `<div class="lsd lsd-reading"><nav class="lsd-breadcrumb lsd-article-nav" aria-label="Story links">${issueLink}${row.canEdit?`<a class="lsd-edit-link" href="${url(row.slug)}/edit">Edit Story</a>`:''}</nav>
    <article class="lsd-article">
      <header class="lsd-article-head"><p class="lsd-kicker">${e(row.category)} <span aria-hidden="true">/</span> The reunion issue</p>
      <h1>${e(row.title)}</h1>${row.deck?`<p class="lsd-deck">${e(row.deck)}</p>`:''}<div class="lsd-article-meta">${author(row)}<div class="lsd-story-stats"><span>${minutes} min read</span>${readers(row.readerCount)}</div></div></header>
      <div class="lsd-prose lsd-story-prose">${paragraphs.map(p=>`<p>${e(p)}</p>`).join('')}<div class="lsd-end" aria-hidden="true">✦</div></div>
    </article>
    ${linkedGallery(linked)}
    ${gallery(photos.filter(photo=>!linkedPosts.has(photo.post)))}
    ${row.inIssue===0?'':`<nav class="lsd-next" aria-label="More from the desk"><a href="/lsd">← All pieces</a>${next?`<a href="${url(next.slug)}"><small>Read next</small>${e(next.title)} →</a>`:''}</nav>`}
  </div>`;
}
export function literaryProfile(rows){
  return rows.length?`<section class="profile-section lsd-profile"><p class="lsd-kicker">Literary Symposium Desk</p><h2>Writing from the class of ’06</h2><ul>${rows.map(row=>`<li><a href="${url(row.slug)}">${e(row.title)} →</a></li>`).join('')}</ul></section>`:'';
}
