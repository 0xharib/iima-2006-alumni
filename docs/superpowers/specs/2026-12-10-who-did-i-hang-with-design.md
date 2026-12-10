# Who did I hang with? (Your galaxy) — design

Date: 10 Dec 2026 · Owner: Hari (branch `hb`, PR to Arun) · Status: approved by Hari, 10 Dec 2026

## Intent

The site now knows who is in which photo (about 5,500 automatic tags plus manual ones). Turn that into a picture of
each batchmate's crowd: "who did I hang with?", answered by the photos. It should be fun and a little provocative.
When the photos get it wrong ("Arun and I were inseparable, where is he?"), the answer is to upload the photos that
prove it. Uploads feed face tagging, which feeds the galaxy. That loop is the point.

## Goals

- A dataset: for every pair of batchmates on the roster, the number of photos they share and a closeness score
  that discounts big group photos. N × N, where N is the roster size at the time (about 260).
- A page, **"Who did I hang with?"**, at `/galaxy`, showing the signed-in member's galaxy: their closest
  batchmates near them, their groups visible as clusters, and everyone else further out. A zoom-out shows the whole
  batch galaxy.
- Tap a batchmate to see the photos you share, and to add them to your reunion catch-up list.
- A button, **"Don't agree with this? Upload your photos!"**, that takes you to upload and brings you back.
- The numbers update after each 15-minute tagging run.

## Non-goals (v1)

- Notifications when your galaxy changes ("Arun moved into your inner circle").
- Changes over time (a 2006 galaxy against a 2016 one). Photos have no reliable date.
- Video tags. Photos only.
- Counting WhatsApp activity, comments, likes or catch-up requests as closeness.
- Faster face matching for uploads made from this page. They wait for the normal 15-minute run.

## Anti-goals (a failure even if it works)

- A page that makes someone look friendless. Nobody is told they have no friends. A thin galaxy is presented as
  "the photos haven't caught up with you yet", with the upload button.
- Rankings dominated by big class photos, or by the one person who is in every photo.
- Showing anyone a photo they could not already see, or revealing hidden memories, removed ("Not me") tags or
  suspended members.
- A slow page: no heavy work done in the request.

## Constraints (from the code as of `fc1eacd`, 10 Dec)

- Site: one Worker (`worker.mjs`), D1 `DB`, R2 `MEDIA`. Cron `*/15 * * * *` calls `faceCron`; a delayed `finish` job
  (`FINISH_DELAY_S` = 10 min) calls `finishRun`, which writes most of a run's tags.
- CSP: `script-src 'self'`. No inline scripts and no CDN. Page JavaScript is served from a route, as `/social.js` is.
  No graph library is available in the browser unless bundled into such a route; vanilla SVG is expected.
- "A photo of a person" must mean what "Photos of you" means (`photosOfYou` in `faces.mjs`): `active_photo_tags`
  rows with `kind='person'` (manual and automatic), plus single-photo memories tagged to the person (`MINE` /
  `MEMORY_PHOTOS`), minus `face_matches.state='removed'`, only for posts passing `POST_VISIBLE`. Media ids are
  `post/<upload>` and `legacy/<post>/<n>`.
- Catch-up: `POST /meet` with `target`, `action=add`, `next`. Limit 60 per member. Sachin is excluded there.
- D1 write budget: rewriting 30,000+ pair rows every 15 minutes would cost about 3M row writes a day. The dataset
  must not be rewritten into D1 rows on every run.

## Approaches considered

### What to draw

1. **Your galaxy (chosen by Hari).** You at the centre; batchmates placed by closeness, groups as clusters; zoom out
   to the batch galaxy. The tap-a-person view shows a strip of your shared photos.
2. **Batch galaxy only.** A network of all ~260. Good on a big screen, but on a phone you are one dot among 260.
   Kept as the zoom-out of 1.
3. **Contact sheets.** A ranked list of film strips. Kept as the per-person view inside 1.

### How the data is computed and stored

1. **Snapshot computed in the cron, stored as one JSON object in R2 (chosen, Claude's call).** The cron reads the
   photo-person list (about 10,000 rows), computes the pair table, layout and clusters in JavaScript, and writes
   `galaxy/current.json` only when the input has changed. Pages read one object. Cheap, quick, and the snapshot
   doubles as the downloadable dataset.
2. **A pair table in D1, refreshed each run.** SQL-friendly, but heavy on writes (see Constraints) and still needs the
   layout computed somewhere.
3. **Computed per request.** Always fresh, but repeats the same work for every visitor, and the layout would jump
   between visits.

## Design

### The score

**Step 1, raw closeness (symmetric).** For each photo with n tagged batchmates (n ≥ 2), every pair in it gets:

- `photos += 1`
- `raw += 1 / (n − 1)`

So a photo of two people adds 1, a photo of five adds 0.25 to each pair, and a 70-person class photo adds 0.014.

**Step 2, share of your crowd (softmax, one-directional; decided by Hari, 10 Dec).** For member A, over the
batchmates B that A shares at least one photo with:

```
share(A→B) = exp(raw_AB / T) / Σ_j exp(raw_Aj / T)
```

- Each member's shares add up to 100%. The page says "Arun is 18% of your crowd". Share(A→B) and share(B→A)
  differ, and that's intended.
- Batchmates with no shared photo get 0% and are not in the sum (otherwise 200 strangers at e⁰ = 1 would swamp a
  thin galaxy).
- **T is one number for the whole batch**, recomputed with each snapshot: the value at which the median member
  (among those with at least 10 batchmates in their photos) has 50% of their share in their top 5. Found by
  bisection over T in [0.05, 50]. Stored in the snapshot. A per-person T would force everyone's top 5 to exactly
  50% and hide real differences.
- Ranking order is the same as by raw closeness (softmax keeps order), so rings are unchanged.
- The batch layout and the "each other's inner circle" lines use the symmetric raw score.

**Hub check (Claude's call).** The admin page lists the batchmates who appear in the most top-5 lists. If one or
two people are in most top-5s only because they are in most photos, Hari can switch the softmax input from `raw` to
`raw / sqrt(total_A × total_B)` (who you are with in particular). One constant; default `raw`.

### The dataset (snapshot)

`galaxy/current.json` in R2:

```
{ version, computed_at, fingerprint, input: "raw" | "affinity", temperature,
  people: [{ id, name, nickname, dorm, section, photos, portrait }],      // roster order; index = position in matrix
  pairs:  [[i, j, photos, raw], ...],                                     // i < j, only pairs that share a photo
  layout: { "<id>": [x, y] },                                             // batch galaxy, in a unit square
  groups: [{ id, name, members: [id...] }] }
```

- `people` is the whole roster except suspended members. Members who never signed up are included (2006 references
  tag them). The matrix is N × N with zeros left out.
- **Fingerprint:** a hash of the sorted (media, member) list. If it matches the stored one, nothing is written.
- **When:** at the end of `faceCron` and of `finishRun`. Both run every 15 minutes, so tags show up within one run.
  Two writers are safe: both compute from the same tables, and the last one wins. **Cost guard:** skip the
  recompute if the snapshot was saved less than 4 minutes ago (4, not 5: the finish job lands about 5 minutes
  before the next cron tick, and that tick must not be skipped); keep only the current object (no history). Worst
  case: 192 R2 writes a day, no D1 writes, well inside Workers Paid's included usage.
- **Batch layout:** a force-directed layout computed in the cron, starting from the previous snapshot's positions
  so the galaxy drifts gently instead of reshuffling when tags change. Pull is proportional to closeness. New
  people start beside their closest batchmate.
- **Groups:** clusters found from the closeness graph (label propagation or Louvain; the builder chooses), at
  least 3 people each. Name: the dorm if most members share one ("The D-14 gang"), else the album title most
  common among their shared photos ("The Placecom crew"), else "<nickname of its most connected member>'s gang".
  Names are recomputed each time; if a group keeps most of its members, it keeps its old name.
- **Export:** `/admin/galaxy.csv?kind=photos|raw|share` returns the N × N matrix with names as headers (admins
  only). `photos` and `raw` are symmetric; `share` is row → column, each row adding up to 100%. This is the
  260 × 260 table. Shares are computed from `raw` and `temperature`, not stored.

### The page: `/galaxy` — "Who did I hang with?"

Server-rendered HTML with an SVG drawn by `/galaxy.js`. The page's data is embedded as JSON in a
`<script type="application/json">` block (allowed by the CSP because it isn't run). The full pair list is too big to
send to every visitor (tens of thousands of pairs), so the page embeds only `people`, `layout`, `groups`, the
viewer's own pairs, and the pairs among the viewer's top 40 (for the lines). The Worker caches the parsed snapshot
in memory, keyed by its R2 etag.

The shared-photo strip comes from a small route, `GET /galaxy/with/<id>`. It returns the photos both people are in,
using the same photo definition as the snapshot (a query over the two people's photo sets, not the snapshot).
Portraits use the existing 96 and 256 widths.

**Your galaxy** (default view):

```
                 ·   familiar faces   ·
           ·        ( your gang )         ·
        ·     ◯ Arun ── ◯                    ·
      ·     ◯   ( YOU )   ◯  Placecom crew      ·
        ·      ◯      ◯ ── ◯                  ·
           ·                              ·
  ··········  41 batchmates you've never shared a frame with
  [ Don't agree with this? Upload your photos! ]
```

- You sit at the centre. Each batchmate's distance from you depends on their rank by closeness to you. Three
  labelled rings: **Inner circle** (top 5), **Your gang** (6–15), **Familiar faces** (16–40). The rest with any
  shared photo are small faint stars further out. People with none are counted in a band at the bottom.
- Angle comes from groups: members of one group sit together, so your groups read as arms of the galaxy, labelled
  with the group name.
- Stars in the three rings show the person's portrait (the site's existing `portrait` choice); size grows with
  closeness. A thin line joins two people in your rings who are themselves in each other's inner circle.
- **Zoom out to the whole batch:** animates to the batch layout, with you highlighted and your rings' people
  outlined. Groups are tinted and named. Tapping anyone opens their details (below).
- **Tap a person:** a panel with their portrait and name, "18% of your crowd · 14 photos together", a strip of your
  shared photos (newest first, opening in the existing album viewer), **Catch up at the reunion** (a `/meet` form
  with `next=/galaxy#m<id>`, shown when catch-ups are available and not for Sachin), and their profile link.
- **The button:** "Don't agree with this? Upload your photos!" opens `/compose?next=/galaxy`. In the panel of
  someone with few or no shared photos: "Have photos with Arun? Upload them" (same link with `#m<id>`). Neither
  uses `?person=`, which would make the memory about that person.
- **After uploading:** `/compose` redirects to `next` with `uploaded=1`. The galaxy page shows: "Thanks. We look
  for faces every 15 minutes, so your galaxy will update by about 22:40." (The next quarter hour plus the 10-minute
  finish delay, in IST.)
- **Thin galaxies:** with fewer than 3 people sharing a photo with you: "The photos haven't caught up with you yet."
  The upload button is the main action.
- **Text version:** a ranked list (name, share of your crowd, photos together, group) below the drawing. It is the screen-reader
  version and works when JavaScript is off.
- **Phones:** the rings show the top 40; tap targets at least 44 px; the zoom-out is pannable. The layout is tested
  at 360 px.
- **Look:** the site's own palette, typography and campus textures; light and dark themes.
- **Freshness:** "Updated 10 minutes ago" from `computed_at`.

### Where else it connects (v1)

- **Navigation:** "Who did I hang with?" in the More menu and the desktop extras (`navigation.mjs`).
- **Home:** a card with your top three portraits: "Your inner circle: Arun, Neha and Vikram. See your galaxy."
- **Photos of you:** a link: "See who you're in photos with most."
- **Profile pages:** "Hung out most with" (top 5) on your own profile only.
- **Catch-up:** the button in the person panel (above).
- **`/compose`:** a `next` parameter (validated by the existing `destination()`), carried into the form as a hidden
  field and honoured in both the redirect and the JSON response's `url`. The upload script (`social.mjs`) already
  does `location.assign(result.url)` on the standalone compose page. If an album publishes only partly, keep today's
  behaviour (stay on the page to retry).
- **Admin:** a "Galaxy" section on `/admin/faces`: when it was computed, N, pair count, the hub check, the CSV
  downloads and a "Recompute now" button.

### Switch and rollout

- `GALAXY` variable: `off` (default), `admin` (only admins see the page and links), `on`.
- Rollout: deploy with `admin`; Hari checks a dozen galaxies and the hub check; then switch to `on`.
- No migration needed: the snapshot lives in R2.

### Privacy

- Every member can already see every visible photo and its tags, so the pair counts reveal nothing new. Pages
  never show hidden memories, removed tags or suspended members. The raw snapshot is never served; each page gets
  one person's slice plus the batch layout.
- The CSV is admins only.

## Decided by Hari (10 Dec)

- **Explore anyone's galaxy (changed by Hari, 10 Dec, 22:32; replaces "only your own galaxy").** `/galaxy` is your
  galaxy and the starting point. Tapping anyone (a star, a row's "Who did Arun hang with?", a dot in the zoom-out)
  opens their galaxy at `/galaxy/<id>`, centred on them, with their shares ("18% of Arun's crowd"); you can keep
  hopping, and the browser's back button retraces the path. The swap happens in place (the tapped star glides to the
  centre). Every other galaxy has "Back to your galaxy". Photos of any two people: `/galaxy/<a>/with/<b>`.
  Catch-up buttons always concern you and never appear on your own row. "Hung out most with" stays on your own
  profile only.
- **Copy (Hari, 22:31):** human, no explanation of the scoring.
- **No labels (Hari, 23:09–23:10):** gang names are not shown anywhere (they felt wrong), and the rings have no
  legend. Groups are still computed and still cluster people into arms; they are just never named on screen.
- **A continuous spiral map (Hari, 23:22–23:34; replaces the rings and the page-per-person hops).** Every galaxy is
  drawn as a spiral: distance from the core blends the running share (a big share opens a gap after it) with rank (the
  tail spreads along the arms); arms wind tighter the more of the crowd sits in the top five; arms follow groups,
  unnamed. The whole batch is a spiral too (most connected at the core). One map for the whole visit: drag, pinch or
  scroll to zoom, double-tap to zoom in; tap selects (a card with share, photos together, catch-up, profile; their
  closest five light up); "Open their galaxy" glides every star to its new place; a trail of faces, search, "Whole
  batch". The page sends everyone once (names, portraits, batch spiral) plus the opened galaxy; other galaxies load
  lazily from `/galaxy/<id>.json` (`spiralSlice` in galaxy.mjs). Names and photos appear as stars grow on screen. The
  list under the map follows the galaxy on screen and stays the no-JavaScript and screen-reader version.
- **Rings, not spiral arms, for a person's galaxy (Hari, 23:57).** Each galaxy is back to rings: closest 5, next 10,
  next 25, then everyone else (`galaxySlice` scales the ring layout into map coordinates), with all of the map's
  interactivity kept. The whole batch stays a spiral. The breadcrumb is always "You › the galaxy on screen", never a
  chain of hops.
- **Click opens, hover previews, lines show pairs (Hari, 00:07–00:13).** A click or tap on anyone opens their galaxy
  at once and brings up a card with your photos together. Hovering (mouse) or keyboard focus shows a preview card.
  Lines run from the person at the centre to everyone in their galaxy (thicker for a bigger share); hovering a line
  lights it and says "N photos of A and B · click to see them"; a click pins that pair's card with their photos. The
  card has no "Open their galaxy" button: its top (face, name, "See who they hung with ›") is the way in.
- **The batch view is the "Dhoom Nebula"** (Hari, 11 Dec, 00:31–00:35), not "Whole batch", and it is no longer a spiral: a network of
  bubbles and lines. Positions come from a force layout of each person's five strongest ties, so friend circles form
  islands and the people who bridge them sit between. Lines are each person's three strongest ties, thicker when
  stronger. Bubbles grow with how connected someone is. Hovering someone lights their ties, fades everyone else and
  names their closest three. A click opens their galaxy. Far-off circles are eased in towards the edge, not flattened,
  and bubbles are nudged apart so none stack (layout version 3: the live map rebuilds once).
- **Scoring is a softmax, and need not be symmetric** (see The score).
- **Sachin is included, with a memorial mark.** He is a normal star in others' galaxies and in the zoom-out, with a
  small memorial mark. His panel links to `/remembering-sachin` and has no catch-up button. His homage page is
  unchanged.

## Calls made by Claude (not asked of Hari)

- Raw score 1 / (n − 1) per pair per photo; softmax over batchmates with at least one shared photo; one batch-wide
  T calibrated to "median top 5 = 50%"; hub check with an `affinity` input behind one constant.
- R2 snapshot instead of D1 rows; recompute in `faceCron` and `finishRun` with a fingerprint.
- Ring sizes (5 / 15 / 40); group naming rules; layout warm start.
- `GALAXY` switch with an admin-only stage.
- No notifications in v1.
- Lines between two people in your rings, and the clusters in the zoom-out, still hint at how close other people
  are to each other. This is kept because the groups are what make the picture worth looking at. It reveals no
  one's ranking or score.

## Left to the builder

The clustering algorithm, force-layout parameters, exact JSON field names, SVG animation details, portrait sizes
(using existing `photoWidths`), test fixtures (synthetic rosters and tags; no real faces in git), and copy polish.
