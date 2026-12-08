export const searchKey=value=>String(value??'').normalize('NFD').replace(/\p{Mark}/gu,'').toLowerCase().trim();
export const searchMatches=(haystack,query)=>searchKey(query).split(/\s+/).every(term=>searchKey(haystack).includes(term));
export const organizerSearchJS=`(() => {
  const searchKey=${searchKey.toString()};
  const matches=${searchMatches.toString()};
  for (const picker of document.querySelectorAll('[data-tn-pick]')) {
    const search=picker.querySelector('input[type=search]');
    const status=picker.querySelector('[data-tn-pick-status]');
    const selected=picker.querySelector('[data-tn-selected]');
    const rows=[...picker.querySelectorAll('[data-tn-result]')];
    const form=picker.closest('form'),save=form.querySelector('button[type=submit]');
    const household=form.querySelector('[data-tn-household]');
    const householdRows=household?[...household.querySelectorAll('[data-family-slot]')]:[];
    const hint=household?.querySelector('[data-tn-household-hint]');
    let lastActive;
    function showHousehold(active) {
      if(!household||lastActive===active)return;
      lastActive=active;
      const roster=active?JSON.parse(active.dataset.tnFamily||'{}'):{};
      const people=roster.people||{};
      if(hint)hint.hidden=!!active;
      for(const line of householdRows){
        const slot=line.dataset.familySlot;
        const allowed=!!active&&(slot==='self'||(slot==='spouse'?!!roster.spouse:Number(slot.slice(3))<roster.kids));
        const checkbox=line.querySelector('input[type=checkbox]'),idea=line.querySelector('input:not([type=checkbox])');
        line.hidden=!allowed; checkbox.disabled=!allowed;
        checkbox.checked=allowed&&Object.prototype.hasOwnProperty.call(people,slot);
        idea.disabled=!checkbox.checked; idea.value=checkbox.checked?people[slot]||'':'';
      }
    }
    picker.classList.add('tn-search-ready');
    function render() {
      const q=search.value.trim(), found=q?rows.filter(row=>matches(row.dataset.tnResult,q)):[];
      const shown=new Set(found.slice(0,10));
      for(const row of rows)row.hidden=!shown.has(row);
      const active=rows.find(row=>row.querySelector('input').checked);
      showHousehold(active);
      if(save)save.disabled=!active||(!!household&&!householdRows.some(line=>!line.hidden&&line.querySelector('input[type=checkbox]').checked));
      selected.textContent=active?'Selected: '+active.dataset.tnLabel:'';
      selected.hidden=!active;
      status.textContent=!q?'Start typing a name or nickname.':!found.length?'No matches. Try another name.':found.length>10?'Showing the first 10 matches. Keep typing to narrow the list.':found.length===1?'1 match.':' '+found.length+' matches.';
    }
    search.addEventListener('input',()=>{
      for(const row of rows)row.querySelector('input').checked=false;
      render();
    });
    search.addEventListener('keydown',e=>{
      if(e.key!=='Enter'&&e.key!=='ArrowDown')return;
      e.preventDefault();
      rows.find(row=>!row.hidden)?.querySelector('input').focus();
    });
    picker.addEventListener('change',render);
    household?.addEventListener('change',e=>{
      if(e.target.type==='checkbox')e.target.closest('[data-family-slot]').querySelector('input:not([type=checkbox])').disabled=!e.target.checked;
      render();
    });
    render();
  }
})();`;
