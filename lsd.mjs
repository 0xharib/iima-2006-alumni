import {escape as e} from './views.mjs';

const url = slug => '/lsd/'+encodeURIComponent(slug);
const byline = row => row.name+(row.nickname?' · '+row.nickname:'');
function author(row){
  const initials=row.name.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('');
  const avatar=row.portrait
    ? `<img src="/media/${e(row.portrait)}?w=256" width="48" height="48" alt="" loading="lazy">`
    : `<span class="lsd-avatar" aria-hidden="true">${e(initials)}</span>`;
  return `<a class="lsd-byline" rel="author" href="/people/${row.author}">${avatar}<span><b>${e(row.name)}</b><small>${row.nickname?e(row.nickname)+' · ':''}Class of 2006</small></span><span aria-hidden="true">↗</span></a>`;
}
export function literaryTeaser(){
  return `<section class="lsd-teaser" aria-label="Literary Symposium Desk">
    <span class="lsd-teaser-mark" aria-hidden="true">LSD<span>’06</span></span>
    <div><p class="lsd-kicker">The campus literary desk</p><h2>Literary Symposium Desk</h2><p>Two decades later, the batch has a few things to put in writing.</p></div>
    <a href="/lsd" class="lsd-action">Read the journal <span aria-hidden="true">→</span></a>
  </section>`;
}
export function literaryDesk(entries){
  return `<div class="lsd"><nav class="lsd-breadcrumb" aria-label="Breadcrumb"><a href="/">← Home</a></nav>
    <header class="lsd-masthead"><div class="lsd-masthead-rule"><span>IIM Ahmedabad</span><span>Class of 2006</span></div>
      <p class="lsd-kicker">The reunion issue</p><h1>LSD<span>.</span></h1><h2>Literary Symposium Desk</h2>
      <p>The campus writing club, back in print for the reunion. Our batchmates look back at the people, places and small things that stayed with them.</p>
      <div class="lsd-masthead-rule lsd-bottom-rule"><span>From the batch</span><span>2006 · 2026</span></div>
    </header>
    <section class="lsd-contents" aria-labelledby="lsd-contents"><h2 id="lsd-contents">In this issue</h2>
      <div class="lsd-grid">${entries.map((row,i)=>`<article class="lsd-card">
        <div class="lsd-kicker"><span>${String(i+1).padStart(2,'0')}</span><span>${e(row.category)}</span></div>
        <h3><a href="${url(row.slug)}">${e(row.title)}</a></h3><p>${e(row.deck)}</p>${author(row)}
        <a class="lsd-read" href="${url(row.slug)}" aria-label="Read ${e(row.title)}">Read the piece <span aria-hidden="true">→</span></a>
      </article>`).join('')}</div>
    </section></div>`;
}
const photoUrl = id => '/media/post/'+encodeURIComponent(id)+'?w=768';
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
export function literaryArticle(row,photos,next){
  const paragraphs=JSON.parse(row.body),minutes=Math.max(1,Math.ceil(paragraphs.join(' ').trim().split(/\s+/).length/220));
  return `<div class="lsd lsd-reading"><nav class="lsd-breadcrumb" aria-label="Breadcrumb"><a href="/lsd">← Literary Symposium Desk</a></nav>
    <article class="lsd-article">
      <header class="lsd-article-head"><p class="lsd-kicker">${e(row.category)} <span>·</span> ${minutes} min read</p>
      <h1>${e(row.title)}</h1><p class="lsd-deck">${e(row.deck)}</p>${author(row)}</header>
      <div class="lsd-prose">${paragraphs.map(p=>`<p>${e(p)}</p>`).join('')}<div class="lsd-end" aria-hidden="true">✦</div></div>
    </article>
    ${gallery(photos)}
    <nav class="lsd-next" aria-label="More from the desk"><a href="/lsd">← All pieces</a>${next?`<a href="${url(next.slug)}"><small>Read next</small>${e(next.title)} →</a>`:''}</nav>
  </div>`;
}
export function literaryProfile(rows){
  return rows.length?`<section class="profile-section lsd-profile"><p class="lsd-kicker">Literary Symposium Desk</p><h2>Writing from the class of ’06</h2><ul>${rows.map(row=>`<li><a href="${url(row.slug)}">${e(row.title)} →</a></li>`).join('')}</ul></section>`:'';
}
