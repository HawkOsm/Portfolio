<div align="center">

# osmansahinguler.vercel.app

**Personal portfolio of Osman Şahin Güler** — Software Engineering student at Yaşar University — Backend & MLOps.

[![Live site](https://img.shields.io/badge/live-osmansahinguler.vercel.app-5EE6C4?style=flat-square&labelColor=0C0D0E)](https://osmansahinguler.vercel.app)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=white&labelColor=0C0D0E)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white&labelColor=0C0D0E)](https://vite.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white&labelColor=0C0D0E)](https://tailwindcss.com)
[![License: MIT](https://img.shields.io/badge/code-MIT-9A9EA3?style=flat-square&labelColor=0C0D0E)](LICENSE)

</div>

## Contents

[About](#about) · [Features](#features) · [Tech stack](#tech-stack) · [Getting started](#getting-started) · [Project structure](#project-structure) · [Editing content](#editing-content) · [Design system](#design-system) · [Analytics](#analytics) · [Deployment & automation](#deployment--automation) · [License](#license)

## About

A dark, detection-HUD identity built from scratch — no template, no UI kit. The site covers
my projects (autonomous UAV, Linux tooling, a project-management platform, an error logger,
an RSVP reader), education, experience and certificates, with a contact form
that needs no backend.

**Live:** [osmansahinguler.vercel.app](https://osmansahinguler.vercel.app)

## Features

- **Four routes** — Home, About, Projects, Contact — on a small custom history-API router
  (`src/router.jsx`), no routing library. Project rows deep-link into `/projects#<id>`.
- **Hero** with a canvas "digital rain" backdrop, a HUD status line and a live stats strip.
  A wheel tick past the hero glides to the next section; trackpad and touch scrolling are untouched.
- **Scroll-reveal motion** via a small `IntersectionObserver` hook. Everything respects
  `prefers-reduced-motion` (rain pauses, hero snap is disabled).
- **Certificates gallery** and project case studies (problem / what was built / stack).
- **Contact form** via EmailJS; without keys it degrades gracefully and shows the direct email address.
- **Privacy-friendly analytics** — cookieless click and scroll tracking into my own Neon
  database, off for Do Not Track and `?notrack` (see [Analytics](#analytics)).
- **No heavy dependencies** — no router, animation or canvas library.

## Tech stack

| | |
|---|---|
| Framework | [React 19](https://react.dev) · [Vite](https://vite.dev) |
| Styling | [Tailwind CSS v4](https://tailwindcss.com) with design tokens in `src/index.css` |
| Contact | [EmailJS](https://www.emailjs.com) |
| Analytics | [Neon](https://neon.com) Postgres + a Vercel function (`api/track.js`) |
| Quality | [Vitest](https://vitest.dev) + Testing Library · ESLint |
| Hosting | [Vercel](https://vercel.com) |

## Getting started

Requires Node.js 22.23.4+ or 24.22.1+ (the October 2026 security releases, which fix the Brotli
RCE [CVE-2026-111497](https://nodejs.org/en/blog/vulnerability/october-2026-security-releases)).
CI uses the latest 22.x.

```bash
git clone https://github.com/HawkOsm/Portfolio.git
cd Portfolio
npm install
npm run dev        # http://localhost:5173
```

| Script | What it does |
|---|---|
| `npm run dev` | Dev server with HMR |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | ESLint |
| `npm test` | Vitest, single run |
| `npm run stats` | Print click, scroll and bounce stats from the analytics database |

**Environment variables** — the contact form needs three EmailJS keys. Copy `.env.example`
to `.env.local` and fill them in. `DATABASE_URL` is only needed locally for `npm run stats`
(see [Analytics](#analytics)).

## Project structure

```
api/
├── track.js        Vercel function: validates and stores analytics events
└── _lib/           validate.js — shape and length checks for incoming batches
src/
├── pages/          Home, About, Projects, Contact — one file per route
├── sections/       AnnouncementBar, Navbar, Footer — shared across every page
├── components/     MatrixRain, Reveal, Alert, TechBadge
├── constants/      All site content in one file
├── hooks/          useInView, useAlert, useHeroSnap
├── lib/            track.js — client-side analytics (batching, sendBeacon)
├── test/           Vitest setup, the contact-form test and the analytics tests
└── router.jsx      History-API router (Link, useRouter, RouterProvider)
scripts/            content-refresh.mjs (monthly workflow), stats.mjs + stats-lib.mjs (`npm run stats`), schema.sql
public/assets/      Icons, project images, certificates, portrait
```

## Editing content

All copy lives in `src/constants/index.js` — projects, experience, education, certificates,
socials, HUD values. Edit it without touching components.

- **Tech logos** are mapped once in `techIcons` (files under `public/assets/icons/`); any
  project `stack` / `logos` entry that matches renders with its logo.
- A project's optional `todo` list renders a dashed "TODO — fill in" box on the Projects
  page for numbers and media only the author can supply. An empty list hides it.

## Design system

| Token | Value | Role |
|---|---|---|
| Ink | `#0C0D0E` | Background |
| Panel | `#141517` | Raised surfaces (contact card) |
| Line / Border | `#1D1F22` / `#2A2B2F` | Hairlines / component borders |
| Paper | `#ECEEF0` | Headings |
| Body / Muted / Faint | `#C3C6CA` / `#9A9EA3` / `#6B6F74` | Body copy → secondary → labels |
| Accent / Accent hover | `#5EE6C4` / `#7AF0D3` | Mint — CTAs, links, highlights |
| Warn | `#E4572E` | "TODO — fill in" callouts |

**Type:** [Space Grotesk](https://fonts.google.com/specimen/Space+Grotesk) (display) ·
[Inter](https://fonts.google.com/specimen/Inter) (body) ·
[Spline Sans Mono](https://fonts.google.com/specimen/Spline+Sans+Mono) (HUD labels)

## Analytics

The site records a few anonymous events so I can see which projects and sections get
attention. The tracker sets no cookies and loads no third-party scripts.

**What is logged**

- Page views.
- Clicks: a short label (button text or a `data-track` value) and, for links, the `href`.
- Which page sections scrolled into view, once per page view.
- On leaving a page: seconds spent on it and the deepest section reached.

Events are batched and sent with `navigator.sendBeacon` (falling back to `fetch` with `keepalive`) to `/api/track`, a Vercel function
that stores them in a Neon Postgres table `events` (schema in `scripts/schema.sql`).

**What is not logged** — the events table stores no IP address, user agent, cookie or fingerprint.
A random visit id lives in `sessionStorage` and is gone when the tab closes. The site also runs
Vercel's own page-view analytics (`@vercel/analytics`), which the opt-outs below do not control.

**Opting out** — tracking is off in dev builds, when the browser sends Do Not Track, and in any
browser where you have opened a page with `?notrack` (it stores `localStorage.notrack = '1'`).

**Reading the results**

```bash
npm run stats              # last 30 days
npm run stats -- --days 7  # last 7 days
```

It prints top clicks, section reach (sections nobody saw are marked `NEVER SEEN`), bounce rate
and exit sections. A bounce is a visit with exactly one page view, no clicks and at most one
section seen.

**Setup**

1. In Vercel, open the project, then Storage, and add Neon (free tier). This sets
   `DATABASE_URL` on the project.
2. Run `scripts/schema.sql` once in the Neon SQL editor.
3. For `npm run stats`, run `vercel env pull .env.local` to get `DATABASE_URL` locally.

`/api/track` only accepts same-origin POSTs and `vite dev` does not serve `/api`, so check it
end to end on a Vercel deployment.

## Deployment & automation

- **Vercel** — pushes to `main` deploy automatically (`npm run build`, output `dist/`, SPA
  rewrite in `vercel.json`). Set the EmailJS variables in the Vercel project settings.
- **Dependabot** — monthly grouped dependency updates (`.github/dependabot.yml`).
- **Content refresh** — on the 1st of each month `.github/workflows/content-refresh.yml`
  runs `scripts/content-refresh.mjs`, which asks GitHub Models whether the text in
  `src/constants/index.js` is stale given recent public GitHub activity. If so, the build is
  verified and a PR is opened for review. Nothing is pushed to `main` automatically.

## License

Code is [MIT licensed](LICENSE). The content — text, images and personal branding — is
© Osman Şahin Güler and not covered by the license.
