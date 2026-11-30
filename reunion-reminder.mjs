export const reminderSubject = 'For reunion attendees: please complete your Reunion Details';
export const reminderBody = `Hi {{firstName}},

We're looking forward to seeing you at our 20-year reunion!

We're now placing orders for T-shirts, memorabilia and other reunion essentials. It is critical that we have accurate sizes and counts for you and any family members joining you, so we can get everything ready in time.

Please take a few minutes today to visit https://iima-class-of-2006.in/reunion, sign in, go to the Reunion section and complete your Reunion Details.

This includes your T-shirt size, accompanying family members and their sizes, and the other applicable details. If you've already started filling them in, please finish the remaining fields.

Thanks for helping us get the arrangements right. See you soon!

Dhoom Machate Raho!
Class of 2006 Reunion Team`;

export function personalizeReminder(template,name) {
  return template.replaceAll('{{firstName}}',()=>name.trim().split(/\s+/)[0]).replaceAll('{{name}}',()=>name);
}

// Literal browser script: bundlers can inject server-only helpers into function.toString().
export const reminderScript = String.raw`(function(){
  const panel=document.querySelector('#reunion-reminders');
  if(!panel)return;
  const find=s=>panel.querySelector(s);
  const rows=[...panel.querySelectorAll('[data-reunion-status]')];
  const filter=find('[data-filter]'), selectAll=find('[data-select-all]'), open=find('[data-open]'), count=find('[data-count]');
  const dialog=find('dialog'), subject=find('[name=subject]'), message=find('[name=message]'), preview=find('[data-preview]'), send=find('[data-send]'), close=find('[data-cancel]'), status=find('[data-progress]'), list=find('[data-results]');
  const visible=()=>rows.filter(r=>!r.hidden);
  const checks=()=>visible().map(r=>r.querySelector('input')).filter(c=>c&&!c.disabled);
  let campaign, recipients=[], pending=[], started=false, sending=false;
  function sync(){
    const eligible=checks(), n=eligible.filter(c=>c.checked).length;
    selectAll.disabled=!eligible.length;selectAll.checked=!!eligible.length&&n===eligible.length;
    selectAll.indeterminate=n>0&&n<eligible.length;
    count.textContent=n+' selected · '+visible().length+' shown';
    open.disabled=!n;
  }
  filter.addEventListener('change',()=>{
    for(const row of rows){row.hidden=filter.value!=='all'&&row.dataset.reunionStatus!==filter.value; if(row.hidden)row.querySelector('input').checked=false;}
    sync();
  });
  selectAll.addEventListener('change',()=>{for(const check of checks())check.checked=selectAll.checked;sync();});
  for(const row of rows)row.querySelector('input').addEventListener('change',sync);
  function updatePreview(){
    const name=recipients[0]?.name||'Classmate';
    preview.textContent=message.value.replaceAll('{{firstName}}',()=>name.trim().split(/\s+/)[0]).replaceAll('{{name}}',()=>name);
    send.disabled=sending||!subject.value.trim()||!message.value.trim()||(!message.value.includes('{{firstName}}')&&!message.value.includes('{{name}}'));
  }
  open.addEventListener('click',()=>{
    recipients=checks().filter(c=>c.checked).map(c=>({id:c.value,name:c.dataset.name,check:c}));
    pending=[...recipients];campaign=crypto.randomUUID();started=false;
    subject.value=subject.defaultValue;message.value=message.defaultValue;
    subject.disabled=false;message.disabled=false;list.replaceChildren();
    status.textContent='To: '+recipients.map(r=>r.name).join(', ');
    send.textContent='Send '+recipients.length+' individual reminders';
    close.textContent='Cancel';updatePreview();dialog.showModal();
  });
  subject.addEventListener('input',updatePreview);message.addEventListener('input',updatePreview);
  close.addEventListener('click',()=>{if(!sending&&(!started||!pending.length||confirm('Some emails remain unconfirmed. Close and discard this retry session?')))dialog.close();});
  dialog.addEventListener('cancel',e=>{if(sending||(started&&pending.length&&!confirm('Some emails remain unconfirmed. Close and discard this retry session?')))e.preventDefault();});
  window.addEventListener('beforeunload',e=>{if(sending){e.preventDefault();e.returnValue='';}});
  send.addEventListener('click',async()=>{
    if(sending||!pending.length)return;
    if(!started&&!confirm('Send '+pending.length+' individual emails to the selected attendees?'))return;
    started=true;sending=true;send.disabled=true;close.disabled=true;subject.disabled=true;message.disabled=true;
    const failed=[];
    for(const [i,recipient] of pending.entries()){
      status.textContent='Sending '+(i+1)+' of '+pending.length+' — '+recipient.name;
      let result;
      try{
        const res=await fetch('/admin/reunion-reminder',{method:'POST',body:new URLSearchParams({member:recipient.id,campaign,subject:subject.value,message:message.value})});
        result=await res.json();
        if(!res.ok&&!result.status)throw Error();
      }catch{result={status:'failed',message:'Could not confirm send. Retry safely.'};}
      const item=document.createElement('li');item.textContent=recipient.name+': '+result.message;list.append(item);
      if(result.status==='sent'||result.status==='skipped'){recipient.check.checked=false;recipient.check.disabled=true;}
      else failed.push(recipient);
      if(i<pending.length-1)await new Promise(resolve=>setTimeout(resolve,650));
    }
    pending=failed;sending=false;close.disabled=false;close.textContent='Close';sync();
    status.textContent=failed.length?'Finished with '+failed.length+' unconfirmed or failed. Retry only these recipients.':'Finished. Review the individual results below.';
    send.textContent='Retry '+failed.length+' failed / unconfirmed';send.disabled=!failed.length;
  });
  sync();
})();`;
