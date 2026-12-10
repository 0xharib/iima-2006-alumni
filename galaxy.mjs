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

function neighbours(pairs) {
  const out = new Map();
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
const MEMBERSHIP = `WITH ${SHOWN},
  single AS (SELECT post,min(media) AS media FROM shown GROUP BY post HAVING count(*)=1),
  about AS (
    SELECT p.id AS post,p.subject AS member FROM posts p
      WHERE p.subject IS NOT NULL AND NOT EXISTS(SELECT 1 FROM muted_subjects ms WHERE ms.post=p.id)
    UNION SELECT ma.post,CAST(ma.target AS INTEGER) FROM memory_about ma
      WHERE ma.kind='person' AND NOT EXISTS(SELECT 1 FROM muted_subjects ms WHERE ms.post=ma.post)
    UNION SELECT t.post,t.member FROM tags t WHERE t.status='accepted'),
  memory AS (SELECT s.media,a.member FROM single s JOIN about a ON a.post=s.post
    WHERE NOT EXISTS(SELECT 1 FROM face_matches fm WHERE fm.media=s.media AND fm.member=a.member AND fm.state='removed')),
  tagged AS (SELECT pt.media,CAST(pt.target AS INTEGER) AS member FROM active_photo_tags pt JOIN posts p ON p.id=pt.post
    WHERE pt.kind='person' AND ${VISIBLE})
  SELECT x.media,x.member FROM (SELECT media,member FROM tagged UNION SELECT media,member FROM memory) x
  WHERE x.member IN (${PEOPLE}) ORDER BY x.media,x.member`;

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
