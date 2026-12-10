// "Who did I hang with?": the script served at /galaxy.js, and the page's styles (appended to siteCSS).
// The server computes every position (galaxy.mjs viewerSlice/batchSlice); this script only draws and animates.
// No template literals inside the script: it is itself a template literal.

export const galaxyScript = String.raw`(function(){
  // "Who did I hang with?" as a spiral map. The server sends everyone once (names, portraits, the batch spiral) and the
  // opened galaxy; any other galaxy is fetched from /galaxy/<id>.json when opened. Every star is one object for the
  // whole visit: moving between galaxies glides stars to their new places, nothing is redrawn.
  var section=document.querySelector('[data-galaxy]'), stage=section&&section.querySelector('.galaxy-stage'), dataEl=section&&section.querySelector('#galaxy-data');
  if(!stage||!dataEl)return;
  var D=JSON.parse(dataEl.textContent), VIEWER=D.viewer, NS='http://www.w3.org/2000/svg';
  var reduce=!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var people=D.people, byId={}; people.forEach(function(p){byId[p.id]=p;});
  var picked={}; (D.picked||[]).forEach(function(id){picked[id]=true;});
  var cache={}; cache[D.galaxy.center]=D.galaxy;
  var mode='focus', centre=D.galaxy.center, current=D.galaxy, selected=null, trail=centre===VIEWER?[VIEWER]:[VIEWER,centre];
  function el(n,a,p){var e=document.createElementNS(NS,n);for(var k in a)e.setAttribute(k,a[k]);if(p)p.appendChild(e);return e;}
  function h(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
  function first(id){return id===VIEWER?'You':String(byId[id]&&byId[id].name||'').trim().split(/\s+/)[0];}
  function initials(id){return String(byId[id]&&byId[id].name||'?').trim().split(/\s+/).map(function(w){return w.charAt(0);}).slice(0,2).join('').toUpperCase();}
  function pct(s){var p=Math.round(s*100);return p<1?'<1%':p+'%';}
  function urlFor(id){return id===VIEWER?'/galaxy':'/galaxy/'+id;}
  function plain(ev){return ev.button===0&&!ev.metaKey&&!ev.ctrlKey&&!ev.shiftKey&&!ev.altKey;}

  // ---- the map ----
  stage.classList.add('galaxy-map');
  var svg=el('svg',{'class':'galaxy-svg',role:'group','aria-label':'Galaxy map. Use the list below for the same people.'});
  var defs=el('defs',{},svg);
  var g1=el('radialGradient',{id:'galaxy-core'},defs);el('stop',{offset:'0','stop-color':'#ffe6b8','stop-opacity':'.55'},g1);el('stop',{offset:'.35','stop-color':'#e0a95a','stop-opacity':'.18'},g1);el('stop',{offset:'1','stop-color':'#e0a95a','stop-opacity':'0'},g1);
  var g2=el('radialGradient',{id:'galaxy-glow'},defs);el('stop',{offset:'0','stop-color':'#fff3dc','stop-opacity':'.9'},g2);el('stop',{offset:'1','stop-color':'#fff3dc','stop-opacity':'0'},g2);
  var world=el('g',{},svg), dustG=el('g',{},world), armsG=el('g',{},world), spokesG=el('g',{},world), linksG=el('g',{},world), nodesG=el('g',{},world);
  stage.appendChild(svg);

  var nodes={}, hoverOn=null, hoverOff=null, hoverReady=true, pinned=false, spokes={}, hinted=null;
  function hideSoon(){if(pinned)return;clearTimeout(hoverOff);hoverOff=setTimeout(function(){if(!pinned&&!card.matches(':hover'))deselect();},250);}
  people.forEach(function(p,k){
    var a=el('a',{href:urlFor(p.id),'class':'gx-node'+(p.memorial?' memorial':'')+(p.id===VIEWER?' is-you':''),'aria-label':p.id===VIEWER?'You':p.name},nodesG);
    var clip=el('clipPath',{id:'gx-clip-'+k},a), clipC=el('circle',{r:10},clip);
    var disc=el('circle',{r:10,'class':'gx-disc'},a);
    var t=el('text',{'class':'gx-init'},a);t.textContent=initials(p.id);
    var ring=el('circle',{r:10,'class':'gx-ring'},a);
    var mem=p.memorial?el('circle',{r:16,'class':'gx-mem'},a):null;
    var name=el('text',{'class':'gx-name'},a);name.textContent=first(p.id);
    var title=el('title',{},a);title.textContent=p.id===VIEWER?'You':p.name;
    // Click or tap: open their galaxy at once (the card with your photos together follows). Hover or focus: their card.
    a.addEventListener('click',function(ev){if(!plain(ev))return;ev.preventDefault();ev.stopPropagation();if(moved)return;openGalaxy(p.id,true,true);});
    a.addEventListener('pointerenter',function(ev){if(ev.pointerType!=='mouse'||!hoverReady||pinned)return;clearTimeout(hoverOff);hoverOn=setTimeout(function(){showCard(p.id);},120);});
    a.addEventListener('pointerleave',function(ev){if(ev.pointerType!=='mouse')return;clearTimeout(hoverOn);hideSoon();});
    a.addEventListener('focus',function(){showCard(p.id);});
    nodes[p.id]={a:a,clipC:clipC,disc:disc,t:t,ring:ring,mem:mem,name:name,k:k,img:null,x:0,y:0,s:4,o:0,tx:0,ty:0,ts:4,to:0};
  });
  function paint(n){n.a.setAttribute('transform','translate('+n.x.toFixed(1)+','+n.y.toFixed(1)+')');
    n.disc.setAttribute('r',n.s);n.ring.setAttribute('r',n.s);n.clipC.setAttribute('r',n.s);if(n.mem)n.mem.setAttribute('r',n.s+6);
    n.t.setAttribute('font-size',Math.max(6,n.s*.62).toFixed(1));n.name.setAttribute('y',(n.s+14).toFixed(1));
    if(n.img){n.img.setAttribute('x',-n.s);n.img.setAttribute('y',-n.s);n.img.setAttribute('width',2*n.s);n.img.setAttribute('height',2*n.s);}
    n.a.style.opacity=n.o;n.a.style.pointerEvents=n.o<.3?'none':'';}

  // ---- a galaxy: unlabelled rings (closest 5, next 10, next 25) with a soft core and stardust ----
  var RINGS=[330,540,750], FOCUS=1000;
  function drawRings(){
    armsG.replaceChildren();dustG.replaceChildren();armsG.removeAttribute('transform');dustG.removeAttribute('transform');
    el('circle',{r:260,fill:'url(#galaxy-core)'},armsG);
    RINGS.forEach(function(r){el('circle',{r:r,'class':'gx-guide'},armsG);});
    var seed=Math.floor(centre*7919)+3;function rnd(){seed=(seed*48271+11)%2147483647;return seed/2147483647;}
    for(var k=0;k<320;k++){var r=120+880*Math.sqrt(rnd()),th=rnd()*2*Math.PI;
      el('circle',{cx:(r*Math.cos(th)).toFixed(1),cy:(r*Math.sin(th)).toFixed(1),r:(.6+rnd()*1.8).toFixed(2),'class':'gx-dust','fill-opacity':(.1+rnd()*.4).toFixed(2)},dustG);}
    el('circle',{r:90,fill:'url(#galaxy-glow)'},armsG);
  }
  // ---- the whole batch: bubbles and lines. Positions come from a force layout of everyone's strongest ties (server),
  // lines are each person's three strongest ties, bubbles grow with how connected someone is. ----
  // frame the batch around where people actually are, not the whole world
  var bx0=1e9,bx1=-1e9,by0=1e9,by1=-1e9;Object.keys(D.batch||{}).forEach(function(k){var q=D.batch[k];bx0=Math.min(bx0,q[0]);bx1=Math.max(bx1,q[0]);by0=Math.min(by0,q[1]);by1=Math.max(by1,q[1]);});
  if(bx0>bx1){bx0=by0=-1000;bx1=by1=1000;}
  function batchFit(){return fitBox((bx0+bx1)/2,(by0+by1)/2,Math.max(bx1-bx0,by1-by0)/2+130);}
  var edgesOf={}, maxTie=0;
  (D.batchEdges||[]).forEach(function(e){maxTie=Math.max(maxTie,e[2]);(edgesOf[e[0]]=edgesOf[e[0]]||[]).push(e);(edgesOf[e[1]]=edgesOf[e[1]]||[]).push(e);});
  var edgeEls=[];
  function drawBatch(){
    armsG.replaceChildren();dustG.replaceChildren();armsG.removeAttribute('transform');dustG.removeAttribute('transform');edgeEls=[];
    (D.batchEdges||[]).forEach(function(e){var a=D.batch[e[0]],b=D.batch[e[1]];if(!a||!b)return;
      var line=el('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],'class':'gx-bedge','stroke-width':(1+5*e[2]/(maxTie||1)).toFixed(2)},armsG);
      line.ids=[e[0],e[1]];edgeEls.push(line);});
    var seed=97;function rnd(){seed=(seed*48271+11)%2147483647;return seed/2147483647;}
    for(var k=0;k<220;k++){var r=1100*Math.sqrt(rnd()),th=rnd()*2*Math.PI;
      el('circle',{cx:(r*Math.cos(th)).toFixed(1),cy:(r*Math.sin(th)).toFixed(1),r:(.6+rnd()*1.6).toFixed(2),'class':'gx-dust','fill-opacity':(.08+rnd()*.3).toFixed(2)},dustG);}
  }
  // Someone's ties in the whole-batch view: lit lines, everyone else faded; their closest three named on the card.
  function batchFocus(id){var keep={};keep[id]=true;(edgesOf[id]||[]).forEach(function(e){keep[e[0]]=true;keep[e[1]]=true;});
    edgeEls.forEach(function(l){var on=l.ids[0]===id||l.ids[1]===id;l.classList.toggle('on',on);l.classList.toggle('faded',!on);});
    people.forEach(function(o){nodes[o.id].a.classList.toggle('dim',!keep[o.id]);});
    return (edgesOf[id]||[]).slice().sort(function(a,b){return b[2]-a[2];}).slice(0,3).map(function(e){return e[0]===id?e[1]:e[0];});}

  // ---- camera ----
  var cam={x:-1000,y:-1000,w:2000,h:2000}, camAnim=null;
  function rect(){return svg.getBoundingClientRect();}
  function fitBox(cx,cy,half){var b=rect(),a=b.width/Math.max(1,b.height);return a>=1?{x:cx-half*a,y:cy-half,w:2*half*a,h:2*half}:{x:cx-half,y:cy-half/a,w:2*half,h:2*half/a};}
  function applyCam(){svg.setAttribute('viewBox',cam.x+' '+cam.y+' '+cam.w+' '+cam.h);semantic();}
  function flyTo(t,ms){var from={x:cam.x,y:cam.y,w:cam.w,h:cam.h},t0=performance.now();ms=reduce?1:(ms||700);cancelAnimationFrame(camAnim);
    function step(now){var k=Math.max(0,Math.min(1,(now-t0)/ms));k=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;['x','y','w','h'].forEach(function(q){cam[q]=from[q]+(t[q]-from[q])*k;});applyCam();if(k<1)camAnim=requestAnimationFrame(step);}
    camAnim=requestAnimationFrame(step);}
  function zoomAt(f,px,py){var nw=Math.min(9000,Math.max(120,cam.w*f)),k=nw/cam.w;cam.x=px-(px-cam.x)*k;cam.y=py-(py-cam.y)*k;cam.w=nw;cam.h*=k;applyCam();}
  function toWorld(cx,cy){var b=rect();return{x:cam.x+(cx-b.left)/b.width*cam.w,y:cam.y+(cy-b.top)/b.height*cam.h};}
  // Names appear, and photos load, once a star is big enough on screen.
  function semantic(){var px=rect().width/cam.w;
    people.forEach(function(p){var n=nodes[p.id],size=n.s*px;
      n.a.classList.toggle('named',n.o>.5&&(size>12||p.id===selected));
      if(p.portrait&&!n.img&&n.o>.5&&size>9){n.img=el('image',{href:'/media/'+p.portrait+'?w='+(size>40?256:96),preserveAspectRatio:'xMidYMid slice','clip-path':'url(#gx-clip-'+n.k+')'});n.a.insertBefore(n.img,n.ring);paint(n);}});}

  // ---- lines from the person at the centre to everyone in their galaxy: click or tap one for their photos together ----
  function drawSpokes(sp){
    spokesG.replaceChildren();spokes={};hinted=null;var max=0;sp.stars.forEach(function(s){if(s.share>max)max=s.share;});
    sp.stars.forEach(function(s){if(!s.rank)return;
      var line=el('line',{x1:0,y1:0,x2:s.x,y2:s.y,'class':'gx-spoke ring-'+s.ring,'stroke-width':(1.2+9*(max?s.share/max:0)).toFixed(2)},spokesG);
      // the hit area starts away from the centre, where all the lines bunch together
      var f=Math.min(.85,160/Math.max(1,Math.hypot(s.x,s.y)));
      var hit=el('line',{x1:s.x*f,y1:s.y*f,x2:s.x,y2:s.y,'class':'gx-spoke-hit'},spokesG);
      spokes[s.id]=line;
      // Hover lights the line and says what a click does; the photos come up on click or tap.
      hit.addEventListener('mouseenter',function(){line.classList.add('hover');hinted=s.id;
        tip.textContent=s.photos+' photo'+(s.photos===1?'':'s')+' of '+(s.id===VIEWER?'you':first(s.id))+' and '+(centre===VIEWER?'you':first(centre))+' \u00b7 click to see them';tip.hidden=false;});
      hit.addEventListener('mousemove',function(ev){var b=stage.getBoundingClientRect();tip.style.left=(ev.clientX-b.left+14)+'px';tip.style.top=(ev.clientY-b.top+14)+'px';});
      hit.addEventListener('mouseleave',function(){line.classList.remove('hover');tip.hidden=true;if(hinted===s.id)hinted=null;});
      hit.addEventListener('click',function(ev){ev.stopPropagation();if(moved)return;tip.hidden=true;showCard(hinted!==null?hinted:s.id,true);});});
  }

  // ---- gestures: drag, wheel, pinch, double-tap ----
  var pts={}, count=0, moved=false, start=null, pinch=null;
  svg.addEventListener('pointerdown',function(ev){if(!pts[ev.pointerId])count++;pts[ev.pointerId]={x:ev.clientX,y:ev.clientY};moved=false;
    start={x:ev.clientX,y:ev.clientY,cam:{x:cam.x,y:cam.y,w:cam.w,h:cam.h}};
    if(count===2){try{svg.setPointerCapture(ev.pointerId);}catch(e){}var v=Object.keys(pts).map(function(k){return pts[k];});pinch={d:Math.hypot(v[0].x-v[1].x,v[0].y-v[1].y),cam:{x:cam.x,y:cam.y,w:cam.w,h:cam.h},mid:toWorld((v[0].x+v[1].x)/2,(v[0].y+v[1].y)/2)};}});
  svg.addEventListener('pointermove',function(ev){if(ev.pointerType==='mouse')hoverReady=true;if(!pts[ev.pointerId])return;pts[ev.pointerId]={x:ev.clientX,y:ev.clientY};
    if(count===2&&pinch){var v=Object.keys(pts).map(function(k){return pts[k];}),d=Math.hypot(v[0].x-v[1].x,v[0].y-v[1].y);cam={x:pinch.cam.x,y:pinch.cam.y,w:pinch.cam.w,h:pinch.cam.h};zoomAt(pinch.d/Math.max(1,d),pinch.mid.x,pinch.mid.y);moved=true;return;}
    if(!start)return;var dx=ev.clientX-start.x,dy=ev.clientY-start.y;if(!moved&&Math.hypot(dx,dy)>5){moved=true;svg.classList.add('dragging');try{svg.setPointerCapture(ev.pointerId);}catch(e){}}
    if(moved){var b=rect();cam.x=start.cam.x-dx/b.width*cam.w;cam.y=start.cam.y-dy/b.height*cam.h;applyCam();}});
  function up(ev){if(pts[ev.pointerId]){delete pts[ev.pointerId];count--;}if(count<2)pinch=null;if(!count){start=null;svg.classList.remove('dragging');setTimeout(function(){moved=false;},0);}}
  svg.addEventListener('pointerup',up);svg.addEventListener('pointercancel',up);
  svg.addEventListener('wheel',function(ev){ev.preventDefault();var p=toWorld(ev.clientX,ev.clientY);zoomAt(Math.exp(ev.deltaY*.0015),p.x,p.y);},{passive:false});
  svg.addEventListener('click',function(){if(!moved)deselect();});
  svg.addEventListener('dblclick',function(ev){var p=toWorld(ev.clientX,ev.clientY);flyTo(fitBox(p.x,p.y,cam.h/4),450);});

  // ---- stars glide between layouts ----
  var tween=null;
  function animate(ms){var t0=performance.now();ms=reduce?1:(ms||900);people.forEach(function(p){var n=nodes[p.id];n.fx=n.x;n.fy=n.y;n.fs=n.s;n.fo=n.o;});cancelAnimationFrame(tween);
    function step(now){var k=Math.max(0,Math.min(1,(now-t0)/ms));k=1-Math.pow(1-k,3);people.forEach(function(p){var n=nodes[p.id];n.x=n.fx+(n.tx-n.fx)*k;n.y=n.fy+(n.ty-n.fy)*k;n.s=n.fs+(n.ts-n.fs)*k;n.o=n.fo+(n.to-n.fo)*k;paint(n);});semantic();if(k<1)tween=requestAnimationFrame(step);}
    tween=requestAnimationFrame(step);}
  // Rings: size by ring, a little bigger for a bigger share; beyond the third ring, small dots.
  function layoutGalaxy(sp){
    var at={},max=0;sp.stars.forEach(function(s){at[s.id]=s;if(s.share>max)max=s.share;});
    people.forEach(function(p){var n=nodes[p.id],s=at[p.id];n.a.classList.remove('centre','inner','far','dim');
      if(p.id===sp.center){n.tx=0;n.ty=0;n.ts=84;n.to=1;n.a.classList.add('centre');}
      else if(s&&s.ring<3){n.tx=s.x;n.ty=s.y;n.ts=[60,48,38][s.ring]+16*(max?s.share/max:0);n.to=1;if(s.ring===0)n.a.classList.add('inner');}
      else if(s){n.tx=s.x;n.ty=s.y;n.ts=11;n.to=.75;n.a.classList.add('far');}
      else{var q=D.batch[p.id]||[1,0],a=Math.atan2(q[1],q[0]);n.tx=Math.cos(a)*1150;n.ty=Math.sin(a)*1150;n.ts=5;n.to=.2;}});
  }
  function setTitle(){var h1=document.querySelector('main h1');var text=mode==='batch'?'Dhoom Nebula':centre===VIEWER?'Who did I hang with?':'Who did '+first(centre)+' hang with?';if(h1)h1.textContent=text;}
  function showGalaxy(sp,fly){mode='focus';current=sp;centre=sp.center;deselect();layoutGalaxy(sp);drawRings();drawSpokes(sp);animate();setTitle();
    modeMine.classList.toggle('on',true);modeBatch.classList.remove('on');modeMine.textContent=centre===VIEWER?'My galaxy':first(centre)+'’s galaxy';renderTrail();
    if(fly!==false)flyTo(fitBox(0,0,FOCUS));}
  function showBatch(){mode='batch';deselect();spokesG.replaceChildren();spokes={};
    people.forEach(function(p){var n=nodes[p.id],q=D.batch[p.id]||[0,0],sz=(D.batchSizes||{})[p.id]||0;n.tx=q[0];n.ty=q[1];n.ts=8+26*sz+(p.id===centre?8:0);n.to=1;
      n.a.classList.remove('inner','far','dim');n.a.classList.toggle('centre',p.id===centre);});
    drawBatch();animate(1000);setTitle();modeBatch.classList.add('on');modeMine.classList.remove('on');
    flyTo(batchFit(),1000);}

  // ---- opening someone's galaxy: fetch once, glide, update the address and the list below ----
  function load(id){if(cache[id])return Promise.resolve(cache[id]);
    return fetch('/galaxy/'+id+'.json',{credentials:'same-origin'}).then(function(r){if(!r.ok)throw r;return r.json();}).then(function(sp){cache[id]=sp;return sp;});}
  // Each navigation takes a ticket; only the latest is drawn, so Back pressed mid-load wins over a late arrival.
  var ticket=0;
  function openGalaxy(id,push,withCard){var mine=++ticket;clearTimeout(hoverOn);hoverReady=false;
    if(id===centre&&mode==='focus'){if(withCard&&id!==VIEWER)showCard(id);return;}
    load(id).then(function(sp){if(mine!==ticket)return;
      trail=id===VIEWER?[VIEWER]:[VIEWER,id];
      if(push!==false&&history.pushState)history.pushState({galaxy:id},'',urlFor(id));
      showGalaxy(sp);refreshList(id);if(withCard&&id!==VIEWER)showCard(id);}).catch(function(){if(mine===ticket)location.href=urlFor(id);});}
  window.addEventListener('popstate',function(){var m=/^\/galaxy(?:\/(\d+))?$/.exec(location.pathname);if(!m)return;var id=m[1]?Number(m[1]):VIEWER;
    trail=id===VIEWER?[VIEWER]:[VIEWER,id];
    var mine=++ticket;load(id).then(function(sp){if(mine!==ticket)return;showGalaxy(sp);refreshList(id);}).catch(function(){if(mine===ticket)location.reload();});});
  if(history.replaceState)history.replaceState({galaxy:centre},'',location.href);
  // The ranked list under the map follows the galaxy on screen (it is the same page, fetched in the background).
  function refreshList(id){fetch(urlFor(id),{credentials:'same-origin'}).then(function(r){return r.ok?r.text():null;}).then(function(html){if(!html)return;
    var doc=new DOMParser().parseFromString(html,'text/html'),fresh=doc.querySelector('[data-galaxy-list]'),old=section.querySelector('[data-galaxy-list]');
    if(fresh&&old)old.replaceWith(document.importNode(fresh,true));bindList();}).catch(function(){});}

  // ---- overlay: trail of faces, search, mode buttons, zoom ----
  var top=h('div','gx-top'), trailEl=h('div','gx-trail'), searchBox=h('div','gx-search'), q=h('input'), results=h('div','gx-results');
  q.type='search';q.placeholder='Find a batchmate';q.setAttribute('aria-label','Find a batchmate');searchBox.append(q,results);top.append(trailEl,searchBox);
  var modes=h('div','gx-modes'), modeMine=h('button','on','My galaxy'), modeBatch=h('button','','Dhoom Nebula');modeMine.type=modeBatch.type='button';modes.append(modeMine,modeBatch);
  var tools=h('div','gx-tools'), zin=h('button','','+'), zout=h('button','','−'), fit=h('button','','⤢');
  [zin,zout,fit].forEach(function(b){b.type='button';});zin.setAttribute('aria-label','Zoom in');zout.setAttribute('aria-label','Zoom out');fit.setAttribute('aria-label','Show everything');tools.append(zin,zout,fit);
  var tip=h('div','gx-tip');tip.hidden=true;stage.append(tip);
  var hint=h('p','gx-hint','Drag to move · pinch or scroll to zoom · tap anyone to open their galaxy');
  stage.append(top,modes,tools,hint);setTimeout(function(){hint.classList.add('gone');},6000);
  modeMine.onclick=function(){if(mode==='batch')showGalaxy(current);else openGalaxy(VIEWER);};
  modeBatch.onclick=showBatch;
  zin.onclick=function(){flyTo(fitBox(cam.x+cam.w/2,cam.y+cam.h/2,Math.min(cam.w,cam.h)/2/1.6),300);};
  zout.onclick=function(){flyTo(fitBox(cam.x+cam.w/2,cam.y+cam.h/2,Math.min(cam.w,cam.h)/2*1.6),300);};
  fit.onclick=function(){flyTo(mode==='batch'?batchFit():fitBox(0,0,FOCUS));};
  function renderTrail(){trailEl.replaceChildren();trail.forEach(function(id,k){if(k)trailEl.append(h('span','gx-sep','›'));
    var b=h('button','gx-chip'+(id===centre&&mode==='focus'?' on':''));b.type='button';b.append(h('i','',initials(id)),document.createTextNode(first(id)));
    b.onclick=function(){openGalaxy(id);};trailEl.append(b);});trailEl.scrollLeft=1e4;}
  var hits=[],hl=0;
  q.addEventListener('input',function(){var s=q.value.trim().toLowerCase();hits=s?people.filter(function(p){return String(p.name).toLowerCase().indexOf(s)>=0;}).slice(0,7):[];hl=0;drawHits();});
  q.addEventListener('keydown',function(e){if(e.key==='ArrowDown'){hl=Math.min(hits.length-1,hl+1);drawHits();e.preventDefault();}else if(e.key==='ArrowUp'){hl=Math.max(0,hl-1);drawHits();e.preventDefault();}
    else if(e.key==='Enter'&&hits[hl]){e.preventDefault();pick(hits[hl].id);}else if(e.key==='Escape'){q.value='';hits=[];drawHits();}});
  function drawHits(){results.replaceChildren();results.hidden=!hits.length;hits.forEach(function(p,k){var b=h('button',k===hl?'hl':'',p.id===VIEWER?'You':p.name);b.type='button';
    b.addEventListener('mousedown',function(e){e.preventDefault();pick(p.id);});results.append(b);});}
  function pick(id){q.value='';hits=[];drawHits();q.blur();var n=nodes[id];
    if(mode==='focus'&&n.to<.5){openGalaxy(id);return;}flyTo(fitBox(n.tx,n.ty,mode==='batch'?320:260),700);setTimeout(function(){showCard(id);},300);}
  drawHits();

  // ---- the card: tap to look, not to leave ----
  // The card. Its top (face, name, one line) is the way into their galaxy: "See who they hung with ›" on a preview,
  // "Back to your galaxy ›" on your own star, and plain text once their galaxy is the one on screen.
  var card=h('div','gx-card'), close=h('button','gx-close','×'), who=h('button','gx-who'), face=h('div','gx-face'), nameEl=h('span','gx-name-line'), sub=h('span','gx-sub'),
    stat=h('p','gx-stat'), strip=h('div','gx-strip'), acts=h('div','gx-acts'), memorial=h('a','gx-memorial','In memoriam');
  var meetBtn=h('button','gx-meet','Catch up at the reunion'), profile=h('a','gx-profile','Profile');
  close.type=meetBtn.type=who.type='button';close.setAttribute('aria-label','Close');memorial.href='/remembering-sachin';
  var whoText=h('span','gx-who-text');whoText.append(nameEl,sub);who.append(face,whoText);acts.append(meetBtn,profile,memorial);card.append(close,who,stat,strip,acts);stage.append(card);
  close.onclick=deselect;
  who.onclick=function(){if(selected!==null&&selected!==centre)openGalaxy(selected);};
  card.addEventListener('pointerleave',function(ev){if(ev.pointerType==='mouse')hideSoon();});
  meetBtn.onclick=function(){if(selected===null||picked[selected])return;var id=selected,f=new FormData();f.append('action','add');f.append('target',id);f.append('next',urlFor(centre));
    meetBtn.disabled=true;fetch('/meet',{method:'POST',body:f,credentials:'same-origin'}).then(function(r){if(!r.ok)throw r;picked[id]=true;if(selected===id)meetBtn.textContent='On your catch-up list';}).catch(function(){meetBtn.textContent='Could not add. Try again.';}).then(function(){meetBtn.disabled=false;});};
  // The card for someone: their share of the galaxy on screen and your photos together. For the person at the centre
  // of someone else's galaxy, it shows your photos with them.
  var cardTicket=0;
  function showCard(id,pin){
    clearTimeout(hoverOn);clearTimeout(hoverOff);pinned=!!pin;var mineCard=++cardTicket;
    if(id===VIEWER&&id===centre&&mode==='focus'){deselect();return;}
    selected=id;var p=byId[id],cn=first(centre),s=null,isCentre=id===centre&&mode==='focus';
    current.stars.forEach(function(x){if(x.id===(isCentre?VIEWER:id))s=x;});
    people.forEach(function(o){nodes[o.id].a.classList.toggle('sel',o.id===id);});
    for(var k in spokes)spokes[k].classList.toggle('on',Number(k)===id);
    face.replaceChildren();if(p.portrait){var im=h('img');im.src='/media/'+p.portrait+'?w=96';im.alt='';face.append(im);}else face.textContent=initials(id);
    nameEl.textContent=id===VIEWER?'You':p.name;
    var opens=!isCentre&&id!==centre;who.disabled=!opens;who.classList.toggle('opens',opens);
    sub.textContent=!opens?(id===VIEWER?'Your galaxy':'Their galaxy'):id===VIEWER?'Back to your galaxy \u203a':'See who they hung with \u203a';
    memorial.hidden=!p.memorial;
    var n=s?s.photos:0, ph=n+' photo'+(n===1?'':'s'), whose=centre===VIEWER?'your':cn+'’s';
    stat.textContent=isCentre?(s?'You'+'’re '+pct(s.share)+' of '+cn+'’s crowd \u00b7 '+ph+' with you':'No photos with you yet')
      :mode!=='focus'?'':s?pct(s.share)+' of '+whose+' crowd \u00b7 '+ph+' '+(centre===VIEWER?'together':'with '+cn):'Not in '+whose+' galaxy';
    strip.replaceChildren();
    if(mode==='focus'&&s){var url=isCentre||centre===VIEWER?'/galaxy/with/'+id:id===VIEWER?'/galaxy/with/'+centre:'/galaxy/'+centre+'/with/'+id;
      fetch(url,{credentials:'same-origin'}).then(function(r){return r.ok?r.text():'';}).then(function(html){if(mineCard!==cardTicket||!html)return;
        var grid=new DOMParser().parseFromString(html,'text/html').querySelectorAll('.galaxy-shared-grid a');
        Array.prototype.slice.call(grid,0,8).forEach(function(a){var x=document.importNode(a,true);var img=x.querySelector('img');if(img)img.setAttribute('src',img.getAttribute('src').replace(/w=\d+/,'w=256'));strip.append(x);});
        if(grid.length>8){var more=h('a','gx-more','See all '+grid.length+' \u203a');more.href=url;strip.append(more);}}).catch(function(){});}
    meetBtn.hidden=id===VIEWER||p.memorial||!D.catchup;meetBtn.textContent=picked[id]?'On your catch-up list':'Catch up at the reunion';
    profile.href='/people/'+id;profile.hidden=id===VIEWER;
    card.classList.add('open');
    // their closest light up: in a galaxy, curved lines to their five closest; in the whole batch, their ties
    linksG.replaceChildren();var a=nodes[id];
    if(mode==='batch'){var close3=batchFocus(id);stat.textContent=close3.length?'Closest: '+close3.map(first).join(', '):'No photos with batchmates yet';}
    else{var drawTo=function(sp){if(selected!==id)return;linksG.replaceChildren();
      sp.stars.filter(function(x){return x.id!==id;}).slice(0,5).forEach(function(x){var b=nodes[x.id];if(!b||b.to<.5)return;
        var mx=(a.tx+b.tx)/2,my=(a.ty+b.ty)/2,dx=b.tx-a.tx,dy=b.ty-a.ty;el('path',{d:'M'+a.tx+','+a.ty+'Q'+(mx-dy*.18)+','+(my+dx*.18)+' '+b.tx+','+b.ty,'class':'gx-link'},linksG);});};
      if(cache[id])drawTo(cache[id]);else load(id).then(drawTo).catch(function(){});}
    semantic();}
  function deselect(){clearTimeout(hoverOn);clearTimeout(hoverOff);pinned=false;edgeEls.forEach(function(l){l.classList.remove('on','faded');});for(var k in spokes)spokes[k].classList.remove('on');selected=null;card.classList.remove('open');linksG.replaceChildren();people.forEach(function(o){nodes[o.id].a.classList.remove('sel','dim');});semantic();}
  addEventListener('keydown',function(e){if(e.target===q)return;if(e.key==='Escape')deselect();else if(e.key==='+'||e.key==='=')zin.click();else if(e.key==='-')zout.click();});

  // ---- the list under the map ----
  function bindList(){var list=section.querySelector('[data-galaxy-list]');if(!list)return;
    Array.prototype.forEach.call(list.querySelectorAll('[data-galaxy-open]'),function(link){link.addEventListener('click',function(ev){if(!plain(ev))return;ev.preventDefault();
      openGalaxy(Number(link.getAttribute('data-galaxy-open')));stage.scrollIntoView({behavior:reduce?'auto':'smooth',block:'start'});});});
    Array.prototype.forEach.call(list.querySelectorAll('details[data-shared]'),function(d){d.addEventListener('toggle',function(){
      if(!d.open||d.getAttribute('data-loaded'))return;d.setAttribute('data-loaded','1');
      fetch(d.getAttribute('data-shared'),{credentials:'same-origin'}).then(function(r){if(!r.ok)throw r;return r.text();}).then(function(html){
        var grid=new DOMParser().parseFromString(html,'text/html').querySelector('.galaxy-shared-grid'),holder=d.querySelector('p');
        if(grid&&holder)d.replaceChild(document.importNode(grid,true),holder);}).catch(function(){});});});}
  bindList();
  var back=section.querySelector('.galaxy-back a');if(back)back.addEventListener('click',function(ev){if(!plain(ev))return;ev.preventDefault();openGalaxy(VIEWER);});

  // ---- start: stars arrive from their places in the batch ----
  people.forEach(function(p){var n=nodes[p.id],q=D.batch[p.id]||[0,0];n.x=q[0];n.y=q[1];n.s=3;n.o=0;paint(n);});
  cam=fitBox(0,0,FOCUS);applyCam();showGalaxy(D.galaxy,false);
  addEventListener('resize',function(){flyTo(mode==='batch'?batchFit():fitBox(0,0,FOCUS),1);});
  var hash=/^#m(\d+)$/.exec(location.hash);if(hash&&nodes[Number(hash[1])])setTimeout(function(){showCard(Number(hash[1]));},950);
})();`;

export const galaxyCSS = `
.galaxy{max-width:1100px;margin:auto}.galaxy-head h1{margin-bottom:.2rem}.galaxy-updated{font-size:.85rem;color:var(--muted);margin:0}
.galaxy-banner{background:var(--brick-wash);color:var(--brick-deep);padding:.7rem 1rem;border-radius:.8rem}
.galaxy-thin{font-size:1.1rem;font-weight:600}

.galaxy-stage:empty{display:none}
.galaxy-back{margin:0 0 .4rem}.galaxy-open{font-size:.88rem;font-weight:600}.galaxy-person.is-you{background:var(--brick-wash)}
.galaxy-actions{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center;justify-content:center;margin:.6rem 0 1rem}
.galaxy-actions .galaxy-upload{background:var(--brick);color:var(--on-brick);white-space:normal}
.galaxy-never{color:var(--muted);text-align:center}
.galaxy-list-title{margin-top:1.6rem}
.galaxy-list{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(20rem,100%),1fr));gap:.8rem}
.galaxy-person{display:flex;gap:.8rem;padding:.8rem;background:var(--tile);border:1px solid var(--line);border-radius:1rem;scroll-margin:6rem 0}
.galaxy-person.ring-0{border-color:var(--brick-fired);box-shadow:inset 3px 0 0 var(--brick-fired)}
.galaxy-face{width:3.2rem;height:3.2rem;border-radius:50%;object-fit:cover;flex:none;display:grid;place-items:center;background:var(--tint);font-weight:600}
.galaxy-person-text{min-width:0}.galaxy-person p{margin:.1rem 0}.galaxy-name{font-weight:600}.galaxy-share{font-size:.92rem}
.galaxy-memorial{font-size:.75rem;font-weight:500;margin-left:.3rem}
.galaxy-photos summary{cursor:pointer;color:var(--brick);font-size:.9rem}
.galaxy-shared-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(6.5rem,1fr));gap:.4rem;margin:.5rem 0}
.galaxy-shared-grid img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:.5rem}
.galaxy-more{display:inline-block;font-size:.88rem;margin-top:.2rem}
.galaxy-meet button{margin:.3rem 0;padding:.35rem .8rem;font-size:.88rem}
.galaxy-flash{animation:galaxy-flash 1.8s ease-out}
@keyframes galaxy-flash{0%{box-shadow:0 0 0 4px var(--brick-fired)}100%{box-shadow:0 0 0 0 transparent}}
.galaxy-home{display:flex;gap:1.1rem;align-items:center;padding:1rem 1.2rem;margin:1rem 0;background:var(--tile);border:1px solid var(--line);border-radius:1rem}
.galaxy-home-faces{display:flex;flex:none}.galaxy-home-faces .galaxy-face{width:3.4rem;height:3.4rem;border:3px solid var(--tile);margin-left:-.9rem}.galaxy-home-faces .galaxy-face:first-child{margin-left:0}
.galaxy-home .class-label{margin:0}.galaxy-home .cta{background:var(--brick);color:var(--on-brick)}.galaxy-home-line{font-size:1.05rem;font-weight:600;margin:.15rem 0 .6rem}
.galaxy-strip ul{list-style:none;padding:0;margin:.6rem 0;display:flex;gap:.9rem;flex-wrap:wrap}
.galaxy-strip li a{display:flex;flex-direction:column;align-items:center;gap:.2rem;text-decoration:none;font-size:.85rem;color:var(--ink)}
.galaxy-strip small{color:var(--muted)}.galaxy-link{margin:0 0 1rem;font-weight:600}
@media(max-width:480px){.galaxy-home{align-items:flex-start}.galaxy-home-faces .galaxy-face{width:2.8rem;height:2.8rem}}

.galaxy-stage{position:relative;margin:1rem 0;background:#14110f;border-radius:1.2rem;overflow:hidden;height:min(80vh,860px);min-height:420px;color:#f3e9dc}
.galaxy-svg{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab;font-family:var(--sans)}
.galaxy-svg.dragging{cursor:grabbing}
.gx-bedge{stroke:#e0a95a;stroke-opacity:.22;stroke-linecap:round;transition:stroke-opacity .2s}.gx-bedge.on{stroke:#f6d28f;stroke-opacity:.95}.gx-bedge.faded{stroke-opacity:.05}.gx-guide{fill:none;stroke:#c08a3e;stroke-opacity:.45;stroke-width:2;stroke-dasharray:6 12}
.gx-node.far .gx-init{display:none}.gx-dust{fill:#fff3dc}
.gx-node{cursor:pointer;outline:none}.gx-disc{fill:#4a3c34}.gx-ring{fill:none;stroke:#fffcf6;stroke-opacity:.55;stroke-width:1.5}
.gx-node.inner .gx-ring{stroke:#e0a95a;stroke-opacity:1;stroke-width:3}.gx-node.centre .gx-ring{stroke:#b4583f;stroke-opacity:1;stroke-width:5}
.gx-node.is-you .gx-ring{stroke:#b4583f;stroke-opacity:1;stroke-width:3}
.gx-node.sel .gx-ring,.gx-node:focus-visible .gx-ring{stroke:#f6d28f;stroke-width:5;stroke-opacity:1}.gx-node.dim{opacity:.15!important}
.gx-mem{fill:none;stroke:#e0a95a;stroke-width:2;stroke-dasharray:3 4}
.gx-init{fill:#fffcf6;font-weight:700;text-anchor:middle;dominant-baseline:central;pointer-events:none}
.gx-name{fill:#f1e4d1;font-size:13px;text-anchor:middle;opacity:0;transition:opacity .25s;pointer-events:none}.gx-node.named .gx-name{opacity:.95}
.gx-link{fill:none;stroke:#f6d28f;stroke-opacity:.75;stroke-width:2}
.gx-spoke{stroke:#e0a95a;stroke-linecap:round;stroke-opacity:.28;pointer-events:none;animation:gx-in .9s ease-out}.gx-spoke.ring-1{stroke-opacity:.2}.gx-spoke.ring-2{stroke-opacity:.14}.gx-spoke.ring-3{stroke-opacity:.07}
.gx-spoke.on,.gx-spoke.hover{stroke:#f6d28f;stroke-opacity:.95}.gx-spoke-hit{stroke:transparent;stroke-width:18;cursor:pointer}
.gx-tip{position:absolute;z-index:4;pointer-events:none;background:#221c18;border:1px solid #e0a95a;color:#f3e9dc;border-radius:10px;padding:5px 10px;font-size:13px;white-space:nowrap;box-shadow:0 6px 18px #0007}
@keyframes gx-in{from{stroke-opacity:0}}
.gx-top{position:absolute;left:12px;right:12px;top:12px;display:flex;gap:10px;align-items:center;pointer-events:none}.gx-top>*{pointer-events:auto}
.gx-trail{display:flex;gap:4px;align-items:center;overflow-x:auto;scrollbar-width:none;min-width:0}
.gx-chip{display:flex;align-items:center;gap:6px;border:1px solid #3a302a;background:#1d1815d9;color:#f3e9dc;border-radius:99px;padding:3px 10px 3px 3px;margin:0;font-size:13px;white-space:nowrap}
.gx-chip i{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:10px;font-weight:700;background:#4a3c34}.gx-chip.on{border-color:#e0a95a}.gx-sep{color:#b3a696}
.gx-search{margin-left:auto;position:relative}.gx-search input{width:min(220px,40vw);background:#1d1815e6;border:1px solid #3a302a;color:#f3e9dc;border-radius:99px;padding:7px 14px}
.gx-results{position:absolute;right:0;top:110%;width:240px;background:#221c18;border:1px solid #3a302a;border-radius:12px;overflow:hidden;z-index:3}
.gx-results button{display:block;width:100%;text-align:left;background:none;border-radius:0;margin:0;color:#f3e9dc;padding:8px 12px}.gx-results button:hover,.gx-results button.hl{background:#3a2e27}
.gx-modes{position:absolute;left:12px;bottom:12px;display:flex;gap:8px}.gx-tools{position:absolute;right:12px;bottom:12px;display:flex;flex-direction:column;gap:8px}
.gx-modes button,.gx-tools button{background:#1d1815e6;border:1px solid #3a302a;color:#f3e9dc;border-radius:12px;min-width:44px;height:44px;margin:0;padding:0 12px;font-weight:600}
.gx-modes button.on{border-color:#e0a95a;color:#e0a95a}
.gx-hint{position:absolute;left:50%;transform:translateX(-50%);bottom:64px;margin:0;color:#b3a696;font-size:12px;background:#1d1815cc;padding:4px 10px;border-radius:99px;transition:opacity .6s;white-space:nowrap}.gx-hint.gone{opacity:0}
.gx-card{position:absolute;right:12px;top:60px;width:320px;max-height:calc(100% - 140px);overflow:auto;background:#221c18;border:1px solid #3a302a;border-radius:16px;padding:16px;box-shadow:0 18px 40px #0008;transform:translateX(120%);transition:transform .35s cubic-bezier(.2,.8,.2,1)}
.gx-card.open{transform:none}.gx-close{position:absolute;right:8px;top:6px;background:none!important;color:#b3a696;font-size:20px;padding:4px 8px;margin:0}
.gx-who{display:flex;gap:12px;align-items:center;width:calc(100% - 24px);text-align:left;background:none;border:0;border-radius:12px;padding:6px;margin:-6px 0 0 -6px;color:inherit;font:inherit}
.gx-who.opens{cursor:pointer}.gx-who.opens:hover,.gx-who.opens:focus-visible{background:#2f2621}.gx-who:disabled{cursor:default;opacity:1}
.gx-who-text{display:flex;flex-direction:column;min-width:0}.gx-name-line{font:600 1.1rem var(--serif,Georgia,serif);color:#f3e9dc}
.gx-sub{font-size:.85rem;color:#b3a696}.gx-who.opens .gx-sub{color:#e0a95a;transition:transform .2s}.gx-who.opens:hover .gx-sub{transform:translateX(3px)}
.gx-stat{color:#f3e9dc!important;margin:.7rem 0 .2rem!important}.gx-memorial{font-size:.85rem}
.gx-acts .gx-meet{background:#3a2e27;color:#f3e9dc}.gx-face{width:56px;height:56px;border-radius:50%;overflow:hidden;display:grid;place-items:center;font-weight:700;background:#4a3c34;flex:none}.gx-face img{width:100%;height:100%;object-fit:cover}
.gx-card h2{font:600 1.1rem var(--serif,Georgia,serif);margin:0;color:#f3e9dc}.gx-card p{margin:.35rem 0;color:#b3a696}.gx-card a{color:#e0a95a}.gx-share{color:#f3e9dc!important;font-size:1.05rem}
.gx-strip{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin:10px 0}.gx-strip a{display:block;aspect-ratio:1;overflow:hidden;border-radius:6px;background:#3a2e27}.gx-strip img{width:100%;height:100%;object-fit:cover;display:block;font-size:0;color:transparent}.gx-strip a.gx-more{grid-column:1/-1;aspect-ratio:auto;background:none;overflow:visible;font-size:.85rem;color:#e0a95a}
.gx-acts{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}.gx-acts button{margin:0;border-radius:10px;padding:9px 12px;background:#3a2e27;color:#f3e9dc}
@media(max-width:700px){.galaxy-stage{height:78vh;border-radius:1rem}.gx-top{flex-wrap:wrap}.gx-search{margin-left:0;flex:1 1 100%}.gx-search input{width:100%}
 .gx-tools{bottom:64px}.gx-hint{bottom:66px;white-space:normal;text-align:center;width:80%}
 .gx-card{left:0;right:0;top:auto;bottom:0;width:auto;max-height:70%;border-radius:18px 18px 0 0;transform:translateY(110%)}.gx-card.open{transform:none}}
@media(prefers-reduced-motion:reduce){.gx-card,.gx-name,.gx-hint{transition:none}.galaxy-flash{animation:none}}
`;
