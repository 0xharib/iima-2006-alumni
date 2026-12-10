// "Who did I hang with?" (Your galaxy): who appears in photos with whom.
// Design: docs/superpowers/specs/2026-12-10-who-did-i-hang-with-design.md
//
// Scores. Each photo with n tagged batchmates adds 1/(n-1) to every pair in it ("raw", symmetric), so a selfie
// counts far more than a class photo. A member's view of the batch is a softmax over raw scores ("share of your
// crowd", one-directional), with one temperature for the whole batch.

import { isMemorial } from './memorial.mjs';

export const galaxyMode = env => ['off','admin','on'].includes(env?.GALAXY) ? env.GALAXY : 'off';

export const RINGS = [{name:'Inner circle', upTo:5}, {name:'Your gang', upTo:15}, {name:'Familiar faces', upTo:40}];

// membership: [{media, member}] (duplicates allowed); people: member ids, whose order sets the matrix index.
// Returns each person's photo count and [i, j, photos, raw] for every pair (i < j) sharing a photo.
export function scorePairs(membership, people) {
  const index = new Map(people.map((id, i) => [id, i]));
  const byMedia = new Map();
  for (const {media, member} of membership) {
    const i = index.get(Number(member));
    if (i === undefined) continue;
    let set = byMedia.get(media);
    if (!set) byMedia.set(media, set = new Set());
    set.add(i);
  }
  const photos = new Map(), acc = new Map();
  for (const set of byMedia.values()) {
    const list = [...set].sort((a, b) => a - b);
    for (const i of list) photos.set(people[i], (photos.get(people[i]) || 0) + 1);
    if (list.length < 2) continue;
    const w = 1 / (list.length - 1);
    for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
      const key = list[a] * 100000 + list[b];
      const cell = acc.get(key);
      if (cell) { cell[2] += 1; cell[3] += w; } else acc.set(key, [list[a], list[b], 1, w]);
    }
  }
  const pairs = [...acc.values()].sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  return {photos, pairs};
}

// Same pairs, with raw divided by the geometric mean of both people's total raw: who you are with in particular.
export function affinityPairs(pairs, n) {
  const total = new Float64Array(n);
  for (const [i, j, , raw] of pairs) { total[i] += raw; total[j] += raw; }
  return pairs.map(([i, j, photos, raw]) => [i, j, photos, raw / Math.sqrt(total[i] * total[j])]);
}

// Built once per pairs array (a snapshot's pairs live as long as the snapshot is cached), since every page view
// asks for several people's neighbours.
const neighbourCache = new WeakMap();
function neighbours(pairs) {
  let out = neighbourCache.get(pairs);
  if (out) return out;
  out = new Map();
  neighbourCache.set(pairs, out);
  const add = (a, b, photos, raw) => { let l = out.get(a); if (!l) out.set(a, l = []); l.push({j: b, photos, raw}); };
  for (const [i, j, photos, raw] of pairs) { add(i, j, photos, raw); add(j, i, photos, raw); }
  return out;
}

function softmax(list, T) {
  const sorted = [...list].sort((a, b) => b.raw - a.raw || a.j - b.j);
  if (!sorted.length) return [];
  const top = sorted[0].raw / T;
  const ex = sorted.map(x => Math.exp(x.raw / T - top));
  const sum = ex.reduce((s, x) => s + x, 0);
  return sorted.map((x, k) => ({...x, share: ex[k] / sum}));
}

// The member at `index`'s batchmates with a shared photo, closest first, with their share of the member's crowd.
export function sharesFor(pairs, index, T) {
  return softmax(neighbours(pairs).get(index) || [], T);
}

const topShare = (list, T, k = 5) => softmax(list, T).slice(0, k).reduce((s, x) => s + x.share, 0);

// One T for the batch: the median member (with at least 10 batchmates in their photos; failing that, anyone with
// one) has half their share in their top 5. Top-5 share falls as T rises, so bisect.
export function calibrateTemperature(pairs, n) {
  const lists = [...neighbours(pairs).values()];
  let sample = lists.filter(l => l.length >= 10);
  if (!sample.length) sample = lists;
  if (!sample.length) return 1;
  const median = T => { const v = sample.map(l => topShare(l, T)).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
  let lo = 0.05, hi = 50;
  if (median(hi) >= 0.5) return hi;
  if (median(lo) <= 0.5) return lo;
  for (let step = 0; step < 40; step++) {
    const mid = (lo + hi) / 2;
    if (median(mid) > 0.5) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

// ---- Who is in which photo -------------------------------------------------------------------------------------
// Must match photosOfYou() in faces.mjs exactly (test/galaxy-membership.test.mjs checks this for every member):
// photo tags on visible posts, plus a memory-level tag on a memory with exactly one photo, minus "Not me".
// Kept self-contained: faces.mjs imports this module.


const VISIBLE = 'p.hidden=0 AND (p.topic IS NULL OR EXISTS(SELECT 1 FROM topics t WHERE t.id=p.topic AND t.hidden=0))';
const PEOPLE = `SELECT r.id FROM roster r WHERE NOT EXISTS(SELECT 1 FROM members m WHERE m.id=r.id AND m.suspended=1)`;
const SHOWN = `shown AS (
    SELECT p.id AS post,'post/'||a.id AS media FROM posts p JOIN active_uploads a ON a.post=p.id WHERE ${VISIBLE}
    UNION ALL
    SELECT p.id,'legacy/'||p.id||'/'||ROW_NUMBER() OVER(PARTITION BY p.id ORDER BY ph.object_key)
      FROM posts p JOIN photos ph ON ph.submission=p.origin WHERE ${VISIBLE})`;
const MEMBER_CTES = `${SHOWN},
  single AS (SELECT post,min(media) AS media FROM shown GROUP BY post HAVING count(*)=1),
  about AS (
    SELECT p.id AS post,p.subject AS member FROM posts p
      WHERE p.subject IS NOT NULL AND NOT EXISTS(SELECT 1 FROM muted_subjects ms WHERE ms.post=p.id)
    UNION SELECT ma.post,CAST(ma.target AS INTEGER) FROM memory_about ma
      WHERE ma.kind='person' AND NOT EXISTS(SELECT 1 FROM muted_subjects ms WHERE ms.post=ma.post)
    UNION SELECT t.post,t.member FROM tags t WHERE t.status='accepted'),
  memory AS (SELECT s.media,a.member,s.post FROM single s JOIN about a ON a.post=s.post
    WHERE NOT EXISTS(SELECT 1 FROM face_matches fm WHERE fm.media=s.media AND fm.member=a.member AND fm.state='removed')),
  tagged AS (SELECT pt.media,CAST(pt.target AS INTEGER) AS member,pt.post FROM active_photo_tags pt JOIN posts p ON p.id=pt.post
    WHERE pt.kind='person' AND ${VISIBLE}),
  inphoto AS (SELECT DISTINCT x.media,x.member,x.post FROM (SELECT media,member,post FROM tagged UNION SELECT media,member,post FROM memory) x
    WHERE x.member IN (${PEOPLE}))`;
const MEMBERSHIP = `WITH ${MEMBER_CTES} SELECT DISTINCT media,member FROM inphoto ORDER BY media,member`;

const all = async (db, query, ...args) => (await db.prepare(query).bind(...args).all()).results;

export async function photoMembership(db) {
  return (await all(db, MEMBERSHIP)).map(r => ({media: r.media, member: Number(r.member)}));
}

export async function galaxyPeople(db) {
  return (await all(db, `SELECT r.id,r.name,r.nickname,r.dorm FROM roster r WHERE r.id IN (${PEOPLE}) ORDER BY r.id`))
    .map(r => ({id: Number(r.id), name: r.name, nickname: r.nickname, dorm: r.dorm, memorial: isMemorial(r.name)}));
}

export async function albumTitles(db) {
  return new Map((await all(db, `WITH ${SHOWN} SELECT s.media,a.title FROM shown s JOIN memory_albums a ON a.post=s.post`))
    .map(r => [r.media, r.title]));
}

// ---- The batch galaxy: layout and groups -----------------------------------------------------------------------

// A small deterministic hash, for offsets that must not change between runs.
const jitter = id => { let h = 2166136261; for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 1000) / 1000; };

// Force-directed layout in the unit square. Pull grows with raw closeness and everyone repels everyone. Only people
// sharing a photo with someone take part; they fill a disc of radius CORE in the middle. People with no shared photo sit evenly
// on a rim (radius RIM) so they never squeeze the rest. Starting from `previous` (an earlier result) keeps the galaxy
// steady between runs; a newly connected person starts beside their closest batchmate.
const RIM = 0.46, CORE = 0.4;
export function layoutGalaxy(allIds, pairs, previous) {
  const out = {};
  if (!allIds.length) return out;
  const degree = new Map();
  for (const [i, j] of pairs) { degree.set(i, (degree.get(i) || 0) + 1); degree.set(j, (degree.get(j) || 0) + 1); }
  const loners = allIds.filter((_, i) => !degree.get(i)).sort((a, b) => a - b);
  loners.forEach((id, k) => {
    const a = -Math.PI / 2 + 2 * Math.PI * (k + 0.5) / loners.length;
    out[id] = [Math.round((0.5 + RIM * Math.cos(a)) * 1e4) / 1e4, Math.round((0.5 + RIM * Math.sin(a)) * 1e4) / 1e4];
  });
  const keep = allIds.map((_, i) => i).filter(i => degree.get(i));
  const n = keep.length;
  if (!n) return out;
  const local = new Map(keep.map((i, k) => [i, k])), ids = keep.map(i => allIds[i]);
  const links = pairs.map(([i, j, photos, raw]) => [local.get(i), local.get(j), photos, raw]);

  const x = new Float64Array(n), y = new Float64Array(n), placed = new Array(n).fill(false);
  const adj = Array.from({length: n}, () => []);
  let maxRaw = 0;
  for (const [i, j, , raw] of links) { adj[i].push([j, raw]); adj[j].push([i, raw]); maxRaw = Math.max(maxRaw, raw); }
  let known = 0;
  const old = new Array(n).fill(false);
  ids.forEach((id, i) => {
    const p = previous?.[id];
    // A position on the rim belonged to someone with no photos then: start them afresh beside their closest batchmate.
    if (p && Math.hypot(p[0] - 0.5, p[1] - 0.5) <= CORE + 1e-3) { x[i] = p[0]; y[i] = p[1]; placed[i] = old[i] = true; known++; }
  });
  for (let progress = true; progress;) {
    progress = false;
    for (let i = 0; i < n; i++) {
      if (placed[i]) continue;
      const best = adj[i].filter(([j]) => placed[j]).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
      if (!best) continue;
      const a = jitter(ids[i]) * 2 * Math.PI;
      x[i] = x[best[0]] + 0.03 * Math.cos(a); y[i] = y[best[0]] + 0.03 * Math.sin(a);
      placed[i] = progress = true;
    }
    if (!progress) {
      const i = placed.indexOf(false);
      if (i < 0) break;
      const a = 2 * Math.PI * i / n + jitter(ids[i]) * 0.1;
      x[i] = 0.5 + 0.3 * Math.cos(a); y[i] = 0.5 + 0.3 * Math.sin(a);
      placed[i] = progress = true;
    }
  }
  const pull = raw => 0.2 + 0.8 * Math.log1p(raw) / Math.log1p(maxRaw || 1);
  // Natural spacing. On later runs the map was fitted to the disc, so read the spacing back from it (a link at rest
  // has d^3 = k^3 / pull): otherwise a newcomer would be flung away from a map that is tighter than k expects.
  let k = 0.5 / Math.sqrt(n);
  if (known) {
    const est = links.filter(([i, j]) => old[i] && old[j]).map(([i, j, , raw]) => Math.hypot(x[i] - x[j], y[i] - y[j]) * Math.cbrt(pull(raw)))
      .filter(v => v > 0).sort((a, b) => a - b);
    if (est.length) k = est[Math.floor(est.length / 2)];
  }
  // Someone already on the map moves at most ~0.03 per run: the galaxy drifts, it never jumps. Newcomers (and
  // everyone on the first run) move freely.
  // With nobody new, everyone is already near rest: 50 steps with the same total movement cap do the job of 300.
  const steps = known === n ? 50 : 300;
  const settle = known ? 0.03 : 0.1, drift = 0.06 / steps;
  const dx = new Float64Array(n), dy = new Float64Array(n);
  for (let step = 0; step < steps; step++) {
    const cool = 1.02 - step / steps;
    dx.fill(0); dy.fill(0);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      let ex = x[i] - x[j], ey = y[i] - y[j], d = Math.hypot(ex, ey);
      if (d < 1e-4) { ex = jitter(ids[i] + '/' + ids[j]) - 0.5; ey = 0.5 - jitter(ids[j] + '/' + ids[i]); d = Math.hypot(ex, ey) || 1; }
      const f = k * k / d;
      dx[i] += ex / d * f; dy[i] += ey / d * f; dx[j] -= ex / d * f; dy[j] -= ey / d * f;
    }
    for (const [i, j, , raw] of links) {
      const ex = x[i] - x[j], ey = y[i] - y[j], d = Math.hypot(ex, ey) || 1e-4;
      const f = d * d / k * pull(raw);
      dx[i] -= ex / d * f; dy[i] -= ey / d * f; dx[j] += ex / d * f; dy[j] += ey / d * f;
    }
    for (let i = 0; i < n; i++) {
      dx[i] += (0.5 - x[i]) * k; dy[i] += (0.5 - y[i]) * k;
      const d = Math.hypot(dx[i], dy[i]);
      const temp = (old[i] ? drift : settle) * cool;
      if (d > 0) { const s = Math.min(d, temp) / d; x[i] += dx[i] * s; y[i] += dy[i] * s; }
    }
  }
  // First run: fit into a disc of radius CORE around the centre, inside the rim. Later runs: pull anyone outside the
  // disc back to its edge rather than rescaling, so nobody else moves.
  const median = v => { const a = Array.from(v).sort((p, q) => p - q); return a[Math.floor(a.length / 2)]; };
  const cx = median(x), cy = median(y);   // the crowd's middle, not the bounding box's: outliers cannot drag it
  // The scale comes from the 90th-percentile distance, so one weakly tied person far out cannot shrink everyone.
  const dists = Array.from({length: n}, (_, i) => Math.hypot(x[i] - cx, y[i] - cy)).sort((a, b) => a - b);
  const reach = dists[Math.min(n - 1, Math.floor(n * 0.9))];
  const fit = known === 0, scale = reach > 0 ? CORE / reach : 1;
  // Past a knee, distances are eased in rather than clamped, so a far-off friend circle arrives near the edge still
  // looking like a circle instead of being flattened into a row of overlapping bubbles.
  const KNEE = CORE * 0.7;
  const inside = (px, py) => { const r = Math.hypot(px - 0.5, py - 0.5); if (r <= KNEE) return [px, py];
    const s = (KNEE + (CORE - KNEE) * Math.tanh((r - KNEE) / (CORE - KNEE))) / r; return [0.5 + (px - 0.5) * s, 0.5 + (py - 0.5) * s]; };
  const fx = new Float64Array(n), fy = new Float64Array(n);
  for (let i = 0; i < n; i++) [fx[i], fy[i]] = fit ? inside(0.5 + (x[i] - cx) * scale, 0.5 + (y[i] - cy) * scale) : inside(x[i], y[i]);
  // Close friends pull hard enough to stack; nudge apart anyone closer than GAP so every bubble stays visible.
  const GAP = 0.024;
  for (let pass = 0; pass < 30; pass++) {
    let moved = false;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      let ddx = fx[j] - fx[i], ddy = fy[j] - fy[i], d = Math.hypot(ddx, ddy);
      if (d >= GAP) continue;
      if (d < 1e-9) { ddx = Math.cos(i + j); ddy = Math.sin(i + j); d = 1; } // exact overlap: a fixed, repeatable direction
      const push = (GAP - Math.max(d < 1 ? d : 0, 0)) / 2 + 1e-5;
      fx[i] -= ddx / d * push; fy[i] -= ddy / d * push; fx[j] += ddx / d * push; fy[j] += ddy / d * push; moved = true;
    }
    for (let i = 0; i < n; i++) { const r = Math.hypot(fx[i] - 0.5, fy[i] - 0.5); if (r > CORE) { fx[i] = 0.5 + (fx[i] - 0.5) * CORE / r; fy[i] = 0.5 + (fy[i] - 0.5) * CORE / r; } }
    if (!moved) break;
  }
  ids.forEach((id, i) => { out[id] = [Math.round(fx[i] * 1e4) / 1e4, Math.round(fy[i] * 1e4) / 1e4]; });
  return out;
}

// Each person's k strongest ties (a tie is kept when it is among either person's k strongest). Big group photos tie
// everyone to everyone a little; laying out or drawing only strong ties lets friend circles show as islands.
export function strongTies(pairs, n, k) {
  const near = Array.from({length: n}, () => []);
  pairs.forEach((p, idx) => { near[p[0]].push([p[1], p[3], idx]); near[p[1]].push([p[0], p[3], idx]); });
  const keep = new Set();
  for (const list of near) list.sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, k).forEach(([, , idx]) => keep.add(idx));
  return [...keep].sort((a, b) => a - b).map(idx => pairs[idx]);
}

// Groups by weighted label propagation (nodes in id order, ties to the smaller label), keeping groups of 3 or more.
// Only mutual strong ties are used (each is among the other's GROUP_TIES strongest): big group photos link everyone
// a little, and following those weak links would merge the whole batch into one group.
// A group holding more than half of an earlier group's members keeps that group's id and name.
const GROUP_TIES = 6;
export function findGroups(ids, pairs, previous, label) {
  const n = ids.length, all = Array.from({length: n}, () => []);
  for (const [i, j, , raw] of pairs) { all[i].push([j, raw]); all[j].push([i, raw]); }
  const top = all.map(list => new Set(list.sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, GROUP_TIES).map(([j]) => j)));
  const adj = Array.from({length: n}, () => []);
  for (const [i, j, , raw] of pairs) if (top[i].has(j) && top[j].has(i)) { adj[i].push([j, raw]); adj[j].push([i, raw]); }
  const lab = ids.map((_, i) => i);
  for (let round = 0, changed = true; changed && round < 30; round++) {
    changed = false;
    for (let i = 0; i < n; i++) {
      if (!adj[i].length) continue;
      const w = new Map();
      for (const [j, raw] of adj[i]) w.set(lab[j], (w.get(lab[j]) || 0) + raw);
      let best = lab[i], bestW = -1;
      for (const [l, v] of w) if (v > bestW + 1e-12 || (Math.abs(v - bestW) <= 1e-12 && l < best)) { best = l; bestW = v; }
      if (best !== lab[i]) { lab[i] = best; changed = true; }
    }
  }
  const byLabel = new Map();
  lab.forEach((l, i) => { if (!byLabel.has(l)) byLabel.set(l, []); byLabel.get(l).push(ids[i]); });
  const found = [...byLabel.values()].filter(m => m.length >= 3).map(m => m.sort((a, b) => a - b))
    .sort((a, b) => a[0] - b[0]);
  const used = new Set(), taken = new Set(), out = found.map(members => {
    const set = new Set(members);
    const old = (previous || []).find(g => !used.has(g.id) && g.members.filter(m => set.has(m)).length * 2 > g.members.length);
    if (!old) return {members};
    used.add(old.id); taken.add(old.name);
    return {id: old.id, name: old.name, members};
  });
  for (const g of out) {
    if (g.id) continue;
    let id = 'g' + g.members[0];
    while (used.has(id) || (previous || []).some(p => p.id === id)) id += '-';
    used.add(id); g.id = id;
    g.name = label(g.members, taken); taken.add(g.name);
  }
  return out.map(({id, name, members}) => ({id, name, members}));
}

// "The D-14 gang" when most of the group shares a dorm; else "The Placecom crew" after the album with the most
// photos shared by two or more of them (titles over 24 characters are skipped); else the most connected member's
// nickname (or first name): "Ravi's gang". A name in `taken` falls through to the next rule; if all are taken, the
// first gets a numeral ("The D-14 gang II").
export function groupLabel(members, people, albums, raw, taken = new Set()) {
  const options = [];
  const dorms = new Map();
  for (const m of members) { const d = String(people.get(m)?.dorm || '').trim(); if (d) dorms.set(d, (dorms.get(d) || 0) + 1); }
  const dorm = [...dorms].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
  if (dorm && dorm[1] * 2 > members.length) options.push(`The ${dorm[0]} gang`);
  const album = [...(albums || new Map())].filter(([t]) => String(t).trim() && String(t).trim().length <= 24)
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
  if (album) options.push(`The ${String(album[0]).trim()} crew`);
  const strength = m => members.reduce((s, o) => o === m ? s : s + raw(m, o), 0);
  const hub = [...members].sort((a, b) => strength(b) - strength(a) || a - b)[0];
  const p = people.get(hub) || {};
  const nick = String(p.nickname || '').trim() || String(p.name || '').trim().split(/\s+/)[0] || 'Someone';
  options.push(`${nick}'s gang`);
  const free = options.find(o => !taken.has(o));
  if (free) return free;
  for (const n of ['II','III','IV','V','VI','VII','VIII','IX','X']) if (!taken.has(options[0] + ' ' + n)) return options[0] + ' ' + n;
  for (let k = 11; ; k++) if (!taken.has(options[0] + ' ' + k)) return options[0] + ' ' + k;
}

// ---- The snapshot: one JSON object in R2 -----------------------------------------------------------------------
// Rebuilt after each face-tagging run (cron and finish job), written only when its inputs changed and the last
// save is at least MIN_GAP_MS old. No D1 writes. The pages read slices of it (see viewerSlice).

export const SNAPSHOT_KEY = 'galaxy/current.json';
export const SNAPSHOT_VERSION = 1;
export const MIN_GAP_MS = 4 * 60 * 1000;
const LAYOUT_VERSION = 3;
export const GALAXY_INPUT = 'raw';   // 'affinity' if the admin hub check shows one person in everyone's top 5

// The site's portrait choice for a roster member (same order as `portrait` in worker.mjs's route()).
const PORTRAIT = `coalesce(
    (SELECT 'portrait/'||r.id FROM profile_fields WHERE member=r.id AND field='portraitObject' AND trim(value)<>''),
    CASE WHEN trim(coalesce(s.portrait_key,''))<>'' THEN 'seed/'||r.id END,
    (SELECT 'profile-photo/'||r.id||'/now' FROM profile_fields WHERE member=r.id AND field='nowPhotoObject' AND trim(value)<>''),
    (SELECT 'yearbook/'||y.member||'/'||j.key FROM yearbook_public y,json_each(y.images) j
      JOIN photos ph ON ph.submission=json_extract(j.value,'$.submission') AND ph.object_key=json_extract(j.value,'$.key')
      WHERE y.member=r.id AND ph.slot='now' ORDER BY j.key LIMIT 1),
    (SELECT 'profile-photo/'||r.id||'/then' FROM profile_fields WHERE member=r.id AND field='thenPhotoObject' AND trim(value)<>''),
    (SELECT 'yearbook/'||y.member||'/'||j.key FROM yearbook_public y,json_each(y.images) j
      JOIN photos ph ON ph.submission=json_extract(j.value,'$.submission') AND ph.object_key=json_extract(j.value,'$.key')
      WHERE y.member=r.id AND ph.slot='then' ORDER BY j.key LIMIT 1)
  )`;

async function portraits(env) {
  const pilot = env.ACCESS_MODE !== 'batch';
  return new Map((await all(env.DB, `SELECT r.id,${PORTRAIT} AS portrait FROM roster r
    LEFT JOIN profile_seeds s ON s.roster_id=r.id AND (s.review_status='approved' OR (?=1 AND s.review_status='pending'))`, +pilot))
    .map(r => [Number(r.id), r.portrait || null]));
}

const sha256 = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))]
  .map(b => b.toString(16).padStart(2, '0')).join('');

// Parsed snapshots, per R2 bucket: page views reuse one for SNAPSHOT_TTL_MS instead of reading storage each time
// (and skip re-parsing while R2 still holds the same object). A refresh always reads storage (fresh: true).
const SNAPSHOT_TTL_MS = 60 * 1000;
const memos = new WeakMap();   // MEDIA binding -> {etag, data, at}

export async function loadSnapshot(env, {now = Date.now(), fresh = false} = {}) {
  const memo = memos.get(env.MEDIA);
  if (!fresh && memo && now - memo.at < SNAPSHOT_TTL_MS) return memo.data;
  const obj = await env.MEDIA.get(SNAPSHOT_KEY);
  if (!obj) { memos.delete(env.MEDIA); return null; }
  const etag = obj.etag || obj.httpEtag || null;
  if (etag && memo?.etag === etag) { memo.at = now; return memo.data; }
  let data;
  try { data = JSON.parse(await new Response(obj.body).text()); }
  catch { console.error('galaxy snapshot unreadable; treating it as missing'); return null; }   // the next refresh replaces it
  if (data?.version !== SNAPSHOT_VERSION) return null;
  memos.set(env.MEDIA, {etag, data, at: now});
  return data;
}

export async function refreshGalaxy(env, {force = false, now = Date.now()} = {}) {
  if (galaxyMode(env) === 'off') return 'off';
  try {
    const db = env.DB;
    const previous = await loadSnapshot(env, {fresh: true, now});
    if (!force && previous && now - previous.computed_at < MIN_GAP_MS) return 'recent';
    const [people, membership, faces] = await Promise.all([galaxyPeople(db), photoMembership(db), portraits(env)]);
    const fingerprint = await sha256([SNAPSHOT_VERSION, GALAXY_INPUT,
      ...people.map(p => [p.id, p.name, p.nickname, p.dorm, faces.get(p.id)].join('|')), '#',
      ...membership.map(m => m.media + '|' + m.member)].join('\n'));
    if (!force && previous?.fingerprint === fingerprint) return 'unchanged';

    const ids = people.map(p => p.id);
    const {photos, pairs} = scorePairs(membership, ids);
    const ranked = GALAXY_INPUT === 'affinity' ? affinityPairs(pairs, ids.length) : pairs;
    const temperature = calibrateTemperature(ranked, ids.length);
    // The batch map is laid out on each person's 5 strongest ties (see strongTies). Layout version 2: an older layout
    // (laid out on all pairs) is not reused.
    const layout = layoutGalaxy(ids, strongTies(pairs, ids.length, 5), previous?.layoutVersion === LAYOUT_VERSION ? previous.layout : null);

    // Album counts for naming groups: photos in an album with two or more of the group's members.
    const titles = await albumTitles(db);
    const inPhoto = new Map();
    for (const {media, member} of membership) { if (!inPhoto.has(media)) inPhoto.set(media, []); inPhoto.get(media).push(member); }
    const rawOf = new Map(pairs.map(([i, j, , raw]) => [ids[i] + ',' + ids[j], raw]));
    const raw = (a, b) => rawOf.get(Math.min(a, b) + ',' + Math.max(a, b)) || 0;
    const byId = new Map(people.map(p => [p.id, p]));
    const label = (members, taken) => {
      const set = new Set(members), albums = new Map();
      for (const [media, list] of inPhoto) {
        const title = titles.get(media);
        if (title && list.filter(m => set.has(m)).length >= 2) albums.set(title, (albums.get(title) || 0) + 1);
      }
      return groupLabel(members, byId, albums, raw, taken);
    };
    const groups = findGroups(ids, pairs, previous?.groups || null, label);

    const snapshot = {version: SNAPSHOT_VERSION, layoutVersion: LAYOUT_VERSION, computed_at: now, fingerprint, input: GALAXY_INPUT, temperature,
      people: people.map(p => ({...p, photos: photos.get(p.id) || 0, portrait: faces.get(p.id) || null})),
      pairs: pairs.map(([i, j, n, r]) => [i, j, n, Math.round(r * 1e6) / 1e6]), layout, groups};
    await env.MEDIA.put(SNAPSHOT_KEY, JSON.stringify(snapshot), {httpMetadata: {contentType: 'application/json'}});
    memos.set(env.MEDIA, {etag: null, data: snapshot, at: now});
    return 'written';
  } catch (error) {
    console.error('galaxy refresh', error?.message);
    return 'failed';
  }
}

// ---- Slices for the page: only what one viewer may see -----------------------------------------------------------

const rankedCache = new WeakMap();
const ranked = snapshot => {
  if (snapshot.input !== 'affinity') return snapshot.pairs;
  if (!rankedCache.has(snapshot)) rankedCache.set(snapshot, affinityPairs(snapshot.pairs, snapshot.people.length));
  return rankedCache.get(snapshot);
};

// Ring for a 1-based rank: 0 inner circle, 1 your gang, 2 familiar faces, 3 further out.
// Smallest distance between two star centres in a ring (unit square), so portraits never overlap.
const STAR_GAP = [0.085, 0.065, 0.05];
const ringOf = rank => { const k = RINGS.findIndex(r => rank <= r.upTo); return k < 0 ? 3 : k; };
const radiusOf = rank => {
  const ring = ringOf(rank), from = ring ? RINGS[ring - 1].upTo + 1 : 1;
  const span = ring < 3 ? RINGS[ring].upTo - from : 100;
  const [r0, dr] = [[0.15, 0.03], [0.25, 0.04], [0.35, 0.05], [0.45, 0.03]][ring];
  return r0 + dr * Math.min(1, span ? (rank - from) / span : 0);
};

// One person's galaxy (the viewer's own, or anyone they tapped). Everyone sharing a photo with `center`, closest
// first, placed around them (0.5, 0.5): distance by rank, angle by group, so a group reads as one arm.
export function viewerSlice(snapshot, center) {
  const people = snapshot.people, idx = people.findIndex(p => p.id === center);
  const shares = idx < 0 ? [] : sharesFor(ranked(snapshot), idx, snapshot.temperature);
  const groupOf = new Map();
  for (const g of snapshot.groups || []) for (const m of g.members) groupOf.set(m, g.id);
  const list = shares.map((s, k) => ({person: people[s.j], rank: k + 1, share: s.share, photos: s.photos}));

  // Sectors: one per group, ordered by the group's closest member; people in no group last.
  const sectors = new Map();
  for (const item of list) {
    const key = groupOf.get(item.person.id) ?? '';
    if (!sectors.has(key)) sectors.set(key, []);
    sectors.get(key).push(item);
  }
  const order = [...sectors.keys()].sort((a, b) => (a === '') - (b === '') || sectors.get(a)[0].rank - sectors.get(b)[0].rank);
  const gap = order.length > 1 ? 0.06 : 0, room = 2 * Math.PI - gap * order.length;
  const groups = [];
  let angle = -Math.PI / 2;
  const placed = new Map();
  for (const key of order) {
    const items = sectors.get(key), width = room * items.length / Math.max(1, list.length);
    items.forEach((item, k) => placed.set(item.person.id, angle + width * (k + 0.5) / items.length));
    const g = (snapshot.groups || []).find(x => x.id === key);
    if (g && items.length >= 3) groups.push({id: g.id, angle: Math.round((angle + width / 2) * 1e4) / 1e4, count: items.length});
    angle += width + gap;
  }

  // Within each ring, spread people apart along the circle (keeping their order) so no two stars overlap.
  for (let ring = 0; ring < 3; ring++) {
    const members = list.filter(i => ringOf(i.rank) === ring).map(i => ({id: i.person.id, a: placed.get(i.person.id)}))
      .sort((p, q) => p.a - q.a);
    const m = members.length;
    if (m < 2) continue;
    const r0 = [0.15, 0.25, 0.35][ring], sep = Math.min(2 * Math.PI / m, 2 * Math.asin(Math.min(1, STAR_GAP[ring] / (2 * r0))) + 0.01);
    for (let round = 0; round < 500; round++) {
      let moved = false;
      for (let k = 0; k < m; k++) {
        const p = members[k], q = members[(k + 1) % m];
        const gapNow = q.a - p.a + (k === m - 1 ? 2 * Math.PI : 0);
        if (gapNow < sep - 1e-9) { const push = (sep - gapNow) / 2 + 1e-6; p.a -= push; q.a += push; moved = true; }
      }
      if (!moved) break;
    }
    for (const p of members) placed.set(p.id, p.a);
  }

  // Lines: two people within the viewer's rings who are each in the other's top 5 by raw closeness.
  const near = new Set(list.filter(i => i.rank <= RINGS[2].upTo).map(i => people.indexOf(i.person)));
  const top5 = new Map();
  for (const i of near) top5.set(i, new Set(sharesFor(snapshot.pairs, i, 1).slice(0, 5).map(x => x.j)));
  const lines = [];
  for (const i of near) for (const j of top5.get(i)) if (i < j && near.has(j) && top5.get(j).has(i)) lines.push([people[i].id, people[j].id]);

  const round = v => Math.round(v * 1e4) / 1e4;
  const self = idx < 0 ? null : people[idx];
  return {
    center, computedAt: snapshot.computed_at, groups, lines,
    people: [
      ...(self ? [{id: self.id, name: self.name, portrait: self.portrait, memorial: self.memorial, ring: null, rank: null,
        share: null, photos: null, x: 0.5, y: 0.5, group: groupOf.get(self.id) ?? null}] : []),
      ...list.map(({person, rank, share, photos}) => {
        const a = placed.get(person.id), r = radiusOf(rank);
        return {id: person.id, name: person.name, portrait: rank <= RINGS[2].upTo ? person.portrait : null,
          memorial: person.memorial, ring: ringOf(rank), rank, share, photos,
          x: round(0.5 + r * Math.cos(a)), y: round(0.5 + r * Math.sin(a)), group: groupOf.get(person.id) ?? null};
      }),
    ],
    neverCount: people.length - (self ? 1 : 0) - list.length,
    thin: list.length < 3,
  };
}

// The whole batch, for the zoom-out: positions only, no scores and no group names. `mine` marks the centre's top 40.
export function batchSlice(snapshot, center) {
  const idx = snapshot.people.findIndex(p => p.id === center);
  const mine = new Set(idx < 0 ? [] : sharesFor(ranked(snapshot), idx, snapshot.temperature)
    .slice(0, RINGS[2].upTo).map(s => snapshot.people[s.j].id));
  return {
    layout: snapshot.layout,
    groups: (snapshot.groups || []).map(g => ({id: g.id, members: g.members})),   // names stay internal (Hari: labels felt wrong)
    people: snapshot.people.map(p => ({id: p.id, name: p.name, memorial: p.memorial, mine: mine.has(p.id)})),
  };
}

// Photos both people are in (same definition as the snapshot), newest memory first.
export async function sharedPhotos(db, a, b) {
  return all(db, `WITH ${MEMBER_CTES}
    SELECT m.media,m.post,a.title AS album_title FROM inphoto m JOIN posts p ON p.id=m.post
      LEFT JOIN memory_albums a ON a.post=m.post
    WHERE m.member IN (?,?) GROUP BY m.media,m.post HAVING count(DISTINCT m.member)=2
    ORDER BY p.created DESC,m.media DESC`, Number(a), Number(b));
}

// ---- Admin ------------------------------------------------------------------------------------------------------

// Who appears in the most people's top 5. If one or two people top nearly everyone's list only because they are in
// most photos, switch GALAXY_INPUT to 'affinity'.
export function hubCheck(snapshot) {
  const counts = new Map(), pairs = ranked(snapshot);
  snapshot.people.forEach((_, i) => sharesFor(pairs, i, snapshot.temperature).slice(0, 5)
    .forEach(s => counts.set(s.j, (counts.get(s.j) || 0) + 1)));
  return [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 10)
    .map(([j, n]) => ({id: snapshot.people[j].id, name: snapshot.people[j].name, inTop5Of: n}));
}

// The N×N table. photos and raw are symmetric; share reads row → column (each row adds up to 100).
const csvName = name => { let v = String(name ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
export function galaxyCsv(snapshot, kind) {
  const n = snapshot.people.length, m = Array.from({length: n}, () => new Array(n).fill(0));
  if (kind === 'share') {
    const pairs = ranked(snapshot);
    for (let i = 0; i < n; i++) for (const s of sharesFor(pairs, i, snapshot.temperature)) m[i][s.j] = (s.share * 100).toFixed(2);
  } else {
    for (const [i, j, photos, raw] of snapshot.pairs) m[i][j] = m[j][i] = kind === 'photos' ? photos : raw.toFixed(4);
  }
  const names = snapshot.people.map(p => csvName(p.name));
  return ',' + names.join(',') + '\n' + m.map((row, i) => names[i] + ',' + row.join(',')).join('\n') + '\n';
}

// One person's galaxy for the map: the ring layout (closest 5, next 10, next 25, then everyone else; see viewerSlice),
// scaled into map coordinates around (0, 0). Served lazily at /galaxy/<id>.json.
const SCALE = 2000;
export const WORLD = {scale: SCALE, rings: [[0.15, 0.18], [0.25, 0.29], [0.35, 0.40], [0.45, 0.48]].map(r => r.map(v => v * SCALE)),
  gap: STAR_GAP.map(v => v * SCALE)};
export function galaxySlice(snapshot, center) {
  const v = viewerSlice(snapshot, center);
  const at = c => Math.round((c - 0.5) * SCALE * 10) / 10;
  return {center, computedAt: snapshot.computed_at, thin: v.thin,
    stars: v.people.map(p => ({id: p.id, rank: p.rank ?? 0, ring: p.ring, share: p.share, photos: p.photos, x: at(p.x), y: at(p.y)}))};
}

// The whole batch as a network: the batch layout (laid out on strong ties, see refreshGalaxy) in map coordinates,
// each person's three strongest ties as lines, and bubble sizes by how connected each person is (0..1).
const batchCache = new WeakMap();
export function batchMap(snapshot) {
  if (batchCache.has(snapshot)) return batchCache.get(snapshot);
  const people = snapshot.people, total = new Float64Array(people.length);
  for (const [i, j, , raw] of snapshot.pairs) { total[i] += raw; total[j] += raw; }
  const top = Math.sqrt(Math.max(0, ...total)) || 1;
  const at = v => Math.round((v - 0.5) * SCALE * 10) / 10;
  const out = {
    positions: Object.fromEntries(people.map(p => { const q = snapshot.layout?.[p.id] || [0.5, 0.5]; return [p.id, [at(q[0]), at(q[1])]]; })),
    edges: strongTies(snapshot.pairs, people.length, 3).map(([i, j, , raw]) => [people[i].id, people[j].id, Math.round(raw * 1000) / 1000])
      .map(([x, y, w]) => x < y ? [x, y, w] : [y, x, w]),
    sizes: Object.fromEntries(people.map((p, i) => [p.id, Math.round(Math.sqrt(total[i]) / top * 1000) / 1000])),
  };
  batchCache.set(snapshot, out);
  return out;
}
