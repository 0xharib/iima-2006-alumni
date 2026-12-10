// "Who did I hang with?": the script served at /galaxy.js, and the page's styles (appended to siteCSS).
// The server computes every position (galaxy.mjs viewerSlice/batchSlice); this script only draws and animates.
// No template literals inside the script: it is itself a template literal.

export const galaxyScript = String.raw`(function(){
  var W=1000, NS='http://www.w3.org/2000/svg', VIEWER=null, busy=false, pending=null;
  var reduce=!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var hiDpr=(window.devicePixelRatio||1)>=2;
  function el(name,attrs,parent){var n=document.createElementNS(NS,name);for(var k in attrs)n.setAttribute(k,attrs[k]);if(parent)parent.appendChild(n);return n;}
  function txt(node,value){node.textContent=value;return node;}
  function pct(s){var p=Math.round(s*100);return p<1?'<1%':p+'%';}
  function at(node,x,y,scale){node.style.transform='translate('+x+'px,'+y+'px)'+(scale?' scale('+scale+')':'');}
  function urlFor(id){return id===VIEWER?'/galaxy':'/galaxy/'+id;}
  function plainClick(ev){return ev.button===0&&!ev.metaKey&&!ev.ctrlKey&&!ev.shiftKey&&!ev.altKey;}

  // Open someone's galaxy in place: the tapped star glides to the centre, then their galaxy replaces this one.
  function explore(id,star,push){
    if(busy)return; busy=true;
    var section=document.querySelector('[data-galaxy]'), url=urlFor(id), glide=star&&!reduce;
    if(glide){section.classList.add('is-leaving');star.classList.add('is-chosen');at(star,500,500,1.9);}
    var wait=new Promise(function(done){setTimeout(done,glide?480:0);});
    Promise.all([fetch(url,{credentials:'same-origin'}).then(function(r){if(!r.ok)throw r;return r.text();}),wait]).then(function(res){
      if(pending!==null){busy=false;afterHop();return;}   // Back/Forward was pressed meanwhile: go there instead
      var doc=new DOMParser().parseFromString(res[0],'text/html'), next=doc.querySelector('[data-galaxy]');
      if(!next)throw new Error('no galaxy');
      var fresh=document.importNode(next,true), loader=fresh.querySelector('script[src]'); if(loader)loader.remove();
      section.replaceWith(fresh);
      document.title=doc.title;
      var h1=document.querySelector('main h1'), h1n=doc.querySelector('main h1'); if(h1&&h1n)h1.textContent=h1n.textContent;
      if(push!==false&&history.pushState)history.pushState({galaxy:id},'',url);
      busy=false; boot(fresh); afterHop();
      var top=(h1||fresh).getBoundingClientRect().top+window.scrollY-90;
      if(top<window.scrollY)window.scrollTo({top:Math.max(0,top),behavior:reduce?'auto':'smooth'});
    }).catch(function(){busy=false;pending=null;location.href=url;});
  }
  // Back or Forward pressed mid-hop: go where the address bar now points once the hop lands.
  function afterHop(){if(pending!==null){var target=pending;pending=null;explore(target,null,false);}}
  window.addEventListener('popstate',function(){
    var m=/^\/galaxy(?:\/(\d+))?$/.exec(location.pathname);
    if(!m||VIEWER===null)return;
    var target=m[1]?Number(m[1]):VIEWER;
    if(busy){pending=target;return;}
    explore(target,null,false);
  });

  function boot(section){
    var dataEl=section&&section.querySelector('#galaxy-data'), stage=section&&section.querySelector('.galaxy-stage');
    if(!dataEl||!stage)return;
    var D=JSON.parse(dataEl.textContent), S=D.slice, B=D.batch; VIEWER=D.viewer;
    if(history.replaceState&&!(history.state&&history.state.galaxy))history.replaceState({galaxy:S.center},'',location.href);

    var svg=el('svg',{viewBox:'0 0 1000 1000','class':'galaxy-svg',role:'group','aria-label':'Galaxy: batchmates placed by how often they are in photos together'});
    var guides=el('g',{'class':'galaxy-guides'},svg), legend=el('g',{'class':'galaxy-legend'},svg);
    var arms=el('g',{'class':'galaxy-arms'},svg), lines=el('g',{'class':'galaxy-lines'},svg);
    var batch=el('g',{'class':'galaxy-batch'},svg), stars=el('g',{'class':'galaxy-stars'},svg);

    // Rings, with their names in the top-left corner (stars never reach the corners).
    [[0.165,'Inner circle','closest 5'],[0.27,S.center===VIEWER?'Your gang':'Their gang','next 10'],[0.375,'Familiar faces','next 25']].forEach(function(r,k){
      el('circle',{cx:500,cy:500,r:r[0]*W,'class':'galaxy-ring'},guides);
      var y=44+k*30;
      el('circle',{cx:34,cy:y-7,r:5+k*3,'class':'galaxy-ring'},legend);
      var t=el('text',{x:58,y:y},legend); txt(el('tspan',{'class':'galaxy-legend-name'},t),r[1]); txt(el('tspan',{dx:8},t),r[2]);
    });

    var byId={}; S.people.forEach(function(p){byId[p.id]=p;});
    S.lines.forEach(function(l){var a=byId[l[0]],b=byId[l[1]];if(a&&b)el('line',{x1:a.x*W,y1:a.y*W,x2:b.x*W,y2:b.y*W,'class':'galaxy-line'},lines);});
    S.groups.forEach(function(g){
      var r=0.445*W, x=Math.max(90,Math.min(910,500+r*Math.cos(g.angle))), y=Math.max(30,Math.min(985,500+r*Math.sin(g.angle)+6));
      txt(el('text',{x:x,y:y,'class':'galaxy-arm','text-anchor':'middle'},arms),g.name);
    });

    var maxShare=0; S.people.forEach(function(p){if(p.share>maxShare)maxShare=p.share;});
    var starOf={};
    S.people.forEach(function(p,k){
      var centre=p.id===S.center, you=p.id===VIEWER, ring=centre?-1:p.ring, x=p.x*W, y=p.y*W;
      var label=(you?'You':p.name)+(centre?'':', '+pct(p.share));
      if(ring===3){
        var dot=el('a',{href:urlFor(p.id),'class':'galaxy-star galaxy-far'+(you?' is-you':''),'aria-label':label},stars);
        el('circle',{r:16,'class':'galaxy-hit'},dot); el('circle',{r:5,'class':'galaxy-dot'},dot);
        txt(el('title',{},dot),label); at(dot,x,y); starOf[p.id]=dot;
        dot.addEventListener('click',function(ev){if(plainClick(ev)){ev.preventDefault();explore(p.id,dot);}});
        return;
      }
      var base=centre?46:[30,24,19][ring], r=centre?base:Math.round(base+(maxShare?8*p.share/maxShare:0));
      var star=el(centre?'g':'a',centre?{'class':'galaxy-star galaxy-self'+(you?' is-you':'')}:{href:urlFor(p.id),
        'class':'galaxy-star ring-'+ring+(p.memorial?' memorial':'')+(you?' is-you':''),'aria-label':label+(you?'':' — open their galaxy')},stars);
      el('circle',{r:Math.max(r,28),'class':'galaxy-hit'},star);
      var clip=el('clipPath',{id:'galaxy-clip-'+S.center+'-'+k},star); el('circle',{r:r},clip);
      if(p.portrait){
        el('image',{href:'/media/'+p.portrait+'?w='+((hiDpr||centre||ring===0)?256:96),x:-r,y:-r,width:2*r,height:2*r,
          preserveAspectRatio:'xMidYMid slice','clip-path':'url(#galaxy-clip-'+S.center+'-'+k+')'},star);
      }else{
        el('circle',{r:r,'class':'galaxy-initials'},star);
        txt(el('text',{'class':'galaxy-initials-text','font-size':Math.round(r*0.7)},star),
          String(p.name||'?').trim().split(/\s+/).map(function(w){return w.charAt(0);}).slice(0,2).join(''));
      }
      el('circle',{r:r,'class':'galaxy-halo'},star);
      if(p.memorial)el('circle',{r:r+7,'class':'galaxy-memorial-ring'},star);
      txt(el('title',{},star),label);
      at(star,x,y); starOf[p.id]=star;
      if(!centre)star.addEventListener('click',function(ev){if(plainClick(ev)){ev.preventDefault();explore(p.id,star);}});
    });
    stage.appendChild(svg);

    // Zoom out: every batchmate at their place in the batch galaxy; this galaxy's people lit up; groups named.
    var zoom=section.querySelector('[data-galaxy-zoom]'), built=false, wide=false, view=[0,0,1000,1000];
    function buildBatch(){
      built=true;
      B.people.forEach(function(p){
        var pos=B.layout[p.id]; if(!pos)return;
        var name=p.id===VIEWER?'You':p.name, holder=batch;
        if(p.id!==S.center){
          holder=el('a',{href:urlFor(p.id),'class':'galaxy-bdot-link','aria-label':name+' — open their galaxy'},batch);
          holder.addEventListener('click',function(ev){if(plainClick(ev)){ev.preventDefault();explore(p.id,null);}});
          el('circle',{cx:pos[0]*W,cy:pos[1]*W,r:16,'class':'galaxy-hit'},holder);
        }
        var c=el('circle',{cx:pos[0]*W,cy:pos[1]*W,r:p.id===S.center?14:p.mine?9:6,
          'class':'galaxy-bdot'+(p.mine?' mine':'')+(p.id===S.center?' self':'')+(p.id===VIEWER?' is-you':'')},holder);
        txt(el('title',{},c),name);
      });
      B.groups.forEach(function(g){
        var n=0,sx=0,sy=0; g.members.forEach(function(id){var pos=B.layout[id];if(pos){n++;sx+=pos[0];sy+=pos[1];}});
        if(n)txt(el('text',{x:Math.max(90,Math.min(910,sx/n*W)),y:sy/n*W-16,'class':'galaxy-bgroup'},batch),g.name);
      });
    }
    function setWide(on){
      wide=on; if(on&&!built)buildBatch();
      svg.classList.toggle('is-batch',on);
      zoom.textContent=on?'Back to this galaxy':'Zoom out to the whole batch';
      zoom.setAttribute('aria-pressed',on?'true':'false');
      S.people.forEach(function(p){
        var star=starOf[p.id], pos=B.layout[p.id]; if(!star)return;
        if(on&&pos)at(star,pos[0]*W,pos[1]*W,p.id===S.center?0.35:0.3); else at(star,p.x*W,p.y*W);
      });
      view=[0,0,1000,1000]; svg.setAttribute('viewBox',view.join(' '));
    }
    if(zoom){zoom.hidden=false;zoom.setAttribute('aria-pressed','false');zoom.addEventListener('click',function(){setWide(!wide);});}

    // Drag to pan the batch galaxy.
    var drag=null;
    svg.addEventListener('pointerdown',function(ev){if(!wide)return;drag={x:ev.clientX,y:ev.clientY,v:view.slice()};});
    svg.addEventListener('pointermove',function(ev){
      if(!drag)return; var s=1000/svg.getBoundingClientRect().width;
      view[0]=Math.max(-400,Math.min(400,drag.v[0]-(ev.clientX-drag.x)*s)); view[1]=Math.max(-400,Math.min(400,drag.v[1]-(ev.clientY-drag.y)*s));
      svg.setAttribute('viewBox',view.join(' '));
    });
    svg.addEventListener('pointerup',function(){drag=null;}); svg.addEventListener('pointercancel',function(){drag=null;});

    // "Who did … hang with?" and "Back to your galaxy" links open in place too.
    section.addEventListener('click',function(ev){
      var link=ev.target.closest&&ev.target.closest('[data-galaxy-open]');
      if(!link||!plainClick(ev))return;
      ev.preventDefault(); explore(Number(link.getAttribute('data-galaxy-open')),starOf[Number(link.getAttribute('data-galaxy-open'))]||null);
    });

    // Photos together: load the grid into the row instead of leaving the page.
    Array.prototype.forEach.call(section.querySelectorAll('details[data-shared]'),function(d){
      d.addEventListener('toggle',function(){
        if(!d.open||d.getAttribute('data-loaded'))return; d.setAttribute('data-loaded','1');
        fetch(d.getAttribute('data-shared'),{credentials:'same-origin'}).then(function(r){if(!r.ok)throw r;return r.text();}).then(function(html){
          var grid=new DOMParser().parseFromString(html,'text/html').querySelector('.galaxy-shared-grid'), holder=d.querySelector('p');
          if(grid&&holder)d.replaceChild(document.importNode(grid,true),holder);
        }).catch(function(){});
      });
    });
    var hash=/^#m(\d+)$/.exec(location.hash), row=hash&&document.getElementById('m'+hash[1]);
    if(row)setTimeout(function(){row.classList.add('galaxy-flash');row.scrollIntoView({behavior:reduce?'auto':'smooth',block:'center'});},0);
  }
  boot(document.querySelector('[data-galaxy]'));
})();`;

export const galaxyCSS = `
.galaxy{max-width:1100px;margin:auto}.galaxy-head h1{margin-bottom:.2rem}.galaxy-updated{font-size:.85rem;color:var(--muted);margin:0}
.galaxy-banner{background:var(--brick-wash);color:var(--brick-deep);padding:.7rem 1rem;border-radius:.8rem}
.galaxy-thin{font-size:1.1rem;font-weight:600}
.galaxy-stage{margin:1rem 0;background:#1c1816;border-radius:1.2rem;overflow:hidden;aspect-ratio:1/1;max-height:82vh;max-width:82vh;margin-inline:auto}
.galaxy-stage:empty{display:none}
.galaxy-svg{width:100%;height:100%;display:block;font-family:var(--sans);user-select:none;-webkit-user-select:none}
.galaxy-svg.is-batch{touch-action:none;cursor:grab}
.galaxy-ring{fill:none;stroke:#c08a3e;stroke-opacity:.45;stroke-width:1.5;stroke-dasharray:4 8}
.galaxy-legend text{fill:#bdb2a3;font-size:19px}.galaxy-legend .galaxy-legend-name{fill:#f1e4d1;font-weight:600}
.galaxy-line{stroke:#c08a3e;stroke-opacity:.5;stroke-width:2}
.galaxy-arm{fill:#e0a95a;font-size:19px;font-weight:600;letter-spacing:.08em;text-transform:uppercase}
.galaxy-star{transition:transform .7s cubic-bezier(.2,.7,.2,1),opacity .4s;cursor:pointer;outline:none}
.galaxy-star.is-you .galaxy-halo,.galaxy-bdot.is-you{stroke:#b4583f;stroke-width:6;stroke-opacity:1}
.is-leaving .galaxy-star:not(.is-chosen),.is-leaving :is(.galaxy-guides,.galaxy-legend,.galaxy-arms,.galaxy-lines){opacity:0;transition:opacity .35s}
.is-leaving .galaxy-star.is-chosen{transition:transform .48s cubic-bezier(.4,0,.2,1)}
.galaxy-back{margin:0 0 .4rem}.galaxy-open{font-size:.88rem;font-weight:600}.galaxy-person.is-you{background:var(--brick-wash)}
.galaxy-hit{fill:transparent}
.galaxy-halo{fill:none;stroke:#fffcf6;stroke-opacity:.85;stroke-width:3}
.galaxy-star.ring-0 .galaxy-halo{stroke:#e0a95a;stroke-width:5;stroke-opacity:1}
.galaxy-self .galaxy-halo{stroke:#b4583f;stroke-width:7;stroke-opacity:1}
.galaxy-initials{fill:#4a3c34}.galaxy-initials-text{fill:#fffcf6;text-anchor:middle;dominant-baseline:central;font-weight:600}
.galaxy-star:hover .galaxy-halo,.galaxy-star:focus-visible .galaxy-halo{stroke:#f6d28f;stroke-width:7}
.galaxy-dot{fill:#fffcf6;fill-opacity:.4}.galaxy-far:hover .galaxy-dot,.galaxy-far:focus-visible .galaxy-dot{fill-opacity:1}
.galaxy-memorial-ring{fill:none;stroke:#e0a95a;stroke-width:2.5;stroke-dasharray:3 5}
.galaxy-guides,.galaxy-legend,.galaxy-arms,.galaxy-lines{transition:opacity .4s}
.galaxy-batch{opacity:0;transition:opacity .6s;pointer-events:none}
.is-batch .galaxy-batch{opacity:1;pointer-events:auto}
.is-batch :is(.galaxy-guides,.galaxy-legend,.galaxy-arms,.galaxy-lines),.is-batch .galaxy-far{opacity:0;pointer-events:none}
.galaxy-bdot{fill:#fffcf6;fill-opacity:.35}.galaxy-bdot.mine{fill:#e0a95a;fill-opacity:.95;cursor:pointer}.galaxy-bdot.self{fill:#b4583f;fill-opacity:1}
.galaxy-bdot-link{cursor:pointer;outline:none}.galaxy-bdot-link:focus-visible .galaxy-bdot{stroke:#f6d28f;stroke-width:4}
.galaxy-bgroup{fill:#f1e4d1;font-size:17px;text-anchor:middle;opacity:.85}
.galaxy-actions{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center;justify-content:center;margin:.6rem 0 1rem}
.galaxy-actions .galaxy-upload{background:var(--brick);color:var(--on-brick);white-space:normal}
.galaxy-zoom{background:var(--paper);color:var(--ink);border:1px solid var(--line)}
.galaxy-never{color:var(--muted);text-align:center}
.galaxy-list-title{margin-top:1.6rem}
.galaxy-list{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(20rem,100%),1fr));gap:.8rem}
.galaxy-person{display:flex;gap:.8rem;padding:.8rem;background:var(--tile);border:1px solid var(--line);border-radius:1rem;scroll-margin:6rem 0}
.galaxy-person.ring-0{border-color:var(--brick-fired);box-shadow:inset 3px 0 0 var(--brick-fired)}
.galaxy-face{width:3.2rem;height:3.2rem;border-radius:50%;object-fit:cover;flex:none;display:grid;place-items:center;background:var(--tint);font-weight:600}
.galaxy-person-text{min-width:0}.galaxy-person p{margin:.1rem 0}.galaxy-name{font-weight:600}.galaxy-share{font-size:.92rem}
.galaxy-group{font-size:.78rem;color:var(--muted);text-transform:uppercase;letter-spacing:.05em}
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
@media(prefers-reduced-motion:reduce){.galaxy-star,.galaxy-batch,.galaxy-guides,.galaxy-legend,.galaxy-arms,.galaxy-lines{transition:none}.galaxy-flash{animation:none}}
`;
