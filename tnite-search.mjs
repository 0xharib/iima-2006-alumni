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
    const save=picker.closest('form').querySelector('button[type=submit]');
    picker.classList.add('tn-search-ready');
    function render() {
      const q=search.value.trim(), found=q?rows.filter(row=>matches(row.dataset.tnResult,q)):[];
      const shown=new Set(found.slice(0,10));
      for(const row of rows)row.hidden=!shown.has(row);
      const active=rows.find(row=>row.querySelector('input').checked);
      if(save)save.disabled=!active;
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
    render();
  }
})();`;
