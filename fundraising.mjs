import {pledgeWorkbook} from './reunion-export.mjs';
import {fundraisingPhotos} from './fundraising-photos.mjs';
// All signed-in classmates have access; this flag controls Home and menu discovery.
export const fundraisingListed = true;
// General site admins do not inherit access to the pledge ledger or export.
// Temporary explicit access for Arun (44) to troubleshoot the committee view.
const committee = new Set([44,161,240,251]);
export const fundraisingAdmin = id => committee.has(id);

const causes = [
  {id:'iima',name:'IIM Ahmedabad',title:'Give back to the place that shaped us',target:10_000_000,
    description:'Ten IIMA alumni got the Endowment Fund started in 2020 with a collective commitment of ₹100 crore. The Fund now brings together contributions from alumni and other partners to give the Institute a lasting source of support.'},
  {id:'sharanya',name:'Sharanya Earth Foundation',title:'Help rescued animals get moving again',target:2_500_000,
    description:'Co-founded by our batchmate Rohit Shankar, Sharanya rescues and rehabilitates animals in and around Puducherry and neighbouring Tamil Nadu. Its seven-acre sanctuary is being developed as a home for animals that cannot safely return to the streets.'}
];
const rupees=value=>'₹'+new Intl.NumberFormat('en-IN').format(value);
const targetLabel=id=>id==='iima'?'₹1 crore':'₹25 lakh';
const e=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const sharanyaDonationUrl='https://sharanyaearth.org/join-us/';
// D1 rollout: ALTER TABLE fundraising_pledges ADD COLUMN payment_clicked_at INTEGER;
const paymentClickDate=new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'});
const paymentClickLabel=at=>at?paymentClickDate.format(at)+' IST':'Not clicked on payment link';
const hidden=(name,value)=>`<input type="hidden" name="${name}" value="${e(value)}">`;

export const fundraisingTeaser=()=>`<a class="giving-teaser" href="/fundraising"><span class="giving-mark" aria-hidden="true"><svg width="23" height="23" viewBox="0 0 24 24" fill="currentColor"><path d="M12 21 3.6 12.6A5.45 5.45 0 0 1 11.3 5l.7.7.7-.7a5.45 5.45 0 0 1 7.7 7.6Z"/></svg></span><div><h2>Let’s give back together</h2><p>Give back to IIMA or help rescued animals get moving again.</p></div><span class="giving-teaser-cta">Make a pledge <span aria-hidden="true">&rsaquo;</span></span></a>`;
function meter(c,{total=0,donors=0}={}){
  const fraction=Math.min(100,Math.floor(total*100/c.target));
  return `<a class="giving-meter" href="#${c.id}"><span class="giving-meter-name">${c.name}</span><span class="giving-amount${total>=10_000_000?' giving-amount-large':''}"><strong>${rupees(total)}</strong> <small>pledged</small></span><small class="giving-target">${targetLabel(c.id)} target</small><progress aria-label="${c.name} pledge progress" value="${fraction}" max="100"></progress><span class="giving-meter-caption">${fraction}% of goal pledged</span><span class="giving-donors">${donors} ${donors===1?'donor':'donors'}</span></a>`;
}
function pledgeForm(c, own, notice){
  const credit=!own||own.recognition==='credit';
  return `<div class="giving-pledge" id="pledge-${c.id}"><h3>${own?'Your pledge for '+e(c.name)+': '+rupees(own.amount):'Make a pledge for '+e(c.name)}</h3>
    ${notice?`<p class="giving-notice" role="status">${notice}</p>`: ''}
    <p>${own?'You can update or withdraw your pledge here.':'Choose an amount that feels right for you.'}</p>
    <form action="/fundraising/pledge" method="post">
    ${hidden('cause',c.id)}${hidden('revision',own?.revision)}
    <label>Amount in ₹ <input name="amount" type="number" inputmode="numeric" min="1" step="1" max="100000000" placeholder="e.g. 5000" value="${own?.amount??''}" required></label>
    <fieldset class="giving-choice"><legend>Recognition</legend><div class="giving-choice-options"><label><input type="radio" name="recognition" value="credit"${credit?' checked':''}> I’m happy to be credited by name</label>
    <label><input type="radio" name="recognition" value="anonymous"${credit?'':' checked'}> Keep my pledge anonymous to classmates</label></div></fieldset>
    <p class="giving-privacy">Fundraising admins can see your name and pledge amount. Sujay and Champi will use these details to follow up.</p>
    <div class="giving-pledge-actions"><button name="action" value="save">${own?'Update pledge':'Save pledge'}</button>${own&&c.id==='sharanya'?`<a class="cta giving-donate" href="/fundraising/sharanya/payment" target="_blank" rel="noopener noreferrer">Donate</a>`:''}</div>
    </form>
    ${own?`<details class="giving-withdraw"><summary>Withdraw pledge</summary><form action="/fundraising/pledge" method="post">${hidden('cause',c.id)}${hidden('revision',own.revision)}<button name="action" value="withdraw">Confirm withdrawal</button></form></details>`:''}
    </div>`;
}
export function fundraisingPage({totals,own,admin,notice,noticeCause,adminRows=[]}){
  const alerts={saved:'Pledge saved. Thank you for giving back. The committee will follow up with payment details.',withdrawn:'Your pledge was withdrawn.',stale:'This pledge changed since you opened the page. Review the current details below and try again.',invalid:'Enter a positive whole-rupee amount and choose a recognition option.'};
  return `<div class="giving-page"><header class="giving-hero"><p class="giving-label">IIMA Class of 2006</p><h1>Let’s give back together</h1><p class="giving-intro">Pick a cause you care about. A pledge of any size is welcome.</p>
  <section class="giving-progress" aria-label="Batch pledge progress"><div class="giving-meters">${causes.map(c=>meter(c,totals[c.id])).join('')}</div></section></header>
  ${causes.map((c,i)=>`<section class="giving-cause" id="${c.id}" aria-labelledby="giving-${c.id}">
    <div class="giving-image giving-image-${c.id}">${i===0?'<img src="/campus/arches.webp" alt="Brick arches on the IIM Ahmedabad campus">':'<img src="/fundraising/photos/animal-sanctuary-v1.webp" alt="Dogs gathered around a caretaker at Sharanya’s animal sanctuary" loading="lazy">'}<span>${i===0?'01 / Alma mater':'02 / Animal welfare'}</span></div>
    ${i===1?'<p class="giving-image-credit">Photo: Sharanya Earth Foundation</p>':''}
    <div class="giving-cause-grid"><div class="giving-story"><p class="giving-label">${c.name}</p><h2 id="giving-${c.id}">${c.title}</h2><p>${c.description}</p>
    ${i===0?`<p class="giving-aside"><strong>How other batches have given back.</strong> The Class of 2001 set up a scholarship fund in memory of three classmates. They raised ₹1.4 crore in the first phase of their campaign, according to the IIMA Endowment Fund.</p>
    <p><a class="giving-source" target="_blank" rel="noopener noreferrer" href="https://endowment.iima.ac.in/role-of-endowment/">About the Endowment Fund</a> · <a class="giving-source" target="_blank" rel="noopener noreferrer" href="https://endowment.iima.ac.in/donation-campaigns/pgp-2001/">Read about the Class of 2001 campaign</a></p>`:
    `<p>The sanctuary gives injured, disabled and elderly animals a place to recover or receive long-term care. Sharanya also works to restore native biodiversity and maintain a seed bank.</p>
    <p class="giving-aside"><strong>What our pledge would support:</strong> a proposed animal prosthetics lab to help animals that have lost limbs regain mobility. The committee estimates ₹20–25 lakh for setup and the first several months of operation.</p>
    <figure class="giving-story-photo">
      <img src="/fundraising/photos/jimmy-joy-v1.webp" loading="lazy" alt="Jimmy Joy moving along a path in a wheeled mobility cart">
      <figcaption><strong>Meet Jimmy Joy.</strong> When his hind legs could no longer support him, the team made him a small cart so he could run again. <a class="giving-source" target="_blank" rel="noopener noreferrer" href="https://sharanyaearth.org/jimmy-joy/">Read his story</a>. <small>Photo: Sharanya Earth Foundation</small></figcaption>
    </figure>
    <a class="giving-source" target="_blank" rel="noopener noreferrer" href="https://sharanyaearth.org/about/">Explore Sharanya’s work</a>`}
    </div>${pledgeForm(c,own[c.id],noticeCause===c.id&&Object.hasOwn(alerts,notice)?(c.id==='sharanya'&&notice==='saved'?'Thank you for pledging to Sharanya Earth Foundation. <a class="cta giving-donate-confirm" href="/fundraising/sharanya/payment" target="_blank" rel="noopener noreferrer" aria-label="Complete your payment on Sharanya Earth’s website (opens in a new tab)">Complete your payment <span aria-hidden="true">↗</span></a>':alerts[notice]):null)}</div></section>`).join('')}
    ${admin?fundraisingAdminPanel(adminRows):''}</div>`;
}
export function fundraisingAdminPage(rows){
  return `<div class="giving-page"><header class="giving-hero"><p class="giving-label">Fundraising committee</p><h1>Fundraising admin</h1><a class="cta" href="/fundraising#fundraising-admin">Back to fundraising</a></header>${fundraisingAdminPanel(rows)}</div>`;
}
function fundraisingAdminPanel(rows){
  return `<section class="giving-committee" id="fundraising-admin" aria-labelledby="fundraising-admin-title">
  <div class="giving-admin-head"><div><h2 id="fundraising-admin-title">Fundraising admin</h2><p>Sujay and Champi coordinate pledge follow-up.</p></div>
  <a class="cta giving-export" href="/fundraising/admin/pledges.xlsx">Download Excel</a></div>
  ${causes.map(c=>{const entries=rows.filter(row=>row.cause===c.id);return `<section class="giving-admin" aria-label="${c.name} pledges"><h2>${c.name}</h2><p>${entries.length} ${entries.length===1?'pledge':'pledges'} · ${rupees(entries.reduce((sum,row)=>sum+row.amount,0))} pledged</p>${c.id==='sharanya'?'<p class="giving-click-summary"><strong>'+entries.filter(row=>row.payment_clicked_at).length+' of '+entries.length+' clicked the payment link.</strong> A click doesn’t confirm payment.</p>':''}
  ${entries.length?`<ul>${entries.map(row=>`<li><div><strong><a href="/people/${row.member}">${e(row.name)}</a></strong><span>${e(row.email||'No email on file')}</span></div>
    <div><strong>${rupees(row.amount)}</strong><span>${row.recognition==='credit'?'May be credited':'Anonymous to classmates'}</span></div>
    ${c.id==='sharanya'?'<div class="giving-click-status"><strong>'+(row.payment_clicked_at?'Clicked on payment link':'Not clicked on payment link')+'</strong>'+(row.payment_clicked_at?'<span>Last click: '+e(paymentClickLabel(row.payment_clicked_at))+'</span>':'')+'</div>':''}</li>`).join('')}</ul>`:'<p>No pledges yet.</p>'}</section>`;}).join('')}</section>`;
}
export async function fundraisingRoute({req,u,member,one,all,show,redirect,missing}){
  if(!member?.id)return missing();
  const me=member.id, path=u.pathname, post=req.method==='POST';
  const admin=fundraisingAdmin(me);
  if(path.startsWith('/fundraising/photos/')){
    const file=path.slice('/fundraising/photos/'.length);
    if(post||!Object.hasOwn(fundraisingPhotos,file))return missing();
    return new Response(Uint8Array.from(atob(fundraisingPhotos[file]),c=>c.charCodeAt(0)),{
      headers:{'Content-Type':'image/webp','Cache-Control':'private, no-store'}
    });
  }
  if(path==='/fundraising/sharanya/payment'){
    if(req.method!=='GET')return missing();
    const {headers}=req;
    const mode=headers.get('Sec-Fetch-Mode');
    const site=headers.get('Sec-Fetch-Site');
    const purpose=(headers.get('Sec-Purpose')||'')+' '+(headers.get('Purpose')||'');
    const activated=!/prefetch|prerender/i.test(purpose)&&(!site||site==='same-origin')&&(!mode||(mode==='navigate'&&headers.get('Sec-Fetch-User')==='?1'));
    if(activated){
      try { await one(`UPDATE fundraising_pledges SET payment_clicked_at=MAX(COALESCE(payment_clicked_at,0),?)
        WHERE member=? AND cause='sharanya' RETURNING member`,Date.now(),me); }
      catch { console.error('Could not record Sharanya payment link click'); }
    }
    return redirect(sharanyaDonationUrl,{'Cache-Control':'no-store','Referrer-Policy':'no-referrer'});
  }
  const adminRows=()=>all(`SELECT p.member,p.cause,p.amount,p.recognition,p.payment_clicked_at,r.name,c.email
      FROM fundraising_pledges p JOIN roster r ON r.id=p.member
      LEFT JOIN reminder_contacts c ON c.batchmate_id=p.member ORDER BY p.updated DESC,r.name`);
  if(path==='/fundraising/admin/pledges.xlsx'){
    if(post||!admin)return missing();
    const rows=await all(`SELECT r.name,p.cause,p.amount,p.recognition,p.payment_clicked_at
      FROM fundraising_pledges p JOIN roster r ON r.id=p.member ORDER BY p.cause,r.name,p.member`);
    const workbook=pledgeWorkbook([['Donor','Cause','Pledged amount (INR)','Recognition','Sharanya payment link last clicked (IST)'],
      ...rows.map(row=>[row.name,causes.find(c=>c.id===row.cause)?.name,row.amount,row.recognition==='credit'?'May be credited':'Anonymous to classmates',
        row.cause==='sharanya'?paymentClickLabel(row.payment_clicked_at):''])]);
    return new Response(workbook,{headers:{
      'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition':'attachment; filename="section-dhoom-pledges.xlsx"',
      'Cache-Control':'private, no-store'
    }});
  }
  if(path==='/fundraising'&&!post){
    const [totals,own,rows]=await Promise.all([
      all('SELECT cause,sum(amount) AS total,count(DISTINCT member) AS donors FROM fundraising_pledges GROUP BY cause'),
      all('SELECT cause,amount,recognition,revision FROM fundraising_pledges WHERE member=?',me),admin?adminRows():[]
    ]);
    return show('Giving back together',fundraisingPage({totals:Object.fromEntries(totals.map(row=>[row.cause,row])),
      own:Object.fromEntries(own.map(row=>[row.cause,row])),admin,notice:u.searchParams.get('result'),noticeCause:u.searchParams.get('cause'),adminRows:rows}));
  }
  if(path!=='/fundraising/pledge'&&path!=='/fundraising/admin')return missing();
  if(path==='/fundraising/admin'&&!admin)return missing();
  if(path==='/fundraising/admin')return post?missing():show('Fundraising admin',fundraisingAdminPage(await adminRows()));
  if(!post)return missing();
  let f;
  try {f=await req.formData();}catch{return new Response('Invalid form',{status:400});}
  const cause=f.get('cause'), action=f.get('action'), rev=f.get('revision');
  if(!causes.some(c=>c.id===cause)||typeof rev!=='string'||(rev&&!/^[a-f0-9-]{36}$/.test(rev)))return new Response('Invalid form',{status:400});
  if(action==='withdraw'){
    const row=await one('DELETE FROM fundraising_pledges WHERE member=? AND cause=? AND revision=? RETURNING member',me,cause,rev);
    return redirect('/fundraising?result='+(row?'withdrawn':'stale')+'&cause='+cause+'#pledge-'+cause);
  }
  if(action!=='save')return new Response('Invalid form',{status:400});
  const raw=f.get('amount'), amount=Number(raw), recognition=f.get('recognition');
  if(typeof raw!=='string'||!/^\d{1,9}$/.test(raw)||amount<1||amount>100000000||!['anonymous','credit'].includes(recognition))
    return redirect('/fundraising?result=invalid&cause='+cause+'#pledge-'+cause);
  const updated=Date.now(), revision=crypto.randomUUID();
  const row=rev?await one(`UPDATE fundraising_pledges SET
    contacted_at=CASE WHEN amount<>? THEN NULL ELSE contacted_at END,
    contacted_by=CASE WHEN amount<>? THEN NULL ELSE contacted_by END,
    amount=?,recognition=?,updated=?,revision=?
    WHERE member=? AND cause=? AND revision=? RETURNING member`,amount,amount,
    amount,recognition,updated,revision,me,cause,rev):
    await one(`INSERT INTO fundraising_pledges(member,cause,amount,recognition,preference,updated,revision)
      VALUES (?,?,?,?,'',?,?) ON CONFLICT(member,cause) DO NOTHING RETURNING member`,me,cause,amount,recognition,updated,revision);
  return redirect('/fundraising?result='+(row?'saved':'stale')+'&cause='+cause+'#pledge-'+cause);
}

export const fundraisingCSS=`
.giving-page{max-width:1000px;margin:0 auto;color:var(--ink);padding-bottom:1.5rem}
.giving-label{font:700 .75rem/1.35 var(--mono);text-transform:uppercase;letter-spacing:.12em;color:var(--brick);margin:0 0 .4rem}
.giving-hero{border-top:4px solid var(--brick-fired);background:var(--tint);border-radius:0 0 18px 18px;padding:clamp(1.2rem,5vw,3.5rem);margin:0 0 1.25rem}
.giving-page .giving-hero h1{font:650 clamp(2.35rem,6vw,4.45rem)/1.02 var(--serif);margin:.25rem 0 .75rem;letter-spacing:-.05em}
.giving-hero:has(.giving-progress){padding:clamp(.95rem,3.5vw,2.35rem);background:linear-gradient(120deg,var(--brick-wash),var(--tint) 72%)}
.giving-hero .giving-intro{color:var(--ink);margin:0;max-width:56ch}
.giving-progress{margin-top:.8rem}
.giving-meters{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.7rem}
.giving-meter{display:grid;gap:.35rem;min-width:0;border:1px solid var(--line);border-radius:14px;padding:clamp(.65rem,2vw,1.15rem);background:var(--paper)}
.giving-meter:hover{border-color:var(--brick);color:var(--ink)}.giving-meter-name{font-weight:700;line-height:1.15}
.giving-amount{display:flex;align-items:baseline;gap:.25rem;white-space:nowrap;line-height:1.2}.giving-amount strong{display:inline-block;font:700 clamp(1.05rem,3.1vw,1.85rem)/1.2 var(--serif)}
.giving-amount small,.giving-target,.giving-meter-caption{color:var(--muted);font-size:.82rem}
.giving-meter-caption{display:flex;justify-content:space-between;gap:.25rem}.giving-meter progress{width:100%;height:.52rem;border:none;appearance:none;overflow:hidden;border-radius:30px;background:var(--tint)}
.giving-meter progress::-webkit-progress-bar{background:var(--tint)}
@media(max-width:355px){.giving-meters{grid-template-columns:1fr}.giving-meters .giving-meter-name{min-height:0}}.giving-meter progress::-webkit-progress-value{background:var(--brick-fired)}.giving-meter progress::-moz-progress-bar{background:var(--brick-fired)}
.giving-cause,.giving-admin,.giving-committee{background:var(--paper);border:1px solid var(--line);border-radius:18px;margin-bottom:1.2rem;overflow:hidden}
.giving-cause,.giving-pledge{scroll-margin-top:6rem}.giving-image{position:relative;height:clamp(135px,24vw,250px);overflow:hidden;display:grid;place-items:center;background:var(--brick-wash);color:var(--brick)}
.giving-image img{width:100%;height:100%;min-height:0;object-fit:cover;object-position:50% 57%;border-radius:0}
.giving-image-sharanya{height:clamp(180px,32vw,355px);border-bottom:1px solid var(--line)}.giving-image-sharanya img{position:absolute;inset:0;object-position:50% 22%}
.giving-image-credit{margin:.2rem clamp(.9rem,3.5vw,2rem) 0;font-size:.78rem;color:var(--muted);text-align:right}
.giving-donors{color:var(--ink);font-weight:650;font-size:.88rem}
.giving-story-photo{display:grid;grid-template-columns:minmax(85px,1fr) 1.85fr;gap:.7rem;align-items:center;margin:1rem 0;border:1px solid var(--line);border-radius:10px;overflow:hidden;padding:.55rem}
.giving-story-photo img{width:100%;max-height:164px;object-fit:cover;border-radius:6px}.giving-story-photo figcaption{font-size:.88rem;line-height:1.42}.giving-story-photo small{display:block;color:var(--muted);margin-top:.25rem}
.giving-image span{position:absolute;bottom:.65rem;left:.7rem;background:var(--paper);color:var(--ink);border-radius:24px;font:650 .72rem/1 var(--mono);padding:.42rem .65rem}
.giving-cause-grid{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:clamp(.95rem,3.3vw,2.1rem);padding:clamp(.9rem,3.5vw,2rem)}
.giving-story h2{font:650 clamp(1.75rem,4vw,2.7rem)/1.07 var(--serif);margin:.2rem 0 .5rem}.giving-story p:not(.giving-label){margin:.65rem 0}
.giving-aside{padding:.62rem .75rem;background:var(--tint);border-left:3px solid var(--brick-fired);border-radius:0 7px 7px 0}
.giving-source{color:var(--brick);font-size:.9rem;text-decoration:underline;text-underline-offset:.2em}
.giving-pledge{align-self:start;background:var(--tint);border:1px solid var(--line);border-radius:12px;padding:clamp(.8rem,3vw,1.35rem);min-width:0}
.giving-pledge h3{margin:0 0 .2rem;font:700 1.35rem/1.2 var(--serif)}.giving-pledge p{margin:.2rem 0 .65rem}
.giving-pledge form>label{display:block;margin:.5rem 0;font-weight:650}.giving-pledge form>label :is(input,select){display:block;width:100%;max-width:100%;box-sizing:border-box;background:var(--paper);color:var(--ink)}
.giving-choice{min-width:0;border:0;background:transparent;box-shadow:none;margin:.65rem 0 0;padding:0}
.giving-choice legend{padding:0;margin:0 0 .45rem;font-weight:650}
.giving-choice-options{background:var(--paper);border:1px solid var(--line);border-radius:8px;padding:.38rem .65rem}
.giving-choice label{display:flex;align-items:flex-start;gap:.55rem;margin:.28rem 0;padding:.22rem 0;font-weight:500;letter-spacing:0;text-transform:none;font-size:.95rem}
.giving-choice input[type=radio]{width:1.05rem;height:1.05rem;flex:0 0 1.05rem;accent-color:var(--brick);padding:0;margin:.24rem 0 0}
.giving-pledge form:has(input[name=recognition][value=credit]:checked) .giving-privacy{display:none}
.giving-pledge .giving-privacy{font-size:.84rem;color:var(--muted);margin:.48rem 0 .7rem}
.giving-pledge button{margin:0;background:var(--brick);color:var(--on-brick);border:0;min-height:42px}.giving-pledge button:hover{background:var(--brick-deep)}
.giving-pledge-actions{display:flex;flex-wrap:wrap;align-items:center;gap:.55rem;margin-block-start:.85rem}
.giving-pledge-actions .giving-donate{display:inline-flex;align-items:center;justify-content:center;min-height:42px;box-sizing:border-box;border:1px solid var(--line);background:var(--paper);color:var(--ink);text-decoration:none;padding:.45rem .85rem;border-radius:8px}
.giving-pledge-actions .giving-donate:hover{border-color:var(--brick);color:var(--brick)}
.giving-withdraw{margin-top:.5rem}.giving-withdraw summary{cursor:pointer;font-size:.87rem;color:var(--muted);padding:.26rem 0}
.giving-admin,.giving-committee{padding:1rem}
.giving-committee{scroll-margin-top:6rem;background:var(--tint)}
.giving-admin-head{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:.6rem;margin:0 0 .8rem}
.giving-click-status span,.giving-click-summary{color:var(--muted);font-size:.86rem}
.giving-admin-head h2{margin:0}.giving-admin-head p{color:var(--muted);font-size:.9rem}.giving-export{white-space:nowrap;border:1px solid var(--line)}
.giving-committee .giving-admin:last-child{margin-bottom:0}.giving-admin h2,.giving-admin p,.giving-committee p{margin:.15rem 0}
.giving-admin ul{margin:.7rem 0 0;padding:0;list-style:none}.giving-admin li{border-top:1px solid var(--line);padding:.7rem 0;display:grid;grid-template-columns:1.15fr 1fr;gap:.45rem;align-items:start;overflow-wrap:anywhere}
.giving-admin li span{display:block;color:var(--muted);font-size:.83rem}.giving-admin li:has(.giving-click-status){grid-template-columns:1.15fr 1fr minmax(125px,auto)}
.giving-notice{padding:.72rem .8rem;margin:.35rem 0 .75rem;background:var(--paper);border:1px solid var(--brick);border-radius:8px}
.giving-notice .giving-donate-confirm{display:flex;gap:.4em;width:fit-content;max-width:100%;box-sizing:border-box;min-height:44px;align-items:center;justify-content:center;margin:.65rem 0 0;padding:.5rem .9rem;background:var(--brick);color:var(--on-brick);border-radius:8px;text-decoration:none;text-align:center}
.giving-notice .giving-donate-confirm:hover{background:var(--brick-deep);color:var(--on-brick)}
.giving-notice .giving-donate-confirm:focus-visible{outline:2px solid var(--brick);outline-offset:3px}
.giving-teaser{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:.65rem 1rem;border:1px solid var(--line);border-inline-start:4px solid var(--brick-fired);border-radius:16px;background:linear-gradient(110deg,var(--brick-wash),var(--paper) 75%);padding:clamp(.85rem,3vw,1.45rem);margin:1rem 0;color:var(--ink)}
.giving-teaser:hover{border-color:var(--brick);color:var(--ink)}.giving-teaser p,.giving-teaser h2{margin:.15rem 0}.giving-teaser p{line-height:1.4}.giving-teaser h2{font:650 clamp(1.35rem,4vw,2rem)/1.08 var(--serif)}
.giving-teaser-cta{justify-self:start;border-radius:999px;padding:.43rem .85rem;background:var(--brick);color:var(--on-brick);font-size:.89rem;font-weight:700;white-space:nowrap}
.giving-mark{display:grid;place-items:center;width:2.8rem;height:2.8rem;border-radius:50%;background:var(--brick-wash);color:var(--brick);font-size:1.6rem}
@media(max-width:680px){.giving-cause-grid{grid-template-columns:1fr}.giving-amount small{font-size:.74rem}.giving-amount-large strong{font-size:clamp(.83rem,2.5vw,1.05rem)}.giving-meter-name{min-height:2.3em}.giving-teaser{gap:.55rem .7rem;grid-template-columns:auto minmax(0,1fr)}.giving-teaser-cta{grid-column:2}}
@media(max-width:480px){.giving-admin li:has(.giving-click-status){grid-template-columns:1fr 1fr}.giving-admin li>.giving-click-status{grid-column:1/-1}}
`;
