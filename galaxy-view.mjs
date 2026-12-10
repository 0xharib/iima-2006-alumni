// "Who did I hang with?" pages. Data comes from galaxy.mjs slices; /galaxy.js (galaxy-client.mjs) draws the SVG
// from the JSON block. The ranked list below the drawing is the whole page without JavaScript.
// Own small helpers (no views.mjs import): views.mjs imports this module for the Home card and profile strip.

const e = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const hidden = (name, value) => `<input type="hidden" name="${e(name)}" value="${e(value)}">`;
const firstName = name => String(name || '').trim().split(/\s+/)[0] || 'them';

export const GALAXY_TITLE = 'Who did I hang with?';
const UPLOAD = `<a class="cta galaxy-upload" href="/compose?next=%2Fgalaxy">Don't agree with this? Upload your photos!</a>`;

// JSON that is safe inside <script type="application/json">: no "<", ">" or "&" (so no "</script>"), and no
// line or paragraph separators.
export const embedJSON = value => JSON.stringify(value)
  .replace(/[<>&\u2028\u2029]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

const IST_MS = 330 * 60 * 1000, QUARTER_MS = 15 * 60 * 1000;
// When an upload made now shows up: the next quarter-hour face run, plus its 10-minute finish job, in IST.
export function nextUpdateLabel(now) {
  const ist = now + IST_MS;
  const at = new Date((Math.floor(ist / QUARTER_MS) + 1) * QUARTER_MS + 10 * 60 * 1000);
  return String(at.getUTCHours()).padStart(2, '0') + ':' + String(at.getUTCMinutes()).padStart(2, '0');
}

const updated = (computedAt, now) => {
  const minutes = Math.floor((now - computedAt) / 60000);
  if (minutes < 1) return 'Updated just now';
  if (minutes < 60) return `Updated ${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  const hours = Math.floor(minutes / 60);
  return `Updated ${hours} hour${hours === 1 ? '' : 's'} ago`;
};

export const shareLabel = share => { const p = Math.round(share * 100); return p < 1 ? '<1%' : p + '%'; };
const photosLabel = n => `${n} photo${n === 1 ? '' : 's'} together`;

const face = (person, width = 96) => person.portrait
  ? `<img class="galaxy-face" src="/media/${e(person.portrait)}?w=${width}" alt="" loading="lazy" decoding="async">`
  : `<span class="galaxy-face galaxy-initials" aria-hidden="true">${e(String(person.name || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join(''))}</span>`;

const memorialMark = `<a class="galaxy-memorial" href="/remembering-sachin">In memoriam</a>`;

function row(person, groups, {catchupAvailable, picked}) {
  const group = groups.get(person.group);
  const catchup = person.memorial || !catchupAvailable ? ''
    : picked.has(person.id) ? `<p class="meet-status">On your catch-up list</p>`
    : `<form method="post" action="/meet" class="meet-form galaxy-meet">${hidden('action', 'add')}${hidden('target', person.id)}${hidden('next', '/galaxy#m' + person.id)}<button type="submit">Catch up at the reunion</button></form>`;
  const low = person.rank > 40 || person.photos < 2
    ? `<a class="galaxy-more" href="/compose?next=%2Fgalaxy%23m${person.id}">Have photos with ${e(firstName(person.name))}? Upload them</a>` : '';
  return `<li id="m${person.id}" class="galaxy-person ring-${person.ring}">${face(person)}<div class="galaxy-person-text">
    <p class="galaxy-name"><a href="/people/${person.id}">${e(person.name)}</a>${person.memorial ? ' ' + memorialMark : ''}</p>
    <p class="galaxy-share">${shareLabel(person.share)} of your crowd · ${photosLabel(person.photos)}</p>
    ${group ? `<p class="galaxy-group">${e(group)}</p>` : ''}
    <details class="galaxy-photos" data-shared="/galaxy/with/${person.id}"><summary>Your photos together</summary><p><a href="/galaxy/with/${person.id}">See your photos with ${e(firstName(person.name))}</a></p></details>
    ${catchup}${low}</div></li>`;
}

// slice: viewerSlice(); batch: batchSlice(); picked: Set of ids already on the viewer's catch-up list.
export function galaxyPage({slice, batch, uploaded = false, now = Date.now(), catchupAvailable = false, picked = new Set()}) {
  const groups = new Map((batch.groups || []).map(g => [g.id, g.name]));
  const others = slice.people.filter(p => p.id !== slice.me);
  const never = slice.neverCount > 0
    ? `<p class="galaxy-never">${slice.neverCount} batchmate${slice.neverCount === 1 ? '' : 's'} you've never shared a frame with</p>` : '';
  return `<section class="galaxy" data-galaxy>
  <header class="galaxy-head"><h1>${GALAXY_TITLE}</h1>
    <p class="sub">Your galaxy, drawn from every batch photo you're tagged in. Big group photos count for less than a photo of just a few of you.</p>
    <p class="galaxy-updated">${updated(slice.computedAt, now)}</p></header>
  ${uploaded ? `<p class="galaxy-banner" role="status">Thanks. We look for faces every 15 minutes, so your galaxy will update by about ${nextUpdateLabel(now)}.</p>` : ''}
  ${slice.thin ? `<p class="galaxy-thin">The photos haven't caught up with you yet.</p>` : ''}
  <figure class="galaxy-stage" aria-hidden="true"></figure>
  <div class="galaxy-actions"><button type="button" class="galaxy-zoom" data-galaxy-zoom hidden>Zoom out to the whole batch</button>${UPLOAD}</div>
  ${never}
  ${others.length ? `<h2 class="galaxy-list-title">Your crowd, closest first</h2><ol class="galaxy-list">${others.map(p => row(p, groups, {catchupAvailable, picked})).join('')}</ol>` : ''}
  <script type="application/json" id="galaxy-data">${embedJSON({slice, batch})}</script>
  <script src="/galaxy.js" defer></script>
</section>`;
}

export const galaxyMissingPage = () => `<section class="galaxy"><header class="galaxy-head"><h1>${GALAXY_TITLE}</h1></header>
  <p class="galaxy-thin">Your galaxy is being drawn. Check back in 15 minutes.</p><div class="galaxy-actions">${UPLOAD}</div></section>`;

export function sharedPhotosPage(other, photos) {
  const name = e(other.name);
  return `<section class="galaxy-shared"><p><a href="/galaxy#m${other.id}">Back to your galaxy</a></p>
  <h1>You and ${name}</h1>
  ${photos.length ? `<p class="sub">${photos.length} photo${photos.length === 1 ? '' : 's'} together, newest first.</p>
  <div class="galaxy-shared-grid">${photos.map((p, i) => `<a href="/media/${e(p.media)}" data-memory-href="/posts/${e(p.post)}"><img src="/media/${e(p.media)}?w=480" alt="Photo ${i + 1} of you and ${name}${p.album_title ? ', ' + e(p.album_title) : ''}" loading="lazy" decoding="async"></a>`).join('')}</div>`
  : `<p class="galaxy-thin">No photos of you together yet.</p>`}
  <p><a class="galaxy-more" href="/compose?next=%2Fgalaxy%23m${other.id}">Have photos with ${e(firstName(other.name))}? Upload them</a></p></section>`;
}
