// Admin-only, browser-driven scan. Only this private R2 manifest is written.
const KEY = 'admin-private/orientation-v1.json';
const MODEL = 'scrfd-orientation-v1';
const LEASE = 300000;
const PER_SHARD = 3; // One request at a time per existing matcher; at most six photos per checkpoint.
const MODES = ['quick','thorough'];
const shard = key => {let sum=0;for(const ch of key)sum+=ch.charCodeAt(0);return sum%2;};
const LIMIT = 20 * 1024 * 1024;
const SCOPES = ['all','profile','memories'];
const response = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export const inventorySQL = `
-- Export using a read-only D1 credential. One row per visible media reference.
WITH profile_refs AS (
 SELECT 'portrait/'||member AS media,value AS object_key,'profile' AS category
 FROM profile_fields WHERE field='portraitObject'
 UNION ALL SELECT 'profile-photo/'||member||'/'||CASE field WHEN 'thenPhotoObject' THEN 'then' ELSE 'now' END,value,field
 FROM profile_fields WHERE field IN ('thenPhotoObject','nowPhotoObject')
 UNION ALL SELECT 'seed/'||roster_id,portrait_key,'seed' FROM profile_seeds WHERE review_status='approved'
 UNION ALL SELECT 'yearbook/'||y.member||'/'||j.key,ph.object_key,ph.slot
 FROM yearbook_public y,json_each(y.images) j JOIN photos ph ON ph.submission=json_extract(j.value,'$.submission') AND ph.object_key=json_extract(j.value,'$.key')
) , memory_refs(media,object_key,category) AS (
 SELECT 'post/'||a.id,a.object_key,'memory' FROM active_uploads a JOIN posts p ON p.id=a.post
 WHERE p.hidden=0 AND (p.topic IS NULL OR EXISTS(SELECT 1 FROM topics t WHERE t.id=p.topic AND t.hidden=0))
 UNION ALL SELECT 'legacy/'||p.id||'/'||ROW_NUMBER() OVER(PARTITION BY p.id ORDER BY ph.object_key),ph.object_key,'legacy-memory'
 FROM posts p JOIN photos ph ON ph.submission=p.origin
 WHERE p.hidden=0 AND (p.topic IS NULL OR EXISTS(SELECT 1 FROM topics t WHERE t.id=p.topic AND t.hidden=0))
), refs AS (SELECT * FROM profile_refs UNION ALL SELECT * FROM memory_refs)
SELECT r.*,s.faces AS prior_faces,
 CASE WHEN r.media LIKE 'post/%' THEN coalesce((SELECT nullif(u.caption,'') FROM uploads u WHERE u.id=substr(r.media,6)),(SELECT ma.title FROM uploads u JOIN memory_albums ma ON ma.post=u.post WHERE u.id=substr(r.media,6)),r.media)
 WHEN r.media LIKE 'legacy/%' THEN r.media
 ELSE coalesce((SELECT name FROM roster WHERE id=CAST(substr(r.media,instr(r.media,'/')+1) AS INTEGER)),r.media)||' · '||r.category END AS label
 FROM refs r LEFT JOIN face_scans s ON s.media=r.media
WHERE r.object_key IS NOT NULL AND trim(r.object_key) NOT IN ('','null');
`;
const category = r => ['memory','legacy-memory'].includes(r.category) ? 'memories' : 'profile';
const included = (r,scope) => scope==='all'||r.categories.includes(scope);
const terminal = r => ['upright','candidate','review','error'].includes(r.status);
async function read(bucket) {
  const obj = await bucket.get(KEY);
  return obj ? {etag:obj.etag,state:await obj.json()} : {etag:null,state:null};
}
async function save(bucket,state,etag) {
  return bucket.put(KEY,JSON.stringify(state),{onlyIf:etag?{etagMatches:etag}:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'application/json'}});
}
export function summary(state,page=0,filter='candidate') {
  if(!state)return {scope:'all',mode:'quick',total:0,done:0,counts:{},items:[],pages:0,busy:false,started:false};
  const rows=state.rows.filter(r=>included(r,state.scope)),counts={};
  for(const r of rows)counts[r.status]=(counts[r.status]||0)+1;
  const found=rows.filter(r=>filter==='all'?r.status!=='upright'&&terminal(r):r.status===filter);
  return {scope:state.scope,mode:state.mode||'quick',total:rows.length,done:rows.filter(terminal).length,counts,started:true,
    busy:state.leaseUntil>Date.now(),items:found.slice(page*24,page*24+24).map(r=>({
      media:r.media,label:r.label,category:r.categories.join(', '),status:r.status,angle:r.angle??null,reason:r.reason??null,etag:r.etag
    })),pages:Math.ceil(found.length/24),updated:state.updated};
}
export function reconcile(inventory,objects,previous,scope,mode='quick') {
  const old=new Map((previous?.model===MODEL?previous.rows:[]).map(r=>[r.key,r]));
  const result=new Map();
  for(const r of inventory) {
    if(!r.object_key||r.object_key.startsWith('admin-private/'))continue;
    const c=category(r), existing=result.get(r.object_key);
    if(existing){if(!existing.categories.includes(c))existing.categories.push(c);existing.priority=Math.min(existing.priority,r.prior_faces===0?0:r.prior_faces==null?1:2);continue;}
    const obj=objects.get(r.object_key),cached=old.get(r.object_key);
    const row={key:r.object_key,priority:r.prior_faces===0?0:r.prior_faces==null?1:2,media:r.media,label:r.label||r.media,categories:[c],etag:obj?.etag??null,size:obj?.size??0,
      status:obj?'pending':'error',reason:obj?null:'Original missing'};
    if(obj&&cached?.etag===obj.etag&&terminal(cached)&&cached.status!=='error'){
      row.status=cached.status;row.angle=cached.angle;row.reason=cached.reason;
    }
    result.set(r.object_key,row);
  }
  return {model:MODEL,scope,mode,rows:[...result.values()].sort((a,b)=>Number(a.status!=='pending')-Number(b.status!=='pending')||a.priority-b.priority),leaseUntil:0,updated:Date.now()};
}
async function inventory(env,previous,scope,mode) {
  const rows=(await env.DB.prepare(inventorySQL).all()).results;
  const wanted=new Set(rows.map(r=>r.object_key)),objects=new Map();
  let cursor;
  do {
    const result=await env.MEDIA.list({limit:1000,...(cursor?{cursor}:{})});
    for(const o of result.objects)if(wanted.has(o.key))objects.set(o.key,{etag:o.etag,size:o.size});
    cursor=result.truncated?result.cursor:undefined;
    if(result.truncated&&!cursor)throw new Error('Incomplete storage inventory');
  }while(cursor);
  return reconcile(rows,objects,previous,scope,mode);
}
async function detect(env,bytes,key,mode) {
  const path='/orientation?scan='+mode;
  const init={method:'POST',body:bytes,headers:{'Content-Type':'application/octet-stream'}};
  // Same two existing containers, no new instance or recognition call.
  const reply=env.FACE_SERVICE_URL?await fetch(env.FACE_SERVICE_URL.replace(/\/$/,'')+path,init):
    await env.FACES.get(env.FACES.idFromName('matcher-'+shard(key))).fetch('https://faces'+path,init);
  if(reply.status===429)return {defer:true,reason:'Face detector is busy with recognition'};
  if(reply.status===503)return {defer:true,reason:'Face detector is starting or unavailable (HTTP 503)'};
  if(reply.status===404)throw new Error('Orientation endpoint not deployed (HTTP 404)');
  if(reply.status===400)return {status:'error',reason:'Unreadable image'};
  if(reply.status===500)return {status:'error',reason:'Detector could not analyse this image (HTTP 500)'};
  if(!reply.ok)throw new Error('Detector returned HTTP '+reply.status);
  const x=await reply.json();
  if(x.model!==MODEL||!['upright','candidate','review'].includes(x.status)||
     (x.status==='candidate'&&![90,180,270].includes(x.angle))||
     (x.status==='upright'&&x.angle!==0))throw new Error('Invalid detector response');
  return {status:x.status,angle:x.angle??null,reason:x.status==='review'?'No clear upright face evidence':null};
}
export async function orientationRoute(req,env,show) {
  const url=new URL(req.url),path=url.pathname,post=req.method==='POST';
  if(path==='/admin/image-orientation'&&!post){
    const page=await show('Image Orientation',adminHTML);
    page.headers.set('Cache-Control','private, no-store');return page;
  }
  if(path==='/admin/image-orientation.js'&&!post)return new Response(adminJS,{headers:{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'private, no-store'}});
  if(path!=='/admin/image-orientation/api')return response({error:'Not found'},404);
  const current=await read(env.MEDIA),state=current.state;
  const page=Math.max(0,Math.min(10000,Number(url.searchParams.get('page'))||0));
  const filter=['candidate','review','error','all'].includes(url.searchParams.get('filter'))?url.searchParams.get('filter'):'candidate';
  if(!post)return response(summary(state,page,filter));
  let body;try{body=await req.json();}catch{return response({error:'Invalid request'},400);}
  if(!['start','step'].includes(body?.action))return response({error:'Invalid action'},400);
  if(state?.leaseUntil>Date.now())return body.action==='start'?response({error:'Another batch is running. Resume or wait.'},409):response({...summary(state,page,filter),retry:true},409);
  if(body.action==='start'){
    if(!SCOPES.includes(body.scope))return response({error:'Invalid scope'},400);
    if(!env.FACES&&!env.FACE_SERVICE_URL)return response({error:'Detector unavailable in this environment'},503);
    const mode=body.mode??'quick';
    if(!MODES.includes(mode))return response({error:'Invalid scan mode'},400);
    const next=await inventory(env,state,body.scope,mode);
    if(!await save(env.MEDIA,next,current.etag))return response({error:'Another admin started a scan. Reload.'},409);
    return response(summary(next,page,filter));
  }
  if(!state)return response({error:'Start a scan first'},400);
  const pending=state.rows.filter(r=>included(r,state.scope)&&r.status==='pending');
  if(!pending.length)return response(summary(state,page,filter));
  // Local service may only have one process; production has two independent matcher shards.
  const lanes=env.FACE_SERVICE_URL?[pending.slice(0,PER_SHARD)]:[0,1].map(s=>pending.filter(r=>shard(r.key)===s).slice(0,PER_SHARD));
  const locked={...state,leaseUntil:Date.now()+LEASE,leaseId:crypto.randomUUID()};
  const lease=await save(env.MEDIA,locked,current.etag);
  if(!lease)return response({...summary(state,page,filter),retry:true},409);
  async function scanLane(todo){
    let deferred=false,detail=null,blocked=false,processed=0;
    for(const row of todo){
      try{
        if(row.size>LIMIT){row.status='review';row.reason='Original exceeds detector size limit';processed++;continue;}
        const original=await env.MEDIA.get(row.key,{onlyIf:{etagMatches:row.etag}});
        if(!original||!original.body){row.status='error';row.reason='Image changed; start a fresh scan';processed++;continue;}
        const bytes=await original.arrayBuffer();
        const result=await detect(env,bytes,row.key,state.mode||'quick');
        if(result.defer){deferred=true;detail=result.reason;break;}
        Object.assign(row,result);processed++;
      }catch(error){blocked=true;detail=String(error?.message||'Unknown scan error').slice(0,240);break;}
    }
    return {deferred,detail,blocked,processed};
  }
  const outcomes=await Promise.all(lanes.map(scanLane));
  const blocked=outcomes.some(x=>x.blocked), processed=outcomes.reduce((n,x)=>n+x.processed,0);
  const deferred=!processed&&outcomes.some(x=>x.deferred);
  const detail=outcomes.find(x=>x.blocked)?.detail??outcomes.find(x=>x.deferred)?.detail??null;
  state.leaseUntil=0;state.updated=Date.now();delete state.leaseId;
  if(!await save(env.MEDIA,state,lease.etag))return response({error:'Scan lease changed; resume from saved progress'},409);
  return response({...summary(state,page,filter),retry:deferred,blocked,detail});
}

const adminHTML=`<p><a href="/admin">Back to admin</a></p>
<section class="orientation-admin"><h2>Scan photographs</h2>
<p>Find suspected sideways or upside-down images. The scan only reads original photographs and does not change images or face tags. Previously scanned, unchanged images are skipped.</p>
<label for="orientation-scope">Scan scope</label> <select id="orientation-scope"><option value="all">All photographs</option><option value="profile">Profile, Then and Now</option><option value="memories">Memories</option></select> <label for="orientation-mode">Method</label> <select id="orientation-mode"><option value="quick">Quick (conservative early exit)</option><option value="thorough">Thorough (all four angles)</option></select>
<p><button id="orientation-start" type="button">Start new / incremental scan</button> <button id="orientation-resume" type="button">Resume scan</button> <button id="orientation-pause" type="button" disabled>Pause</button></p>
<progress id="orientation-progress" max="1" value="0" style="width:100%"></progress><p id="orientation-status" role="status" aria-live="polite">Loading…</p>
<p>Keep this page open while scanning. Pausing or closing preserves completed batches. Face matching takes priority.</p>
<h2>Review results</h2><label for="orientation-filter">Show</label> <select id="orientation-filter"><option value="candidate">Suggested rotations</option><option value="review">Uncertain / no faces</option><option value="error">Errors</option><option value="all">All flagged</option></select>
<div id="orientation-results"></div><p><button id="orientation-prev" type="button">Previous</button> <span id="orientation-page"></span> <button id="orientation-next" type="button">Next</button></p>
<p>Before/after is a preview only. No automatic corrections are applied.</p></section><script src="/admin/image-orientation.js" defer></script>`;
const adminJS=`(()=>{const el=id=>document.getElementById('orientation-'+id);if(!el('start'))return;
let running=false,page=0,filter='candidate',generation=0,last=null,rendered='',startedAt=0,baseDone=0;
const api='/admin/image-orientation/api';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function request(body){const query='?page='+page+'&filter='+encodeURIComponent(filter);
 const r=await fetch(api+query,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
 let x;try{x=await r.json();}catch{throw Error('Scan API returned HTTP '+r.status+' instead of JSON');}if(!r.ok&&!(r.status===409&&x.retry))throw Error(x.error||'Request failed');return x;}
function buttons(){el('start').disabled=running;el('resume').disabled=running||!last?.started||last.done>=last.total;el('pause').disabled=!running;}
function draw(x){if(!last||running){el('scope').value=x.scope;el('mode').value=x.mode||'quick';}last=x;el('progress').max=x.total||1;el('progress').value=x.done;
 el('status').textContent=x.started?x.done+' / '+x.total+' scanned · '+(x.counts.upright||0)+' upright · '+(x.counts.candidate||0)+' suggested · '+(x.counts.review||0)+' uncertain · '+(x.counts.error||0)+' errors'+(x.detail?' · '+x.detail:x.retry?' · Waiting for another batch':''):'No scans yet.';
 if(running&&startedAt&&x.done>baseDone){const seconds=(Date.now()-startedAt)/1000;const rate=(x.done-baseDone)*60/Math.max(1,seconds);el('status').textContent+=' · '+rate.toFixed(1)+' photos/min · ETA ~'+Math.ceil((x.total-x.done)/rate)+' min';}
 const signature=JSON.stringify([page,filter,x.items]);if(signature!==rendered){rendered=signature;const list=el('results');list.replaceChildren();for(const item of x.items){const card=document.createElement('article');card.style.cssText='border:1px solid var(--line,#ccc);border-radius:12px;padding:12px;margin:12px 0';
 const heading=document.createElement('strong');heading.textContent=item.label+' — '+item.category;card.append(heading);
 const note=document.createElement('p');note.textContent=item.angle?('Suggested: '+item.angle+'° clockwise'):(item.reason||item.status);card.append(note);
 const pair=document.createElement('div');pair.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px';
 for(const angle of item.angle?[0,item.angle]:[0]){const box=document.createElement('div');const label=document.createElement('p');label.textContent=angle?'Proposed':'Current';box.append(label);
 const frame=document.createElement('div');frame.style.cssText='aspect-ratio:1;overflow:hidden;display:grid;place-items:center;background:#eee';
 const img=document.createElement('img');img.loading='lazy';img.alt=label.textContent;img.src='/media/'+item.media.split('/').map(encodeURIComponent).join('/')+'?orientation-version='+encodeURIComponent(item.etag||'missing');img.style.cssText='width:100%;height:100%;object-fit:contain;transform:rotate('+angle+'deg)';frame.append(img);box.append(frame);pair.append(box);}
 card.append(pair);list.append(card);}
 if(!x.items.length){const p=document.createElement('p');p.textContent='No results in this category.';list.append(p);}}
 el('page').textContent=x.pages?'Page '+(page+1)+' of '+x.pages:'No pages';el('prev').disabled=page===0;el('next').disabled=page+1>=x.pages;buttons();}
 async function refresh(){const token=generation;try{const x=await request();if(token===generation&&!running)draw(x);}catch(e){if(token===generation&&!running)el('status').textContent=e.message;}}
 async function run(start){if(running)return;running=true;const token=++generation;buttons();el('status').textContent=start?'Preparing photo inventory…':'Loading saved scan…';try{
 const initial=start?await request({action:'start',scope:el('scope').value,mode:el('mode').value}):await request();if(generation!==token)return;page=0;startedAt=Date.now();baseDone=initial.done;draw(initial);
 let retries=0;while(running&&generation===token&&last.done<last.total){el('status').textContent=last.done+' / '+last.total+' scanned · Checking next batch…';const x=await request({action:'step'});if(generation!==token)return;draw(x);if(x.blocked)throw Error(x.detail||'Scan blocked');if(x.retry){if(++retries>=10)throw Error((x.detail||'Face service busy')+'. Resume later.');await wait(3000);}else{retries=0;await wait(250);}}
 }catch(e){if(generation===token)el('status').textContent='Paused: '+e.message;}finally{if(generation===token){running=false;buttons();}}}
 el('start').onclick=()=>run(true);el('resume').onclick=()=>run(false);el('pause').onclick=()=>{running=false;++generation;el('status').textContent='Paused. Resume to continue from saved progress.';buttons();};
 el('filter').onchange=()=>{filter=el('filter').value;page=0;refresh();};el('prev').onclick=()=>{page--;refresh();};el('next').onclick=()=>{page++;refresh();};refresh();
})();`;
