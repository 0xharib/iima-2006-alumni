// "Who did I hang with?" (Your galaxy): who appears in photos with whom.
// Design: docs/superpowers/specs/2026-12-10-who-did-i-hang-with-design.md
//
// Scores. Each photo with n tagged batchmates adds 1/(n-1) to every pair in it ("raw", symmetric), so a selfie
// counts far more than a class photo. A member's view of the batch is a softmax over raw scores ("share of your
// crowd", one-directional), with one temperature for the whole batch.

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
