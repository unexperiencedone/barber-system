# Barber Slot Booking PWA — Architecture Design (v0.4, Milestone 0 review 1 Dec 2026)

> v0.4: `expected_end` + extra booking columns, `ack_overrun` command, late-move rule. Full reasoning: `decisions.md`.

Status: **Draft for review.** Nothing here is final until the "Decisions to agree" list at the end is signed off.
Source of truth for product decisions: the Notion playbook "Barber Slot Booking Platform Product, Stack, Operations and Workflow Playbook".

---

## 0. Scope of this design

The playbook (Part 7.6) recommends building in stages. This architecture is designed for **Stage 1 (thin product)**, with clear hooks so Stage 2 features plug in without a rewrite.

| In Stage 1 (build now) | Stage 2 hooks (design for, don't build) |
| --- | --- |
| Customer booking PWA (map/list, services, slot, booking tracker) | QR Arrival / Gone check-in with geofence |
| Counter Board with big buttons (status, add-on, walk-in, paid & done) | Voice push-to-talk + NVIDIA NIM command translator |
| "I'm here" button, approved by counter | Cross-shop failover ladder |
| Payment logging + daily cashbook | Self-learning barber speed factor |
| Delay alerts (Web Push), time-to-leave reminder | WhatsApp Business messages, loyalty |
| Admin onboarding form | Per-barber phone login (role already exists) |
| Drift watchdog (auto-extend + chime) | Mirror QR per chair |

---

## 1. System context

```
                         +-------------------------+
   Customer phone  ----> |                         | <---- Counter device (owner phone / tablet)
   (PWA, browser)        |   Next.js app (PWA)     |       (same app, /counter route)
                         |   - UI (App Router)     |
   Admin laptop    ----> |   - Server Actions/API  | ----> Google Maps JS + Routes/Distance API
                         |   - Domain services     |
                         +-----+-----------+-------+
                               |           |
                 permanent     |           |  live / temporary
                               v           v
                   +----------------+   +------------------+
                   | Supabase       |   | Redis (Upstash)  |
                   | Postgres +     |   | holds, locks,    |
                   | PostGIS, Auth, |   | live lane state, |
                   | Storage, RLS,  |   | pub/sub, rate    |
                   | Realtime       |   | limits           |
                   +-------+--------+   +---------+--------+
                           ^                      ^
                           |                      |
                   +-------+----------------------+--------+
                   | Worker (Node, always-on)               |
                   | - 1-min tick: drift watchdog, delay    |
                   |   recompute, alert debounce, no-show   |
                   | - Web Push sender                      |
                   +----------------------------------------+
```

**Why a separate worker:** serverless functions cannot run a reliable 1-minute loop or hold timers. The worker is a tiny always-on Node process (Railway / Render / Fly) that shares the domain code with the web app (monorepo package).

---

## 2. Components

### 2.1 Web app (Next.js, App Router, TypeScript, Tailwind, shadcn/ui)
Three surfaces in one codebase, separated by route group and role:

| Route group | Who | Key routes |
| --- | --- | --- |
| `(customer)` | Public / Customer | Bottom nav **Home · Maps · Bookings · Account**. `/` Home (search, previous bookings + Rebook, "free slots near you"), `/map`, `/s/[shopSlug]` shop, `/book/[shopId]` services→slot→confirm, `/b/[bookingId]` tracker, `/bookings`, `/account` |
| `(shop)` | Owner, Manager, Barber | `/shop/[shopId]/counter` Counter Board, `/shop/[shopId]/day` duty setup, `/shop/[shopId]/cashbook`, `/shop/[shopId]/settings` |
| `(admin)` | Super Admin | `/admin/shops`, `/admin/shops/new` onboarding form |

PWA: `manifest.webmanifest`, service worker (Serwist / next-pwa) for install, offline shell, and Web Push. Counter Board caches its last state so a network drop shows stale-but-labelled data, never a blank screen.

### 2.2 Domain services (shared package `packages/core`)
Pure TypeScript, no framework imports — used by both web app and worker, and fully unit-testable.

| Module | Responsibility |
| --- | --- |
| `capacity` | Lanes = min(barbers on duty, chairs) + station limits (see Formulae §1) |
| `duration` | Service duration with buffer, speed factor, add-ons (Formulae §2) |
| `slots` | Generate feasible slots per barber / "any barber" (Formulae §3) |
| `predict` | Predicted start, delay δ for each booking on a lane (Formulae §4) |
| `alerts` | Time-to-leave, debounce rules (Formulae §5) |
| `watchdog` | Overrun extension, chime, pause rules (Formulae §6) |
| `stateMachine` | Allowed booking transitions + guards |
| `commands` | Typed command set (`add_service`, `set_status`, `walk_in`, `complete`) — the same API the Stage 2 voice layer will call |

> Golden rule kept from the playbook: **only `core` calculates times.** UI, AI or voice never compute a wait time; they only issue commands.

### 2.3 Supabase
- **Postgres + PostGIS**: permanent ledger (schema §3).
- **Auth**: customers browse without an account and are asked to sign in **only when they book**, via **Google or another social login** (Supabase OAuth). Shop staff use phone OTP. Admin can use email.
- **RLS**: every table filtered through `memberships` (§6).
- **Storage**: shop photos and rate-card photo, compressed on upload (WebP, ≤ 300 KB).
- **Realtime**: Stage 1 live updates (decision D1 below).

### 2.4 Redis (Upstash)
Fast scratchpad. If Redis is wiped, nothing permanent is lost — live state is rebuilt from Postgres in under a second (`rebuildShopLive(shopId)`).

### 2.5 External services
| Service | Use | Stage |
| --- | --- | --- |
| Google Maps JS API | Map with `clickableIcons: false`, custom markers | 1 |
| Google Routes API (compute route matrix, **traffic-aware**) | Travel time incl. live traffic for "free near you" ranking and time-to-leave | 1 (cached) |
| Web Push (VAPID) | Delay alerts, leave reminder | 1 |
| Google / social OAuth (via Supabase Auth) | Customer login at booking | 1 |
| SMS OTP (via Supabase provider, e.g. MSG91/Twilio) | Staff login | 1 |
| WhatsApp Business API | Reminders, receipts | 2 |
| Sarvam / Deepgram STT + NVIDIA NIM | Voice commands | 2 |

---

## 3. Data model (Postgres)

```
auth.users 1──1 profiles 1──* memberships *──1 shops
                                               │
             ┌──────────────┬──────────────────┼──────────────┬──────────────┐
             *              *                  *              *              *
          barbers        stations          services        bookings      day_ledgers
             │                                 │              │
             *── barber_skills ──*─────────────┘              ├──* booking_items ──1 services
             │                                                ├──* payments
             *── duty_periods (on duty / break / off)         └──* booking_events (audit)
```

### 3.1 Tables (key columns only)

| Table | Key columns | Notes |
| --- | --- | --- |
| `profiles` | `id (=auth uid)`, `name`, `phone`, `push_subscriptions jsonb` | |
| `memberships` | `user_id`, `shop_id null`, `role` enum(`super_admin`,`owner`,`manager`,`barber`,`customer`), `barber_id null` | A person can hold many roles |
| `shops` | `id`, `slug`, `name`, `address`, `geo geography(Point,4326)`, `chairs int`, `open_hours jsonb`, `upi_id`, `google_place_id`, `photos text[]`, `is_active`, `settings jsonb` | GIST index on `geo` |
| `stations` | `shop_id`, `type` (`wash`,`facial_room`…), `count` | Shared resource limits |
| `barbers` | `id`, `shop_id`, `name`, `speed_factor numeric default 1.0`, `speed_samples int default 0`, `is_active` | |
| `barber_skills` | `barber_id`, `service_id` | |
| `services` | `id`, `shop_id`, `name`, `price_paise int`, `base_min int`, `buffer_min int`, `station_type null`, `is_addon_allowed bool` | Money stored in paise |
| `duty_periods` | `barber_id`, `status` (`on_duty`,`break`,`off`), `starts_at`, `ends_at null` | Today's lanes derive from this |
| `bookings` | `id`, `shop_id`, `customer_id null`, `barber_id null`, `any_barber bool`, `slot_start timestamptz`, `planned_end timestamptz`, `expected_end timestamptz`, `status` enum, `source` (`app`,`walk_in`,`counter`), `arrived_at`, `started_at`, `ended_at`, `total_paise`, `last_notified_delay_min int default 0` (+ `code`, `customer_name`, `extensions`, `billing_pending`, `payment_missing`, `delay_alerts_sent`, `leave_reminder_sent_at`, `late_moves`, `watchdog_acked_at`: see `decisions.md` §3) | `customer_id` null for walk-ins. `planned_end` = sold time (DB-guarded); `expected_end` = live end (mutable) |
| `booking_items` | `booking_id`, `service_id`, `price_paise`, `planned_min`, `added_mid_chair bool` | Snapshot of price/time at booking |
| `payments` | `booking_id`, `amount_paise`, `method` (`upi`,`cash`), `logged_by`, `logged_at` | |
| `booking_events` | `booking_id`, `from_status`, `to_status`, `actor_id`, `source` (`button`,`voice`,`watchdog`,`system`), `at` | Audit + pilot metrics |
| `day_ledgers` | `shop_id`, `date`, `closed_at`, `totals jsonb` | Daily cashbook snapshot |

### 3.2 The no-double-booking rule (database-enforced)

```sql
create extension if not exists btree_gist;

alter table bookings add constraint no_barber_overlap
  exclude using gist (
    barber_id with =,
    tstzrange(slot_start, planned_end, '[)') with &&
  )
  where (barber_id is not null
         and status in ('confirmed','arrived','in_service'));
```

Even if two servers race, Postgres refuses the second overlapping insert. The app catches the error and shows "That slot was just taken — here are the next ones."

### 3.3 Booking status enum
`held` (Redis only, never in Postgres) → `confirmed` → `arrived` → `in_service` → `completed`; side exits `cancelled`, `no_show`. Stage 1 adds sub-state `billing_pending` as a flag on `in_service` (chair free, payment not yet logged).

---

## 4. Redis key map

| Key | Type | TTL | Purpose |
| --- | --- | --- | --- |
| `hold:{shopId}:{barberId}:{slotStartISO}` | string (customerId) | 120 s | 2-minute slot hold while the customer confirms |
| `lock:barber:{barberId}` | string | 5 s | Short mutex around "re-check + insert" |
| `live:shop:{shopId}` | hash | none | `lanes`, `nextFree`, `updatedAt` — feeds map pins |
| `live:barber:{barberId}` | hash | none | `status`, `bookingId`, `expectedEnd`, `extensions` |
| `queue:barber:{barberId}` | sorted set (score = predicted start epoch) | none | Today's upcoming bookings with predicted starts |
| `notify:last:{bookingId}` | string (delay min) | 1 day | Alert debounce |
| `rl:otp:{phone}` / `rl:book:{userId}` | counter | 10 min | Rate limits |
| channel `shop:{shopId}` | pub/sub | — | Stage 2 SSE fan-out (Stage 1 uses Supabase Realtime) |

---

## 5. Key flows

### 5.1 Booking with a 2-minute hold

```
Customer           Web app (server action)            Redis                  Postgres
   | pick slot ------> |                                 |                        |
   |                   | SET hold:… NX EX 120 ---------> |                        |
   |                   | <------------- OK / taken ----- |                        |
   | <-- "held 2:00" --|                                 |                        |
   | confirm --------> | SET lock:barber NX EX 5 ------> |                        |
   |                   | recompute feasibility (core.slots)                       |
   |                   | INSERT booking + items (1 txn) -------------------------> |
   |                   |                                 |   exclusion constraint |
   |                   | <------------------------------------------- ok / 23P01 |
   |                   | DEL hold, DEL lock, update queue:barber, live:shop        |
   | <-- confirmed ----|  (Realtime broadcast to Counter Board)                    |
```

### 5.2 Counter actions (all go through `core.commands`)

| Button | Command | Effect |
| --- | --- | --- |
| Duty toggle | `set_status(barber, on_duty/break/off, minutes?)` | Recompute lanes + predictions |
| "I'm here" approve | `mark_arrived(booking)` | `confirmed → arrived` (stays `arrived`; never auto-starts) |
| Start next (manual tap) | `start(booking, barber)` | `arrived → in_service`. Always a human tap in Stage 1; automate later if pilot data supports it |
| + Add service | `add_service(booking, service)` | Extends `expected_end`, never rejected (decision M0-Q1); shows impact first |
| + Walk-in | `walk_in(services, barber?)` | Creates booking `source=walk_in` |
| Chair free (billing pending) | `free_chair(booking)` | Barber available, payment pending |
| "Still in chair" (chime answer) | `ack_overrun(booking)` | Stops the 5-extension pause (decision B1) |
| Paid & Done | `complete(booking, method)` | Payment row + `completed` + receipt |

Every command: validate → write Postgres (txn) → update Redis → broadcast → write `booking_events`. A 5-second Undo issues the inverse command.

### 5.3 Worker tick (every 60 s, per active shop)
1. Load live barber states.
2. Watchdog: overrun sessions → extend by 5 min; chime/pause thresholds (Formulae §6).
3. Recompute predicted starts and delays per lane (Formulae §4).
4. Alerts: send Web Push where debounce rules say so (Formulae §5).
5. Late customers: move once to the next free slot, then no-show (Formulae §7, decisions M0-B / M0-C).
6. Refresh `live:shop` → map pins and Home "free near you".
7. Day auto-close: after closing time, close the day once every chair is free and nobody is waiting; hold off while a customer is active or if the owner tapped "Keep day open" (Formulae §9.1).

---

## 6. Security and access

- **RLS on every table.** Helper `has_role(shop_id, roles[])` reads `memberships` for `auth.uid()`.
  - Customers: read active shops/services/barber names; read/write only their own bookings.
  - Barber: read own shop; update only own `duty_periods` and own in-service bookings.
  - Manager/Owner: full read/write within their `shop_id`; owner only for prices, staff, UPI.
  - Super admin: everything.
- Server actions use the user's JWT (RLS applies). Only the worker uses the service-role key.
- Phone numbers are never shown to shops beyond masked form (`98xxxxx210`) unless the customer opts in.
- Location is used in the browser for search/travel time and not stored server-side in Stage 1.

---

## 7. Repository layout (proposed)

```
barber_slot_booking_system/
  apps/
    web/            Next.js PWA (customer, shop, admin)
    worker/         Node tick worker
  packages/
    core/           domain logic + formulae (pure TS, Vitest)
    db/             SQL migrations, seed, generated types
    ui/             shared shadcn components
  docs/             architecture, formulae, wireframes
  wireframes/       HTML wireframes
```
pnpm workspaces + Turborepo.

---

## 8. Environments and deployment

| Env | Web | Worker | DB | Redis |
| --- | --- | --- | --- | --- |
| local | `next dev` | `tsx watch` | Supabase CLI (Docker) | local Redis |
| staging | Vercel preview | Railway | Supabase project (staging) | Upstash |
| prod | Vercel | Railway | Supabase project (prod, Mumbai region) | Upstash (Mumbai) |

Observability: Sentry (web + worker), `booking_events` table doubles as the pilot metrics source.

---

## 9. Non-functional targets (Stage 1)

| Target | Value |
| --- | --- |
| Customer page load on 4G | < 2.5 s LCP |
| Counter action → customer screen update | < 2 s |
| Slot search for one shop | < 300 ms |
| Map pins for a 2 km view | < 500 ms |
| Counter Board works offline | Shows last state, queues taps, resyncs |

---

## 10. Decisions to agree

| # | Decision | Proposal | Alternative |
| --- | --- | --- | --- |
| D1 | Live updates in Stage 1 | **Supabase Realtime (Broadcast), behind a `live` adapter** so SSE can replace it without touching screens. See §10.1 | SSE + Redis pub/sub, served from the always-on worker (not from Vercel) |
| D2 | Where the tick runs | **Separate Node worker** (Railway or Render). See §10.2 | Supabase pg_cron + Edge Function |
| D3 | Auth | ✅ **Agreed:** browse without login; **Google / social login** asked for only when booking. Staff: phone OTP | — |
| D4 | Slot grid | ✅ **Agreed: 10-minute grid** for slot start times. Durations, buffers and watchdog extensions still move in 5-min steps, so a 35-min service is not rounded to 40 | — |
| D5 | Check-in in Stage 1 | **"I'm here" button + counter approval** (playbook 7.3.1) | Ship QR in Stage 1 |
| D6 | Travel time | **Routes API, cached 10 min per (origin grid cell, shop)** | Straight-line distance ÷ assumed speed (free, less accurate) |
| D7 | Booking a specific barber | ✅ **Agreed:** Stage 1 = **any barber only**. Specific-barber choice comes as a later upgrade (`barber_id` / `any_barber` columns already support it) | — |
| D8 | Monorepo | **pnpm + Turborepo** | Single Next.js app with `/lib/core` |

### 10.1 D1: why Supabase Realtime and not SSE + Redis, if SSE is "more robust"?

SSE + Redis is not more robust by itself. It gives **more control**, and the robustness comes from what we build around it:

| Concern | Supabase Realtime | SSE + Redis pub/sub (self-built) |
| --- | --- | --- |
| Reconnect, heartbeats, missed messages | Handled by the client library | We write and test it (`Last-Event-ID` replay, heartbeats, backoff) |
| Auth per channel | Uses the same Supabase JWT | We verify JWTs and check shop membership ourselves |
| Where it runs | Managed; nothing to host | Needs an always-on server. A Vercel function would be cut at its maximum duration (300 s on Hobby), so it can't host a stream that stays open all day |
| Limits | Free plan 200 concurrent connections / 100 msgs/s; Pro 500 connections, then $10 per 1,000 extra peak connections | Only our server's capacity and cost |
| Lock-in | Tied to Supabase | Fully ours |

**Our pilot size:** 10–20 shops. That means roughly one Counter Board each, plus customers who have a tracker open at that moment: tens to low hundreds of connections. That is well inside the Free/Pro limits.

**So the plan is:**
- Use Realtime **Broadcast** (not row-change streams) in Stage 1.
- Put all of it behind a small `live.publish(channel, event)` / `live.subscribe(channel)` adapter in `core`.
- If we approach ~400 concurrent connections or need custom delivery guarantees, swap the adapter for SSE + Redis pub/sub running inside the worker (§10.2). Screens don't change.

### 10.2 D2: why a separate Node worker instead of pg_cron + Edge Functions?

pg_cron + Edge Functions **can** run our tick. pg_cron supports sub-minute schedules and can call an Edge Function over HTTP. I still propose the Node worker because:

1. **Same runtime as the web app.** `packages/core` runs unchanged in Node. Edge Functions run on Deno, so the shared code and npm packages (`web-push`, Redis client) have to be checked for Deno compatibility.
2. **CPU budget.** Edge Functions get 2 s of CPU per request, with a wall-clock limit of 150 s (Free) / 400 s (paid). One tick recomputes predictions, alerts and watchdog for every active shop. That fits today, but it gets tight as shops grow. A Node process has no per-request limit.
3. **Debugging and local dev.** `tsx watch` locally, normal logs and Sentry, step-through debugging. Edge Function failures are harder to trace.
4. **It doubles as the SSE host.** If D1 ever switches to SSE, the same always-on process serves the streams. Vercel can't do that.

**Trade-off:** one extra service to deploy and pay for (a small always-on instance). If you'd rather have zero extra services for the pilot, pg_cron + an Edge Function is an acceptable start. We would then make `core` Deno-compatible and move to the worker when shop count or CPU time demands it.

---

## 11. Decisions from wireframe review (30 Nov 2026)

| Question | Decision |
| --- | --- |
| C1 map first or list first? | **Neither: a Home screen first.** Location + notifications bell, app name, a "What would you like done?" prompt, search, previous bookings with **Rebook**, and **currently free slots near you**, ranked by travel time including traffic. Bottom nav: Home · Maps · Bookings · Account |
| C3 choose a specific barber? | **Yes, but not in Stage 1.** Any barber only for now |
| C5 when to log in? | **Browse freely; ask for Google / social login only when booking** |
| S3 layout | **Tablet landscape, phone portrait** (lanes stack vertically) |
| S3 auto "Start next"? | **No, manual tap.** Iterate based on pilot data |
| S6 auto day close? | **Yes**, once all chairs are free and nobody is in line; **hold** if the owner says so or a customer is still active |
| UI direction (30 Nov 2026) | **Customer: Direction A** (A1 Home + A2 countdown tracker) with **C's "What would you like done today?" tiles on the A1 Home**. **Counter Board (tablet): X · Lane tiles.** See `wireframes/ui-ux-directions.html`; palette options in `wireframes/ui-palettes.html` |
| Palette (30 Nov 2026) | **3 · Barber Pole** (royal blue #1B4F9C primary, barber red #D7263D action, white background), **provisional**: implemented as swappable design tokens and expected to change after shop testing. See `wireframes/ui-palettes.html` |
