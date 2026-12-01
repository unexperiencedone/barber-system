# Build log

A running record of what was built, decisions made while building, and anything that deviates from the design docs.
Decisions are explained in full in `decisions.md`; this log says *when* and *where* they landed.

## Milestone 0 — foundation

### Step 0 · Decisions recorded (1 Dec 2026)
- Resolved review questions Q1–Q3 and A–C with the product owner. Recorded in `decisions.md` (M0-*), applied to
  `02-formulae.md` v0.4 and `01-architecture.md` v0.4, drawn in `decision-tree.md`.

### Step 1 · Monorepo scaffold
- pnpm workspaces + Turborepo; strict shared `tsconfig.base.json` (`strict`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`).
- Internal packages are consumed as TypeScript source (no build step): Next transpiles them, the worker runs on `tsx`,
  Vitest runs them directly. This keeps the repo simple; we add a build step only if a package is ever published.
- Lint: one shared flat config (`eslint.config.mjs`) plus two local rules in `scripts/eslint-plugin-local.mjs`:
  `no-raw-colour` (everywhere) and `no-wall-clock` (core only). `scripts/check-hex.mjs` also scans CSS/JSON/SVG,
  which ESLint doesn't lint. Both use one shared regex (`scripts/colour-literals.mjs`).
- **Deviation:** pnpm 10 and TypeScript 6 instead of the newest majors (decision T1). ESLint 9 instead of 10, because
  `eslint-config-next` 16's React plugins don't support ESLint 10 yet.

### Step 2 · packages/core (scheduling engine)
- One module per formula: `time`, `duration`, `duty`, `capacity`, `lane` (per-barber cascade), `occupancy`, `predict`
  (reassign before shift), `slots`, `alerts`, `arrival`, `watchdog`, `nearby`, `dayClose`, `stateMachine`, `commands`,
  plus adapters `live`, `travel`, `holds`. No runtime dependencies; time is UTC epoch ms, shop-local via `Intl`.
- Every §12 parameter (and the implied ones) is a named value in `config.ts`, overridable with `withParams()`.
- A booking has two intervals (`occupancy.ts`): **sold** `[S, planned_end)` and **actual** `[P, P + D)`. A barber can't
  take work overlapping either; chairs and stations are limited by actual use. This is how M0-Q1 works in code.
- Commands return row changes plus audit events; `undo` = inverted changes (B10). Added B9 (walk-in seating) and the
  columns `checkin_requested_at`, `travel_min`, `booking_events.command` (decisions §3).
- Tests: 111 passing, coverage ≈ 99 % statements / 98 % branches. Includes the §11 worked example verbatim, overlap,
  station limit, break mid-slot, overrun cascade, closing time, ladder boundaries 9/10/14/15, arrival window edges
  −45/+15, late move vs no-show, auto-close held vs not held, watchdog chime/pause/catch-up, undo window.
- **Deviation:** pin colours are named by meaning (`soon` / `later` / `none`) instead of green/amber/grey, so the palette
  stays in tokens.

### Step 3 · packages/db (Supabase)
- Supabase CLI 3.4 (`config.jsonc` replaces `config.toml`). `scripts/supabase.sh` loads the root `.env` first, so Google
  keys and the SMS placeholder reach `env(...)` in the config. Edge runtime, analytics and vector storage are off locally.
- `20261201000000_schema.sql`: every §3 table + decisions §3 columns, enums, PostGIS + btree_gist, `no_barber_overlap`
  on **sold** time `[slot_start, planned_end)` (M0-Q1), GIST on `shops.geo`, money in integer paise, profile trigger.
- `20261201000100_rls.sql`: RLS on every table through `has_role(shop_id, roles[])` (+ `is_super_admin`, `my_barber_id`).
  Two RPCs: `shops_near` (radius search) and `shop_day_state` (security definer): one shop's day for core, with other
  customers' names/codes/ids blanked unless you are staff or the booking's customer. This is how signed-out browsing
  (D3) computes free slots without anyone reading bookings.
- **Deviation:** owner-only `shops` updates (the row holds the UPI id, owner-only per §6), so managers can't edit shop
  details yet. Revisit if managers need to change opening hours.
- **Deviation:** Realtime channels are public in Stage 1 and carry only ids; private channels + RLS on
  `realtime.messages` come with Web Push (M2).
- Seed: Style Point Salon (brief spec) + Looks Unisex + Royal Hair within 2 km of Kakadeo; demo staff/customer/admin;
  today's bookings, duty and opening window are placed relative to the seed time so screens always show a live day.
- pgTAP (`pnpm db:test`): 12 tests pass, including **an overlapping booking for the same barber is rejected (23P01)**,
  back-to-back allowed, cancelled frees the time, expected_end may run past the next booking, RLS checks.
- Verified end to end: anon client → `shop_day_state` → core `predictShop` / `findSlots` on seeded data.

### Step 4 · packages/ui (design tokens)
- `tokens.css` is the only file with raw colours. Section 1 = semantic palette inside Tailwind v4 `@theme` (so each
  token is both a CSS variable and a utility: `bg-action`, `text-text-muted`, `min-h-tap`); `--color-*: initial`
  removes Tailwind's default palette so `bg-red-500` can't bypass tokens. Section 2 = shadcn variable mapping
  (`--color-background`, `--color-primary-foreground`…). Section 3 = base styles.
- Contrast: `src/tokens.ts` parses tokens.css, resolves `var()` and checks 16 text/background pairs against WCAG AA
  4.5:1 (`pnpm check:contrast`, part of `pnpm test`). All pass; the tightest is the neutral badge at ≈ 4.6:1. Verified it
  fails when muted text is lightened.
- Components (shadcn style, hand-written, `components.json` added so `shadcn add` works later): `Button`
  (action / primary / secondary / ghost; sizes `md` ≥ 48 px, `counter` ≥ 56 px), `StatusBadge` (icon + text always),
  `Card`, `SectionLabel`, `CountdownRing`.
- **Exception:** `packages/ui/test/contrast.test.ts` may contain colour literals (it tests the parser), excluded from both hex checks.

### Step 5 · apps/web (Next.js 16 PWA)
- Next 16.4 App Router (Turbopack), React 19.3, Tailwind v4 via `@import '@barber/ui/tokens.css'`, shadcn-style
  components from `@barber/ui`. Serwist via `@serwist/turbopack` (the service worker is served by the
  `/serwist/[path]` route, not a file in `public/`). Offline = app shell + `/~offline` only; live times are never cached.
- **Golden rule kept:** pages call `lib/data.ts`, which loads state from `@barber/db` and gets every time from core
  (`rankNearby`, `findSlots`, `nextFree`/`pinState`, new `trackerView`/`counterView`). `lib/format.ts` only formats.
- Real seeded data: Home (Direction A order, default tile = last service), tracker `/b/[id]` (ring, leave-by, delay
  badge, I'm here, Cancel), Counter X `/shop/[id]/counter` (lane tiles auto-fit; one column on a phone), map list,
  shop page, booking slots. Other §2.1 routes are skeletons naming the milestone.
- Auth: `proxy.ts` refreshes the Supabase session. Google only on the booking screen / `/login?as=customer`;
  staff phone OTP on `/login`; dev-only demo buttons (seeded users) behind `NEXT_PUBLIC_ENABLE_DEMO_LOGIN`.
- Live: `LiveRefresh` subscribes to `shop:` / `booking:` channels through core's `Live` (Supabase adapter) and
  re-renders on any event, plus a 15–30 s refresh so countdowns move.
- Settings (undecided choices) in `lib/settings.ts`, all copy in `lib/copy.ts` (Hinglish/हिन्दी later), shown on /account.
- Tokens reach non-CSS places (manifest, theme-color, generated icon) through `lib/tokens.ts`, which reads
  `tokens.css` server-side. No image file ships colours: the icon is drawn from tokens at `/icons/[size]`.
- **Deviation:** tried a Turbopack `?raw` import for tokens.css; Turbopack would not resolve a CSS file as text, so it
  is a `turbopackIgnore` read + `outputFileTracingIncludes` (no build warnings).
- Verified in a browser (400 px and 1280 px): Home, tracker (demo customer), counter (demo owner). Changing
  `--color-action` in tokens.css turned every action button on every screen green; reverted.
- The seed's "now" is fixed at seed time: run `pnpm db:reset` for a fresh live demo day.
- One root ESLint config; `eslint-config-next` core-web-vitals scoped to `apps/web`.

### Step 6 · apps/worker
- `tsx watch` process with the root `.env`; every `WORKER_TICK_MS` (60 s) it loads active shops with the secret key
  and logs which ones this tick would process: open now, or closed less than 60 min ago (overruns and auto-close
  still need the tick). `shopsToProcess` is pure and unit-tested; the per-shop work arrives in Milestone 3.

### Step 7 · CI, README, decisions
- `.github/workflows/ci.yml`: job `check` (typecheck, lint + hex scan, format, tests incl. coverage and contrast, web build)
  and job `db` (Supabase start, migrations + seed, pgTAP, generated-types drift check). No git remote yet, so CI hasn't
  run on GitHub; every step passes locally.
- turbo: `PORT` and `WORKER_TICK_MS` pass through to `pnpm dev` (strict env mode dropped them).
- decisions.md T7–T16 and the decision tree updated for the db, web and worker choices.

### Step 8 · Product follow-ups (M0-D … M0-H)
- `barbers.chair_no` (unique per shop among active barbers) → `shop_day_state` orders by it → core `counterView` sorts
  lanes by chair (no fixed chair = last). Tiles read "Chair N · Name". Seed: Raju 1, Vikash 2, Aman 3. pgTAP 13/13.
- Opening hours owner-only (T8 now agreed), name stays the `AppName` token, English first; recorded in decisions §5.
- M0-F (dashboards per role) recorded with a draft privilege list; not built until the open questions are answered.

### Step 9 · Role dashboards and the privilege list (M0-F, M0-I)
- `core/src/access.ts`: roles, privileges and `can(actor, privilege, lane)`; `barberDayView` (lane, queue, work done today)
  whose type has no money fields.
- RLS mirrors the list: `is_my_lane()`; barbers update/insert only in their own lane (incl. walk-ins and check-in approval),
  log payments for their lane but never read `payments` or `day_ledgers`. pgTAP 19/19 (6 new barber checks).
- Web: `/staff` routes by role; `/shop/[id]` owner/manager dashboard; `/shop/[id]/me` barber dashboard; `/admin/shops` lists
  every shop. The shop layout signs people in and shows a nav with only the screens `can` allows; Counter buttons appear
  only on lanes the person may act on and amounts only for roles that see money.
- Seed: Raju has two finished customers earlier today (his "My work today"; paid, so the cashbook has rows).
- Verified in the browser as Raju, owner and admin.

## Milestone 2 — booking, holds, writes

### Step 1 · Writes through core (T16, T18)
- core: `book` command (re-checks the slot with `findSlots`, keeps the held barber), `holdBarber`, `mayRun` (authorize.ts),
  `HoldStore.lock`. db: `apply_changes` RPC (optimistic `before` checks, per-shop scoping, items, events) + `applyChanges`
  wrapper; customer write policies removed. pgTAP covers denial, insert/update, stale 40001, overlap 23P01, scoping.
- Redis `HoldStore` (`@barber/db/redis`), tested against a fake and a real Redis 7.4 container.

### Step 2 · Customer flow
- Step 2 → `holdSlot` (2-min hold, visitor cookie before sign-in) → step 3 with a countdown → `confirmBooking` (shop lock,
  traffic-aware travel time from the location cookie) → tracker. Tracker: I'm here, Cancel (tap twice), Shift to the time core
  offers. Verified in the browser: booking 9BK3 written with items, travel time, event and barber.

### Step 3 · Counter Board
- Every button is one command: Approve / Not here, Here, Start next, Paid UPI / Paid cash, Still cutting, Done, + Walk-in.
  A 5-s Undo bar follows each tap (signed token). Verified: Start next, Still cutting, Approve → Undo (events
  `mark_arrived` then `undo` recorded).

## Milestone 3 — worker

### Step 1 · Tick (T21)
- core `planTick`: watchdog → reassign → late move / no-show → alerts (`alert_sent` debounce command) → auto-close.
- worker: `processShop` executes the plan; `close_day` RPC; chimes on `shop:{id}`; alerts on `booking:{id}`.
- Web Push: opt-in on the tracker (asks only after a tap), subscriptions on `profiles.push_subscriptions` (max 5, dead ones
  pruned on 404/410), the service worker shows them (one per booking) and opens the tracker. Off until the VAPID keys are set.
- Checks: core 143, db 9, worker 5, contrast 32, pgTAP 31; lint, hex and typecheck clean.

