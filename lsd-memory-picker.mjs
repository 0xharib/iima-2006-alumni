import {escape as e} from './views.mjs';
import {memoryLinksField} from './lsd-memory-links.mjs';
import {literaryArchivePostAllowed} from './lsd-media-policy.mjs';

const limit = 8, pageSize=12, lastPage=9;
const validId=id=>typeof id==='string' && /^[a-z0-9_-]{1,128}$/i.test(id);
const postPath=id=>'/posts/'+encodeURIComponent(id);
const imagePath=id=>'/media/post/'+encodeURIComponent(id)+'?w=256';
const privateHeaders={'Cache-Control':'private, no-store'};
const safeSelection=rows=>Array.isArray(rows)?[...new Map(rows.filter(row=>validId(row?.post)).map(row=>[row.post,row])).values()].slice(0,limit):[];
function thumb(id){
  return validId(id)?`<img class="lsd-memory-thumb" src="${imagePath(id)}" alt="" loading="lazy">`:
    '<span class="lsd-memory-thumb lsd-memory-thumb-empty" aria-hidden="true">✦</span>';
}
function selectedRow(row){
  const title=String(row.title||'A batch memory');
  return `<li data-memory-id="${e(row.post)}">${thumb(row.cover)}
    <a href="${postPath(row.post)}" target="_blank" rel="noopener">${e(title)}</a>
    <button type="button" data-memory-remove aria-label="Remove ${e(title)}">Remove</button></li>`;
}
export function storyMemoryPicker(selected=[],slug=''){
  const rows=safeSelection(selected);
  const context=encodeURIComponent(slug);
  return `<div class="lsd-memory-picker" data-lsd-memory-picker data-memory-story="${e(slug)}">
    <div data-memory-fallback>${memoryLinksField(rows.map(row=>row.post))}</div>
    <fieldset data-memory-controls hidden>
      <legend>Linked Memories <span>(optional)</span></legend>
      <p>Link up to eight photo albums or Memories posts to this story.</p>
      <ul class="lsd-memory-list" data-memory-selected aria-label="Linked Memories">${rows.map(selectedRow).join('')}</ul>
      <p class="lsd-memory-empty" data-memory-empty${rows.length?' hidden':''}>No Memories linked yet.</p>
      <div class="lsd-memory-tools"><label>Find a Memory or album<input type="search" maxlength="80" placeholder="e.g. Ahmedabad or T-Nite" data-memory-query></label>
        <button type="button" data-memory-search>Search</button></div>
      <p role="status" aria-atomic="true" data-memory-status></p>
      <ul class="lsd-memory-list lsd-memory-results" data-memory-results aria-label="Matching Memories"></ul>
      <button type="button" data-memory-more hidden>More results</button>
    </fieldset>
  </div><script src="/lsd/memory-picker-js?story=${context}" defer></script>`;
}
export async function literaryMemorySearch({req,all,accessible}){
  if(!accessible||req.method!=='GET')return new Response('Page unavailable',{status:404,headers:privateHeaders});
  const query=new URL(req.url).searchParams;
  const terms=(query.get('q')||'').trim().slice(0,80).toLowerCase().split(/\s+/).filter(Boolean).slice(0,6);
  const page=Math.min(lastPage,Math.max(0,Math.trunc(Number(query.get('page'))||0)));
  const rows=await all(`WITH matched AS MATERIALIZED (
    SELECT p.id AS post,a.post AS album,a.photo_order,a.cover,p.created,
      coalesce(nullif(trim(a.title),''),nullif(substr(trim(p.body),1,88),''),'A batch memory') AS title
    FROM posts p LEFT JOIN memory_albums a ON a.post=p.id LEFT JOIN topics t ON t.id=p.topic
    WHERE ${literaryArchivePostAllowed('p','a')}
      AND NOT EXISTS(SELECT 1 FROM json_each(?) term WHERE instr(lower(
        coalesce(a.title,'')||' '||substr(coalesce(p.body,''),1,1000)||' '||coalesce(t.title,'')),term.value)=0
        AND NOT EXISTS(SELECT 1 FROM active_uploads cap WHERE cap.post=p.id
          AND (a.post IS NULL OR EXISTS(SELECT 1 FROM json_each(a.photo_order) entry WHERE entry.value=cap.id))
          AND instr(lower(coalesce(cap.caption,'')),term.value)>0))
    ORDER BY p.created DESC,p.id DESC LIMIT ? OFFSET ?
  )
  SELECT m.post,m.title,CASE WHEN m.album IS NULL THEN 'Memory' ELSE 'Album' END AS kind,
    (SELECT u.id FROM active_uploads u WHERE u.post=m.post AND u.type IN ('image/jpeg','image/png','image/webp')
      AND (m.album IS NULL OR EXISTS(SELECT 1 FROM json_each(m.photo_order) entry WHERE entry.value=u.id))
      ORDER BY CASE WHEN u.id=m.cover THEN 0 ELSE 1 END,u.created,u.id LIMIT 1) AS cover
  FROM matched m ORDER BY m.created DESC,m.post DESC`,
  JSON.stringify(terms),pageSize+1,page*pageSize);
  return Response.json({memories:rows.slice(0,pageSize),hasMore:page<lastPage&&rows.length>pageSize},{headers:privateHeaders});
}

const source=String.raw`(() => {
  for(const root of document.querySelectorAll('[data-lsd-memory-picker]')){
    const get=s=>root.querySelector(s);
    const field=get('textarea[name="memory_links"]'), fallback=get('[data-memory-fallback]');
    const selected=get('[data-memory-selected]'), empty=get('[data-memory-empty]'), controls=get('[data-memory-controls]');
    const query=get('[data-memory-query]'), results=get('[data-memory-results]'), status=get('[data-memory-status]'), more=get('[data-memory-more]');
    const max=8, story=root.dataset.memoryStory, linked=new Map(), found=new Map();
    const el=(tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;return node;};
    function picture(id){
      if(!id){
        const mark=el('span','✦');mark.className='lsd-memory-thumb lsd-memory-thumb-empty';
        mark.setAttribute('aria-hidden','true');return mark;
      }
      const img=el('img');img.className='lsd-memory-thumb';img.src='/media/post/'+encodeURIComponent(id)+'?w=256';
      img.alt='';img.loading='lazy';return img;
    }
    function postLink(post,title){
      const a=el('a',title);a.href='/posts/'+encodeURIComponent(post);a.target='_blank';a.rel='noopener';
      return a;
    }
    function setupRemove(row){
      const id=row.dataset.memoryId;
      const remove=row.querySelector('button');
      linked.set(id,row);
      remove.addEventListener('click',()=>{
        const focusNext=row.nextElementSibling||row.previousElementSibling;
        row.remove();linked.delete(id);sync();
        (focusNext?.querySelector('button')||query).focus();
        status.textContent='Memory removed. '+linked.size+' linked.';
      });
    }
    function available(button,id){
      const added=linked.has(id), full=linked.size>=max;
      button.textContent=added?'Added':full?'Limit reached':'Add';
      button.setAttribute('aria-disabled',String(added||full));
    }
    function sync(){
      field.value=Array.from(linked.keys(),id=>'/posts/'+encodeURIComponent(id)).join('\n');
      empty.hidden=linked.size!==0;
      for(const [id,button] of found)available(button,id);
    }
    function add(row){
      if(linked.has(row.post)){status.textContent='That Memory is already linked.';return;}
      if(linked.size>=max){status.textContent='You can link up to eight Memories. Remove one to add another.';return;}
      const line=el('li'),remove=el('button','Remove');
      line.dataset.memoryId=row.post;
      remove.type='button';remove.dataset.memoryRemove='';
      remove.setAttribute('aria-label','Remove '+row.title);
      line.append(picture(row.cover),postLink(row.post,row.title),remove);
      selected.append(line);setupRemove(line);sync();
      status.textContent='Memory added. '+linked.size+' linked.';
    }
    let request=0,page=0,term='';
    async function fetchPage(append){
      const seq=++request;
      if(!append){
        term=query.value.trim();page=0;found.clear();results.replaceChildren();more.hidden=true;
      }
      const offset=append?page+1:0;
      more.disabled=true;
      status.textContent='Searching Memories…';
      try{
        const args=new URLSearchParams({story,q:term,page:String(offset)});
        const res=await fetch('/lsd/memory-search?'+args,{cache:'no-store'});
        if(!res.ok)throw new Error('Cannot search Memories');
        const data=await res.json();
        if(seq!==request)return;
        page=offset;
        for(const row of data.memories){
          if(found.has(row.post))continue;
          const item=el('li'), title=el('div'), pick=el('button','Add');
          pick.type='button';pick.dataset.memoryAdd='';
          pick.setAttribute('aria-label','Add '+row.title);
          available(pick,row.post);
          pick.addEventListener('click',()=>add(row));
          title.append(postLink(row.post,row.title),el('small',row.kind));
          item.append(picture(row.cover),title,pick);results.append(item);found.set(row.post,pick);
        }
        more.hidden=!data.hasMore;
        if(append&&more.hidden)query.focus();
        status.textContent=found.size?found.size+' results shown.':'No Memories matched. Try another search.';
      }catch{
        if(seq!==request)return;
        status.textContent='Couldn’t search Memories. Try again.';
        more.hidden=!append;
      }finally{
        if(seq===request)more.disabled=false;
      }
    }
    for(const row of selected.querySelectorAll('[data-memory-id]'))setupRemove(row);
    get('[data-memory-search]').addEventListener('click',()=>fetchPage(false));
    query.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();fetchPage(false);}});
    more.addEventListener('click',()=>fetchPage(true));
    fallback.hidden=true;controls.hidden=false;
  }
})();`;
export function literaryMemoryPickerScript(){
  return new Response(source,{headers:{...privateHeaders,'Content-Type':'text/javascript; charset=utf-8'}});
}
