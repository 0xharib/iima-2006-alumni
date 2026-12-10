# Who did I hang with? (Your galaxy) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A batch-wide co-occurrence dataset (photos shared, raw closeness, softmax share) refreshed after each
15-minute face-tagging run, powering a personal "Who did I hang with?" galaxy page with an upload loop back to it.

**Architecture:** `galaxy.mjs` holds pure scoring/layout/grouping functions plus snapshot I/O (one JSON object in
R2 at `galaxy/current.json`). `faces.mjs` (`finishRun`) and `worker.mjs` (`scheduled`) call `refreshGalaxy(env)`
after their own work. `galaxy-view.mjs` renders HTML; `galaxy-client.mjs` exports the `/galaxy.js` script string that
draws the SVG from a JSON slice embedded in the page. The server computes all positions; the client only draws and
animates.

**Tech Stack:** Cloudflare Worker (ES modules), D1 (SQLite), R2, vanilla JS/SVG, `node --test` with `node:sqlite`
fixtures (`test/fixture.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-10-who-did-i-hang-with-design.md`

## Global Constraints

- Work in a clone of `0xharib/iima-2006-alumni` on branch `hb`, rebased on `arundevanathan/iima-2006-alumni` `main`
  (`fc1eacd` or newer). PR to Arun. No real faces, names or photos in git; fixtures are synthetic.
- CSP is `script-src 'self'`: no inline `<script>` that runs, no CDN. Page data goes in
  `<script type="application/json" id="galaxy-data">`, with `<` escaped as `\u003c`.
- Switch: `GALAXY` env var: `off` (default when unset or unknown), `admin`, `on`.
- Raw score per photo with n ≥ 2 tagged batchmates: `photos += 1`, `raw += 1/(n−1)` for every pair.
- Share: `share(A→B) = exp(raw_AB/T) / Σ_j exp(raw_Aj/T)` over j with ≥ 1 shared photo. T: batch-wide, bisection in
  [0.05, 50] so that the median member with ≥ 10 photo-batchmates has 50% of share in their top 5.
- Rings: Inner circle = ranks 1–5, Your gang = 6–15, Familiar faces = 16–40.
- Snapshot written only if the fingerprint changed and the last save is ≥ 4 minutes old (unless `force`). Current
  object only; no history. No D1 writes.
- "A photo of a person" = the `photosOfYou` definition in `faces.mjs` (photo tags + single-photo memory tags, minus
  `face_matches.state='removed'`, posts passing `POST_VISIBLE`, `active_*` views). Images only.
- People = whole roster minus suspended members (`members.suspended=1`). Sachin (`isMemorial(name)` from
  `memorial.mjs`) is included, with `memorial: true`, and never gets a catch-up button.
- **Changed by Hari during the build (see the spec's "Decided by Hari"):** anyone's galaxy opens at `/galaxy/<id>`
  (tap to explore, starting from your own); photos of any pair at `/galaxy/<a>/with/<b>`. The copy below was then
  rewritten to be warmer, with no explanation of the scoring; the code and tests hold the final wording.
- Original copy (superseded, see above): page title "Who did I hang with?"; button "Don't agree with this? Upload your photos!"; thin
  state "The photos haven't caught up with you yet."; post-upload "Thanks. We look for faces every 15 minutes, so
  your galaxy will update by about HH:MM." (IST, next quarter hour + 10 minutes); panel line
  "N% of your crowd · M photos together"; nav label "Who did I hang with?".

## Review Focus

1. **A name containing `</script>` or quotes** breaks out of the embedded JSON → must render as text (Task 5 test).
2. **No snapshot yet** (fresh deploy, before the first run) → page shows "Your galaxy is being drawn. Check back in
   15 minutes." with status 200, not an error (Task 5 test).
3. **Viewer not in the snapshot** (roster added after the last run) → treated as a thin galaxy, not a crash (Task 5).
4. **The same person tagged twice in one photo** (manual tag + memory tag + auto tag) → counted once for that
   photo, and n counts distinct people (Task 2 test).
5. **A refresh that throws** (bad data, R2 error) must not break the face run or its notifications (Task 4 test).

---

### Task 1: Scoring core (pure functions)

**Files:**
- Create: `galaxy.mjs`
- Test: `test/galaxy-score.test.mjs`

**Interfaces:**
- Produces:
  - `galaxyMode(env) -> 'off'|'admin'|'on'`
  - `scorePairs(membership: Array<{media:string, member:number}>, people: number[]) -> {photos: Map<number,number>, pairs: Array<[i:number, j:number, photos:number, raw:number]>}` (i < j are indexes into `people`; members not in `people` are ignored; duplicates per (media, member) count once; n = distinct people in `people` on that media)
  - `sharesFor(pairs, index: number, T: number) -> Array<{j:number, photos:number, raw:number, share:number}>` sorted by raw desc, then index asc; shares sum to 1 (empty array if none)
  - `calibrateTemperature(pairs, n: number) -> number`
  - `affinityPairs(pairs, n: number) -> pairs` (same shape, `raw` replaced by `raw / sqrt(total_i × total_j)`, where total = sum of a person's raw)
  - `RINGS = [{name:'Inner circle', upTo:5},{name:'Your gang', upTo:15},{name:'Familiar faces', upTo:40}]`

- [ ] **Step 1: Write the failing tests**

```js
test('galaxyMode defaults to off', () => {
  assert.equal(galaxyMode({}), 'off'); assert.equal(galaxyMode({GALAXY:'on'}), 'on');
  assert.equal(galaxyMode({GALAXY:'admin'}), 'admin'); assert.equal(galaxyMode({GALAXY:'yes'}), 'off');
});
test('pair photo adds 1, five-person photo adds 0.25', () => {
  const m = [{media:'a',member:1},{media:'a',member:2},
    ...[1,2,3,4,5].map(member=>({media:'b',member}))];
  const {pairs, photos} = scorePairs(m, [1,2,3,4,5]);
  const p12 = pairs.find(([i,j])=>i===0&&j===1);
  assert.deepEqual(p12.slice(2), [2, 1.25]);
  assert.equal(photos.get(1), 2);
});
test('duplicate tags on one photo count once and do not inflate n', () => {
  const m = [{media:'a',member:1},{media:'a',member:1},{media:'a',member:2}];
  assert.deepEqual(scorePairs(m,[1,2]).pairs, [[0,1,1,1]]);
});
test('people outside the list are ignored and do not change n', () => {
  const m = [{media:'a',member:1},{media:'a',member:2},{media:'a',member:99}];
  assert.deepEqual(scorePairs(m,[1,2]).pairs, [[0,1,1,1]]);
});
test('shares sum to 1, keep raw order, and are one-directional', () => {
  const pairs = [[0,1,5,3],[0,2,1,1],[1,2,9,6]];
  const a = sharesFor(pairs,0,1), b = sharesFor(pairs,1,1);
  assert.ok(Math.abs(a.reduce((s,x)=>s+x.share,0)-1) < 1e-9);
  assert.deepEqual(a.map(x=>x.j), [1,2]);
  assert.notEqual(a[0].share, b.find(x=>x.j===0).share);
  assert.deepEqual(sharesFor(pairs,3,1), []);
});
test('temperature puts the median top-5 share near 50% and stays in range', () => {
  const pairs = []; // 30 people, each with 20 neighbours on a decaying scale
  for (let i=0;i<30;i++) for (let k=1;k<=20;k++) { const j=(i+k)%30; if(i<j) pairs.push([i,j,1,6/k]); }
  const T = calibrateTemperature(pairs,30);
  assert.ok(T>=0.05 && T<=50);
  const tops = [...Array(30).keys()].map(i=>sharesFor(pairs,i,T).slice(0,5).reduce((s,x)=>s+x.share,0)).sort((x,y)=>x-y);
  assert.ok(Math.abs(tops[15]-0.5) < 0.02);
});
test('affinity divides by the geometric mean of totals', () => {
  assert.deepEqual(affinityPairs([[0,1,1,2],[0,2,1,2]],3).map(p=>+p[3].toFixed(4)), [0.7071,0.7071]);
});
test('temperature is finite with tiny data', () => {
  assert.ok(Number.isFinite(calibrateTemperature([],0)));
  assert.ok(Number.isFinite(calibrateTemperature([[0,1,1,1]],2)));
});
```

- [ ] **Step 2: Run** `node --test test/galaxy-score.test.mjs`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement the six exports in `galaxy.mjs`.** Compute softmax with max-subtraction for stability.
  `calibrateTemperature`: members with ≥ 10 neighbours; if none, use all members with ≥ 1; if still none, return 1.
  Bisection 40 steps on T in [0.05, 50]; top-5 share falls as T rises.
- [ ] **Step 4: Run** `node --test test/galaxy-score.test.mjs`. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "galaxy: pair scoring, softmax shares and temperature"`

### Task 2: Who is in which photo (SQL)

**Files:**
- Modify: `galaxy.mjs`
- Test: `test/galaxy-membership.test.mjs`

**Interfaces:**
- Consumes: nothing from Task 1.
- Produces:
  - `photoMembership(db) -> Promise<Array<{media:string, member:number}>>` sorted by media, member
  - `galaxyPeople(db) -> Promise<Array<{id:number, name:string, nickname:string|null, dorm:string|null, memorial:boolean}>>` roster minus suspended, ordered by id
  - `albumTitles(db) -> Promise<Map<string /*media*/, string>>` (from `memory_albums.title` via the media's post)

The SQL is self-contained in `galaxy.mjs` (it must not import `faces.mjs`, which will import `galaxy.mjs`).

- [ ] **Step 1: Write the failing tests.** Reuse the `world()` helper pattern from `test/photos-of-you.test.mjs`
  (copy it; add roster 3–6).

```js
test('membership matches Photos of you for every member', async () => {
  // Build: p1 (2 photos) with manual photo tags 2,3 on photo 1 and an auto tag 4 on photo 2;
  // p2 single photo, memory_about 5; p3 album of 2 with memory_about 6 (must NOT count);
  // p4 single photo, pending tag 3 (must NOT count); p5 auto tag 2 then face_matches removed for 2;
  // p6 hidden=1 with a tag on 3; p7 album photo listed in removed_album_photos with a tag on 4.
  const m = await photoMembership(w.env.DB);
  for (const id of [1,2,3,4,5,6]) {
    const mine = new Set(m.filter(x=>x.member===id).map(x=>x.media));
    const theirs = new Set((await photosOfYou(w.env.DB,id)).map(x=>x.media));
    assert.deepEqual([...mine].sort(), [...theirs].sort(), 'member '+id);
  }
});
test('a person tagged on the photo and on its memory appears once', async () => { /* one row for (media, member) */ });
test('suspended members are not people and not in membership', async () => {
  w.sqlite.exec("INSERT INTO members(id,role,invited,suspended) VALUES(5,'member',1,1)");
  assert.ok(!(await galaxyPeople(w.env.DB)).some(p=>p.id===5));
  assert.ok(!(await photoMembership(w.env.DB)).some(x=>x.member===5));
});
test('Sachin is a person with memorial true', async () => {
  w.sqlite.exec("INSERT INTO roster VALUES(7,'Sachin Kumar Suman','D7','SKS')");
  assert.equal((await galaxyPeople(w.env.DB)).find(p=>p.id===7).memorial, true);
});
```

- [ ] **Step 2: Run** `node --test test/galaxy-membership.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement.** Generalise `MINE`/`MEMORY_PHOTOS`/`photosOfYou` from `faces.mjs:620-648` to all members
  at once (no `?1`): photo tags from `active_photo_tags` (kind `person`, target cast to integer) on visible posts,
  UNION single-photo memories (memory_about person / subject, both unless `muted_subjects`; accepted `tags`), minus
  removed matches; restrict `post/` media to `active_uploads` with `type LIKE 'image/%'`; join to `galaxyPeople`
  ids. Use `UNION` (not `UNION ALL`) for distinct pairs.
- [ ] **Step 4: Run** the test. Expected: PASS. Then `node --test`: all pass.
- [ ] **Step 5: Commit** `git commit -m "galaxy: photo membership matching Photos of you"`

### Task 3: Batch layout and groups (pure)

**Files:**
- Modify: `galaxy.mjs`
- Test: `test/galaxy-layout.test.mjs`

**Interfaces:**
- Consumes: `pairs` from Task 1.
- Produces:
  - `layoutGalaxy(ids: number[], pairs, previous: Record<string,[number,number]>|null) -> Record<string,[number,number]>` (all coordinates within [0,1])
  - `findGroups(ids: number[], pairs, previous: Array<{id,name,members}>|null, label: (members:number[]) => string) -> Array<{id:string, name:string, members:number[]}>` (groups of ≥ 3; each id in at most one group)
  - `groupLabel(members: number[], people: Map<number,{dorm,nickname}>, memberAlbums: Map<number, Map<string,number>>, raw: (a,b)=>number) -> string`

- [ ] **Step 1: Write the failing tests.**

```js
test('layout is deterministic, bounded and keeps close pairs close', () => {
  // two cliques of 5 with strong inner pairs, one weak bridge
  const a = layoutGalaxy(ids, pairs, null), b = layoutGalaxy(ids, pairs, null);
  assert.deepEqual(a, b);
  for (const [x,y] of Object.values(a)) assert.ok(x>=0&&x<=1&&y>=0&&y<=1);
  assert.ok(meanDist(a, cliqueA) < meanDist(a, [cliqueA[0], cliqueB[0]]));
});
test('warm start moves little when nothing changed', () => {
  const a = layoutGalaxy(ids, pairs, null), b = layoutGalaxy(ids, pairs, a);
  for (const id of ids) assert.ok(Math.hypot(a[id][0]-b[id][0], a[id][1]-b[id][1]) < 0.05);
});
test('a new person starts beside their closest batchmate', () => { /* add id 11 tied to 1; distance(11,1) < 0.15 */ });
test('groups: two cliques found, small fragments dropped', () => { /* 2 groups of 5; a pair of 2 is not a group */ });
test('a group keeping most members keeps its name', () => {
  const g1 = findGroups(ids, pairs, null, ()=> 'Old name');
  const g2 = findGroups(ids, pairs, g1, ()=> 'New name');
  assert.ok(g2.some(g=>g.name==='Old name'));
});
test('labels: dorm majority, else top album, else nickname', () => {
  assert.equal(groupLabel([1,2,3], peopleSameDorm, albums, raw), 'The D-14 gang');
  assert.equal(groupLabel([1,2,3], peopleMixed, albumsPlacecom, raw), 'The Placecom crew');
  assert.equal(groupLabel([1,2,3], peopleMixed, new Map(), raw), "TC's gang");
});
```

- [ ] **Step 2: Run** `node --test test/galaxy-layout.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement.** Layout: seeded start (previous position, else beside closest placed neighbour plus a
  small id-hashed offset, else on a circle by id); 300 iterations with pull ∝ raw and pairwise repulsion; cooling;
  rescale to [0.02, 0.98]. Groups: weighted label propagation, nodes visited in id order, ties → smaller label;
  keep groups of ≥ 3. Name reuse: a group keeps its old name if it has > 50% of an old group's members. "Most share
  a dorm" means > 50%. The album must be the most common album over photos shared by ≥ 2 group members.
- [ ] **Step 4: Run** the test. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "galaxy: warm-started layout and named groups"`

### Task 4: Snapshot refresh, storage and hooks

**Files:**
- Modify: `galaxy.mjs`, `faces.mjs` (end of `finishRun`, ~line 760), `worker.mjs:77` (`scheduled`)
- Test: `test/galaxy-snapshot.test.mjs`

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces:
  - `SNAPSHOT_KEY = 'galaxy/current.json'`, `SNAPSHOT_VERSION = 1`, `MIN_GAP_MS = 4*60*1000`, `GALAXY_INPUT = 'raw'`
  - `refreshGalaxy(env, {force=false, now=Date.now()}={}) -> Promise<'off'|'recent'|'unchanged'|'written'|'failed'>` (never throws; logs on failure)
  - `loadSnapshot(env) -> Promise<Snapshot|null>` (memo keyed by the R2 object's `etag` when present, else by `computed_at`)
  - `Snapshot = {version, computed_at, fingerprint, input, temperature, people:[{id,name,nickname,dorm,memorial,photos,portrait}], pairs, layout, groups}`; `portrait` is the media path the site's `portrait` SQL gives (`portrait/<id>`, `seed/<id>`, …) or null

- [ ] **Step 1: Write the failing tests.**

```js
test('off writes nothing', async () => { assert.equal(await refreshGalaxy({...env, GALAXY:'off'}), 'off'); });
test('first refresh writes; same data is unchanged; changed data within 4 minutes is recent', async () => {
  assert.equal(await refreshGalaxy(env,{now:t}), 'written');
  assert.equal(await refreshGalaxy(env,{now:t+5*60e3}), 'unchanged');
  addTag(); assert.equal(await refreshGalaxy(env,{now:t+6*60e3}), 'written');
  addTag(); assert.equal(await refreshGalaxy(env,{now:t+7*60e3}), 'recent');
  assert.equal(await refreshGalaxy(env,{now:t+7*60e3, force:true}), 'written');
});
test('snapshot shape', async () => {
  const s = await loadSnapshot(env);
  assert.equal(s.version, 1); assert.ok(s.temperature > 0);
  assert.ok(s.people.every(p => 'portrait' in p && s.layout[p.id]));
});
test('a failing refresh does not break finishRun', async () => {
  env.MEDIA.put = async () => { throw new Error('r2 down'); };
  await finishRun(env);   // resolves
  assert.equal(await refreshGalaxy(env,{force:true}), 'failed');
});
```

Add `async text(){...}` to the fixture's `MEDIA.get` result only if needed; read objects in `galaxy.mjs` with
`await new Response(obj.body).text()` so the fixture works unchanged.

- [ ] **Step 2: Run** `node --test test/galaxy-snapshot.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement.** Order in `refreshGalaxy`: mode check → load previous → `recent` check (skipped if
  `force`) → read membership and people → SHA-256 fingerprint of `media|member\n` lines plus sorted people ids →
  `unchanged` → compute → `MEDIA.put(SNAPSHOT_KEY, json, {httpMetadata:{contentType:'application/json'}})`.
  Portraits: one query using the same `coalesce(...)` expression as `worker.mjs:177-190` (move it to an exported
  `portraitSQL` in `galaxy.mjs` only if it can be shared without changing its output; otherwise duplicate it with a
  comment pointing at the original). Hooks: `await refreshGalaxy(env)` at the end of `finishRun`, and `scheduled:
  (event, env) => faceCron(env).finally(() => refreshGalaxy(env))`.
- [ ] **Step 4: Run** the test, then `node --test`. Expected: all PASS.
- [ ] **Step 5: Commit** `git commit -m "galaxy: snapshot in R2 refreshed after each face run"`

### Task 5: The page (server side) and shared photos

**Files:**
- Create: `galaxy-view.mjs`
- Modify: `galaxy.mjs`, `worker.mjs` (routes next to `/photos-of-you`, ~line 1193; add `galaxy` to `acceptedPage`
  at line 98)
- Test: `test/galaxy-page.test.mjs`

**Interfaces:**
- Consumes: `loadSnapshot`, `sharesFor`, `RINGS`, `galaxyMode`.
- Produces:
  - `viewerSlice(snapshot, me:number) -> {me, computedAt, people:[{id,name,portrait,memorial,ring:0|1|2|3|null,share,photos,x,y,group}], groups, lines:[[a,b]], neverCount:number, thin:boolean}`. `x,y` = personal placement (Task 6 draws these): ring radius by rank, angle grouped by group id; ring 3 = beyond 40. `people` holds the viewer, everyone with a shared photo (top 40 with portraits, the rest with portrait null), and nobody else. `lines` = pairs among ranks ≤ 40 that are each in the other's top 5 by raw. `neverCount` = people with no shared photo (excluding the viewer). `thin` = fewer than 3 with a shared photo.
  - `batchSlice(snapshot, me) -> {layout, groups, people:[{id,name,memorial,mine:boolean}]}` (no scores)
  - `sharedPhotos(db, me, other) -> Promise<Array<{post, media, album_title}>>` newest first; only media both are in
  - `galaxyPage({slice, batch, uploaded:boolean, nextUpdate:string, catchupAvailable:boolean, picked:Set<number>}) -> string`
  - `galaxyMissingPage() -> string`, `sharedPhotosFragment(other, photos) -> string`
  - `nextUpdateLabel(now:number) -> 'HH:MM'` (IST: next quarter hour + 10 minutes)
  - `embedJSON(value) -> string` (JSON with `<`, `>`, `&`, U+2028, U+2029 escaped)
  - Routes: `GET /galaxy`, `GET /galaxy/with/<id>`; 404 when mode is `off`, or `admin` and the viewer isn't admin

- [ ] **Step 1: Write the failing tests.**

```js
test('off is 404; admin mode shows admins only', async () => { ... });
test('page shows title, upload button, ranked text list with shares', async () => {
  const html = await body(await call('/galaxy', cookie2));
  assert.match(html, /Who did I hang with\?/);
  assert.match(html, /href="\/compose\?next=%2Fgalaxy"[^>]*>Don't agree with this\? Upload your photos!/);
  assert.match(html, /<ol class="galaxy-list">[\s\S]*\d+% of your crowd · \d+ photos? together/);
  assert.match(html, /<script type="application\/json" id="galaxy-data">/);
  assert.match(html, /<script src="\/galaxy.js" defer><\/script>/);
});
test('names cannot break out of the JSON block', async () => {
  sqlite.exec(`UPDATE roster SET name='</script><b>x' WHERE id=3`); await refreshGalaxy(env,{force:true});
  const html = await body(await call('/galaxy', cookie2));
  assert.equal(html.split('</script>').length, html.split('<script').length); // no extra closer
});
test('no snapshot yet shows the drawing message', async () => {
  assert.match(await body(await call('/galaxy', cookie2)), /Your galaxy is being drawn\. Check back in 15 minutes\./);
});
test('viewer missing from snapshot, and thin galaxies, show the thin message', async () => {
  assert.match(html, /The photos haven't caught up with you yet\./);
});
test('uploaded=1 shows the update time', async () => {
  assert.match(await body(await call('/galaxy?uploaded=1', cookie2)), /Thanks\. We look for faces every 15 minutes, so your galaxy will update by about \d\d:\d\d\./);
});
test('nextUpdateLabel', () => {
  assert.equal(nextUpdateLabel(Date.parse('2026-12-10T16:52:00Z')), '22:40'); // 22:22 IST → 22:30 + 10
  assert.equal(nextUpdateLabel(Date.parse('2026-12-10T18:29:00Z')), '00:10');
});
test('shares are one-directional and no route shows someone else\'s ranking', async () => {
  // member 2's page shows share(2→3); /galaxy?member=3 and /galaxy/3 do not render 3's galaxy
});
test('Sachin has a memorial mark, a link to his page and no catch-up form', async () => { ... });
test('catch-up form posts to /meet with next=/galaxy#m<id>, hidden when already picked', async () => { ... });
test('shared photos: only photos both are in; other members get 404 for hidden posts', async () => { ... });
```

- [ ] **Step 2: Run** `node --test test/galaxy-page.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement.** The page is server-rendered: header, a `<figure class="galaxy-stage">` placeholder
  for the SVG, a zoom button, the upload button, the "N batchmates you've never shared a frame with" band, and the
  ranked `<ol class="galaxy-list">`. Each `<li id="m<id>">` holds the share/photos line, the group name, a
  `<details>` that lazy-loads `/galaxy/with/<id>` (works without JS as a link), the catch-up form, and for low
  shares (rank > 40 or < 2 photos) "Have photos with <name>? Upload them" →
  `/compose?next=%2Fgalaxy%23m<id>`. Memorial: a small "In memoriam" mark linking to `/remembering-sachin`, no
  catch-up. Shares are shown as whole percentages; under 1% shows "<1%". "Updated N minutes ago" from
  `computed_at`. `catchupAvailable`/`picked` come from the existing `meetSummary()` in `worker.mjs`.
- [ ] **Step 4: Run** the test, then `node --test`. Expected: all PASS.
- [ ] **Step 5: Commit** `git commit -m "galaxy: /galaxy page, text list and shared photos"`

### Task 6: Drawing the galaxy (client)

**Files:**
- Create: `galaxy-client.mjs` (exports `galaxyScript` string and `galaxyCSS` string)
- Modify: `worker.mjs` (serve `/galaxy.js` like `/social.js`, line 161), `views.mjs:217` (append `galaxyCSS` to
  `siteCSS`)
- Test: `test/galaxy-client.test.mjs`

**Interfaces:**
- Consumes: the JSON slice shape from Task 5 (`#galaxy-data` holds `{slice, batch}`).
- Produces: `/galaxy.js` and `galaxyCSS` (no other exports).

Behaviour (all positions come from the slice; the script computes none):
- An SVG in `.galaxy-stage`: three dashed rings with labels (Inner circle, Your gang, Familiar faces); the viewer at
  the centre; portraits (`/media/<portrait>?w=96`, `w=256` when ≥ 2× DPR) clipped to circles; size 28–56 px by
  share; ring 3 as faint dots; group arcs labelled; `lines` as thin strokes.
- Tap a star → scroll to and open `#m<id>` in the list (the list is the panel), with focus moved there.
- "Zoom out to the whole batch" toggles to `batch.layout` with a 600 ms transform transition (none under
  `prefers-reduced-motion`); your people outlined; group tints; pan by drag; tap → `#m<id>` if in your list, else
  show the name only.
- Tap targets ≥ 44 px (invisible hit circles); keyboard: stars are focusable links to `#m<id>`.
- Theme: site variables (`--brick`, `--paper`, `--ink`, `--line`, `--tint`); works in light and dark.

- [ ] **Step 1: Write the failing tests.**

```js
test('/galaxy.js is served as JavaScript and parses', async () => {
  const r = await call('/galaxy.js'); assert.match(r.headers.get('Content-Type'), /javascript/);
  new Function(await r.text());
});
test('script reads only #galaxy-data and uses no eval or inline handlers', () => {
  assert.match(galaxyScript, /getElementById\('galaxy-data'\)/);
  assert.doesNotMatch(galaxyScript, /\beval\(|new Function|innerHTML\s*=/);
});
test('siteCSS contains the galaxy styles', () => { assert.match(siteCSS, /\.galaxy-stage/); });
```

- [ ] **Step 2: Run** `node --test test/galaxy-client.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** the script (build the SVG with `createElementNS`; text via `textContent`) and the CSS.
- [ ] **Step 4: Run** the test. Expected: PASS.
- [ ] **Step 5: Look at it.** Run `npx wrangler dev -c wrangler.local.toml` with a seeded local D1 of 60 synthetic
  people and photos and `GALAXY=on`; force a refresh; screenshot `/galaxy` at 360 × 780 and 1280 × 800, light and
  dark, galaxy and zoomed-out. Check: no overlap of ring labels with stars, tap targets, readable names.
- [ ] **Step 6: Commit** `git commit -m "galaxy: SVG drawing, zoom-out and styles"`

### Task 7: Upload loop (`/compose?next=`)

**Files:**
- Modify: `worker.mjs:1365-1460` (`/compose`), `views.mjs` (`compose(...)`: hidden `next` field), `social.mjs`
  only if needed (it already `location.assign(result.url)` on the standalone page)
- Test: `test/galaxy-compose.test.mjs`

**Interfaces:**
- Consumes: `destination()` (`worker.mjs:60`).
- Produces: `/compose?next=<path>`: GET carries `next` into `<input type="hidden" name="next">`; POST redirects (or
  returns JSON `url`) to `next` with `uploaded=1` added before any `#`, when `next` is valid; otherwise unchanged.

- [ ] **Step 1: Write the failing tests.**

```js
test('compose form carries next', async () => {
  assert.match(await body(await call('/compose?next=%2Fgalaxy', c)), /<input type="hidden" name="next" value="\/galaxy">/);
});
test('posting with next=/galaxy#m3 redirects to /galaxy?uploaded=1#m3', async () => { ... 303 Location ... });
test('JSON response url honours next', async () => { ... Accept: application/json → url '/galaxy?uploaded=1' });
test('external or protocol-relative next is ignored', async () => {
  // next=https://evil.test and next=//evil.test → Location '/posts/<id>'
});
test('without next, behaviour is unchanged', async () => { /* Location '/posts/<id>' */ });
```

- [ ] **Step 2: Run** the test. Expected: FAIL.
- [ ] **Step 3: Implement** (only `/`-relative paths pass `destination()`; also reject `next` longer than 300).
- [ ] **Step 4: Run** the test, then `node --test`. Expected: all PASS.
- [ ] **Step 5: Commit** `git commit -m "compose: return to next after posting"`

### Task 8: Connections (nav, Home, Photos of you, own profile)

**Files:**
- Modify: `navigation.mjs` (secondary items become `secondaryFor(features)`; add `['/galaxy','Who did I hang with?']`
  after Photos of you when `features.galaxy`), `worker.mjs` (`loadFeatureNav` adds `galaxy`: mode `on`, or `admin`
  and viewer admin; Home and own-profile data), `views.mjs` (`home`, `person`, `photosOfYou`), `galaxy-view.mjs`
- Test: `test/galaxy-connections.test.mjs`, update `test/feature-navigation.test.mjs` if its assertions list
  secondary links

**Interfaces:**
- Consumes: `loadSnapshot`, `viewerSlice`.
- Produces: `galaxyHomeCard(slice) -> string` ("Your inner circle: A, B and C." + "See your galaxy"; empty for thin
  galaxies or no snapshot); `galaxyProfileStrip(slice) -> string` ("Hung out most with" + top 5 portraits linking to
  `/galaxy#m<id>`).

- [ ] **Step 1: Write the failing tests.**

```js
test('nav link appears only when the galaxy is visible to the viewer', async () => { /* off, admin(non-admin), admin(admin), on */ });
test('Home card names the top three', async () => { assert.match(home, /Your inner circle: .+, .+ and .+\./); });
test('Photos of you links to the galaxy', async () => { assert.match(page, /href="\/galaxy"[^>]*>See who you're in photos with most/); });
test('own profile shows Hung out most with; another member\'s profile does not', async () => { ... });
test('nothing appears with GALAXY=off', async () => { ... });
```

- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.** Home and profile read the snapshot only when the mode allows (one cached R2 read).
- [ ] **Step 4: Run** `node --test`. Expected: all PASS.
- [ ] **Step 5: Commit** `git commit -m "galaxy: links from nav, Home, Photos of you and your profile"`

### Task 9: Admin (status, hub check, CSV, recompute)

**Files:**
- Modify: `galaxy.mjs`, `galaxy-view.mjs`, `worker.mjs:1814-1824` (`/admin/faces`), `views.mjs` (`adminFaces` gets a
  `galaxy` argument), `docs/operations.md` (new "Who did I hang with?" section: switch, R2 key, rollout, CSV)
- Test: `test/galaxy-admin.test.mjs`

**Interfaces:**
- Consumes: `loadSnapshot`, `sharesFor`, `refreshGalaxy`.
- Produces:
  - `hubCheck(snapshot) -> Array<{id, name, inTop5Of:number}>` top 10 by count
  - `galaxyCsv(snapshot, kind:'photos'|'raw'|'share') -> string` (header row `,"Name"...`; names quoted with `"`
    doubled; values: integers for photos, 4 decimals for raw, percent with 2 decimals for share; a cell starting
    with `=`, `+`, `-` or `@` gets a leading `'`)
  - `GET /admin/galaxy.csv?kind=…` (admins only, `Content-Disposition: attachment; filename="galaxy-<kind>.csv"`)
  - `POST /admin/faces` `action=galaxy-refresh` → `refreshGalaxy(env,{force:true})`, redirect
    `/admin/faces?galaxy=<result>`

- [ ] **Step 1: Write the failing tests.**

```js
test('CSV is N×N with names; share rows add to 100', async () => {
  const csv = galaxyCsv(s,'share'); const rows = csv.trim().split('\n');
  assert.equal(rows.length, s.people.length + 1);
  for (const r of rows.slice(1)) { const v = r.split(',').slice(1).map(Number); const t = v.reduce((a,b)=>a+b,0); assert.ok(t===0 || Math.abs(t-100)<0.1); }
});
test('photos and raw CSV are symmetric', () => { ... });
test('a name starting with = is neutralised', () => { ... });
test('CSV and refresh are admin only', async () => { /* member → 404 */ });
test('admin page shows computed time, people, pairs, temperature and the hub list', async () => { ... });
test('recompute button forces a write', async () => { /* Location /admin/faces?galaxy=written */ });
```

- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement**, and write the operations.md section (switch values, rollout: deploy with `admin`, press
  "Recompute galaxy now", review a dozen galaxies and the hub list, then `on`).
- [ ] **Step 4: Run** `node --test`. Expected: all PASS.
- [ ] **Step 5: Commit** `git commit -m "galaxy: admin status, hub check, CSV and recompute"`

### Task 10: Whole-branch check and PR

- [ ] **Step 1:** `node --test` → all pass (including the existing suites).
- [ ] **Step 2:** Re-run the Task 6 visual check after Tasks 7–9 (Home card, profile strip, upload round trip:
  galaxy → compose → post → back to `/galaxy?uploaded=1#m<id>`).
- [ ] **Step 3:** Copy the final spec to the project doc `claude/who-did-i-hang-with-design.md`; push `hb`; open the PR
  to `arundevanathan/iima-2006-alumni` `main` with Arun's steps: merge (deploys), set `GALAXY=admin`, press
  "Recompute galaxy now" on `/admin/faces`, then `on` after Hari's check. No migration.
