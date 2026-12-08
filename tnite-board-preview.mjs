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
const maxFaces=5;
function peopleList(people,limit){
  const unique=new Map();
  for(const person of Array.isArray(people)?people:[]){
    const id=Number(person?.id),name=typeof person?.name==='string'?person.name.trim():'';
    if(!Number.isSafeInteger(id)||id<1||!name||/\S+@\S+/.test(name)||/^\+?[\d(). -]{7,}$/.test(name)||unique.has(id))continue;
    const portrait=typeof person.portrait==='string'&&/^[a-z0-9_-]+(?:\/[a-z0-9_-]+)+$/i.test(person.portrait)?person.portrait:null;
    unique.set(id,{id,name:name.slice(0,100),portrait});
  }
  return [...unique.values()].sort((a,b)=>a.name.localeCompare(b.name)).slice(0,limit);
}
function face(person){
  if(person.portrait)return `<img src="/media/${person.portrait}?w=96" alt="" width="34" height="34" loading="lazy" decoding="async">`;
  const initials=person.name.split(/\s+/).slice(0,2).map(word=>[...word][0]).join('').toUpperCase();
  return `<span class="initials" aria-hidden="true">${e(initials)}</span>`;
}
/**
 * Render one expandable leaderboard row. `summary` is trusted, server-rendered
 * inline row markup, not member input. `alumni` is an optional, prefiltered
 * roster of adult participants the viewer is authorized to see for this section.
 * No family, organizer notes or source records belong in this interface.
 */
export function boardPreview({board,section,counts={},alumni=[],summary=''}){
  if(!sections.has(section)||!Object.hasOwn(groups,board))return summary;
  const keys=groups[board], isOverview=keys.length>1;
  const allowNames=board==='volunteers'||board==='alumni';
  const total=keys.reduce((n,key)=>n+countOf(counts[key]),0);
  const people=allowNames?peopleList(alumni,countOf(counts.alumni)):[];
  const faces=people.slice(0,maxFaces),more=people.length-faces.length;
  const strip=people.length?`<span class="tn-board-people-strip"><span class="meet-faces" aria-hidden="true">
    ${faces.map(person=>`<span class="meet-face">${face(person)}</span>`).join('')}
    ${more?`<span class="meet-face tn-board-more-faces">+${more}</span>`:''}</span>
    <span class="tn-board-list-action">View ${people.length} ${people.length===1?'alum':'alumni'}</span></span>`:'';
  const noun=total===1?'person':'people';
  const action=board==='attendance'?'RSVP’d yes':board==='outside'?'backing from outside':'taking part';
  const detail=total===0
    ? `<p>No one from this section is ${board==='attendance'?'confirmed yet':board==='outside'?'backing from outside yet':'signed up yet'}.</p>`
    : isOverview
      ? `<dl>${keys.map(key=>`<div><dt>${groupLabels[key][0]}</dt><dd>${countOf(counts[key])}</dd></div>`).join('')}</dl>`
      : `<p>${total} ${e(groupLabels[board][total===1?1:2])} ${action}.</p>`;
  return `<details class="tn-board-preview" data-tn-board-preview="${board}" data-section="${section}">
    <summary>${summary}<span class="tn-board-preview-chevron" aria-hidden="true"></span>${strip}</summary>
    <div class="tn-board-preview-body">
      <p class="tn-board-preview-title">Section ${section} · ${total} ${noun} ${action}</p>
      ${detail}
      ${people.length?`<p class="tn-board-preview-title">Alumni taking part</p>
        <ul class="tn-board-profile-list">${people.map(person=>`<li><a href="/people/${person.id}"><span class="meet-face">${face(person)}</span><span>${e(person.name)}</span></a></li>`).join('')}</ul>`:''}
    </div></details>`;
}
