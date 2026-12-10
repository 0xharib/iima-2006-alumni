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

// Whose crowd a row belongs to: "your" in your own galaxy, "Arun's" in his.
function row(person, groups, {viewer, center, own, centerName, catchupAvailable, picked}) {
  const you = person.id === viewer, first = firstName(person.name), whose = own ? 'your' : e(firstName(centerName)) + "'s";
  const home = own ? '/galaxy' : '/galaxy/' + center;
  const group = groups.get(person.group);
  const catchup = you || person.memorial || !catchupAvailable ? ''
    : picked.has(person.id) ? `<p class="meet-status">On your catch-up list</p>`
    : `<form method="post" action="/meet" class="meet-form galaxy-meet">${hidden('action', 'add')}${hidden('target', person.id)}${hidden('next', home + '#m' + person.id)}<button type="submit">Catch up at the reunion</button></form>`;
  const photos = own || you ? '/galaxy/with/' + (you ? center : person.id) : '/galaxy/' + center + '/with/' + person.id;
  const photosLabel2 = own || you ? 'Your photos together' : `Photos of ${e(firstName(centerName))} and ${e(first)}`;
  const low = !you && (person.rank > 40 || person.photos < 2)
    ? `<a class="galaxy-more" href="/compose?next=${encodeURIComponent(home + '#m' + person.id)}">Have photos ${own ? 'with' : 'of ' + e(firstName(centerName)) + ' and'} ${e(first)}? Upload them</a>` : '';
  return `<li id="m${person.id}" class="galaxy-person ring-${person.ring}${you ? ' is-you' : ''}">${face(person)}<div class="galaxy-person-text">
    <p class="galaxy-name">${you ? 'You' : `<a href="/people/${person.id}">${e(person.name)}</a>`}${person.memorial ? ' ' + memorialMark : ''}</p>
    <p class="galaxy-share">${shareLabel(person.share)} of ${whose} crowd · ${photosLabel(person.photos)}</p>
    ${group ? `<p class="galaxy-group">${e(group)}</p>` : ''}
    <p class="galaxy-open-row">${you ? `<a class="galaxy-open" href="/galaxy">Back to your galaxy</a>` : `<a class="galaxy-open" href="/galaxy/${person.id}" data-galaxy-open="${person.id}">Who did ${e(first)} hang with?</a>`}</p>
    <details class="galaxy-photos" data-shared="${photos}"><summary>${photosLabel2}</summary><p><a href="${photos}">See the photos</a></p></details>
    ${catchup}${low}</div></li>`;
}

// slice: viewerSlice(); batch: batchSlice(); viewer: the signed-in member; centerName: whose galaxy this is.
export function galaxyPage({slice, batch, viewer, centerName = '', uploaded = false, now = Date.now(), catchupAvailable = false, picked = new Set()}) {
  const own = slice.center === viewer, first = e(firstName(centerName));
  const groups = new Map((batch.groups || []).map(g => [g.id, g.name]));
  const others = slice.people.filter(p => p.id !== slice.center);
  const never = slice.neverCount > 0
    ? `<p class="galaxy-never">${slice.neverCount} batchmate${slice.neverCount === 1 ? '' : 's'} ${own ? "you've" : first + ' has'} never been caught in a frame with. Yet.</p>` : '';
  const ctx = {viewer, center: slice.center, own, centerName, catchupAvailable, picked};
  return `<section class="galaxy" data-galaxy data-center="${slice.center}">
  <header class="galaxy-head">
    ${own ? '' : `<p class="galaxy-back"><a href="/galaxy" data-galaxy-open="${viewer}">Back to your galaxy</a></p>`}
    <p class="sub">${own ? 'Twenty years of photos, and the same faces keep turning up next to yours.'
      : `Twenty years of photos, and these are the faces that kept turning up next to ${first}.`}</p>
    <p class="galaxy-updated">${updated(slice.computedAt, now)}</p></header>
  ${uploaded ? `<p class="galaxy-banner" role="status">Got them. Give us till about ${nextUpdateLabel(now)} to spot everyone in there.</p>` : ''}
  ${slice.thin ? `<p class="galaxy-thin">The photos haven't caught up with ${own ? 'you' : first} yet.</p>` : ''}
  <figure class="galaxy-stage"></figure>
  <div class="galaxy-actions"><button type="button" class="galaxy-zoom" data-galaxy-zoom hidden>Zoom out to the whole batch</button>${UPLOAD}</div>
  ${never}
  ${others.length ? `<h2 class="galaxy-list-title">The usual suspects</h2><ol class="galaxy-list">${others.map(p => row(p, groups, ctx)).join('')}</ol>` : ''}
  <script type="application/json" id="galaxy-data">${embedJSON({slice, batch, viewer})}</script>
  <script src="/galaxy.js" defer></script>
</section>`;
}

export const galaxyMissingPage = () => `<section class="galaxy">
  <p class="galaxy-thin">Still joining the dots. Check back in a bit.</p><div class="galaxy-actions">${UPLOAD}</div></section>`;

// Photos of `a` and `b` together. The back link returns to a's galaxy (yours when a is you).
export function sharedPhotosPage(a, b, photos, viewer) {
  const own = a.id === viewer, name = e(b.name);
  const back = own ? `<a href="/galaxy#m${b.id}">Back to your galaxy</a>` : `<a href="/galaxy/${a.id}#m${b.id}">Back to ${e(firstName(a.name))}'s galaxy</a>`;
  const who = own ? 'you and ' + name : e(a.name) + ' and ' + name;
  return `<section class="galaxy-shared"><p>${back}</p>
  ${photos.length ? `<p class="sub">${photos.length} photo${photos.length === 1 ? '' : 's'} of ${who}.</p>
  <div class="galaxy-shared-grid">${photos.map((p, i) => `<a href="/media/${e(p.media)}" data-memory-href="/posts/${e(p.post)}"><img src="/media/${e(p.media)}?w=480" alt="Photo ${i + 1} of ${who}${p.album_title ? ', ' + e(p.album_title) : ''}" loading="lazy" decoding="async"></a>`).join('')}</div>`
  : `<p class="galaxy-thin">No photos of ${who} together yet.</p>`}
  <p><a class="galaxy-more" href="/compose?next=${encodeURIComponent((own ? '/galaxy' : '/galaxy/' + a.id) + '#m' + b.id)}">Have photos of ${who}? Upload them</a></p></section>`;
}

// Home: "Your inner circle: Arun, Neha and Vikram." with their faces. Nothing for a thin galaxy.
export function galaxyHomeCard(slice) {
  if (!slice || slice.thin) return '';
  const top = slice.people.filter(p => p.id !== slice.center).slice(0, 3);
  const names = top.map(p => e(firstName(p.name)));
  const list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names.at(-1) : names[0];
  return `<section class="galaxy-home" aria-label="${GALAXY_TITLE}"><div class="galaxy-home-faces">${top.map(p => face(p)).join('')}</div>
    <div><p class="class-label">${GALAXY_TITLE}</p><p class="galaxy-home-line">Your inner circle: ${list}.</p>
    <a class="cta" href="/galaxy">See your galaxy</a></div></section>`;
}

// Your own profile: the five you hung out with most, each linking to their row in your galaxy.
export function galaxyProfileStrip(slice) {
  if (!slice || slice.thin) return '';
  const top = slice.people.filter(p => p.id !== slice.center).slice(0, 5);
  return `<section class="profile-section galaxy-strip"><h2>Hung out most with</h2><ul>${top.map(p =>
    `<li><a href="/galaxy#m${p.id}">${face(p)}<span>${e(firstName(p.name))}</span><small>${shareLabel(p.share)}</small></a></li>`).join('')}</ul>
    <p><a href="/galaxy">See your galaxy</a></p></section>`;
}

// The galaxy section of /admin/faces.
export function galaxyAdmin({mode, snapshot, hubs = [], result = ''}) {
  const when = snapshot ? new Intl.DateTimeFormat('en-IN', {dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata'}).format(new Date(snapshot.computed_at)) : '';
  const results = {written: 'Galaxy recomputed.', unchanged: 'Nothing had changed.', recent: 'Recomputed in the last 4 minutes; try again shortly.',
    failed: 'Recompute failed; see the Worker logs.', off: 'GALAXY is off.'};
  return `<section class="galaxy-admin"><h2>Who did I hang with?</h2>
  ${results[result] ? `<p role="status">${results[result]}</p>` : ''}
  <p>GALAXY=${e(mode)} · ${mode === 'off' ? 'hidden from everyone' : mode === 'admin' ? 'visible to admins only' : 'visible to everyone'}</p>
  ${snapshot ? `<p>Computed ${e(when)} IST · ${snapshot.people.length} people · ${snapshot.pairs.length} pairs · ${(snapshot.groups || []).length} groups · temperature ${snapshot.temperature.toFixed(3)} · ranking input ${e(snapshot.input)}</p>
  <p>Download the table: <a href="/admin/galaxy.csv?kind=photos">photos together</a> · <a href="/admin/galaxy.csv?kind=raw">raw closeness</a> · <a href="/admin/galaxy.csv?kind=share">share of crowd</a></p>
  <h3>In the most top-5 lists</h3><p>If one or two people top almost everyone's list only because they are in most photos, the ranking can be switched to favour who people are with in particular.</p>
  <ol>${hubs.map(h => `<li>${e(h.name)}: ${h.inTop5Of}</li>`).join('')}</ol>` : '<p>No galaxy computed yet.</p>'}
  <form method="post" action="/admin/faces">${hidden('action', 'galaxy-refresh')}<button type="submit">Recompute galaxy now</button></form></section>`;
}
