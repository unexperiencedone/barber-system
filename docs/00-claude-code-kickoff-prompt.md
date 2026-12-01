# Claude Code kickoff prompt — Milestone 0 (foundation) · FINAL v1 (30 Nov 2026)

Paste everything inside the block below into Claude Code, started from the project root
(`barber_slot_booking_system/`).

````text
You are starting the build of a barber slot-booking PWA. The design is already agreed and lives in this repo:

- docs/01-architecture.md        — architecture, data model, Redis keys, flows, decisions D1–D8, §11 review decisions
- docs/02-formulae.md            — every scheduling formula and parameter (the source of truth for all time maths)
- wireframes/wireframes.html     — Stage 1 screens (C1–C8 customer, S1–S6 shop, A2 admin)
- wireframes/ui-ux-directions.html — chosen UI direction (see "Provisional design choices" below)
- wireframes/ui-palettes.html    — chosen palette: "3 · Barber Pole"

Read all of them fully before doing anything. If anything in them conflicts, stop and ask me — do not guess.

## Goal of this session: Milestone 0 — foundation
Build the foundation plus a swappable design-token layer. Do NOT build finished screens yet.

1. Monorepo scaffold (pnpm workspaces + Turborepo, TypeScript strict everywhere)
   - apps/web     Next.js (App Router, latest stable), Tailwind, shadcn/ui, PWA manifest + service worker (Serwist)
   - apps/worker  Node + TypeScript tick worker (runs every 60 s; for now only logs which shops it would process)
   - packages/core  pure TypeScript domain logic, zero framework imports, Vitest
   - packages/db    Supabase migrations, seed, generated types
   - packages/ui    design tokens + shared shadcn components
2. packages/core — implement and unit-test the formulae from docs/02-formulae.md:
   - capacity (lanes = min(barbers on duty, chairs) + station limits)
   - duration (base × speed factor + max buffer, rounded UP to 5 min; add-ons)
   - slots (feasible starts on the 10-MIN grid, min lead, holds, "any barber" assignment with tie-breaks)
   - predict (cascading predicted start P_k and delay δ_k; reassign-before-shift)
   - alerts (time-to-leave, debounce rules, delay ladder)
   - watchdog (5-min extensions, chime at 3, pause at 5, auto-close on next start)
   - nearby ranking ("free slots near you": Score = travel + margin + wait) — this also powers the Home hero card
   - day auto-close rule (AllFree AND NoLine AND NOT Held)
   - booking state machine with allowed transitions and guards
   - typed command set: set_status, mark_arrived, start, add_service, walk_in, free_chair, complete, undo
   Every parameter in §12 of the formulae doc must be a named, overridable config value, not a magic number.
   Tests must include the §11 worked example exactly, plus edge cases: overlap, station limit, break in the
   middle of a slot, overrun cascade, no-show, early/late window boundaries, auto-close held vs not held.
   Inject the clock (no Date.now() inside core). All times in UTC internally; shop timezone Asia/Kolkata.
3. packages/db — Supabase SQL migrations for every table in docs/01-architecture.md §3:
   PostGIS + btree_gist, the no_barber_overlap exclusion constraint, enums, indexes (GIST on shops.geo),
   RLS policies per §6 via a has_role(shop_id, roles[]) helper, money as integer paise.
   Seed: one demo shop "Style Point Salon" in Kanpur with 4 chairs, 1 wash basin, 1 facial room,
   barbers Raju / Vikash / Aman with skills, and services Haircut ₹150 20m, Beard ₹80 10m, Hair wash ₹60 10m,
   Facial ₹400 40m (buffers per formulae doc). Add 2 more nearby demo shops so "free near you" has data.
   Generate TypeScript types into packages/db.
4. Live updates — a `live` adapter in core (publish/subscribe interface) with a Supabase Realtime Broadcast
   implementation. Screens must only ever talk to the adapter (decision D1).
5. Travel time — a `travel` interface with a Google Routes API (traffic-aware) implementation and a
   straight-line fallback (distance ÷ 15 km/h, rounded up to 5 min) used when there is no API key or no location.
6. Design tokens (packages/ui) — see "Provisional design choices". Implement them as semantic CSS variables
   + a Tailwind theme + shadcn theme mapping, in ONE file (packages/ui/tokens.css or tokens.ts). No component,
   page or style may use a raw hex value. Swapping the whole palette must mean editing only that file.
   Add a /dev/tokens page that renders every token, the status badges and buttons, so a palette swap can be checked at a glance.
7. apps/web — route skeletons from §2.1 (customer: Home, Maps, Bookings, Account, shop, book, tracker;
   shop: counter, day, cashbook, settings; admin: shops, new shop). Keep them simple, but structure the Home and
   tracker routes the way the chosen direction describes (sections in the right order, real seeded data, tokens applied).
   Pixel polish comes in Milestone 1.
   Customer auth: browse without login; Google sign-in only at booking (Supabase OAuth). Staff auth: phone OTP.
8. Tooling: ESLint + Prettier (with a lint rule or check that bans raw hex colours outside the tokens file),
   `.env.example` listing every variable (no real secrets anywhere), GitHub Actions CI running typecheck, lint
   and tests, and a root README with local setup (Supabase CLI, pnpm, how to run web + worker + tests).

## Locked decisions (do not change)
- Stage 1 scope only. No voice, no QR check-in, no cross-shop failover, no self-learning speed (s_b = 1.0).
- Any barber only (no customer barber choice yet). "Start next" is always a manual tap.
- 10-minute grid for slot start times; durations, buffers and watchdog extensions in 5-minute steps.
- Only packages/core calculates times. UI, worker and future AI only call commands.
- Check-in is the "I'm here" button + counter approval (D5, assume this unless I say otherwise).

## Provisional design choices (WILL PROBABLY CHANGE — build so they are cheap to change)
The UI direction and palette below are our current choice, not final. Expect changes after real shop and
customer testing. Treat them as configuration: tokens and layout components, never hard-coded.

UI direction (see wireframes/ui-ux-directions.html):
- Customer app = Direction A. A1 Home: location + bell; "What would you like done today?" service tiles
  (Haircut, Cut+Beard, Beard, Facial; default = last service); a hero card that updates per tile with the best
  slot (chair time, leave-by time, one-tap Book); search; Free near you; Previous bookings with Rebook;
  bottom nav Home · Maps · Bookings · Account. A2 tracker: full countdown ring "minutes until you leave",
  delay badge, I'm here, Cancel.
- Counter Board (tablet landscape) = X · Lane tiles: one big tile per barber; phone portrait stacks lanes.

Palette "3 · Barber Pole" (semantic token → value):
  --color-bg #FFFFFF        --color-surface #F5F6FA   --color-text #1B1B1F   --color-text-muted #62646E
  --color-border #E1E3EA    --color-primary #1B4F9C   --color-on-primary #FFFFFF  (navigation, tiles, secondary buttons)
  --color-action #D7263D    --color-on-action #FFFFFF (Book, Paid & Done, Start next, countdown ring)
  --color-ok #1E7A46 / bg #E3F3EA      --color-warn #8A5A00 / bg #FDF0D2      --color-late #9F1239 / bg #FCE7EE
  --color-neutral-badge: border + text-muted (break / off)
  Counter Board uses the same light tokens for now (a dark variant may be added later).
Rules: status is never shown by colour alone (always text or an icon). Times use tabular numerals.
Tap targets ≥ 48 px (Counter Board ≥ 56 px). Meet WCAG AA contrast; write a test or script that checks each
text/background token pair and fails CI below 4.5:1 for body text.
Still undecided (leave sensible defaults, make each a setting): language (English / Hinglish / हिन्दी),
dark mode, haptics and chimes, logo.
App name: working name "SalonChalo" (tagline "Chalo, kursi ready hai"), NOT final until trademark and domain checks are done.
Keep the name in ONE config value (e.g. packages/ui/brand.ts) and never hard-code it in components, the manifest or copy.

## How to work
- First reply with a short plan (folders, packages, milestones inside this session) and wait for my OK.
- Then work in small steps. Make one git commit per logical step with clear messages (init the git repo if needed).
- Write tests before or with each core module. Run them. Don't move on with failing tests.
- Keep a running docs/build-log.md: what was done, decisions made, anything that deviates from the docs and why.
- Don't add libraries beyond what the docs imply without telling me why.
- When done, give me: what works, how to run it, test results, and the open questions for Milestone 1 (UI polish).

## Done when
- `pnpm install && pnpm test` passes, with core coverage above 90%, and the contrast check passes.
- `supabase start` + migrations + seed apply cleanly. Inserting an overlapping booking for the same barber is rejected.
- `pnpm dev` starts web and worker. Home, tracker and counter routes render seeded data with the tokens applied.
- Changing one value in the tokens file visibly changes every screen, and no raw hex values exist elsewhere.
- CI is green.
````

## After Milestone 0

- **M1:** Counter Board polish (S2–S6) in direction X, then customer Home + tracker polish in direction A. Re-check the palette on a real tablet in a real shop.
- **M2:** full customer flow (C1–C8) + Web Push
- **M3:** worker tick fully wired (watchdog, alerts, no-show, auto-close) + pilot metrics
