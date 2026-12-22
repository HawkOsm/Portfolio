# Click and visibility tracking: design

Date: 2026-12-21. Status: waiting for approval.

## Intent
Osman wants to see which parts of the portfolio get attention, which get a glance and a
bounce, and which are never seen. The data feeds decisions about what to cut or reorder.
It must cost nothing.

## Goals
- Log clicks (links, buttons, project cards, certificates, contact form submit).
- Log which sections each visit actually scrolled into view.
- Answer three questions with one command: most clicked, where visits stop, never seen.
- Stay on free tiers (Vercel Hobby + Neon free Postgres).

## Non-goals
- No dashboards, heatmaps or session replay.
- No public stats page.
- No cookies, no IP storage, no cross-visit identity.

## Anti-goals (a failure even if it works)
- Slowing the page or adding a consent banner.
- Anything that lets a stranger read the data.
- Junk requests filling the free database.

## Approaches considered
- **A. Own logger: Vercel function + Neon Postgres.** Chosen by Osman. Full control over what counts as "seen"; per-visit rows allow real bounce analysis.
- B. PostHog / Umami. Ready-made charts, but third-party script, tracker warnings, still needs custom code for section views.
- C. Redis counters. Cheapest, but totals only, so bounces cannot be computed.

## Design

**Client** (`src/lib/track.js`, started once from `App.jsx`)
- Random visit id in `sessionStorage` (gone when the tab closes). No cookies.
- One delegated `click` listener on `document`. For the nearest `a`, `button` or `[data-track]`, label = `data-track` if present, else `aria-label`, else trimmed text (60 chars); links also send `href`.
- Section views: elements marked `data-section="name"` are watched with `IntersectionObserver`; each name is sent once per page view when 50% visible. I add `data-section` to every section on Home, About, Projects and Contact, since many have no id today.
- `pageview` on load and on every router navigation (hooked into `RouterProvider.navigate` and `popstate`).
- `leave` on `pagehide` with seconds on page and the deepest section reached.
- Events are batched and sent with `navigator.sendBeacon` (fallback `fetch keepalive`). Failures are silent.
- Off in dev (`import.meta.env.DEV`) and for the owner: visiting any page with `?notrack` sets a `localStorage` flag that disables tracking in that browser. Also off when Do Not Track is set.

**Server** (`api/track.js`, a Vercel function)
- `POST` only. Rejects other origins than the production host, bodies over 4 KB, more than 20 events per batch, unknown event types. All strings truncated. Rows written with the `@neondatabase/serverless` driver.
- Table `events(id, ts, visit, type, path, target, extra)`. Created by `scripts/schema.sql`, run once by hand.
- IP address and user agent are not stored.

**Reading results** (`npm run stats`, `scripts/stats.mjs`)
- Reads `DATABASE_URL` from `.env.local` and prints, for the last 30 days (adjustable): top clicks, section reach (share of visits that saw each section, with zero-view sections listed), bounce rate, and the last section reached before leaving.
- Bounce, my definition: one page view, no clicks, and the visit never reached past the first section.
- No public surface, so no auth code.

## Constraints and risks
- `vercel.json` rewrites everything to `index.html`. Vercel serves `/api/*` functions before rewrites, so this should work. I'll verify on a preview deploy.
- Vite's dev server does not run `/api`, so the end-to-end path is tested only on Vercel (tracker logic and handler validation are unit-tested with vitest).
- The endpoint is public, so someone could post junk. Limits above cap the damage; a per-visit rate limit is left out for now. Neon free tier is 0.5 GB, and these rows are tiny.
- Vercel Hobby is for non-commercial use, which fits a personal portfolio.

## Left to the builder
Exact column types, batching interval (about 2 s), file layout inside `src/lib`, the wording of the stats output.

## Setup steps for Osman (needs his account, not code)
1. Vercel → Storage → add Neon (free). It sets `DATABASE_URL` in the project.
2. Run `scripts/schema.sql` once in the Neon SQL editor.
3. `vercel env pull .env.local` so `npm run stats` works.

## My calls (change any of these)
Bounce definition; `?notrack` owner opt-out; CLI stats instead of a page; 50% visibility threshold; no rate limit; one new dependency (the Neon driver).
