# Click and Visibility Tracking Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Log clicks, section views and time-on-page from the portfolio into a free Neon Postgres, and read the results with `npm run stats`.

**Architecture:** A small client tracker batches events and sends them with `sendBeacon` to a Vercel function (`api/track.js`) that validates and inserts them. A terminal script reads the table and prints top clicks, section reach, bounce rate and exit sections.

**Tech Stack:** React 19 + Vite 8, Vitest + jsdom (existing), Vercel Node functions (ESM), `@neondatabase/serverless` (new, only new dependency).

**Spec:** `docs/superpowers/specs/2026-12-21-click-tracking-design.md`

## Global Constraints

- No cookies, no IP address, no user agent stored. Visit id lives in `sessionStorage` only.
- Tracking is off when: `import.meta.env.DEV`, `navigator.doNotTrack === '1'`, or `localStorage['notrack'] === '1'` (set by visiting any page with `?notrack`).
- Server limits: POST only; same-origin only (`Origin` host must equal `Host` header; missing Origin is rejected); body at most 4096 bytes; at most 20 events per batch; event types only `pageview | click | section | leave`.
- Truncation: `path` 200, `target` 120, click `href` 200, `deepest` 60 characters. Click labels are cut to 60 characters on the client.
- Section names are globally unique and prefixed by page: `home-`, `about-`, `projects-`, `contact-`.
- A section counts as seen when `intersectionRatio >= 0.5` or it covers at least half the viewport height.
- Bounce = exactly one `pageview`, zero `click`, and at most one distinct `section` for the visit.
- Never throw into the page: all tracker failures are silent.
- **Git:** do not commit. Each task ends with a suggested commit message for Osman to run himself.

## Review Focus

1. Section taller than the viewport can never reach 50% ratio: it must still count as seen (Task 3).
2. `pagehide` and `visibilitychange` both fire on tab close: exactly one `leave` per pageview (Task 3).
3. `sendBeacon` delivers `text/plain` bodies or malformed JSON: handler returns 400, never 500 (Task 2).
4. Icon-only link or button with no text: label falls back to `aria-label`, `title`, then `href` or tag name (Task 3).
5. Stats on an empty table or a section with zero views: no divide-by-zero, never-seen sections still listed (Task 5).

---

### Task 1: Batch validation

**Files:**
- Create: `api/_lib/validate.js`
- Test: `src/test/validate.test.js`

**Interfaces:**
- Produces: `validateBatch(body: unknown): { ok: true, visit: string, events: Row[] } | { ok: false, reason: string }` where `Row = { type, path, target: string|null, extra: object|null }`.
- Produces: `MAX_BODY_BYTES = 4096` (named export).

- [ ] **Step 1: Write failing tests** in `src/test/validate.test.js`: valid batch returns `ok` with rows; `visit` must match `/^[A-Za-z0-9-]{8,64}$/`; 0 or 21 events rejected; unknown type rejected; path not starting with `/` rejected; `target` of 500 chars truncated to 120; `extra` keeps only `href` (click) or `seconds` (integer 0..86400) and `deepest` (leave), dropping other keys; non-object body, string body and `null` return `{ ok: false }`.
- [ ] **Step 2: Run** `npx vitest run src/test/validate.test.js`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement `validateBatch` and `MAX_BODY_BYTES`** in `api/_lib/validate.js`. The `_lib` folder name keeps Vercel from routing it as a function.
- [ ] **Step 4: Run the same command.** Expected: PASS.
- [ ] **Step 5:** Leave uncommitted. Suggested message: `Add tracking batch validation`.

### Task 2: Ingest endpoint and schema

**Files:**
- Create: `api/track.js`, `scripts/schema.sql`
- Modify: `package.json` (add `@neondatabase/serverless` via `npm i @neondatabase/serverless`)
- Test: `src/test/track-handler.test.js`

**Interfaces:**
- Consumes: `validateBatch`, `MAX_BODY_BYTES` from Task 1.
- Produces: `createHandler({ insertEvents }): (req, res) => Promise<void>` where `insertEvents(visit: string, rows: Row[]): Promise<void>`; `export default createHandler({ insertEvents: <neon-backed> })`.
- Produces table `events(id bigserial pk, ts timestamptz default now(), visit text, type text, path text, target text null, extra jsonb null)` plus index on `(ts)` and `(visit)`, in `scripts/schema.sql`.

- [ ] **Step 1: Write failing tests** with fake `req`/`res` and a stub `insertEvents`: valid same-origin POST returns 204 and inserts once; GET returns 405; different `origin` host returns 403; missing `origin` returns 403; body over 4096 bytes returns 413; `text/plain` string body containing valid JSON returns 204; malformed JSON string returns 400; validation failure returns 400; `insertEvents` rejecting returns 500 with no error detail in the body.
- [ ] **Step 2: Run** `npx vitest run src/test/track-handler.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement `createHandler`** and the default export in `api/track.js`. Parse the body whether Vercel hands it over as object or string. Do one round trip with `unnest` over arrays. Write `scripts/schema.sql`.
- [ ] **Step 4: Run the test.** Expected: PASS. Also `npm run build` still passes.
- [ ] **Step 5:** Leave uncommitted. Suggested message: `Add /api/track endpoint and events schema`.

### Task 3: Client tracker core

**Files:**
- Create: `src/lib/track.js`
- Test: `src/test/track.test.js`

**Interfaces:**
- Produces: `createTracker({ send: (payload: { visit, events }) => void, visit: string, now?: () => number, flushMs?: number }): Tracker` where `Tracker = { pageview(path), click(path, el: Element), section(path, name: string, index: number), leave(path), flush() }`.
- Produces: `labelFor(el: Element): { target: string, href?: string }` (priority: `data-track`, `aria-label`, `title`, trimmed text, `href`, lowercase tag name; whitespace collapsed; cut to 60).
- Produces: `isSeen(entry: { intersectionRatio, intersectionRect: { height }, rootBounds: { height } }): boolean`.
- Produces: `sendBatch(payload: object): void`, which uses `navigator.sendBeacon('/api/track', Blob)` and falls back to `fetch(..., { keepalive: true })`; swallows all errors.

- [ ] **Step 1: Write failing tests**: events queue and flush on `flushMs` (fake timers, default 2000) and on `flush()`; `leave` sends `extra.seconds` (from `now`) and `extra.deepest` (name with the highest `index` seen on that path); calling `leave` twice for one pageview sends one event; `section` for the same name twice on one pageview sends one event; `labelFor` cases: `data-track` wins, icon-only link uses `aria-label`, then `title`, then `href`, 200-char text cut to 60; `isSeen` true for ratio 0.5, true for ratio 0.2 with a rect covering 60% of viewport height, false for ratio 0.2 covering 30%; `sendBatch` falls back to fetch when `sendBeacon` is missing, and does not throw when both throw.
- [ ] **Step 2: Run** `npx vitest run src/test/track.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** the four exports in `src/lib/track.js`. A new `pageview` resets the per-page state (sections seen, start time, leave guard).
- [ ] **Step 4: Run the test.** Expected: PASS.
- [ ] **Step 5:** Leave uncommitted. Suggested message: `Add client tracker core`.

### Task 4: Browser wiring and markup

**Files:**
- Modify: `src/lib/track.js` (add `startTracking`, `trackPageview`), `src/App.jsx`, `src/router.jsx`, `src/pages/Home.jsx`, `src/pages/About.jsx`, `src/pages/Projects.jsx`, `src/pages/Contact.jsx`
- Test: `src/test/tracking-wiring.test.jsx`

**Interfaces:**
- Consumes: `createTracker`, `labelFor`, `isSeen`, `sendBatch` from Task 3.
- Produces: `startTracking(): () => void` (installs listeners, returns cleanup; no-op returning a no-op when disabled), `trackPageview(path: string): void` (no-op until started), `isTrackingEnabled({ dev, dnt, storage }): boolean`.

- [ ] **Step 1: Write failing tests**: `isTrackingEnabled` false for `dev: true`, for `dnt: '1'`, for `storage` holding `notrack=1`, true otherwise; `startTracking` reads `?notrack` from `location.search` and sets the flag; a click on a `<button data-track="x">` inside the document reaches `send` as a `click` event; nested element inside the button resolves to the button; `trackPageview` is a no-op before `startTracking`.
- [ ] **Step 2: Run** `npx vitest run src/test/tracking-wiring.test.jsx`. Expected: FAIL.
- [ ] **Step 3: Implement `startTracking`**: visit id in `sessionStorage`, one delegated `click` listener (closest `a, button, [data-track]`), `pagehide` and `visibilitychange` (hidden) both call `leave` then `flush`. `trackPageview` calls `leave` for the previous path, `pageview`, then disconnects the old `IntersectionObserver` and observes every `[data-section]` (thresholds `[0, 0.25, 0.5, 0.75, 1]`, index = position in `querySelectorAll`).
- [ ] **Step 4: Wire it up.** `App.jsx`: call `startTracking()` in a mount effect. `router.jsx`: `useEffect(() => trackPageview(location.pathname), [location.pathname])` inside `RouterProvider`.
- [ ] **Step 5: Add `data-section` attributes**: Home `home-hero`, `home-education`, `home-work`, `home-log`, `home-cta`; About `about-intro`, `about-education`, `about-experience`, `about-certificates`, `about-skills`, `about-cta`; Projects `projects-list`; Contact `contact-main`. Add `data-track` to the project card button (`Projects.jsx:164`, value `project:<title>`) and the certificate button (`About.jsx:116`, value `cert:<title>`).
- [ ] **Step 6: Run** `npm test && npm run lint && npm run build`. Expected: all pass. Then `preview_start` the `portfolio` server, load `/?` and confirm no console errors and that nothing is sent (dev mode is off).
- [ ] **Step 7:** Leave uncommitted. Suggested message: `Wire click and section tracking into the site`.

### Task 5: Stats script

**Files:**
- Create: `scripts/stats-lib.mjs`, `scripts/stats.mjs`
- Modify: `package.json` (script `"stats": "node scripts/stats.mjs"`)
- Test: `src/test/stats.test.js`

**Interfaces:**
- Produces: `computeStats(rows: EventRow[], knownSections: string[]): { visits: number, topClicks: {target, count, visits}[], sectionReach: {name, visits, share}[], bounce: { bounces, visits, rate }, exits: {name, count}[] }`. `sectionReach` includes every known section, zero-view ones with `visits: 0`, sorted ascending by `visits`.
- Produces: `findKnownSections(srcDir: string): string[]` (regex over `data-section="..."` in `src/**/*.jsx`).
- `share` = visits that saw the section / visits with a `pageview` of the section's page (prefix `home` → `/`, others → `/<prefix>`).
- `exits` = `extra.deepest` of the last `leave` event per visit.

- [ ] **Step 1: Write failing tests**: empty rows returns zeros with no NaN; a known section with no events appears with `visits: 0`; a visit with one pageview, no click and one section is a bounce, one with a click is not; `topClicks` sorted descending; `exits` uses the last `leave` of each visit.
- [ ] **Step 2: Run** `npx vitest run src/test/stats.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** both functions in `stats-lib.mjs`, then `stats.mjs`: load `DATABASE_URL` from `.env.local`, accept `--days N` (default 30), query rows, print four plain-text tables. Exit with a clear message if `DATABASE_URL` is missing.
- [ ] **Step 4: Run the test.** Expected: PASS.
- [ ] **Step 5:** Leave uncommitted. Suggested message: `Add npm run stats`.

### Task 6: Docs and deploy check

**Files:**
- Modify: `.env.example`, `README.md`

- [ ] **Step 1:** Add `DATABASE_URL=` to `.env.example` with a comment (set by Vercel's Neon integration; `vercel env pull .env.local`). Add a short "Analytics" section to `README.md`: what is logged, what is not, `?notrack`, `npm run stats`.
- [ ] **Step 2 (Osman, needs his account):** Vercel → Storage → add Neon free; run `scripts/schema.sql` in the Neon SQL editor; `vercel env pull .env.local`.
- [ ] **Step 3 (after Osman deploys a preview):** open the preview, click around, run `npm run stats`, confirm rows appear. This is the first real check that `/api/*` is served ahead of the `vercel.json` rewrite.
- [ ] **Step 4:** Leave uncommitted. Suggested message: `Document analytics setup`.
