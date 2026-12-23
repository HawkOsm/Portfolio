<div align="center">

# osmansahinguler.vercel.app

**Personal portfolio of Osman Şahin Güler** — Software Engineering student at Yaşar University.

[![Live site](https://img.shields.io/badge/live-osmansahinguler.vercel.app-0D318C?style=flat-square&labelColor=0B0B0B)](https://osmansahinguler.vercel.app)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=white&labelColor=0B0B0B)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white&labelColor=0B0B0B)](https://vite.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white&labelColor=0B0B0B)](https://tailwindcss.com)
[![License: MIT](https://img.shields.io/badge/code-MIT-9A9EA3?style=flat-square&labelColor=0B0B0B)](LICENSE)

</div>

## Contents

[About](#about) · [Features](#features) · [Tech stack](#tech-stack) · [Getting started](#getting-started) · [Project structure](#project-structure) · [Editing content](#editing-content) · [Design system](#design-system) · [Analytics](#analytics) · [Deployment & automation](#deployment--automation) · [License](#license)

## About

The design comes from one sentence on the About page: "Curious how things work, and why they
break." My portrait is drawn as thousands of small tiles that come apart when you move the mouse
over them or scroll away, and the same tiles return on every page. It is built from scratch, with no
template and no UI kit. The site covers my projects (autonomous UAV, Linux tooling, a
project-management platform, an error logger, an RSVP reader), education, experience and
certificates, with a contact form that needs no backend.

**Live:** [osmansahinguler.vercel.app](https://osmansahinguler.vercel.app)

## Features

- **Four routes** (Home, About, Projects, Contact) on a small custom history-API router
  (`src/router.jsx`), no routing library. The next page runs in over the old one, tiles first, in browsers
  with view transitions. A link to `/projects#<id>` lands on that project.
- **Projects** are plain links to their GitHub repositories, with no pop-up in between.
- **The portrait** is a normal picture that hand-written WebGL replaces with tiles
  (`src/lib/takeApart.js`). It stays a whole picture with `prefers-reduced-motion`, without WebGL
  and on devices too slow to draw the tiles.
- **Emblems:** every project gets its own sign, drawn from its id (`src/components/Emblem.jsx`).
- **Certificates** are a gallery on the About page. One with an official page opens it; the others open in a viewer.
  A weekly workflow checks that the official pages are still there.
- **Contact form** via EmailJS. The result appears beside the button. If sending fails, the message gives my email address.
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

**Environment variables** — the contact form works without any: its EmailJS ids are in
`src/pages/Contact.jsx`. To send through another account, copy `.env.example` to `.env.local` and
fill in the three keys. `DATABASE_URL` is only needed locally for `npm run stats`
(see [Analytics](#analytics)).

## Project structure

```
api/
├── track.js        Vercel function: validates and stores analytics events
└── _lib/           validate.js — shape and length checks for incoming batches
src/
├── pages/          Home, About, Projects, Contact — one file per route
├── sections/       Navbar, Footer — shared across every page
├── components/     Portrait, Emblem, Logo, OutSign, ProjectRow, Profiles, CertificateOverlay
├── constants/      Most of the site content, in one file
├── lib/            takeApart.js (portrait tiles), track.js (client-side analytics)
├── test/           Vitest setup and tests: pages, portrait, router, contact form, analytics
├── App.jsx         Puts the header and the footer around every page
├── index.css       Design tokens and styles
├── main.jsx        Entry point
└── router.jsx      History-API router (Link, useRouter, RouterProvider)
scripts/            content-refresh.mjs (monthly workflow), check-certificates.mjs (weekly workflow),
                    stats.mjs + stats-lib.mjs (`npm run stats`), schema.sql
public/assets/      Icons, project images, certificates, portrait
```

## Editing content

The projects, experience, education, certificates, skills (`instruments`), email address and
profiles live in `src/constants/index.js`. The sentences that belong to one page are in that page's file in
`src/pages/`.

- A project shows its `title` (the part before " — "), its `tag`, its `short` sentence and its
  `link`. The order of the list is the order on the Projects page.
- Home shows the two projects whose ids are at the top of `src/pages/Home.jsx`.
- A certificate needs its full `image` and a small `thumb`, 760 px wide:
  `magick big.png -resize 760x -quality 74 thumbs/name.webp`.
- With a `verifyUrl` it opens that page instead of the viewer. Add `verifyText`, words the page shows
  only while the certificate is there: these sites answer 200 even for a certificate they do not have.
  `node scripts/check-certificates.mjs` opens every link; GitHub runs it every Monday
  (`.github/workflows/check-certificates.yml`) and emails you when one fails.
  The ministry's site (TEKNOFEST) does not answer GitHub, which is abroad (`closedAbroad`): run the script at
  home for it. Such a certificate opens in the viewer, which has the link to the official page.
- The other project fields (`num`, `role`, `body`, `problem`, `built`, `sections`, `stack`, `logos`,
  `image`, `video`, `todo`) and `techIcons` are still in the file, but no page shows them.

## Design system

The two colours are the two lights on the face: blue and coral, on a night-blue ground. Sections
have flat colours and break off in tiles at their upper edge (`.broken-edge`). Anything you point at
answers with tiles.

The tokens are in `@theme` in `src/index.css`:

| Token | Value | Role |
|---|---|---|
| `--color-ground` | `#080b1f` | Page background, and text on light colours |
| `--color-blue` | `#2440ee` | Blue sections |
| `--color-coral` | `#ff7a4d` | Titles, the footer and anything pointed at |
| `--color-ice` | `#e3ebff` | The light section on About |
| `--color-text` | `#f1f4ff` | Text |
| `--color-soft` | `#bac5ee` | Quieter text |
| `--color-alarm` | `#ffd0bd` | "Sending failed" in the contact form |
| `--font-sans` | `"Commissioner", "Segoe UI", sans-serif` | All text |
| `--breakpoint-md` | `54rem` | Narrower screens get the phone layout |

**Type:** [Commissioner](https://fonts.google.com/specimen/Commissioner) from Google Fonts. Titles
turn up its flare axes (`FLAR`, `VOLM`), which gives the letters their widening ends.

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
  rewrite in `vercel.json`). The EmailJS variables are optional there too.
- **Dependabot** — monthly grouped dependency updates (`.github/dependabot.yml`).
- **Content refresh** — on the 1st of each month `.github/workflows/content-refresh.yml`
  runs `scripts/content-refresh.mjs`, which asks GitHub Models whether the text in
  `src/constants/index.js` is stale given recent public GitHub activity. If so, the build is
  verified and a PR is opened for review. Nothing is pushed to `main` automatically.

## License

The [MIT license](LICENSE) covers the code only. The text, my photo, the certificates and the other
images in `public/assets`, and my personal branding are © Osman Şahin Güler. Please don't reuse them.
The logos in `public/assets/icons` belong to their owners.
