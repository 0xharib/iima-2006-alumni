import {escape as e, field} from './views.mjs';
import {literaryArchivePostAllowed} from './lsd-media-policy.mjs';
import {checkMemoryLinks, memoryLinksField, parseLiteraryIds, readMemoryLinks} from './lsd-memory-links.mjs';

const contribute='/lsd/contribute', review='/lsd/review';
const coverSearch='/lsd/cover-search', coverScript='/lsd/cover-picker-js';
const coverJoin=`FROM active_uploads u JOIN posts p ON p.id=u.post LEFT JOIN memory_albums a ON a.post=p.id`;
const coverAllowed=`u.type IN ('image/jpeg','image/png','image/webp')
  AND ${literaryArchivePostAllowed('p','a')}
  AND (a.post IS NULL OR EXISTS(SELECT 1 FROM json_each(a.photo_order) entry WHERE entry.value=u.id))`;
export const allowedCover=`SELECT u.id ${coverJoin} WHERE ${coverAllowed} AND u.id=?`;
const approvedLinkJoin=`FROM json_each(?) entry JOIN posts mp ON mp.id=entry.value LEFT JOIN memory_albums ma ON ma.post=mp.id`;
const approvedLinkVisible=literaryArchivePostAllowed('mp','ma');
const coverTitle=`COALESCE(a.title,nullif(substr(trim(p.body),1,80),''),'Campus memories')`;
export async function findLiteraryCover(one,id) {
  if(typeof id!=='string'||!validCover(id))return null;
  return one(`SELECT u.id,u.caption,${coverTitle} AS title ${coverJoin} WHERE ${coverAllowed} AND u.id=?`,id);
}
const coverPageSize=16;
const validCover=id=>/^[a-z0-9_-]{1,128}$/i.test(id);
const noStore={'Cache-Control':'private, no-store'};
async function searchCovers(all,url,me) {
  const q=(url.searchParams.get('q')||'').trim().slice(0,80);
  const story=(url.searchParams.get('story')||'').slice(0,90);
  const tokens=q.toLowerCase().split(/\s+/).filter(Boolean).slice(0,4);
  const page=Math.min(9,Math.max(0,Math.trunc(Number(url.searchParams.get('page'))||0)));
  const rows=await all(`SELECT u.id,p.id AS post,${coverTitle} AS title,substr(u.caption,1,180) AS caption
    ${coverJoin} LEFT JOIN topics tp ON tp.id=p.topic
    WHERE (${access} OR EXISTS(SELECT 1 FROM literary_articles story
      JOIN literary_review_articles preview ON preview.slug=story.slug
      JOIN literary_access mode ON mode.id=1 AND mode.audience='reviewers'
      WHERE story.slug=? AND story.author=?)) AND ${coverAllowed}
    AND NOT EXISTS(SELECT 1 FROM json_each(?) term WHERE instr(lower(
      coalesce(a.title,'')||' '||coalesce(substr(p.body,1,1000),'')||' '||coalesce(u.caption,'')||' '||coalesce(tp.title,'')),term.value)=0)
    ORDER BY CASE WHEN a.cover=u.id THEN 0 ELSE 1 END,p.created DESC,p.id,u.id
    LIMIT ? OFFSET ?`,me,story,me,JSON.stringify(tokens),coverPageSize+1,page*coverPageSize);
  return Response.json({photos:rows.slice(0,coverPageSize),hasMore:page<9&&rows.length>coverPageSize}, {headers:noStore});
}
export function coverPicker(selected=null,{story=''}={}){
  return `<fieldset class="lsd-cover-picker" data-lsd-cover${story?` data-cover-story="${e(story)}"`:''} hidden>
    <legend>Cover image <span>(optional)</span></legend>
    <p>Choose a photo already in the batch Memories archive.</p>
    <input type="hidden" name="cover" value="${e(selected?.id||'')}">
    <div class="lsd-cover-selected" data-cover-selected${selected?'':' hidden'}><span data-cover-preview>${selected?`<img src="/media/post/${encodeURIComponent(selected.id)}?w=256" alt=""><strong>${e(selected.title)}</strong>`:''}</span><button type="button" data-cover-clear>Remove cover</button></div>
    <details class="lsd-cover-browser" data-cover-browser${selected?'':' open'}>
      <summary data-cover-toggle>${selected?'Change cover':'Find a cover photo'}</summary>
      <div class="lsd-cover-tools"><label>Find an album or photo<input type="search" maxlength="80" placeholder="e.g. T-Nite or Placecom" data-cover-query></label>
        <button type="button" data-cover-search>Search</button></div>
      <ul class="lsd-cover-results" data-cover-results aria-label="Matching archive photos"></ul>
      <button type="button" data-cover-more hidden>More photos</button>
    </details>
    <p role="status" data-cover-status></p>
  </fieldset><script src="${coverScript}${story?'?story='+encodeURIComponent(story):''}" defer></script>`;
}
function photoMarkup(photo) {
  return `<figure class="lsd-reviewed-cover"><img src="/media/post/${encodeURIComponent(photo.id)}?w=480" alt="${e(photo.caption||photo.title)}">
    <figcaption>Suggested cover · ${e(photo.title)}</figcaption></figure>`;
}
const pickerSource=String.raw`(() => {
  const root=document.querySelector('[data-lsd-cover]');
  if(!root)return;
  const get=s=>root.querySelector(s);
  const query=get('[data-cover-query]'), results=get('[data-cover-results]'), more=get('[data-cover-more]');
  const status=get('[data-cover-status]'), selected=get('[data-cover-selected]'), preview=get('[data-cover-preview]');
  const field=get('input[name="cover"]');
  const browser=get('[data-cover-browser]'), toggle=get('[data-cover-toggle]');
  const button=get('[data-cover-search]');
  const create=(tag,label)=>{const el=document.createElement(tag);if(label)el.textContent=label;return el;};
  const picture=photo=>{
    const img=create('img');
    img.src='/media/post/'+encodeURIComponent(photo.id)+'?w=256';
    img.alt='';
    img.loading='lazy';
    return img;
  };
  let request=0,page=0,term='';
  const select=photo=>{
    ++request;
    more.disabled=false;
    field.value=photo.id;
    preview.replaceChildren(picture(photo),create('strong',photo.title));
    selected.hidden=false;
    browser.open=false;
    toggle.textContent='Change cover';
    toggle.focus();
    status.textContent='Cover selected: '+photo.title;
  };
  const search=async append=>{
    const seq=++request;
    if(!append){term=query.value.trim();page=0;results.replaceChildren();}
    const offset=append?page+1:0;
    status.textContent='Searching Memories…';
    if(!append)more.hidden=true;
    more.disabled=true;
    try{
      const params=new URLSearchParams({q:term,page:String(offset)});
      if(root.dataset?.coverStory)params.set('story',root.dataset.coverStory);
      const res=await fetch('/lsd/cover-search?'+params,{cache:'no-store'});
      if(!res.ok)throw new Error('search unavailable');
      const data=await res.json();
      if(seq!==request)return;
      page=offset;
      data.photos.forEach(photo=>{
        const li=create('li'), choose=create('button');
        choose.type='button';
        choose.title=photo.caption||photo.title;
        choose.setAttribute('aria-label','Use as cover: '+photo.title+(photo.caption?' — '+photo.caption:''));
        choose.append(picture(photo),create('small',photo.caption||photo.title));
        choose.addEventListener('click',()=>select(photo));
        li.append(choose);results.append(li);
      });
      more.hidden=!data.hasMore;
      if(more.hidden&&append)query.focus();
      status.textContent=results.children.length?results.children.length+' photos shown. Choose one for the cover.':'No photos found. Try an album name or a shorter search.';
    }catch{
      if(seq!==request)return;
      more.hidden=!append;
      status.textContent='Couldn’t load photos. Try again, or send your piece without a cover.';
    }finally{
      if(seq===request)more.disabled=false;
    }
  };
  root.hidden=false;
  button.addEventListener('click',()=>search(false));
  query.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();search(false);}});
  more.addEventListener('click',()=>search(true));
  get('[data-cover-clear]').addEventListener('click',()=>{
    field.value='';preview.replaceChildren();selected.hidden=true;
    browser.open=true;toggle.textContent='Find a cover photo';
    query.focus();status.textContent='Cover removed.';
  });
})();`;

const access=`EXISTS(SELECT 1 FROM literary_access WHERE id=1 AND
  (audience='members' OR (audience='reviewers' AND EXISTS(SELECT 1 FROM literary_reviewers WHERE member=?))))`;
const reviewer='EXISTS(SELECT 1 FROM literary_reviewers WHERE member=?)';
const MAX_FORM_BYTES=300000; // percent encoding of up to 30k UTF-16 code units, plus fields
async function readForm(req) {
  if(Number(req.headers.get('Content-Length'))>MAX_FORM_BYTES)return null;
  const reader=req.body?.getReader();
  if(!reader)return null;
  const decoder=new TextDecoder();
  let size=0, raw='';
  for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    size+=value.byteLength;
    if(size>MAX_FORM_BYTES){await reader.cancel();return null;}
    raw+=decoder.decode(value,{stream:true});
  }
  return new URLSearchParams(raw+decoder.decode());
}
const validId=id=>typeof id==='string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);
function screen(kicker,title,summary,content) {
  return `<div class="lsd lsd-reading lsd-editor">
    <nav class="lsd-breadcrumb" aria-label="Breadcrumb"><a href="/lsd">← Literary Symposium Desk</a></nav>
    <section class="lsd-article"><header class="lsd-article-head"><p class="lsd-kicker">${e(kicker)}</p>
      <h1>${e(title)}</h1><p class="lsd-deck">${e(summary)}</p></header>
      <div class="lsd-prose">${content}</div>
    </section></div>`;
}
function contributePage(entries,submitted) {
  const status={pending:'In review',accepted:'Accepted',archived:'Closed'};
  return screen('The submissions desk','Contribute your writing','A campus memory, a reunion reflection, or a story you’ve never told the batch.',`
    ${submitted?'<p role="status"><strong>Piece sent to the editors.</strong> Nothing has been published.</p>':''}
    <form class="lsd-form" method="post" action="${contribute}">
      <label>Title<input type="text" name="title" maxlength="140" required></label>
      <label>Short introduction (optional)<input type="text" name="deck" maxlength="240"></label>
      <label>Your piece<textarea name="body" rows="14" maxlength="30000" placeholder="Separate paragraphs with a blank line." required></textarea></label>
      ${coverPicker()}
      ${memoryLinksField()}
      <label class="lsd-consent"><input type="checkbox" name="consent" value="1" required> I wrote this piece myself, without AI. If accepted, it can appear in LSD under my name.</label>
      <button type="submit">Send to editors</button>
    </form>
    ${entries.length?`<h2>Your submissions</h2><ul class="lsd-submissions">${entries.map(s=>`<li><strong>${e(s.title)}</strong> <small>${e(status[s.state])}</small></li>`).join('')}</ul>`:''}`);
}
function reviewPage(entries,selected,reviewed,cover=null,links=[]) {
  const controls=selected?`<a href="${review}">← Back to queue</a><h2>${e(selected.title)}</h2>
    <p><strong>By ${e(selected.name)}</strong></p>${selected.deck?`<p>${e(selected.deck)}</p>`:''}
    ${cover?photoMarkup(cover):''}
    ${JSON.parse(selected.body).map(p=>`<p>${e(p)}</p>`).join('')}
    ${links.length?`<h3>Suggested Memories</h3><ul>${links.map(link=>`<li><a href="/posts/${encodeURIComponent(link.post)}">${e(link.title)}</a></li>`).join('')}</ul>`:''}
    <form class="lsd-form" method="post" action="${review}">${field('entry',selected.id)}
      <button name="action" value="approve" type="submit">Approve for private preview</button>
      <button name="action" value="archive" type="submit">Close without publishing</button>
    </form>`:
    (entries.length?`<ul class="lsd-submissions">${entries.map(s=>`<li><a href="${review}?entry=${encodeURIComponent(s.id)}">${e(s.title)}</a> <small>by ${e(s.name)}</small></li>`).join('')}</ul>`:'<p>No pieces are waiting.</p>');
  return screen('For editors','Editorial queue','New pieces stay private until you approve them. Approval adds a piece to the private preview only.',`${reviewed?'<p role="status">Review saved.</p>':''}${controls}`);
}
export async function literaryActions({path,post,req,me,db,one,all,sql,show,redirect,missing,invalid,editor,accessible}) {
  if(![contribute,review,coverSearch,coverScript].includes(path))return undefined;
  const reviewPath=path===review;
  if(!me||(reviewPath?!editor:!accessible))return missing();
  const url=new URL(req.url);
  if(path===coverSearch || path===coverScript){
    if(req.method!=='GET')return missing();
    return path===coverSearch?searchCovers(all,url,me):
      new Response(pickerSource,{headers:{...noStore,'Content-Type':'text/javascript; charset=utf-8'}});
  }
  if(!post){
    if(!reviewPath){
      const entries=await all('SELECT title,state FROM literary_submissions WHERE author=? ORDER BY submitted DESC,id DESC LIMIT 24',me);
      return show('Contribute your writing',contributePage(entries,url.searchParams.get('submitted')==='1'));
    }
    const id=url.searchParams.get('entry');
    if(id!==null){
      if(!validId(id))return missing();
      const selected=await one(`SELECT sub.id,sub.title,sub.deck,sub.body,r.name,sl.links AS memory_links FROM literary_submissions sub
        JOIN roster r ON r.id=sub.author LEFT JOIN literary_submission_links sl ON sl.submission=sub.id WHERE sub.id=? AND sub.state='pending' AND ${reviewer}`,id,me);
      if(!selected)return missing();
      const cover=await one(`SELECT u.id,u.caption,${coverTitle} AS title ${coverJoin}
        JOIN literary_submission_covers c ON c.photo=u.id AND c.submission=? WHERE ${coverAllowed} AND ${reviewer}`,id,me);
      const links=await readMemoryLinks(all,parseLiteraryIds(selected.memory_links));
      return show('Editorial queue',reviewPage([],selected,false,cover,links));
    }
    const entries=await all(`SELECT sub.id,sub.title,r.name FROM literary_submissions sub JOIN roster r ON r.id=sub.author
      WHERE sub.state='pending' AND ${reviewer} ORDER BY sub.submitted,sub.id LIMIT 40`,me);
    return show('Editorial queue',reviewPage(entries,null,url.searchParams.get('reviewed')==='1'));
  }

  if (!/^application\/x-www-form-urlencoded(?:;|$)/i.test(req.headers.get('Content-Type')||''))return invalid('Use the writing form on this site.');
  const form=await readForm(req);
  if(!form)return invalid('This submission is too large.');
  const get=(name)=>typeof form.get(name)==='string'?form.get(name):'';
  if(!reviewPath){
    const title=get('title').trim(), deck=get('deck').trim();
    const draft=get('body').replace(/\r\n?/g,'\n').trim();
    if(!title||title.length>140||deck.length>240||!draft||draft.length>30000)return invalid('Enter a title and a piece within the stated limits.');
    if(get('consent')!=='1')return invalid('Please confirm you wrote the piece yourself, without AI, and agree to share it.');
    const paragraphs=draft.split(/\n[^\S\n]*\n+/).map(s=>s.trim()).filter(Boolean);
    if(!paragraphs.length||paragraphs.length>200)return invalid('Use no more than 200 paragraphs.');
    const cover=get('cover');
    if(cover&&!validCover(cover))return invalid('Choose a cover from Memories or leave it blank.');
    const {ids:links,error:linksError}=await checkMemoryLinks(all,get('memory_links'));
    if(linksError)return invalid(linksError);
    const id=crypto.randomUUID(), linkData=JSON.stringify(links);
    const result=await db.batch([
      sql(`INSERT INTO literary_submissions(id,author,title,deck,body,submitted)
        SELECT ?,?,?,?,?,? WHERE ${access} AND (SELECT COUNT(*) FROM literary_submissions WHERE author=? AND state='pending')<8
        AND (?='' OR EXISTS(${allowedCover}))
        AND (SELECT count(*) ${approvedLinkJoin} WHERE ${approvedLinkVisible})=?`,
        id,me,title,deck,JSON.stringify(paragraphs),Date.now(),me,me,cover,cover,linkData,links.length),
      sql(`INSERT INTO literary_submission_links(submission,links) SELECT id,? FROM literary_submissions WHERE id=?`,linkData,id),
      ...(cover?[sql(`INSERT INTO literary_submission_covers(submission,photo) SELECT id,? FROM literary_submissions WHERE id=?`,cover,id)]:[])
    ]);
    if((result[1]?.meta?.changes ?? result[1]?.changes ?? 0)>0)return redirect(contribute+'?submitted=1');
    if(cover&&!await findLiteraryCover(one,cover))return invalid('That cover is no longer available. Choose another or send without a cover.');
    if(links.length && (await readMemoryLinks(all,links)).length!==links.length)
      return invalid('One or more Memories links is no longer available. Remove it and try again.');
    return invalid('This piece wasn’t saved. The desk accepts up to eight pending pieces per writer.');
  }

  const id=get('entry'), action=get('action'), now=Date.now();
  if(!validId(id)||!['approve','archive'].includes(action))return invalid('Choose a pending piece and a review action.');
  if(action==='archive'){
    const closed=await one(`UPDATE literary_submissions SET state='archived',reviewer=?,reviewed=?
      WHERE id=? AND state='pending' AND ${reviewer} RETURNING id`,me,now,id,me);
    return closed?redirect(review+'?reviewed=1'):missing();
  }
  const slug='writing-'+id;
  const approved=await db.batch([
    sql(`INSERT INTO literary_articles(slug, author, title, deck, category, body, photos, position, published)
      SELECT ?, sub.author, sub.title, sub.deck, 'Contributed writing', sub.body,
        COALESCE((SELECT json_array(u.id) ${coverJoin}
          JOIN literary_submission_covers c ON c.photo=u.id AND c.submission=sub.id WHERE ${coverAllowed}), '[]'),
        (SELECT COALESCE(MAX(position),0)+1 FROM literary_articles), 0
      FROM literary_submissions sub WHERE sub.id=? AND sub.state='pending' AND ${reviewer}`,slug,id,me),
    sql(`INSERT INTO literary_review_articles(slug)
      SELECT a.slug FROM literary_articles a JOIN literary_submissions sub ON sub.id=?
      WHERE a.slug=? AND a.published=0 AND sub.state='pending' AND ${reviewer}`,id,slug,me),
    sql(`INSERT INTO literary_story_metadata(slug,links,cover)
      SELECT story.slug,COALESCE((SELECT json_group_array(id) FROM (
        SELECT mp.id FROM json_each(sl.links) entry JOIN posts mp ON mp.id=entry.value
        LEFT JOIN memory_albums ma ON ma.post=mp.id WHERE ${approvedLinkVisible} ORDER BY CAST(entry.key AS INTEGER)
      )), '[]'),json_extract(story.photos,'$[0]')
      FROM literary_articles story JOIN literary_submissions sub ON sub.id=?
      LEFT JOIN literary_submission_links sl ON sl.submission=sub.id
      WHERE story.slug=? AND story.published=0 AND sub.state='pending' AND ${reviewer}`,id,slug,me),
    sql(`UPDATE literary_submissions SET state='accepted',reviewer=?,reviewed=?,article_slug=?
      WHERE id=? AND state='pending' AND ${reviewer}
        AND EXISTS(SELECT 1 FROM literary_review_articles WHERE slug=?)`,me,now,slug,id,me,slug)
  ]);
  return (approved[3]?.meta?.changes ?? approved[3]?.changes ?? 0)>0?redirect(review+'?reviewed=1'):missing();
}
