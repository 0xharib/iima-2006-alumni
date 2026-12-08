import {escape as e} from './views.mjs';

const sections=new Set(['A','B','C','D']);
const groupLabels={
  alumni:['Alumni','alum','alumni'],
  spouses:['Spouses','spouse','spouses'],
  kids:['Kids','kid','kids'],
  outside:['Outside supporters','supporter','supporters']
};
const attendance=['alumni','spouses','kids'];
const groups={attendance,volunteers:[...attendance,'outside'],alumni:['alumni'],
  spouses:['spouses'],kids:['kids'],outside:['outside']};
const countOf=value=>{
  const number=Number(value);
  return Number.isSafeInteger(number)&&number>0?number:0;
};
const maxNames=6;

function nameList(names,limit){
  return [...new Set((Array.isArray(names)?names:[]).flatMap(name=>
    typeof name==='string'&&name.trim()&&!/\S+@\S+/.test(name)&&!/^\+?[\d(). -]{7,}$/.test(name.trim())
      ?[name.trim().slice(0,100)]:[]))]
    .sort((a,b)=>a.localeCompare(b)).slice(0,limit);
}

/**
 * Render one expandable leaderboard row. `summary` is trusted, server-rendered
 * inline row markup, not member input. `alumniNames` is an optional, prefiltered
 * list for just this section, containing only adult self-signups the current viewer is authorized to see.
 * No family, organizer notes or source records belong in this interface.
 */
export function boardPreview({board,section,counts={},alumniNames=[],summary=''}){
  if(!sections.has(section)||!Object.hasOwn(groups,board))return summary;
  const keys=groups[board], isOverview=keys.length>1;
  const allowNames=board==='volunteers'||board==='alumni';
  const total=keys.reduce((n,key)=>n+countOf(counts[key]),0);
  const allNames=allowNames?nameList(alumniNames,countOf(counts.alumni)):[];
  const names=allNames.slice(0,maxNames);
  const noun=total===1?'person':'people';
  const action=board==='attendance'?'RSVP’d yes':board==='outside'?'backing from outside':'taking part';
  const detail=total===0
    ? `<p>No one from this section is ${board==='attendance'?'confirmed yet':board==='outside'?'backing from outside yet':'signed up yet'}.</p>`
    : isOverview
      ? `<dl>${keys.map(key=>`<div><dt>${groupLabels[key][0]}</dt><dd>${countOf(counts[key])}</dd></div>`).join('')}</dl>`
      : `<p>${total} ${e(groupLabels[board][total===1?1:2])} ${action}.</p>`;
  return `<details class="tn-board-preview" data-tn-board-preview="${board}" data-section="${section}">
    <summary>${summary}<span class="tn-board-preview-chevron" aria-hidden="true"></span></summary>
    <div class="tn-board-preview-body">
      <p class="tn-board-preview-title">Section ${section} · ${total} ${noun} ${action}</p>
      ${detail}
      ${names.length?`<p>Alumni who signed themselves up</p><ul>${names.map(name=>`<li>${e(name)}</li>`).join('')}</ul>${allNames.length>names.length?`<p>+ ${allNames.length-names.length} more self-signups</p>`:''}`:''}
    </div></details>`;
}
