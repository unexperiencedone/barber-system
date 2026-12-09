<div align="center">

<img src="docs/images/banner.png" alt="SalonChalo: book the next free barber chair near you" width="100%" />

# SalonChalo

**Book the next free barber chair near you, and know exactly when to leave.**

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?logo=supabase&logoColor=white)](https://supabase.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Status](https://img.shields.io/badge/status-Milestone_0-006948)](docs/build-log.md)
[![License](https://img.shields.io/badge/license-proprietary-555555)](LICENSE)

[How it works](#how-it-works) · [Getting started](#getting-started) · [Architecture](docs/01-architecture.md) ·
[Decisions](docs/decisions.md)

</div>

<table>
  <tr>
    <td width="72%"><img src="docs/images/landing-desktop.png" alt="The landing page on a laptop" /></td>
    <td width="28%"><img src="docs/images/landing-phone.png" alt="The landing page on a phone" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Landing page · laptop</sub></td>
    <td align="center"><sub>Landing page · phone</sub></td>
  </tr>
</table>

SalonChalo is a slot-booking app for neighbourhood barber shops and salons in India. It runs as a PWA you can
install. Customers see which salon can actually seat them soonest (ride time plus wait, not just distance), book a
slot, and follow a live tracker that tells them when to leave and warns them if the shop is running late. Shop staff
run the day from a Counter Board on a phone or tablet, with every chair, every walk-in and every payment one tap
away.

|                 | For customers                                      | For salons                                               |
| --------------- | -------------------------------------------------- | -------------------------------------------------------- |
| **Find**        | Salons ranked by minutes until you're seated       | Customers who are actually on their way                  |
| **Book**        | Real slots from live capacity, Google sign-in      | Walk-ins and bookings in one queue                       |
| **Run the day** | A live timeline: leave, arrive, in the chair, done | A Counter Board: every chair, Paid UPI / cash in one tap |

> **Status: Milestone 0 (foundation), in active development.** The customer app and the Counter Board work
> end to end against a local or cloud database. Duty, Cashbook and Shop settings are still placeholders, and the
> background worker only logs for now. See [`docs/build-log.md`](docs/build-log.md).

---

## Contents

- [What it does](#what-it-does)
- [How it works](#how-it-works)
- [Tech stack](#tech-stack)
- [Repository layout](#repository-layout)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Scripts](#scripts)
- [Working on the code](#working-on-the-code)
- [Cloud database and deployment](#cloud-database-and-deployment)
- [Documentation](#documentation)
- [License](#license)

---

## What it does

### For customers

- **Fastest + nearest.** Salons are ranked by _minutes until you're in the chair_: road time (Google Routes, with
  live traffic) + a leave margin + that shop's real queue. Each card shows "Leave by" and the wait. Salons that
  are closed or full today still show, with the time they open.
- **Map and list.** On a phone, Home has a List / Map switch. On a laptop, the map fills the screen behind a
  floating list. Pins lift when you hover their row, a ring shows how far a short ride reaches, and picking a card
  picks its pin.
- **Book in a few taps.** Pick services (Haircut, Cut + Beard, Beard, Facial…), any barber or a named one, and
  a slot from the live capacity engine. Then sign in with Google to confirm.
- **Live booking tracker.** A journey bar (Leave → Arrive → In the chair → Done) with times that move as the
  shop runs early or late. It also has a full-screen route map, an "I'm on my way" heads-up, and a "Shift / Wait
  / Cancel" choice when the shop runs late.
- **Your bookings.** Upcoming and past bookings, rebook in one tap, and an add-to-calendar file.

### For shop staff (owner, manager, barber)

- **Counter Board.** One card per chair, in chair order. Each card shows who's in the chair, a time-left bar with
  "Done by", who's waiting to pay (Paid UPI / Paid cash), and who's next (Mark here / Start). There's also a
  "+ Walk-in" button, check-in approvals, and an Up next queue. Chimes sound and an Undo bar appears after every
  action.
- **Drift watchdog.** When a cut runs over, the card asks "Is Rahul still in Raju's chair?" and offers Still
  cutting or Finished. Every booking behind it moves on its own.
- **My day (barbers).** Their own chair, who's next for them, and what they finished today, with no money shown.
- **Dashboard (owners and managers).** Today in four numbers, every chair right now, and the way into each
  screen.
- **Roles and privileges.** Each role sees only the screens and actions it's allowed. Barbers never see amounts.
  Navigation is a bottom tab bar on phones and tablets and an icon rail on laptops.

### For the field team

- **Admin.** An onboarding form to add a shop with its services, barbers, chairs, hours and UPI ID.

---

## How it works

```
 Customer phone ─┐                                   ┌─> Google Maps JS, Routes, Places
 Counter tablet ─┼─> Next.js PWA (apps/web) ─────────┤
 Admin laptop  ──┘   UI + server actions             └─> Supabase: Postgres + RLS, Auth, Realtime
                       │                                          ▲
                       └── @barber/core (all time maths) ─────────┘
                                                          Node worker (apps/worker): the 60-second tick
```

- **One place computes time.** `packages/core` is pure TypeScript with no I/O. It holds capacity, slots, delay
  prediction, the watchdog, ranking and the state machine, plus the _view models_ every screen renders. Screens
  never calculate a time themselves (decision T13). That keeps the maths in one place and makes it testable.
- **Live updates** use Supabase Realtime Broadcast behind a `live` adapter (D1). The Counter and the tracker
  refresh when the shop changes.
- **Security** is enforced in the database with row-level security. The browser only ever holds the publishable
  key. The secret key stays on the server and the worker.
- **The worker** is a small always-on Node process for the 1-minute tick (D2), because serverless functions can't
  hold a reliable loop.

Full design: [`docs/01-architecture.md`](docs/01-architecture.md). The scheduling formulae:
[`docs/02-formulae.md`](docs/02-formulae.md).

---

## Tech stack

| Layer             | Choice                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------ |
| Web app           | Next.js 16 (App Router, Turbopack), React, TypeScript 6                                                      |
| Styling           | Tailwind CSS v4, design tokens in `packages/ui/tokens.css` (the only file with raw colours)                  |
| Offline / install | Serwist service worker, web manifest (PWA)                                                                   |
| Data and auth     | Supabase: Postgres + PostGIS, row-level security, Auth (Google for customers, phone OTP for staff), Realtime |
| Maps and travel   | Google Maps JavaScript API (Advanced Markers), Routes API, Places API                                        |
| Motion            | CSS keyframes for UI motion, Remotion for the intro and "booked" films                                       |
| Background jobs   | Node worker run with `tsx`                                                                                   |
| Monorepo          | pnpm workspaces + Turborepo                                                                                  |
| Quality           | Vitest, ESLint, Prettier, a colour-contrast check, a raw-hex-colour check                                    |

---

## Repository layout

```
apps/
  web/        Next.js PWA: customer app, staff screens (/shop/[shopId]/…), admin (/admin), login
  worker/     The background tick (Milestone 0: logs which shops each tick would process)
packages/
  core/       Pure scheduling and domain logic: the ONLY place times are calculated
  db/         Supabase migrations, seed, sample data, generated types, DB adapters
  ui/         Design tokens and shared components
docs/         Architecture, formulae, decision record, build log
scripts/      Repo checks (e.g. no raw hex colours outside tokens.css)
```

Inside `apps/web`:

| Path                        | What                                                                                                      |
| --------------------------- | --------------------------------------------------------------------------------------------------------- |
| `app/page.tsx`              | The landing page at `/` (install button, what the app does)                                               |
| `app/(customer)/`           | Home `/home`, Map, salon page `/s/[slug]`, booking `/book/[shopId]`, tracker `/b/[id]`, Bookings, Account |
| `app/(shop)/shop/[shopId]/` | Dashboard, Counter, My day, Duty, Cashbook, Settings                                                      |
| `app/(admin)/admin/`        | Shop list and onboarding                                                                                  |
| `app/dev/`                  | Design previews (tokens, motion, journey bar). These pages return 404 in production                       |
| `components/`               | Screens' building blocks (`kit.tsx` holds the shared parts)                                               |
| `lib/copy.ts`               | Every word on screen, in one place                                                                        |
| `lib/data.ts`               | Server-side loaders: database → core view models                                                          |
| `remotion/`                 | The intro and "booked" films                                                                              |

---

## Getting started

### Prerequisites

- **Node.js 22+** and **pnpm 10** (`corepack enable` sets up the pinned version)
- **Docker**, for the local Supabase stack
- _Optional:_ Google Cloud keys for the map, routes and Google sign-in. Without them the app falls back to
  straight-line travel times and the key-free map plan.

### 1. Install

```bash
pnpm install
```

### 2. Configure

```bash
cp .env.example .env
```

Fill it in using [Environment variables](#environment-variables) below. For local work you need the Supabase URL
and keys (step 3 prints them) and `NEXT_PUBLIC_ENABLE_DEMO_LOGIN=true`.

> Values with shell-special characters (`$ & ! # ;` …) must be in **single quotes** in `.env`, e.g.
> `SUPABASE_DB_PASSWORD='p@ss&word'`. The db scripts source this file with `sh`.

### 3. Start the local database

```bash
pnpm db:start      # starts Supabase in Docker, applies migrations and the seed
pnpm db:status     # prints the local API URL and the publishable / secret keys for .env
```

The seed builds a **live demo day around the moment you run it**: three shops near Kakadeo, Kanpur, with barbers on
duty, bookings in progress and a queue. To get a fresh day, rebuild the local database with `pnpm db:reset`.
This drops and re-creates the **local** database only.

### 4. Run

```bash
pnpm dev           # web on http://localhost:3000 (landing page; the app is /home), plus the worker
```

### 5. Sign in with the demo users (local only)

With `NEXT_PUBLIC_ENABLE_DEMO_LOGIN=true`, the sign-in page shows a **Dev demo sign-in** box:

| Button     | Opens                                    |
| ---------- | ---------------------------------------- |
| `customer` | The customer app, signed in              |
| `owner`    | Style Point Salon: Dashboard, Counter, … |
| `manager`  | Style Point Salon, manager privileges    |
| `raju`     | Barber Raju: My day, Counter             |
| `admin`    | Field admin: all shops, onboarding       |

Staff can also use phone OTP with the test numbers in `packages/db/supabase/config.jsonc` (code `123456`). Demo
users and their known password exist **only** in the local seed and are never created in the cloud.

---

## Environment variables

All of them live in one `.env` at the repo root, read by the web app, the worker and the Supabase CLI.
[`.env.example`](.env.example) documents each one.

| Variable                                                                              | Where             | Purpose                                                                  |
| ------------------------------------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`                    | browser           | Supabase project and its public key (RLS applies)                        |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY`                                                 | server, worker    | Same project, secret key. **Never** expose it to the browser             |
| `SUPABASE_DB_PASSWORD`                                                                | your machine only | For `supabase db push` and the sample-data script. Not needed at runtime |
| `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID`, `…_SECRET`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | auth              | Google sign-in for customers                                             |
| `SUPABASE_AUTH_SMS_TWILIO_AUTH_TOKEN`                                                 | auth              | SMS for staff OTP in production                                          |
| `GOOGLE_ROUTES_API_KEY`                                                               | server            | Road travel times. Empty = straight line at 15 km/h                      |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, `NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID`                   | browser           | The map (restrict the key by HTTP referrer)                              |
| `NEXT_PUBLIC_DEFAULT_LAT`, `NEXT_PUBLIC_DEFAULT_LNG`                                  | browser           | Where "you" are before location is shared                                |
| `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPPORT_EMAIL`           | browser           | Branding, absolute links, contact on /privacy and /terms                 |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`                                                | browser           | Google Search Console ownership tag (optional)                           |
| `NEXT_PUBLIC_ENABLE_DEMO_LOGIN`                                                       | dev               | Shows the demo sign-in buttons. Ignored in production builds             |
| `WORKER_TICK_MS`                                                                      | worker            | Tick interval                                                            |
| `REDIS_URL`, `…VAPID…`, `SENTRY_DSN`                                                  | later             | Holds/locks, Web Push, error tracking (later milestones)                 |

Never commit `.env`. It's ignored by git, and only `.env.example` (placeholders only) is tracked.

---

## Scripts

Run from the repo root.

| Command                                   | What it does                                                                 |
| ----------------------------------------- | ---------------------------------------------------------------------------- |
| `pnpm dev`                                | Web app and worker in watch mode                                             |
| `pnpm build`                              | Production build of every package                                            |
| `pnpm test`                               | All unit tests (core, db, ui, worker) and the colour-contrast check          |
| `pnpm typecheck`                          | TypeScript across the monorepo                                               |
| `pnpm lint`                               | ESLint and the raw-hex-colour check                                          |
| `pnpm format` / `pnpm format:check`       | Prettier                                                                     |
| `pnpm db:start` / `db:stop` / `db:status` | Local Supabase stack                                                         |
| `pnpm db:reset`                           | Rebuild the **local** database from migrations and the seed (fresh demo day) |
| `pnpm db:test`                            | Database tests (RLS and functions)                                           |
| `pnpm db:types`                           | Regenerate the database TypeScript types                                     |
| `pnpm --filter @barber/web motion`        | Open Remotion Studio for the films                                           |

---

## Working on the code

These rules keep the product consistent. The reasoning behind each is in
[`docs/decisions.md`](docs/decisions.md).

1. **Times come from core.** If a screen needs a time, add it to a view model in `packages/core` and test it there.
2. **Colours come from tokens.** Raw hex colours are only allowed in `packages/ui/tokens.css`, and `pnpm lint`
   fails otherwise. Status is never shown by colour alone: there's always an icon and a word.
3. **Words come from `lib/copy.ts`.** Keep them plain enough to read at a glance across a busy shop.
4. **Every privilege is checked twice**: in the UI (`can(actor, …)`) and in the database (RLS).
5. **Respect reduced motion.** All animation is turned off for people who ask their device for less motion.
6. **Before you push**, `pnpm typecheck && pnpm lint && pnpm test` should all pass.

Commit messages follow Conventional Commits: `feat(web): …`, `fix(core): …`, `docs: …`, `chore(db): …`.

---

## Cloud database and deployment

**Planned hosting** (architecture §8): the web app on **Vercel**, the worker on **Railway** (or Render), and
**Supabase** in the Mumbai region.

### Database (Supabase cloud)

```bash
# from packages/db, with PGPASSWORD set to your database password
supabase db push --remote="postgresql://postgres.<ref>@aws-1-<region>.pooler.supabase.com:5432/postgres"
```

Use the IPv4 session pooler. The direct `db.<ref>` host is IPv6-only. Sample salons for design work on a cloud
database (no users, no bookings, safe to run again) are in
[`packages/db/supabase/sample/kalyanpur-salons.sql`](packages/db/supabase/sample/kalyanpur-salons.sql), and its
header has the command. **Remove them before launch.**

### Web app (Vercel)

1. Import the repo. Set the root directory to `apps/web`; the pnpm workspace is detected.
2. Add the browser and server variables from the table above. **Not** `SUPABASE_DB_PASSWORD`, and **not**
   `NEXT_PUBLIC_ENABLE_DEMO_LOGIN`.
3. Set `NEXT_PUBLIC_SITE_URL` to the deployed URL. Add that URL to:
   - Supabase → Authentication → URL configuration (Site URL and redirect URLs)
   - your Google OAuth client's authorised JavaScript origins and redirect URIs
   - the HTTP-referrer restriction of the Maps browser key

### Search and install

- **Search:** public pages (the landing page `/`, Home `/home`, Map, salon pages, Privacy, Terms) have canonical links, link
  previews and structured data (`WebSite` with the site's name on Home; `HairSalon` on each salon page).
  Personal and staff pages are `noindex` and kept out by `robots.txt`. The sitemap is at `/sitemap.xml`.
- **After the first deploy:** add the domain to Google Search Console, verify it with
  `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`, and submit `https://<domain>/sitemap.xml`.
- **Install:** the landing page `/` and Account have an Install button: Chrome's own prompt on Android and laptops, the
  Share → Add to Home Screen steps on iPhone.

### Worker

Run `pnpm --filter @barber/worker start` on any always-on Node 22 host, with `SUPABASE_URL`, `SUPABASE_SECRET_KEY`
and `WORKER_TICK_MS`.

---

## Documentation

| Doc                                                  | What's in it                                                                              |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| [`docs/01-architecture.md`](docs/01-architecture.md) | System design, data model, environments, decisions to agree                               |
| [`docs/02-formulae.md`](docs/02-formulae.md)         | Capacity, slots, delay prediction, ranking: every formula with symbols and examples       |
| [`docs/decisions.md`](docs/decisions.md)             | The decision record (D·, T·, B·, M0-·): what was decided, why, and where it lives in code |
| [`docs/decision-tree.md`](docs/decision-tree.md)     | How the decisions depend on each other                                                    |
| [`docs/build-log.md`](docs/build-log.md)             | What was built, step by step                                                              |

---

## License

Copyright © 2026 Aakshant Kumar. **All rights reserved.** This is proprietary software. The source is visible on
GitHub, but you may not copy, use, modify, distribute or host it without written permission. See
[`LICENSE`](LICENSE).
