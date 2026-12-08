import {escape as e} from './views.mjs';
import {literaryArchivePostAllowed} from './lsd-media-policy.mjs';

const primary='https://iima-class-of-2006.in';
const origins=new Set([primary,'https://iima-2006-alumni.arun-devanathan.workers.dev']);
const maxLinks=8;
const idPattern=/^[a-z0-9_-]{1,128}$/i;
const safeIds=ids=>Array.isArray(ids)?[...new Set(ids.filter(id=>typeof id==='string'&&idPattern.test(id)))].slice(0,maxLinks):[];
export function parseLiteraryIds(raw){
  try {return safeIds(JSON.parse(raw??'[]'));} catch {return [];}
}
export function memoryLinksField(ids=[]){
  return `<label>Link Memories or albums <span class="lsd-field-hint">(optional)</span>
    <textarea name="memory_links" rows="4" maxlength="2048" placeholder="Paste one Memories or album link per line">${e(safeIds(ids).map(id=>primary+'/posts/'+encodeURIComponent(id)).join('\n'))}</textarea>
    <small class="lsd-field-hint">Up to eight links from the reunion site.</small></label>`;
}
export async function readMemoryLinks(all,ids=[]){
  ids=safeIds(ids);
  if(!ids.length)return [];
  return all(`SELECT p.id AS post,coalesce(nullif(trim(a.title),''),nullif(substr(trim(p.body),1,88),''),'A batch memory') AS title,
    (SELECT u.id FROM active_uploads u WHERE u.post=p.id AND u.type IN ('image/jpeg','image/png','image/webp')
      AND (a.post IS NULL OR EXISTS(SELECT 1 FROM json_each(a.photo_order) photo WHERE photo.value=u.id))
      ORDER BY CASE WHEN u.id=a.cover THEN 0 ELSE 1 END,u.created,u.id LIMIT 1) AS cover
    FROM json_each(?) j JOIN posts p ON p.id=j.value LEFT JOIN memory_albums a ON a.post=p.id
    WHERE ${literaryArchivePostAllowed('p','a')} ORDER BY CAST(j.key AS INTEGER)`,JSON.stringify(ids));
}
export async function checkMemoryLinks(all,raw){
  const input=String(raw??'').trim();
  if(!input)return {ids:[],error:null};
  if(input.length>2048)return {ids:[],error:'Add no more than eight Memories links.'};
  const ids=[];
  const lines=input.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  if(lines.length>maxLinks)return {ids:[],error:'Add no more than eight Memories links.'};
  for(const line of lines){
    let u;
    try {u=new URL(line,primary);} catch {}
    const match=u?.pathname.match(/^\/posts\/([a-z0-9_-]{1,128})\/?$/i);
    if(!u||!origins.has(u.origin)||u.username||u.password||!match)
      return {ids:[],error:'Use individual Memories or album links from the reunion site.'};
    if(!ids.includes(match[1]))ids.push(match[1]);
  }
  const found=await readMemoryLinks(all,ids);
  if(found.length!==ids.length)return {ids:[],error:'One or more Memories links are unavailable for LSD. Remove the inaccessible links and try again.'};
  return {ids,error:null};
}
