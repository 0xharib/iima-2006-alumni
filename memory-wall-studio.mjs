export const studioCSS = `
.ws-tabs{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));align-items:stretch;gap:8px;margin:16px 0}
.ws-tabs a{display:block;background:var(--paper);color:var(--ink);border:1px solid var(--line);border-radius:12px;padding:12px;min-width:0;overflow-wrap:anywhere;text-decoration:none}
.ws-tabs a:hover,.ws-tabs a[aria-current=page]{background:var(--brick-wash);color:var(--brick-deep);border-color:var(--brick)}
.ws-tabs small{display:block;margin-top:5px}
.ws-heading{overflow-wrap:anywhere}
.ws-heading h1,.ws-heading p{margin:.35rem 0}
.ws-heading [data-wall-theme]{color:var(--brick);font-weight:700}
.ws-heading [data-wall-description]{color:var(--muted);white-space:pre-wrap}
.ws-details{margin:12px 0;color:var(--ink)}
.ws-details summary{cursor:pointer;color:var(--brick)}
.ws-details form{max-width:620px;margin:8px 0;padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--paper)}
.ws-detail-status:empty{display:none}
.ws-details input,.ws-details textarea,#wall-studio .ws-drawer input,#wall-studio .ws-drawer select,.ws-drawer option{
  background:var(--paper);color:var(--ink);border:1px solid var(--concrete);border-radius:8px
}
.ws-details label,.ws-filter label{display:grid;gap:4px;min-width:0;color:var(--ink)}
.ws-people-wall{min-width:720px;background:var(--paper);color:var(--ink);border:1px solid var(--line);padding:16px}
.ws-portrait-placeholder{display:grid;place-items:center;aspect-ratio:1;background:var(--tint);color:var(--muted)}
.ws-layout{display:grid;grid-template-columns:220px minmax(0,1fr);gap:18px;align-items:start}
.ws-layout>div:first-child{position:sticky;top:80px;max-height:80vh;overflow:auto}
.ws-grid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:5px}
.ws-view .ws-grid{gap:4px}
#wall-studio .ws-tile{position:relative;aspect-ratio:1;width:100%;min-width:0;overflow:hidden;padding:0;margin:0;
  border:2px solid transparent;background:var(--tint);color:var(--ink);font-size:12px}
#wall-studio .ws-tile.duplicate{border-color:var(--ochre)}
#wall-studio .ws-tile.active{outline:3px solid var(--brick);outline-offset:-3px}
#wall-studio.ws-view .ws-tile{border:0;outline:0}
.ws-tile img,.ws-current-photo{display:block;width:100%;height:100%;object-fit:cover}
.ws-mark{position:absolute;top:2px;right:2px;background:var(--brick-wash);color:var(--brick-deep);font-size:10px;padding:2px}
.ws-view .ws-mark,.ws-view .ws-layout>div:first-child{display:none}
.ws-view .ws-layout{display:block}
.ws-tools{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;align-items:stretch;position:sticky;
  top:60px;z-index:20;margin:12px 0;padding:8px;border-radius:12px;background:var(--paper);color:var(--ink)}
.ws-view .ws-tools{display:flex;position:static;background:transparent;padding-inline:0}
#wall-studio button:not(.ws-tile),dialog.ws-preview-dialog button{
  font:600 13px var(--sans);border:1px solid var(--concrete);border-radius:9px;background:var(--tint);color:var(--ink);
  padding:9px 13px;box-shadow:none
}
#wall-studio button:not(.ws-tile):hover:not(:disabled),dialog.ws-preview-dialog button:hover:not(:disabled){
  background:var(--brick-wash);color:var(--brick-deep);border-color:var(--brick)
}
#wall-studio .ws-tools button{min-width:0;white-space:normal;min-height:44px;margin:0}
#wall-studio .ws-tools .ws-primary,#wall-studio.ws-view .ws-tools button:first-child{
  background:var(--brick);color:var(--on-brick);border-color:var(--brick)
}
#wall-studio .ws-tools .ws-primary:hover:not(:disabled),#wall-studio.ws-view .ws-tools button:first-child:hover{
  background:var(--brick-deep);color:var(--on-brick)
}
#wall-studio button:disabled,.ws-preview-dialog button:disabled{opacity:.5;cursor:default}
.ws-impact{grid-column:1/-1;min-height:1.5em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px}
.ws-selection-count{display:grid;place-items:center;font-variant-numeric:tabular-nums}
.ws-coverage>div{margin-bottom:16px}
.ws-bar{height:6px;background:var(--line);border-radius:8px;overflow:hidden;margin:3px 0 8px}
.ws-bar span{display:block;height:100%;background:var(--brick)}
#wall-studio .ws-layout>div:first-child button{padding:6px;margin:2px}
.ws-drawer{position:fixed;inset:auto 12px 12px auto;width:min(680px,calc(100vw - 24px));max-height:85dvh;
  overflow:auto;overscroll-behavior:contain;background:var(--paper);color:var(--ink);padding:16px;
  border:1px solid var(--concrete);border-radius:12px;box-shadow:0 8px 40px #0004;z-index:1000}
.ws-picker-heading,.ws-picker-actions{display:flex;align-items:center;gap:8px;justify-content:space-between}
.ws-picker-heading h3{margin:0}
.ws-picker-heading button,.ws-picker-actions button{margin:0}
.ws-filter{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:12px 0}
.ws-filter :is(input,select){width:100%;min-height:42px;padding:7px}
.ws-current-photo{width:90px;height:90px;border-radius:8px}
.ws-picker{max-height:50dvh;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(105px,1fr));gap:8px;margin:12px 0}
#wall-studio .ws-picker button{padding:4px;min-width:0;margin:0;font-size:12px;overflow-wrap:anywhere}
.ws-picker img{display:block;width:100%;aspect-ratio:1;object-fit:cover}
.ws-picker-pages{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.ws-picker-pages button{margin:0}
dialog.ws-preview-dialog{position:fixed;inset:0;margin:auto;width:max-content;max-width:94vw;max-height:94dvh;overflow:auto;
  background:var(--paper);color:var(--ink);border:1px solid var(--concrete);border-radius:16px;isolation:isolate;padding:16px}
.ws-preview-dialog::backdrop{background:#0009}
dialog.ws-preview-dialog.ws-photo-viewer{width:min(94vw,900px)}
.ws-preview-dialog>h3,.ws-preview-dialog>p{max-width:min(78vw,850px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ws-preview-dialog>p{min-height:1.4em}
.ws-preview-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
.ws-preview-actions button{margin:0;min-height:42px}
.ws-photo-frame{position:relative;overflow:hidden;width:100%;height:min(60vh,550px);display:grid;place-items:center;
  background:var(--tint);color:var(--muted);border-radius:12px}
dialog.ws-preview-dialog .ws-photo-frame img{position:static;inset:auto;width:100%;height:100%;
  max-width:100%;max-height:100%;min-height:0;object-fit:contain;transform:none}
@media(max-width:850px){.ws-layout{grid-template-columns:1fr}.ws-layout>div:first-child{position:static;max-height:none;order:2}}
@media(max-width:650px){
  .ws-grid{grid-template-columns:repeat(6,minmax(0,1fr))}
  .ws-tools{grid-template-columns:repeat(3,minmax(0,1fr))}
  .ws-drawer{inset:0;width:100%;max-height:100dvh;border-radius:0}
}
`;

export const studioScript = '<script src="/admin/memory-wall-studio.js" defer></script>';
export function studioHTML(data){
 const safe=JSON.stringify(data).replace(/</g,'\\u003c');
 return '<div id="wall-studio"></div><script type="application/json" id="wall-data">'+safe+'</script>';
}
export const studioJS = String.raw`
(()=>{
 const details=document.querySelector('[data-wall-details]');
 if(details) details.addEventListener('submit',async event=>{
   event.preventDefault();
   const submit=details.querySelector('button[type="submit"]');
   if(submit.disabled) return;
   const feedback=details.querySelector('[role="status"]');
   submit.disabled=true;
   feedback.textContent='Saving…';
   try {
     const result=await fetch(details.action,{method:'POST',body:new FormData(details),headers:{Accept:'application/json'}});
     if(!result.ok) throw new Error(await result.text());
     const values=await result.json();
     for(const field of ['name','theme','description']){
       details.elements.namedItem(field).value=values[field];
       document.querySelector('[data-wall-'+field+']').textContent=values[field];
     }
     details.elements.namedItem('revision').value=values.revision;
     const tab=document.querySelector('.ws-tabs [aria-current="page"]');
     tab.querySelector('strong').textContent=values.name;
     tab.querySelector('small').textContent=values.description;
     feedback.textContent='Wall details saved.';
   } catch(error) {
     feedback.textContent=error.message||'Could not save wall details. Try again.';
   } finally {
     submit.disabled=false;
   }
 });
 const root=document.getElementById('wall-studio');
 if(!root)return;
 const data=JSON.parse(document.getElementById('wall-data').textContent);
 const {key,roster,photos,initial,revision,wallSize}=data, map=new Map(photos.map(p=>[p.id,p]));
 let walls=initial, rev=revision, selected=new Set(), editing=false, dirty=false, saving=false, picker=-1, version=0; let returnPreview=null,saveError='',removedSlot=null;let undo=[],redo=[],baseline=JSON.stringify(walls[key]),query='',albumSearch='',albumFilter='',uploaderFilter='',missingFilter=[],bulk=false; const remember=()=>{removedSlot=null;undo.push(walls[key].slice());redo=[];}; const restore=(from,to)=>{if(!from.length)return;removedSlot=null;to.push(walls[key].slice());walls[key]=from.pop();selected.clear();update();};
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const button=(text,fn)=>{const n=el('button',text);n.type='button';n.onclick=fn;return n;};
 const status=el('p'), tools=el('div'), grid=el('div'), panel=el('div'), coverage=el('div');
 tools.className='ws-tools';grid.className='ws-grid';
 const layout=el('div'), main=el('div');
 layout.className='ws-layout';main.style.minWidth='0';
 main.append(status,tools,grid,panel);layout.append(coverage,main);root.append(layout);
 const used=()=>new Set(Object.values(walls).flat().filter(Boolean));
 const vacant=id=>!map.has(id);const closePicker=()=>{returnPreview=null;picker=-1;panel.replaceChildren();panel.className='';}; const update=()=>{version++;dirty=JSON.stringify(walls[key])!==baseline;closePicker();render();};
 const swap=(a,b)=>{if(walls[key][a]===walls[key][b])return;remember();[walls[key][a],walls[key][b]]=[walls[key][b],walls[key][a]];selected.clear();update();};
 const img=(id)=>{const n=el('img');n.src='/media/post/'+encodeURIComponent(id)+'?w=480';n.loading='eager';n.decoding='async';n.alt=map.get(id)?.album||'Photo';return n;};
 function render(selectionOnly=false){root.classList.toggle('ws-view',!editing);
 status.textContent=(dirty?'Unsaved changes · ':(rev?'Saved layout · ':'Auto-generated layout · '))+walls[key].filter(id=>map.has(id)).length+'/'+wallSize+' photos';
 if(saveError&&editing)status.textContent+=' · '+saveError;if(!editing)status.textContent=walls[key].filter(id=>map.has(id)).length+' photographs'; const action=(label,fn,enabled=true)=>{const b=button(label,fn);b.disabled=!enabled||picker>=0||saving;return b;};
 const picks=[...selected], occupied=picks.filter(i=>walls[key][i]);
 const nextTools=el('div');nextTools.append(action(editing?'Exit Editor':'Edit Memory Wall',()=>{if(editing&&dirty){exitPrompt();return;}if(saving)return;editing=!editing;selected.clear();closePicker();render();}));
 if(editing)nextTools.append(action('Swap',()=>swap(...picks),picks.length===2&&walls[key][picks[0]]!==walls[key][picks[1]]),action('Remove from wall',()=>{remember();for(const i of occupied)walls[key][i]=null;selected.clear();update();},occupied.length>0),action('Add / replace',()=>{bulk=false;missingFilter=[];picker=picks[0];showPicker();},picks.length===1),action('Clear selection',()=>{selected.clear();closePicker();render(true);},picks.length>0));
 if(editing)nextTools.append(action('Undo',()=>restore(undo,redo),undo.length>0),action('Redo',()=>restore(redo,undo),redo.length>0),action('Fill empty slots',()=>{bulk=true;missingFilter=[];picker=walls[key].findIndex(vacant);showPicker();},walls[key].some(vacant)),action('Discard changes',()=>{if(confirm('Discard unsaved changes?')){undo=[];redo=[];walls[key]=JSON.parse(baseline);selected.clear();update();dirty=false;render();}},dirty&&!saving),Object.assign(el('span',picks.length+' selected'),{className:'ws-selection-count'})); if(editing){const sb=action(saving?'Saving…':'Save changes',save,dirty&&!saving);sb.className='ws-primary';nextTools.append(sb);} const allDigests=new Map();for(const id of Object.values(walls).flat())if(id){const d=map.get(id)?.digest||id;allDigests.set(d,(allDigests.get(d)||0)+1);}const duplicateCount=[...new Set(walls[key].filter(Boolean).map(id=>map.get(id)?.digest||id))].filter(d=>allDigests.get(d)>1).length;if(editing&&duplicateCount)status.textContent+=' · '+duplicateCount+' duplicate photo groups';if(editing){const before=new Set(Object.values(walls).flat().flatMap(id=>map.get(id)?.people||[]));const after=new Set(Object.entries(walls).flatMap(([k,slots])=>slots.filter((id,i)=>k!==key||!selected.has(i))).flatMap(id=>map.get(id)?.people||[]));const impact=el('span',occupied.length?'Removal impact: '+(before.size-after.size)+' classmates lost':'Select photographs to see removal impact');impact.className='ws-impact';nextTools.append(impact);}const fresh=[...nextTools.children];if(tools.children.length!==fresh.length){tools.replaceChildren(...fresh);}else fresh.forEach((n,i)=>{const old=tools.children[i];old.textContent=n.textContent;old.className=n.className;if(n.tagName==='BUTTON'){old.disabled=n.disabled;old.onclick=n.onclick;}});if(selectionOnly){[...grid.children].forEach((wrap,i)=>{const tile=wrap.firstChild;tile.classList.toggle('active',selected.has(i));tile.setAttribute('aria-pressed',String(selected.has(i)));});return;}
 const digests=new Map();for(const id of walls[key])if(id){const d=map.get(id)?.digest||id;digests.set(d,(digests.get(d)||0)+1);}
 const duplicates=[...digests.values()].filter(n=>n>1).length;
 const oldImages=new Map();for(const wrap of grid.children){const image=wrap.querySelector('img');if(image){const id=wrap.dataset.photo;const list=oldImages.get(id)||[];list.push(image);oldImages.set(id,list);}}grid.replaceChildren();
 walls[key].forEach((id,i)=>{const tile=editing?button('',()=>{if(!editing||picker>=0||saving)return;closePicker();if(!id&&!selected.size){selected.add(i);render(true);bulk=false;missingFilter=[];picker=i;showPicker();return;}if(selected.has(i))selected.delete(i);else selected.add(i);render(true);}):el('div');const duplicate=id&&allDigests.get(map.get(id)?.digest||id)>1;tile.className='ws-tile'+(selected.has(i)?' active':'')+(duplicate?' duplicate':'');tile.title=id?(map.get(id)?.album||'Photo'):'Empty slot '+(i+1);tile.setAttribute('aria-label','Slot '+(i+1)+' '+tile.title);if(editing)tile.setAttribute('aria-pressed',String(selected.has(i)));else{tile.removeAttribute('aria-label');tile.removeAttribute('title');}if(id&&map.has(id)){const previous=oldImages.get(id);tile.append(previous?.pop()||img(id));}else if(id&&editing){tile.textContent='Unavailable';tile.title='Previously selected photo no longer eligible';}else if(editing)tile.textContent='+ '+(i+1);if(editing&&duplicate){const mark=el('span',digests.get(map.get(id)?.digest||id)>1?'Duplicate':'Other wall');mark.className='ws-mark';tile.append(mark);}tile.oncontextmenu=e=>{if(editing&&picker<0&&id&&map.has(id)){e.preventDefault();preview(i);}};const wrap=el('div');wrap.dataset.photo=id||'';wrap.style.cssText='position:relative;min-width:0';tile.style.width='100%';wrap.append(tile);if(id&&map.has(id)&&editing){const zoom=button('⌕',()=>{if(picker<0&&!saving)preview(i);});zoom.title='Enlarge photograph';zoom.setAttribute('aria-label','Enlarge photograph');zoom.style.cssText='position:absolute;bottom:4px;right:4px;padding:3px;z-index:2';wrap.append(zoom);}grid.append(wrap);});
 if(!editing)return;const expanded=[...coverage.querySelectorAll('details')].map(d=>d.open);coverage.replaceChildren();const ids=new Set(Object.values(walls).flat().filter(Boolean).flatMap(id=>map.get(id)?.people||[]));coverage.append(el('h3','Thematic coverage: '+Math.round(ids.size/Math.max(1,roster.length)*100)+'%'),el('p',ids.size+'/'+roster.length+' classmates'));const total=el('div'),fill=el('span');total.className='ws-bar';fill.style.width=(ids.size/Math.max(1,roster.length)*100)+'%';total.append(fill);const countsOnce=new Map();for(const id of Object.values(walls).flat())for(const person of new Set(map.get(id)?.people||[]))countsOnce.set(person,(countsOnce.get(person)||0)+1);coverage.append(total,el('p',[...countsOnce.values()].filter(n=>n===1).length+' classmates appear only once'),el('p','This wall: '+new Set(walls[key].flatMap(id=>map.get(id)?.people||[])).size+' classmates · '+walls[key].filter(vacant).length+' empty slots'));
 const groups=el('div');groups.className='ws-coverage';for(const field of ['dorm','section']){const block=el('details');block.open=field==='section';block.append(el('summary',field==='dorm'?'By dorm':'By section'));const counts=new Map();for(const r of roster){const k=r[field]||'Unknown';const a=counts.get(k)||[0,0];a[1]++;if(ids.has(r.id))a[0]++;counts.set(k,a);}for(const [k,a] of [...counts].sort((a,b)=>String(a[0]).localeCompare(String(b[0]),undefined,{numeric:true}))){block.append(el('div',k+': '+a[0]+'/'+a[1]+' ('+Math.round(a[0]/a[1]*100)+'%)'));const bar=el('div'),fill=el('span');bar.className='ws-bar';fill.style.width=(a[0]/a[1]*100)+'%';bar.append(fill);block.append(bar);}groups.append(block);}coverage.append(groups);const missing=el('details');missing.append(el('summary','Missing classmates ('+(roster.length-ids.size)+')'));for(const r of roster.filter(r=>!ids.has(r.id))){missing.append(button(r.name,()=>{if(picker>=0||saving)return;if(!editing){editing=true;render();}const slot=selected.size===1?[...selected][0]:walls[key].findIndex(vacant);if(slot<0){status.textContent='Select a slot to replace first';return;}query='';albumSearch='';albumFilter='';uploaderFilter='';missingFilter=[r.id];picker=slot;bulk=false;showPicker();}));}coverage.append(missing);[...coverage.querySelectorAll('details')].forEach((d,i)=>{if(expanded[i]!==undefined)d.open=expanded[i];});
 }
 function preview(i){
 const d=el('dialog');d.className='ws-preview-dialog ws-photo-viewer';
 const title=el('h3'),frame=el('div'),pic=el('img'),blank=el('div','Empty slot'),meta=el('p'),actions=el('div');
 frame.className='ws-photo-frame';actions.className='ws-preview-actions';frame.append(pic,blank);
 const move=step=>{i=(i+step+wallSize)%wallSize;draw();};
 const replace=button('Replace / add',()=>{returnPreview=i;d.close();selected=new Set([i]);picker=i;bulk=false;missingFilter=[];showPicker();});
 const remove=button('Remove',()=>{if(!walls[key][i])return;const id=walls[key][i];remember();removedSlot={i,id};walls[key][i]=null;selected.clear();update();draw();});
 const undoRemove=button('Undo removal',()=>{if(canUndo()){restore(undo,redo);draw();}});
 const canUndo=()=>removedSlot?.i===i&&!walls[key][i]&&undo.at(-1)?.[i]===removedSlot.id;
 actions.append(button('Previous',()=>move(-1)),button('Next',()=>move(1)),button('Close',()=>d.close()),replace,remove,undoRemove);
 d.append(title,frame,meta,actions);
 function draw(){const id=walls[key][i],available=map.has(id);title.textContent=(map.get(id)?.album||'Empty slot')+' · Slot '+(i+1)+' of '+wallSize;pic.hidden=!available;blank.hidden=available;pic.style.display=available?'block':'none';blank.style.display=available?'none':'block';if(available){const src='/media/post/'+encodeURIComponent(id)+'?w=1200';if(pic.getAttribute('src')!==src)pic.src=src;}else pic.removeAttribute('src');meta.textContent=(map.get(id)?.people||[]).map(id=>roster.find(r=>r.id===id)?.name||id).join(', ');meta.title=meta.textContent;replace.disabled=!editing||saving;remove.disabled=!editing||saving||!id;undoRemove.disabled=!editing||saving||!canUndo();for(const j of [(i+wallSize-1)%wallSize,(i+1)%wallSize]){const next=walls[key][j];if(map.has(next)){const preload=new Image();preload.fetchPriority='low';preload.src='/media/post/'+encodeURIComponent(next)+'?w=1200';}}}
 d.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowLeft'?-1:1);}};d.onclose=()=>d.remove();document.body.append(d);draw();d.showModal();
 }
 const names=new Map(roster.map(r=>[r.id,r.name]));
 const uploaderName=id=>names.get(id)||'Classmate '+id;
 const albumKey=photo=>photo.albumId||'standalone';
 const catalog=new Map();
 const uploaders=new Set();
 for(const photo of photos){
   const id=albumKey(photo);
   if(!catalog.has(id)) catalog.set(id,photo.albumId
     ? {title:photo.album,uploader:photo.uploader} : {title:'Standalone photos'});
   uploaders.add(photo.uploader);
 }
 const albumOptions=[...catalog].sort(([,a],[,b])=>a.title.localeCompare(b.title)||
   uploaderName(a.uploader).localeCompare(uploaderName(b.uploader)));
 const uploaderOptions=[...uploaders].sort((a,b)=>uploaderName(a).localeCompare(uploaderName(b)));

 function showPicker(){
   render(true);
   panel.replaceChildren();
   panel.className='ws-drawer';
   const header=el('div'), heading=el('h3'), filterLabel=el('p');
   header.className='ws-picker-heading';
   header.append(heading,button('Close',()=>{
     const back=returnPreview;
     closePicker();render(true);
     if(back!==null)preview(back);
   }));
   const filters=el('div');
   filters.className='ws-filter';
   const control=(label,tag)=>{
     const wrapper=el('label',label), field=el(tag);
     wrapper.append(field);
     filters.append(wrapper);
     return field;
   };
   const searchAlbums=control('Search albums','input');
   searchAlbums.type='search'; searchAlbums.value=albumSearch; searchAlbums.placeholder='Album title';
   const albums=control('Album','select');
   const uploader=control('Album uploaded by','select');
   const searchPhotos=control('Search photos','input');
   searchPhotos.type='search'; searchPhotos.value=query; searchPhotos.placeholder='Album title or classmate';
   function option(select,value,label){
     const o=el('option',label);
     o.value=value;
     select.append(o);
   }
   option(uploader,'','Anyone');
   for(const id of uploaderOptions) option(uploader,id,uploaderName(id));
   uploader.value=uploaderFilter;

   const results=el('div'), more=el('div');
   results.className='ws-picker'; more.className='ws-picker-pages';
   const current=walls[key][picker];
   const currentPhoto=map.has(current)?img(current):null;
   const actions=el('div');
   actions.className='ws-picker-actions';
   actions.append(filterLabel,button('Clear filters',()=>{
     query=''; albumSearch=''; albumFilter=''; uploaderFilter=''; missingFilter=[];
     searchAlbums.value=''; searchPhotos.value=''; uploader.value='';
     refreshAlbums();
   }));
   panel.append(header,filters,actions);
   if(currentPhoto){
     currentPhoto.className='ws-current-photo';
     panel.append(el('p','Currently in this slot'),currentPhoto);
   }
   panel.append(results,more);

   let page=0, visibleAlbums=new Set();
   const initialUsed=new Set([...used()].map(id=>map.get(id)?.digest));
   function refreshAlbums(){
     const term=albumSearch.trim().toLowerCase();
     const options=albumOptions.filter(([,album])=>
       album.title.toLowerCase().includes(term)&&
       (!uploaderFilter||album.uploader===undefined||String(album.uploader)===uploaderFilter));
     visibleAlbums=new Set(options.map(([id])=>id));
     if(!visibleAlbums.has(albumFilter))albumFilter='';
     albums.replaceChildren();
     option(albums,'',albumSearch.trim()?'All matching albums':'All albums');
     for(const [id,album] of options) option(albums,id,album.uploader===undefined
       ? album.title : album.title+' · '+uploaderName(album.uploader));
     albums.value=albumFilter;
     refreshPhotos();
   }
   function refreshPhotos(){page=0;draw();}
   function draw(){
     heading.textContent='Choose photo for slot '+(picker+1)+(bulk?' · '+walls[key].filter(vacant).length+' empty slots':'');
     filterLabel.hidden=!missingFilter.length;
     filterLabel.textContent=missingFilter.length?'Missing classmates: '+missingFilter.map(id=>names.get(id)).join(', '):'';
     results.replaceChildren();
     more.replaceChildren();
     const taken=new Set([...used()].map(id=>map.get(id)?.digest));
     const q=query.trim().toLowerCase();
     const matches=photos.filter(p=>visibleAlbums.has(albumKey(p))&&
       (!albumFilter||albumKey(p)===albumFilter)&&
       (!uploaderFilter||String(p.uploader)===uploaderFilter)&&
       (!missingFilter.length||p.people.some(id=>missingFilter.includes(id)))&&
       (!q||p.album.toLowerCase().includes(q)||p.people.some(id=>names.get(id)?.toLowerCase().includes(q))));
     matches.sort((a,b)=>Number(initialUsed.has(a.digest))-Number(initialUsed.has(b.digest)));
     for(const photo of matches.slice(page*60,(page+1)*60)){
       const existing=walls[key].some(id=>map.get(id)?.digest===photo.digest);
       const duplicate=existing?' · Already on wall':taken.has(photo.digest)?' · On another wall':'';
       const choose=button(photo.album+duplicate,()=>{
         if(walls[key][picker]===photo.id)return;
         remember();walls[key][picker]=photo.id;selected.clear();
         if(bulk&&walls[key].some(vacant)){
           picker=walls[key].findIndex(vacant);version++;
           dirty=JSON.stringify(walls[key])!==baseline;render();draw();
         }else{
           bulk=false;const back=returnPreview;
           update();
           if(back!==null)preview(back);
         }
       });
       choose.disabled=walls[key][picker]===photo.id;
       const thumb=img(photo.id);
       thumb.loading='lazy';thumb.alt='';
       choose.prepend(thumb);results.append(choose);
     }
     if(!matches.length){
       results.append(el('p',visibleAlbums.size?'No photos match these filters.':'No albums match these filters.'));
       return;
     }
     const pages=Math.ceil(matches.length/60);
     const count=el('span',matches.length+' photos'+(pages>1?' · Page '+(page+1)+' of '+pages:''));
     count.setAttribute('role','status');
     more.append(count);
     if(pages<2)return;
     const prev=button('Previous',()=>{page--;draw();results.scrollTop=0;});
     const next=button('Next',()=>{page++;draw();results.scrollTop=0;});
     prev.disabled=page===0;next.disabled=page+1>=pages;
     more.append(prev,next);
   }
   searchAlbums.oninput=()=>{albumSearch=searchAlbums.value;refreshAlbums();};
   albums.onchange=()=>{albumFilter=albums.value;refreshPhotos();};
   uploader.onchange=()=>{uploaderFilter=uploader.value;refreshAlbums();};
   searchPhotos.oninput=()=>{query=searchPhotos.value;refreshPhotos();};
   refreshAlbums();
   searchAlbums.focus();
 }
 function exitPrompt(){if(saving)return;const d=el('dialog');d.className='ws-preview-dialog';const error=el('p');const exit=()=>{editing=false;selected.clear();closePicker();d.close();render();};d.append(el('h3','Save changes to this wall?'),error,button('Save & Exit',async()=>{if(saving)return;for(const b of d.querySelectorAll('button'))b.disabled=true;error.textContent='Saving…';if(await save())exit();else{error.textContent=saveError||status.textContent;for(const b of d.querySelectorAll('button'))b.disabled=false;}}),button('Discard & Exit',()=>{if(saving)return;walls[key]=JSON.parse(baseline);dirty=false;undo=[];redo=[];exit();}),button('Continue editing',()=>d.close()));d.oncancel=e=>{if(saving)e.preventDefault();};d.onclose=()=>d.remove();document.body.append(d);d.showModal();} async function save(){if(saving||!dirty)return !dirty;saving=true;saveError='';const snapshot=version,savedSnapshot=JSON.stringify(walls[key]);render();status.textContent='Saving…';try{const res=await fetch('/admin/memory-wall-layout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,slots:walls[key],revision:rev})});if(!res.ok)throw Error(await res.text());const out=await res.json();rev=out.revision;baseline=savedSnapshot;dirty=JSON.stringify(walls[key])!==baseline;return !dirty;}catch(e){saveError='Not saved: '+e.message;status.textContent=saveError;return false;}finally{saving=false;const saveButton=[...tools.querySelectorAll('button')].find(b=>b.textContent==='Saving…');if(saveButton){saveButton.textContent='Save changes';saveButton.disabled=false;}render();}}
 document.querySelectorAll('a[href^="/admin/memory-walls?wall="],a[href="/admin"]').forEach(link=>link.addEventListener('click',async e=>{if(saving){e.preventDefault();return;}if(!dirty)return;e.preventDefault();const dialog=el('dialog');dialog.className='ws-preview-dialog';const error=el('p');dialog.append(el('p','You have unsaved changes.'),error,button('Save & continue',async()=>{if(saving)return;for(const b of dialog.querySelectorAll('button'))b.disabled=true;if(await save()){dialog.close();dialog.remove();location.href=link.href;}else{error.textContent=saveError||status.textContent;for(const b of dialog.querySelectorAll('button'))b.disabled=false;}}),button('Discard',()=>{dirty=false;location.href=link.href;}),button('Cancel',()=>{dialog.close();dialog.remove();}));document.body.append(dialog);dialog.addEventListener('cancel',e=>{if(saving)e.preventDefault();else dialog.remove();});dialog.showModal();}));document.addEventListener('keydown',e=>{if(!editing||saving||picker>=0||document.querySelector('dialog[open]')||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();if(e.shiftKey)restore(redo,undo);else restore(undo,redo);}});window.addEventListener('beforeunload',e=>{if(dirty||saving){e.preventDefault();e.returnValue='';}});render();
})();
`;
