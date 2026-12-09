# Decision record

Every product, scheduling and technical decision for this project, with **what** was decided and **why**,
so nothing has to be reverse-engineered later. Newest decisions go at the bottom of their section.

How to read an entry:

- **What**: the rule, stated precisely enough to implement or test.
- **Why**: the reason, including what goes wrong without it.
- **Rejected**: the alternatives we considered, and why we didn't pick them.
- **Where**: the code, doc or table that implements it.
- **Status**: `agreed` (signed off by the product owner), `default` (chosen by the build, can be overridden
  without rework) or `provisional` (expected to change after pilot testing).

Symbols are the same as in `02-formulae.md`: `S_k` = booked slot start, `P_k` = predicted actual start,
`δ_k = P_k − S_k` = predicted delay (the **shop** running late, never the customer), `D_k` = planned duration,
`EffectiveStart_k = max(S_k, P_k)`.

---

## 1. Architecture decisions (from `01-architecture.md` §10, reviewed 30 Nov 2026)

### D1 · Live updates use Supabase Realtime Broadcast behind a `live` adapter
- **What:** Screens publish and subscribe only through `live.publish(channel, event)` and `live.subscribe(channel, handler)`.
  The Stage 1 implementation uses Supabase Realtime **Broadcast** (not row-change streams).
- **Why:** At pilot size (10–20 shops, tens to low hundreds of connections), managed Realtime is well inside its limits and gives us
  reconnects and per-channel JWT auth for free. The adapter means we can switch to SSE + Redis later without touching screens.
- **Rejected:** SSE + Redis now: it needs an always-on host, plus replay and auth we would have to write and test ourselves.
- **Where:** interface `packages/core/src/live`; Supabase implementation `packages/db/src/live-supabase.ts`.
- **Status:** agreed.

### D2 · The 60-second tick runs in a separate Node worker
- **What:** `apps/worker` is an always-on Node process that runs the tick every 60 s (watchdog, predictions, alerts, no-show / late-move, day close).
- **Why:** It runs the same `packages/core` code unchanged, has no per-request CPU limit, is easy to debug locally, and can host SSE later.
- **Rejected:** pg_cron + an Edge Function: Deno compatibility work and a 2 s CPU cap per request.
- **Status:** agreed.

### D3 · Auth: browse without an account; Google sign-in only when booking; staff use phone OTP
- **What:** Customer pages work signed out. The confirm step (C5) asks for Google sign-in through Supabase OAuth. Shop staff sign in with
  phone + OTP. The admin can use email.
- **Why:** Asking for login before a customer sees value loses them. Staff already have phones and no email habit.
- **Status:** agreed.

### D4 · Slot start times use a 10-minute grid; durations use 5-minute steps
- **What:** A slot can only start on :00, :10, :20 and so on, aligned to **shop-local** time. Durations, buffers and watchdog extensions
  round up to 5 minutes, so a 35-minute service stays 35 and is not rounded to 40.
- **Why:** A 10-minute grid is easy to read and keeps the slot list short. Rounding durations to 10 would waste chair time.
- **Note:** The grid is aligned in shop-local time, not UTC. For Asia/Kolkata (UTC+5:30) this makes no difference, but it stays correct for
  any timezone whose offset is not a multiple of 10 minutes.
- **Status:** agreed.

### D5 · Check-in is the "I'm here" button plus counter approval
- **What:** The customer taps *I'm here*, and the counter taps *Approve* (`mark_arrived`). There is no QR or geofence in Stage 1.
- **Why:** It is the least hardware and the least friction. The counter is already the source of truth for who is in the shop.
- **Status:** agreed (assumed by the kickoff brief).

### D6 · Travel time comes from the Google Routes API (traffic-aware), with a straight-line fallback
- **What:** We use the traffic-aware Routes API, cached for 10 minutes per (origin grid cell, shop). With no API key or no location, we use the
  straight-line distance ÷ 15 km/h, **rounded up to 5 min**.
- **Why:** "Free near you" ranks by *minutes until you're in the chair*, and traffic dominates that in Indian cities. The fallback keeps the app
  working with no key and no location permission.
- **Where:** interface + fallback `packages/core/src/travel`; the Routes implementation uses an injected `fetch`, so core keeps zero imports.
- **Status:** agreed.

### D7 · Stage 1 has "any barber" bookings only
- **What:** App customers cannot choose a barber. The barber is assigned by `slots.assign` and can be reassigned by `predict`.
  The `barber_id` and `any_barber` columns already exist for the later upgrade.
- **Status:** agreed.

### D8 · Monorepo: pnpm workspaces + Turborepo
- **What:** `apps/web`, `apps/worker`, `packages/core`, `packages/db`, `packages/ui`.
- **Why:** The worker and the web app share `core` without publishing it as a package. Turbo caches typecheck, lint and test.
- **Status:** agreed.

---

## 2. Scheduling decisions from the Milestone 0 review (1 Dec 2026)

### M0-Q1 · Add-ons and overruns are never rejected; the expected end is mutable
- **What:**
  1. Every booking has a mutable **`expected_end`** (when the chair will really be free). `add_service` and watchdog extensions move it.
     `free_chair` / `complete` set it to the release time.
  2. `add_service` **always succeeds**, both for a customer already in the chair and for one who hasn't started yet. It is never refused because
     of the next booking.
  3. Later bookings **adjust automatically**. `predict` recomputes the cascade: it first tries to move an affected booking to another barber
     who can take it on time (§4.1), then shifts its predicted start `P_k` and sends the delay alert if the debounce rules say so.
  4. The database constraint `no_barber_overlap` keeps guarding **sold time** only: the range `[slot_start, planned_end)` each customer
     bought. `planned_end` is fixed at booking and never extended by add-ons. It is cut short when the chair is released early (so a
     walk-in can take the remaining time).
- **Why:** The customer in the chair must get the full service they asked for. Refusing an add-on loses that customer and the shop's money.
  If add-ons extended `planned_end`, Postgres would reject the update every time it ran into the next booking, which is exactly the case
  the cascade exists for (see the §11 worked example: Rahul's Hair spa pushes Raju to 16:30, over Amit's 16:20).
  Keeping the constraint on sold time still makes it impossible to *sell* the same barber minutes twice.
- **Why new bookings can't be sold into an overrun:** `slots` uses `F_b = max(t, expected_end)` (formulae §3.1), so the app never offers
  time that an extension has taken. The constraint is only the last line of defence against two simultaneous bookings.
- **Rejected:** (b) extend `planned_end` and shift or reassign the following bookings in the same transaction, refusing if that fails.
  That still rejects add-ons in a full shop, and it rewrites the customer's booked time `S_k`, which breaks the meaning of δ.
- **Where:** `packages/core/src/commands` (`add_service`), `packages/core/src/predict`, `bookings.expected_end`.
- **Status:** agreed (product owner, handwritten review 1 Dec 2026).

### M0-Q2 · The delay message ladder (δ = the shop running late)
- **What:**

  | Predicted delay δ | Action |
  | --- | --- |
  | `0 < δ < 10` | Absorbed: try a reassign (§4.1), no message (unless the leave reminder, rule 5.2(b), is due) |
  | `10 ≤ δ < 15` | "Leave δ minutes later" message |
  | `δ ≥ 15` | Message with three choices: **Wait** (keep the booking, new time), **Shift** (move to the closest best slot at the same shop, see M0-A), **Cancel** |

  The debounce is unchanged: notify when `|δ − δ_last_notified| ≥ 10`, at most 3 delay alerts per booking.
- **Why:** The old ladder said `δ ≤ 10` gets no message, but debounce rule 5.2(a), the §11 worked example and wireframe S4 all send one at
  exactly δ = 10. Three sources against one, and a 10-minute surprise is enough to make a customer wait at the shop. At δ ≥ 15 a plain
  "leave later" isn't enough; the customer should be able to choose.
- **Rejected:** (b) message only when δ > 10 (the old ladder): silent 10-minute delays hurt the "time guarantee" promise.
- **Where:** `packages/core/src/alerts` (`delayAction`, `shouldNotify`).
- **Status:** agreed.

### M0-Q3 · The arrival window follows the cascade
- **What:** An arrival matches the booking if
  `EffectiveStart − 45 ≤ arrived_at ≤ EffectiveStart + 15`, where `EffectiveStart = max(S_k, P_k)`.
  Outside the window, the counter handles it by hand (offer a walk-in or the next slot).
- **Why:** When the shop runs late, we tell the customer to come later. If the window stayed on the original `S_k`, a customer who did
  exactly what we said could fall outside it and be treated as late. That would break the signal the whole app is built on.
- **Rejected:** (b) the window on the original `S_k`, as first written.
- **Where:** `packages/core/src/arrival`.
- **Status:** agreed. The late edge is 15 min (it was 20); see M0-B.

### M0-A · "Shift" moves the customer within the same shop only
- **What:** The *Shift* choice (δ ≥ 15) moves the booking to the **closest best slot at the same shop**. That is the feasible start (any barber,
  ≥ `t + lead`) closest to the customer's original time `S_k`. It is offered only if that slot is closer to `S_k` than the current
  `EffectiveStart`; otherwise the customer only sees Wait / Cancel.
- **Why:** Moving a customer to a *different* shop is the cross-shop failover, which is locked out of Stage 1. "Closest to what you
  originally asked for" is the most predictable rule for a customer.
- **Rejected:** (b) offering other shops: that is Stage 2 (formulae §5.3, ranked by `T_travel + max(0, NextFree − (t + T_travel))`).
- **Where:** `packages/core/src/alerts` (`shiftOption`), using `slots`.
- **Status:** agreed.

### M0-B · A late customer is moved once, then marked a no-show
- **What:**
  1. If a `confirmed` booking (not yet arrived) has `t ≥ EffectiveStart + 15` (`lateMoveAfterMin`), it **moves automatically** to the
     closest next free slot **at the same shop** (the earliest feasible start, any barber, ≥ `t + lead`). The customer gets a push:
     "We moved you to {time} · Cancel". The booking's `late_moves` counter goes up by 1.
  2. A booking moves **at most once** (`maxLateMoves = 1`, a setting).
  3. If the customer is also 15 minutes late for the moved slot (or moves are used up), the booking becomes **`no_show`** and the
     chair is released. `predict` then recomputes.
- **Why:** Customers are often a little late. Moving them keeps their visit and the shop's revenue without blocking the people
  after them. Moving only once stops a customer who never turns up from holding a lane all day.
- **What this replaces:** the old rule "no-show if not arrived by `max(S_k, P_k) + 20`" and the late edge of the arrival window (20 → 15).
- **Where:** `packages/core/src/arrival` (`lateAction`).
- **Status:** agreed.

### M0-C · A late customer with no slot left today becomes a no-show
- **What:** If rule M0-B would move the booking but no feasible slot remains today, the booking becomes `no_show` and the customer is
  told. If they still turn up, the counter can seat them as a walk-in.
- **Why:** Moving a booking to tomorrow without asking would be a booking the customer never agreed to. Most of these customers won't
  check the app overnight.
- **Rejected:** (b) moving them automatically to the first free slot tomorrow.
- **Status:** agreed.

---

## 3. Data-model additions (columns the formulae need that `01-architecture.md` §3 didn't list)

| Column | Why it exists |
| --- | --- |
| `bookings.expected_end` | The live, mutable end of a session (M0-Q1). Add-ons and watchdog extensions move it; it is the `E` in formulae §3.1, §4, §6 |
| `bookings.extensions` | The watchdog extension count `n` (chime at 3, pause at 5). Kept in Postgres as well as Redis, so a Redis wipe doesn't reset it |
| `bookings.billing_pending` | The "chair free, payment not logged" sub-state of `in_service` (architecture §3.3) |
| `bookings.payment_missing` | Set when the watchdog auto-closes a session on the next start (formulae §6); shown at day close |
| `bookings.code` | The short code shown to customers and the counter (`#4K7Q`) |
| `bookings.customer_name` | A display name. Walk-ins have no `customer_id`, and the counter still needs a name on the tile |
| `bookings.delay_alerts_sent`, `bookings.leave_reminder_sent_at` | Debounce state (formulae §5.2): at most 3 alerts, only one leave reminder. Kept with `last_notified_delay_min` |
| `bookings.late_moves` | How many times the booking was moved for lateness (M0-B) |
| `bookings.watchdog_acked_at` | When the counter answered the "still in chair?" chime, which stops the pause at 5 extensions |
| `bookings.checkin_requested_at` | The customer tapped "I'm here" and is waiting for the counter to approve (D5). The status stays `confirmed` until approval |
| `bookings.travel_min` | The customer's travel estimate in minutes, saved at booking, so the worker can time the leave reminder without storing their location (architecture §6) |
| `booking_events.command` | Which command caused the event (`start`, `auto_close`, `undo`…), for the audit trail and pilot metrics |
| `shops.timezone` | Default `Asia/Kolkata`. Opening hours and the grid are in shop-local time; everything stored is UTC |
| `shops.rating` | The second tie-break in "Free near you" (formulae §3.5). Nullable until ratings (C8) are collected |
| `day_ledgers.keep_open` | The "Keep day open" hold for auto-close (formulae §9.1 `Held`) |
| `day_ledgers.chairs_usable` | Chairs usable today (S2 "Chairs usable: 4 ▾"), the `C(t)` in `Lanes = min(B_on, C)`. Null = `shops.chairs` |

## 4. Rules the docs implied but didn't spell out (build defaults)

### B1 · `ack_overrun` command
- **What:** A command that answers the watchdog chime ("Yes, still in the chair"). It records `watchdog_acked_at`, so the pause at 5
  extensions doesn't fire. Extensions continue as normal.
- **Why:** Formulae §6 says "pause if still unanswered", but the command list had no way to answer.
- **Status:** default.

### B2 · Walk-ins with a chosen barber are never moved automatically
- **What:** A walk-in where the counter picks a barber is stored as `any_barber = false`, and §4.1 reassign skips it. "First free" walk-ins are `any_barber = true`.
- **Why:** The counter told that customer which barber they'd get; moving them silently would contradict the counter.
- **Status:** default.

### B3 · The watchdog catches up after missed ticks
- **What:** If the worker misses ticks, the watchdog adds as many 5-minute extensions as needed so that `E > t`, counting each one.
- **Why:** One extension per tick would leave `E` in the past after an outage, making predictions wrong.
- **Status:** default.

### B4 · Starting the next customer closes a forgotten session, but not a billing-pending one
- **What:** `start(booking, barber)` auto-closes the barber's previous session as `completed`, flagged `payment_missing` (formulae §6), **only if that
  session is still in the chair**. A `billing_pending` session stays open so the payment can still be logged.
- **Why:** A barber can't be in two chairs. But a billing-pending customer has already left the chair, and closing it would lose the payment record.
- **Status:** default.

### B5 · The leave reminder doesn't count toward the 3-alert cap
- **What:** Rule 5.2(b) (leave reminder) is sent at most once and doesn't use one of the 3 delay alerts.
- **Why:** The leave reminder is the main reason to install the app; a busy delay day shouldn't silence it.
- **Status:** default.

### B6 · Facial buffer is 10 minutes
- **What:** Seed and default buffers: Haircut 5, Beard 5, Hair wash 5, Facial 10.
- **Why:** Formulae §2 says heavy services take 10–15 min. We start at the low end and owners can change it per service.
- **Status:** default.

### B7 · A station is busy for the whole booking
- **What:** A service that needs a station (wash basin, facial room) holds it for the booking's full duration `[start, start + D)`, not just that service's part.
- **Why:** Formulae §1 counts "sessions using x". We don't know the order of services inside a visit, so this is the safe assumption.
- **Status:** default.

### B8 · A slot must end by closing time
- **What:** Candidate starts run from `max(open, ⌈t + lead⌉_G)` to `close − D_b`, and a barber's duty periods must cover the whole interval.
- **Status:** default (formulae §3.2 made explicit).

### B9 · Walk-ins are seated as soon as a chair is free, on 5-minute steps
- **What:** `walk_in` finds the earliest feasible start with lead = 0 and a 5-minute step (the duration step) instead of the 10-minute grid. It respects
  sold time, breaks, chairs and stations like any booking. The booking is created as `arrived`.
- **Why:** The customer is already in the shop. Making them wait for the next :10 mark wastes chair time, and the grid only exists so app
  customers see a short, readable list.
- **Status:** default.

### B10 · Commands beyond the brief's list
- **What:** As well as `set_status, mark_arrived, start, add_service, walk_in, free_chair, complete, undo`, core has:
  `check_in` / `reject_check_in` (the customer's "I'm here" and the counter's "Not here", D5), `cancel` (the tracker's Cancel button),
  `mark_no_show` and `move` (the worker applying M0-B and §4.1 reassigns, and the customer's Shift), `watchdog` (the worker applying §6 extensions)
  and `ack_overrun` (B1).
- **Why:** The golden rule says UI, worker and AI change state only through commands. Every one of these is a state change one of them needs.
- **How undo works:** every command returns the exact row changes it makes; `undo` applies the inverted changes within 5 s.
  That gives the same Undo for all commands, with no inverse command written by hand for each one.
- **Status:** default.

## 5. Product decisions after the Milestone 0 build (1 Dec 2026)

### M0-D · Counter Board lanes are in chair order
- **What:** Each barber has an own chair (`barbers.chair_no`, unique per shop among active barbers). Lanes show chair 1 first,
  then 2, 3…; a barber with no fixed chair comes last (by name). Each tile is labelled "Chair N · Name".
- **Why:** Staff glance from the screen to the room. If the tiles match the chairs left to right, nobody has to read names.
- **Example:** Style Point: Chair 1 · Raju, Chair 2 · Vikash, Chair 3 · Aman (chair 4 has no fixed barber).
- **Open:** a barber sitting at a different chair for one day is not modelled; add a per-day override only if shops need it.
- **Where:** `core/src/views.ts` (`byChair`), `barbers.chair_no`, `shop_day_state` (ordered by chair); pgTAP checks uniqueness.
- **Status:** agreed.

### M0-E · Opening hours are edited by the owner only
- **What:** Only the owner (and super admin) can change opening hours, along with prices, staff and the UPI id.
- **Why:** Hours drive every slot customers see, so one accountable person sets them.
- **Where:** `shops_owner_update` policy (T8).
- **Status:** agreed.

### M0-F · Separate dashboards per role, with one privilege list
- **What:** Each role has its own dashboard: **Owner / Manager** `/shop/[id]` (today at a glance + Counter, Duty, Cashbook,
  Settings), **Barber** `/shop/[id]/me` (my chair now, next for me, my work today) and **Super admin** `/admin/shops`
  (every shop). After signing in, `/staff` sends each person to theirs. What each role may do is ONE list,
  `packages/core/src/access.ts` (`can(actor, privilege, lane)`); screens only show what `can` allows, and RLS enforces
  the same list in the database. A change to one must change the other in the same commit.
- **Why:** A barber's phone and the owner's phone need different screens, and the rules must not drift between UI and database.
- **The list** (own = the barber's own lane only):

  | Privilege | Super admin | Owner | Manager | Barber | Customer |
  | --- | --- | --- | --- | --- | --- |
  | See the Counter Board | ✓ | ✓ | ✓ | ✓ | – |
  | Start next / Paid & Done / + Service / answer the watchdog | ✓ | ✓ | ✓ | own | – |
  | Add a walk-in | ✓ | ✓ | ✓ | own | – |
  | Approve "I'm here" | ✓ | ✓ | ✓ | own | – |
  | Breaks and duty | ✓ | ✓ | ✓ | own | – |
  | Work done today (no money) | ✓ | ✓ | ✓ | own | – |
  | Money: payments, cashbook, day totals, amounts on the counter | ✓ | ✓ | ✓ | – | – |
  | Close the day | ✓ | ✓ | ✓ | – | – |
  | Prices, services, staff, chairs, UPI id, opening hours | ✓ | ✓ | – | – | – |
  | Onboard / suspend shops | ✓ | – | – | – | – |
  | Book, track, cancel own bookings | – | – | – | – | ✓ |

- **Answers (1 Dec 2026):** 1a keep Manager as the owner's deputy without settings · 2a a barber acts on their own lane only ·
  3a a barber can add walk-ins and approve "I'm here" for their own lane · **4: a barber sees the work they did today and
  no money at all**; how the owner and barbers settle pay between themselves is outside the app · 5b owner or manager closes the day.
- **Example:** Raju (chair 1) sees all lanes on the Counter, but only chair 1 has buttons; Amit's check-in for Vikash has
  no Approve button for him; no ₹ amount appears anywhere on his screens. The database rejects his walk-in into
  Vikash's lane and returns no payment rows to him (pgTAP).
- **Where:** `core/src/access.ts`, `core/src/views.ts` (`barberDayView` has no money fields), `apps/web/lib/access.ts`,
  `apps/web/app/(shop)/shop/[shopId]/layout.tsx`, `…_rls.sql` (`is_my_lane`, payments and ledgers owner/manager only).
- **Status:** agreed.

### M0-I · UPI payments: staff confirm them; code-tagged QR in M1; a gateway only with prepayment
- **What:** The customer pays the shop's own UPI id directly; the app never holds money. **Stage 1:** staff confirm the money
  arrived (soundbox / UPI app notification) and tap Paid & Done → UPI, which logs a `payments` row with `logged_by`.
  **M1:** a UPI QR with the amount and booking code filled in (`upi://pay?pa=<UPI id>&pn=<shop>&am=230.00&cu=INR&tn=4K7Q`),
  so the shop's UPI app shows "₹230 · 4K7Q" to match, plus the day's UPI total in the cashbook to reconcile against the
  UPI app. **Later, when customers prepay or pay deposits:** a payment gateway whose signed server webhook confirms
  payment, behind the same `complete(booking, 'upi')` command.
- **Why:** Money to a shop's own UPI id lands in the shop's bank, and no public system lets an app check it, so the shop's
  UPI app is the proof. Never trusted: customer screenshots, or the result a UPI app returns to a `upi://` link (a web app
  never receives it, and it can be faked).
- **Rejected for Stage 1:** a gateway now: it needs a business entity, gateway KYC, split settlements to every shop and fees,
  for payments that happen at the counter anyway.
- **Status:** agreed.

### M0-G · The product name is one token: SalonChalo
- **What:** The name is `NEXT_PUBLIC_APP_NAME` (default `SalonChalo` since 1 Dec 2026), read only through `settings.appName`.
- **Why:** Renaming must be a one-value change, like the palette.
- **Status:** agreed.

### M0-Z · The landing page moves: a living map, a picture per step, sections that rise in (10 Dec 2026)
- **What:** the hero's picture is a small map of a made-up neighbourhood: salons drop in, your reach ring breathes,
  the road to the salon that seats you soonest draws itself and a rider travels it (7 s loop), with "Leave by"
  and the salon card floating above. Find / Book / Go each get a moving picture made of the app's own parts
  (ranked bars, slot chips, a ride bar with "shop running late"). The journey line has its own section; salons
  get a small Counter Board. Sections rise in once as they scroll into view.
- **Rules:** made-up places and times only; demo times always read as 5:20 PM India time so the page never says
  "2:58 AM". Reveals only hide content when JS runs (`html[data-js]`). Reduced motion: loops stop at their
  finished picture (`.scene`), reveals and curves become instant.
- **Why (user):** "the landing page is so simple make it more animatic graphical and all".
- **Where:** `components/landing/` (`hero-scene`, `step-art`, `reveal`), `app/page.tsx`, keyframes in
  `app/globals.css`.

### Fix · Opening the app from the landing page no longer needs a reload (10 Dec 2026)
- **Bug:** "Open SalonChalo" went to `/home`, but the white intro cover stayed up until a reload. The script that
  picks this visit's film lived inside the app layout, and React never runs scripts it adds during a client-side
  move, so the cover waited for a film that never started.
- **Fix:** the script now runs in the root `<head>` on every full page load, landing page included
  (`lib/intro.ts`). Once the film has played, `data-intro` is set to `off`, so going back to the landing page and
  in again doesn't play it twice. Customer screens now show a loading outline straight away
  (`app/(customer)/loading.tsx`), so switching tabs while the server works no longer looks frozen.

### M0-Y · The landing page is the front door `/`; the app starts at `/home` (10 Dec 2026)
- **What:** `/` is the landing page (M0-W), with the site's `WebSite` JSON-LD (M0-X). The customer Home moved
  to `/home`; every "Home" link, the tab bars, filter and List/Map links, back buttons and the sign-in default
  now point there (`lib/routes.ts`). `/welcome` redirects permanently to `/`.
- **Installed app:** the manifest's `start_url` is `/home`, so people who installed open straight into the
  app, never the landing page. Notifications also open `/home` by default.
- **Why (user):** "make the landing page the first page".
- **Where:** `app/page.tsx`, `app/(customer)/home/page.tsx`, `lib/routes.ts`, `next.config.mjs` (redirect),
  `app/manifest.ts`.

### M0-X · Search: public pages indexed under the app's name; personal and staff pages never (10 Dec 2026)
- **What:** every public page (Home, Map, `/welcome`, salon pages `/s/…`, Privacy, Terms) has its own canonical
  URL, title, description and link preview (`og:site_name` = app name; the `/og` image, or the salon's photo).
  Home and `/welcome` carry `WebSite` + `Organization` + `WebApplication` JSON-LD, so Google can show
  "SalonChalo" instead of the domain. Salon pages carry `HairSalon` (address, map point, opening hours, a
  Reserve action). `sitemap.xml` lists the public pages and every active salon; `robots.txt` points to it.
- **Not indexed, on purpose:** booking trackers `/b/…` (a person's name and booking), the booking steps,
  Bookings, Account, sign-in, staff `/shop/…` and `/staff`, admin, dev pages, offline. They carry `noindex`, and
  robots.txt keeps crawlers out. Sample salons (ids `bbbbbbbb-…`) are made up: `noindex`, and not in the
  sitemap.
- **No star ratings in structured data:** our ratings aren't reviews collected on the page, and Google's rules
  don't allow self-made review markup.
- **Why (user):** "add canonical site, do proper seo and indexing and make all the pages indexable"; "add google
  ld and also add proper name so that when indexed instead of domain app name shows".
- **Needs:** `NEXT_PUBLIC_SITE_URL` set to the real domain (Vercel's production domain is the fallback).
- **Where:** `lib/seo.tsx`, `app/robots.ts`, `app/sitemap.ts`, `app/og/route.tsx`, each page's `metadata`.

### M0-W · Install button and a landing page (10 Dec 2026)
- **What:** `InstallButton` uses Chrome's and Edge's real install prompt (`beforeinstallprompt`, caught by a
  tiny script in `<head>` before React loads). iPhones get the Share → Add to Home Screen steps; other browsers
  get the menu steps; inside the installed app it becomes "Open". The landing page (`/welcome`, now `/`, M0-Y) is Flighty- and
  Citymapper-style: one promise, the product as the picture, then how it works, why, install, and a line for
  salons. Account has an install row that hides inside the app.
- **Why (user):** asked for it after learning that "Add to Home screen" (any site, a shortcut) and "Install app"
  (only real PWAs, with their own window and icon) differ.
- **Where:** `components/install-button.tsx`, `lib/install.ts`, `app/welcome/page.tsx`.

### M0-V · Staff screens: tabs at the bottom with icons; cards that read at a glance (10 Dec 2026)
- **What:** below laptop width the staff tabs are a bottom bar with an icon over each label, in thumb reach (the
  laptop rail of M0-Q stays). Each chair card on the Counter reads top to bottom: barber (initial, name, chair)
  and a state pill with icon and word (Busy / Free / On break / Off today) over a coloured band; who's in the
  chair with a time-left bar and "Done by 11:58 PM"; anyone waiting to pay; who's next with one button. Free,
  break and off say what they mean in one line ("Ready for the next customer", "Back in 12 min"). My day reuses
  the same card for the barber's own chair (no money, M0-F). The Dashboard shows four numbers with icons and a
  one-line meaning each, every chair right now, and its links with icons and what each holds.
- **Motion:** cards rise in once, staggered; a changed state pops; the time bar sweeps in and glides as it
  refreshes. All skipped with reduced motion.
- **Why (user):** "add icons for tabs … keep them at the bottom and make the cards and everything more easy to
  understand".
- **Where:** `components/staff-nav.tsx`, `staff-link.tsx`, `counter/lane-tile.tsx`, `(shop)` pages; core
  `LaneView.session` gained `startedAt`, `endsAt`, `progress` (T13: screens don't compute times).
- **Status:** built (10 Dec 2026). The full staff design pass (layout per role, animation language) is still to
  come.

### M0-U · Home always shows the closest salons, even past 3 km (9 Dec 2026)
- **What:** "near you" is every salon within `nearbyRadiusKm` (3 km). When that's fewer than `nearbyCount` (5),
  the nearest ones further out join, up to `nearbyMaxKm` (15 km), nearest first (core `nearbyArea`). Home's
  ranking, its "later" list, the Maps tab and the Google de-dupe all use the same set. Only that set is sent for
  road times, so Routes calls don't grow.
- **Why (user):** with the location on the default area (Kakadeo), the five sample salons near Kanpur University
  (3.5–4.5 km away) vanished, so Home looked empty. A salon 5 km away should still show when it's among the closest.
- **Example:** from Kakadeo: Sample Salon 0.4 km, then Gents Point 3.5, Kalyanpur Grooming 3.7, Campus Cuts 3.9,
  The Fade Room 4.4. Mint & Mane (4.45 km) is 6th, so it shows only from closer by.
- **Where:** `core/src/nearby.ts` (`nearbyArea`; `rankNearby` now drops only shops past 15 km),
  `core/src/config.ts`, `apps/web/lib/data.ts` (`nearShops`).
- **Status:** built (user asked, 9 Dec 2026).

### M0-T · Laptop Home: full-bleed map, floating list, the booking as a journey bar (9 Dec 2026)
- **Aim (user):** it should feel like a professional service for daily life. Patterns are borrowed, never looks
  (Electric Mint, our fonts, nothing that reads as Swiggy / Zomato).
- **What, from ≥ 1024 px:**
  - **Map (Apple Maps / Google Maps web):** fills the screen under the top bar, no box and no fade. Everything
    else floats on it. Framing keeps the pins clear of the panels (`inset`). Zoom buttons sit right-centre, the
    place card bottom right.
  - **List panel:** 33rem wide, so the four filter chips fit on one line (user). It scrolls without a visible
    scrollbar (user). It holds search, services, filters, Previous bookings, Fastest + nearest and Other salons.
  - **Pins ⇄ rows (Airbnb):** hovering a row lifts its pin above the others. Hovering a pin lights its row.
    Picking a pin scrolls its row into view (`components/pin-link.tsx`, `data-pin` / `data-pin-node`).
  - **Reach ring (Citymapper):** a soft mint disc, e.g. "5 MIN RIDE". Core `reachRing` takes the smallest of
    2 / 5 / 10 / 15 min that holds at least 4 salons, and the edge runs through the farthest of them. It's
    honest, and it fits the opening view.
  - **Your booking (Flighty + Uber web):** when booked, a journey bar floats over the map: Leave → Arrive →
    In the chair → Done on one green line. The "now" dot moves along it, and the ride time sits on the road
    stretch. A late shop shows the new chair time in amber with the booked one struck through. Above the line:
    salon, code, services, queue ("1 ahead of you"), leave countdown or status, and "Open live map". Below it:
    Add service / I'm on my way / the delay question. The map opens on the booked salon with your road to it.
  - **Minimise (Live Activity):** the bar shrinks to a small dark capsule ("Leave in 11:59") and opens again.
  - **Small laptops (1024–1279 px):** the bar heads the list panel instead, since the map beside it is too narrow.
- **Times:** `TrackerView.arriveAt` and `doneAt` come from core (T13). The bar only places the dot between stops.
- **Phones:** unchanged.
- **Preview:** `/dev/journey` (dev only) shows the bar booked, late and in the chair.
- **Status:** built (user asked, 9 Dec 2026).

### M0-S · Log in / Sign up when signed out; one location display, pin only (9 Dec 2026)
- **What:** where the account photo sits, a signed-out visitor sees **Log in** and **Sign up** (phones: Home's top
  bar; laptops: the top bar; stack screens on phones: only "Log in", to leave room for the title). Both open
  `/login?as=customer&mode=…&next=<this screen>`; Google makes the account the first time, so it is the same button
  with other words ("Create your SalonChalo account" / "Log in to SalonChalo") and a link to switch.
- **Location:** phones show a bar on Home: a pin in a soft mint circle, a small label ("Your location" or
  "Approximate" in green while it is only the default area), the area in bold, the city, state under it. No ▾ after
  the name (user, 9 Dec 2026). Laptops show it as a pill in the top bar instead (area bold, city muted, and "Use my
  location" while approximate); Home then drops its own bar there. One icon only, the pin (user, 9 Dec 2026).
- **Why:** a visitor couldn't tell they weren't signed in (a blank person icon), and the location had no hint
  whether it was really theirs.
- **Where:** `components/account-button.tsx`, `components/locate-button.tsx`, `components/top-nav.tsx`,
  `app/(customer)/layout.tsx` (knows who and where, so the top bar doesn't flash), `app/login/page.tsx`, `lib/login.ts`.
- **Status:** built (user asked, 9 Dec 2026).

### M0-R · Motion films made with Remotion: one line that never lifts (5 Dec 2026)
- **What:** the intro and the "Booked" moment are Remotion films (`apps/web/remotion/`), played in the app with
  `@remotion/player` (loaded only when a film shows). They replace the CSS intro and Web-Audio chime of M0-Q.
- **The idea:** one green line, the *thread*, guides the eye through every film and never lifts. It draws the logo,
  wraps the service you pick, becomes the fastest road to the chair (slower roads dashed, a "5 MIN" tag on it), winds
  the leave-time clock, arrives at the chair, and ends as the line under the name. Between scenes the camera follows it
  upward (slide from bottom), so the guide reads as one journey.
- **When:** the very first time → the whole guide (~15 s: Pick · Reach · Leave · Sit; Skip any time, "Get started" at
  the end). The installed app (home-screen PWA) counts on its own, so its first launch after download plays the whole
  guide too. Every later visit → only the guide's last scene (~3 s, the line comes home under the name), once per visit
  (user, 5 Dec 2026). After Confirm → "Booked": the thread closes a ring, it
  fills, our chime rings (`public/sounds/booked.wav`, made by `scripts/make-chime.mjs`, nothing copied), ripples and
  sparks, tick, token and chair time. Reduced motion: no intro; "Booked" shows its finished frame, still.
- **Look:** on the app's white page (user, 5 Dec 2026): deep green thread with a soft mint glow, dark text, the app's
  own fonts and tokens (no colours of their own).
- **Sound:** browsers only allow sound after a tap, and the Player's clock runs on Web Audio, so silent films play
  muted and the chime plays only after Confirm (a tap).
- **Tools:** edit in Remotion Studio, `pnpm --filter @barber/web motion`; compare in `/dev/motion`.
- **Licence:** Remotion is free for individuals and companies of up to 3 people; a paid company licence is needed above that.
- **Status:** built (user asked, 4 Dec 2026).

### M0-Q · One coherent feel: Electric Mint + the habits of Fresha, Booksy, Zomato, Uber; intro and "booked" moments (2 Dec 2026)
- **Direction:** keep Electric Mint (design question answered: A). Coherence comes from habits, not a new palette
  (studied on Mobbin: Fresha, Booksy, Zomato, Swiggy, Uber, Fresha web, Airbnb web).
- **Habits now in code:**
  - one primary button (`cta`: mint pill + arrow, springs in on press) and one bottom bar on every booking step
    (`BookingBar`: total + count/time on the left, next step on the right);
  - one way to pick (`PickMark` + `pickCard`): picked = mint outline + tick, not picked = "+" (or an empty ring for
    one-of choices like a time); used for services (booking and salon page) and times;
  - review step = one summary card (salon, time, chair time, leave-by, line items, total) and the late / no-show rule
    in plain words before Confirm;
  - Home: quick filter chips (Open now · Within 2 km · Under ₹200 · Rated 4.5+, in `?f=`), salon photo on every card;
  - salon page: "Open · closes 9 PM" under the name, next free chair + a folding week, photo counter and thumbnails;
  - tracker: Get directions / Add to calendar (.ics) / Salon details list; a dark "5 MIN" tag sits on the road;
  - staff on laptops: icon rail on the left; the counter keeps chairs as columns with check-ins and Up next beside.
- **Motion (slice-like: smooth, clean):** one curve family (`--ease-spring` for things that appear, `--ease-glide`
  for things that travel). Intro once per visit (~2 s, tap to skip, pure CSS). After Confirm, a dark full-screen
  "Booked" moment (disc springs in, tick draws, ripples + burst, token and chair time rise) with our own chime made
  in the browser (two bell notes, no audio file, nothing copied from GPay / PhonePe / slice) and a short buzz.
  All of it is skipped for people who prefer reduced motion. Dev preview: `/dev/motion`.
- **Status:** built (user asked, 2 Dec 2026).

### M0-P · Laptops and monitors get their own layout, same app (2 Dec 2026; Home superseded by M0-T)
- **What:** at 1024 px and up the customer app swaps the bottom tabs for a top bar (wordmark, Home, Bookings, photo).
  Home becomes two columns: the list on the left, a live map of the same salons on the right (sticky), so no
  List / Map switch is needed there. The salon page puts photos left and hours + rate list + Book right; the service
  picker is a centred dialog, not a bottom sheet. The tracker puts its widgets and sheet in a left panel with the map
  filling the rest. Bookings, account and the booking steps stay one readable column, a little wider.
- **Why:** the phone layout stretched or floated in the middle of a wide screen. Same pages and data, only layout
  changes (Tailwind `lg:`), so phones are unaffected. The desktop map mounts only on wide screens (`DesktopOnly`), so
  phones never pay for a second Google map.
- **Status:** built (user asked, 2 Dec 2026). Staff screens (counter, me) not reworked yet.

### M0-O · No Maps tab: Home switches List / Map; booked customers see the fastest road (2 Dec 2026)
- **What:** the bottom bar is Home · Bookings · Account. Fastest + nearest has a List / Map switch (`ViewSwitch`); the map
  view (`/map`) shows the same salons as pins with chair times, Google's other salons as grey dots, and draws your road
  when you tap one. A salon's card on the map opens its salon page (one booking path, M0-N).
- **Why:** the tab had no job Home didn't already do (user couldn't name one). Zomato, Swiggy and Urban Company show a
  map when it helps you choose, not as a destination. A "plan from somewhere else / later today" map can come back as
  a tab once booking for later exists.
- **Fastest road after booking:** core `fetchRoute` asks Google for alternative two-wheeler routes (traffic-aware) and
  takes the one fastest in live traffic. The tracker draws it (slower roads faint and grey underneath) and its sheet
  shows "5 min now · usually 7 min · 2.7 km · via Barsaitpur Rd · Fastest of 3 roads". "Usually" is Google's time for
  that road without traffic (`staticDuration`). Road names are asked for in English (`languageCode: en-IN`).
- **Status:** agreed (user, 2 Dec 2026).

### M0-N · One booking path, salon page and Bookings tab from the user's sketch (1 Dec 2026)
- **Cards go on when tapped open:** on Home, tapping a card that is already open opens the salon (Fastest + nearest) or
  the booking (Previous bookings); tapping a closed card still just opens it.
- **Salon page** (`/s/[slug]`), in the sketch's order: photo slideshow (swipe, moves by itself every 4 s until touched, never
  with reduced motion) → name, rating, address, Directions, road distance → opening hours (today, open/closed now, next free
  chair or when it opens, the whole week) → rate list → Book. The chair-by-chair queue, express time chips and the route
  map left this page (the tracker and the Maps tab show the road).
- **Book asks for services first:** Book, or tapping a service in the rate list, opens a sheet with what was picked on
  Home already ticked; "See times" goes to the time step, then confirm. Home's own Book button skips the sheet (the service
  tile already chose) and goes straight to times. So every booking is services → time → confirm.
- **Bookings tab:** Now (checked in / in the chair), Upcoming (booked), Past (done, cancelled, missed; newest first, last
  30). Every row opens the booking: the live tracker, or the details screen once it is over.
- **Late-night label:** a salon that is open but has no chair you can reach today says "Open till 12:00 AM" and "no chair
  you can reach before it closes", instead of "Full today" (booking is still today-only, so after about 11:20 PM a 24-hour
  salon has no slot until midnight).
- **Status:** agreed (user's sketch, 1 Dec 2026).

### M0-M · Closed salons still show on Home, by their opening hours (1 Dec 2026)
- **What:** Fastest + nearest lists the salons where you can still get a chair today, ranked as before, and **then** every
  other salon within reach that offers the service: closed ones with "Closed · Opens tomorrow at 11:00 AM" (soonest
  opening first, then nearest), open-but-full ones with "Full today". They have no Book button, only the salon's page.
  When nothing is open: "Nothing you can reach is open right now. Here's when they open." Core `openState(hours, now, tz)`
  decides open-until or next opening (a week ahead; "24:00" = midnight). Booking stays today-only (M0 scope).
- **Why:** "It's better to show closed than no salons" (user): an empty list at night looks broken.
- **Testing and development only:** the cloud sample salons (`packages/db/supabase/sample/kalyanpur-salons.sql`) run three
  shops 24 hours (Campus Cuts, The Fade Room, Kalyanpur Grooming Studio) so something is always bookable while building, and
  two on day hours (Gents Point, Mint & Mane) so the closed state shows. Remove them before launch.
- **Status:** agreed (user, 1 Dec 2026).

### M0-L · Home and tracker from the user's sketch (1 Dec 2026)
- **Home, no booking:** location (left) | account (right) · search (salon / service) · round service buttons ·
  Previous bookings · Fastest + nearest. No map, no rates board, no "best for you" hero on Home.
- **Home, booked:** the same, with a small wide booking card (photo, salon, token, leave countdown, chair time) in place of
  the service buttons. Tapping it opens the full-screen map. **Add service, "I'm on my way" and the delay question each sit
  outside the card**, below it, so the card never clutters.
- **Wallet cards:** both lists are stacked like passes in a wallet: every card's header strip shows, one card is open.
- **Fastest + nearest** = core `rankNearby`: one list, the earliest chair the person can actually reach (now + travel with
  traffic + margin), ties broken by shorter travel then rating. Each card shows "Leave 3:44 → arrive 3:50" as clock
  times (no countdown before booking), refreshed live.
- **Previous bookings:** a card opens the booking's details; Rebook sits on the card (straight to slot picking).
  The details screen follows the user's flight-details reference: photo hero with "Your visit to {salon}", one main
  action (Book this again), a one-line paid/status row, then a visit-pass card (token tag, chair time ──✂ minutes──
  done time, status pills, dashed divider, services | barber, address), and "View salon". Grey page, white cards.
- **Add service (customer):** until the start time, only services that fit the same barber's free time without moving
  anyone (core `add_service` with `fit`, listed by `addableServices`). It extends the sold time (`plannedEnd`), so the DB
  overlap guard covers it. Staff add-ons keep M0-Q1 (never refused, others shift).
- **"I'm on my way":** shows once the leave time has passed and the customer hasn't checked in. One tap chimes the counter
  (toast + two-tone sound, `customer.on_way`), at most once per booking. **It changes no rules:** not arrived by
  EffectiveStart + 15 → moved once, then no-show (M0-B, M0-C). The card says that time.
- **Delay question:** unchanged rule (only when the shop is very late, M0-Q2), its own card.
- **Tracker = full-screen map:** our route (Routes API, traffic-aware two-wheeler, drawn with a moving flow), "you",
  the salon as a photo pin; widgets float on top (leave countdown + chair time, ahead of you, token, on time / late);
  Add service sits right under the leave widget; a sheet holds services, total, I'm here, Navigate, Cancel.
- **Route colours (1 Dec 2026):** the road is coloured by Google's live speed readings (TRAFFIC_ON_POLYLINE:
  normal = primary, slow = amber, jam = red). The glow around it and the "you" dot show the customer's situation (core
  `routeTone`): mint = time to spare · amber = within 5 min of leaving, or past it · red = leaving now can't reach the
  chair time by road (top pill says "Running late") · no route once checked in. The tracker's "Leave in" uses the live
  road minutes, not the travel time saved at booking. Traffic-on-polyline is billed at a higher Routes rate; the
  route stays cached 10 min per area, so the cost per booking stays small.
- **Map look (1 Dec 2026, from the user's two reference images):** one cloud map style on the Map ID with a light and
  a dark version; both maps pass `colorScheme: 'FOLLOW_SYSTEM'`, so the phone's setting picks one.
  Light = `docs/map-style-light.json` (blue-white land, steel-blue water, soft mint parks, periwinkle highways,
  white streets, dark slate labels). Dark = `docs/map-style-dark.json` (charcoal-navy land, deep navy water, dark
  green parks, slate roads, grey labels). Both: no shop/landmark icons, no transit, park names kept. New cloud styling
  JSON format; `political.border` takes no colour stylers, so it's left at Google's default.
- **Salons from Google (1 Dec 2026):** where we have no partner shop, the Maps tab still shows real salons: Google
  Places Nearby Search (barber shop / hair salon / beauty salon, 3 km, nearest 20, core `fetchNearbySalons`), as grey
  "Not on SalonChalo yet" pins with directions and an "Open in Google Maps" link, never Book. Our own shops are removed
  from Google's list (same spot within 60 m). Only Pro-priced fields (name, position, short address, Maps link); nothing
  is stored but the place id (Google's terms), so each Maps tab load is one search. Needs Places API (New) on the
  server key. Both maps use raster tiles: the WebGL renderer took 20-40 s on machines without GPU acceleration.
- **Location header (1 Dec 2026):** like Zomato / Swiggy / Blinkit: a pin, the area in bold with ▾, city and state
  under it ("Kakadeo ▾ / Kanpur, Uttar Pradesh"), not "Near you". On tap the browser finds the position, asks Google
  once for the area name (Maps JS Geocoder, browser key; core `areaFromAddress`) and keeps it in the customer's own
  `sc_place` cookie for 30 min with the position. Nothing is stored on our side. Lookup fails → "Current location".
- **Maps tab stays uncluttered (1 Dec 2026):** Google-only salons are small grey dots; a name appears when the dot is
  tapped or from zoom 17 on. Our salons keep their time chips. The map opens on you + the 6 nearest salons (always
  including the best bookable one), no closer than zoom 17, and tapping a pin no longer resets the view.
- **Home lists "Other salons nearby" (1 Dec 2026):** salons Google lists that aren't on SalonChalo, nearest first
  (name, short address, distance; tap = Google Maps), 8 shown, the rest on the Maps tab; credited to Google Maps.
  Each Home load is one Places Nearby Search (Pro SKU; not cached, per Google's terms).
- **Distances are by road (1 Dec 2026):** every salon distance (ours and Google's) comes from the Routes matrix
  (two-wheeler, live traffic, cached 10 min per area), not the straight line; lists sort by it.
  **Stays two-wheeler for now** (user, 1 Dec 2026), although Google bills it at the higher tier.
- **Your road is drawn in our app, not Google Maps:** picking a salon on the Maps tab (or tapping one in Home's
  "Other salons nearby") draws the traffic-coloured road from you, with minutes and distance in the card. Only the
  small turn-by-turn button still hands off to a navigation app.
- **Maps tab map fades into the page at the bottom**, drawn inside Google's map under its logo and credit.
- **Google's logo and data credit stay visible on every map** (Google's terms): the booking map ends above its bottom
  panel (`SheetGap`), and the Maps tab card no longer overlaps the map.
- **Status:** agreed (user's handwritten sketch + answers, 1 Dec 2026).

### M0-K · Look: "Electric Mint" from the Stitch screens
- **What:** `tokens.css` holds the Electric Mint palette copied from the user's Stitch "Electric Mint & Jade" Home and the
  C1b, C2, C3, C4 screens: white page, deep green `primary` (#006948), bright mint `live` for "you" and free chairs, a dark
  `board` for the rate board, amber only for delays and holds. The live / best-for-you card is a mint gradient (`bg-mint`)
  with frosted panels (`glass`, solid fallback under `prefers-reduced-transparency`). Type: Plus Jakarta Sans for text and
  headings, Space Grotesk for labels and times, Hind as the Devanagari fallback.
- **Layout taken from Stitch:** the live card (ahead count, leave-at, anonymous line tiles, route, token), the rates board,
  "free soon" cards, the Maps tab with a floating salon card, the shop sheet, the service checklist and the slot grid,
  each with a sticky bottom dock. Content still follows our wireframes: any barber (D7), no other customers' names or codes,
  no fake hold countdown before M2, nav Home · Maps · Bookings · Account.
- **Why:** The user picked the Stitch screens as the look; they replace the earlier "Shop Mint" trial.
- **Status:** agreed.

### M0-J · Home shows a map only after a service is picked
- **What:** Home draws the map (inside the best-for-you card) only when the customer has tapped a service tile, i.e. `?tile=`
  is in the URL. Before that, results follow the last service they had, with no map and a one-line hint. Pins show when a
  chair frees up; the best shop is in chair red. With no `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` the map is a key-free plan
  (real coordinates, 1 km and 2 km rings); with a key it upgrades to Google Maps with the same pins.
- **Why:** A map is only useful once we know what the customer wants done; before that it is noise on the first screen.
- **Status:** replaced by M0-L (1 Dec 2026): Home has no map; the map opens full screen from the active booking.

### M0-H · English first; other languages later
- **What:** All text is English, kept in `apps/web/lib/copy.ts`. Hinglish and हिन्दी come after Stage 1 and are added there.
- **Status:** agreed.

## 6. Technical decisions (Milestone 0)

### T1 · Packages and runtimes are pinned
- **What:** pnpm **10.x** (pinned via `packageManager`), TypeScript **6.0.x**, Node 22.
- **Why:** The system's corepack (0.24) can't run pnpm 12, whose binary layout changed, so we pin the newest pnpm it supports instead
  of changing system tools. TypeScript 7 (the native port) is outside the range typescript-eslint supports (`< 6.1`).
- **Revisit:** when corepack is updated, or typescript-eslint supports TS 7.
- **Status:** default.

### T2 · `core` has zero runtime dependencies
- **What:** No date library. Time maths are done in UTC epoch minutes; shop-local conversion uses the built-in `Intl` API. The clock is
  injected (`now: Instant` epoch-ms argument / `Clock` interface); `Date.now()` and `new Date()` are banned in core by lint.
- **Why:** Keeps core pure and testable, and identical in the browser, Node and any future Deno port.
- **Status:** default.

### T3 · Implementations that need an SDK live outside `core`
- **What:** `core` holds the `Live` and `TravelTimeProvider` interfaces plus dependency-free implementations (in-memory live,
  straight-line travel, and the Routes API via an injected `fetch`). The Supabase Broadcast implementation lives in `packages/db`.
- **Why:** The brief requires zero framework imports in core, and supabase-js is a framework dependency.
- **Status:** default.

### T4 · Redis comes in Milestone 2
- **What:** Holds and locks sit behind a `HoldStore` interface in core with an in-memory implementation for M0. The Redis client is added
  in M2 with the real booking flow.
- **Why:** M0 has no booking flow yet. Adding Redis now would be an extra service to run locally with nothing using it.
- **Status:** done (M2). `@barber/db/redis` implements `HoldStore` on Redis (`hold:{shop}:{barber}:{start}`, `hold:customer:{id}`,
  `lock:{name}`); it is a subpath export so the Node-only client never reaches a browser bundle. With `REDIS_URL` empty the web
  app falls back to the in-memory store (one process only) and the worker runs without holds.

### T5 · Design tokens: one file, semantic names, no raw hex anywhere else
- **What:** `packages/ui/tokens.css` holds (1) the semantic palette variables, (2) the Tailwind v4 `@theme` mapping, and (3) the shadcn
  variable mapping. A lint rule and a CI script reject hex colours in any other source file. A contrast script fails CI below 4.5:1 for each
  text/background pair.
- **Why:** The palette (Barber Pole) and UI direction are provisional. A palette swap must be a one-file edit that can be checked at `/dev/tokens`.
- **Status:** provisional (the palette) / default (the mechanism).

### T6 · Libraries added beyond the docs
| Library | Why |
| --- | --- |
| `@supabase/ssr` | Cookie-based Supabase auth for the Next.js App Router (server components and server actions need the session) |
| shadcn defaults (`radix-ui`, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`) | What shadcn/ui generates; lucide gives icons so status is never colour-only |
| `@vitest/coverage-v8` | The coverage report for the "core > 90 %" target |
| `supabase` (CLI, dev dependency) | Not installed on the machine; as a dev dependency every contributor and CI gets the same version |
| `tsx` | Runs the TypeScript worker in dev (`tsx watch`, architecture §8) |
| `@supabase/supabase-js` | The Supabase client itself (db package, web, worker) |
| `@serwist/turbopack`, `serwist`, `esbuild` | Serwist's integration for Next 16's default bundler (Turbopack); esbuild bundles the service worker |
| `server-only` | Build error if a server data module is ever imported into browser code |
| `eslint-config-next` | Next.js lint rules (core-web-vitals), scoped to `apps/web` |

Not added on purpose: zod (core validates commands by hand), a date library (T2), the Google Maps SDK (`/map` is a list until M2, the customer flow).

### T7 · Signed-out browsing reads a shop's day through a masking RPC
- **What:** `shop_day_state(shop, from, to)` (security definer) returns everything core needs for one shop and day: hours,
  stations, services, barbers, duty and bookings. Other customers' name, code, id and travel time are blanked unless the caller
  is that shop's staff or the booking's own customer. `shops_near(lat, lng, radius)` is the PostGIS radius search.
  Neither anonymous visitors nor customers can `select` other people's bookings.
- **Why:** D3 says browsing needs no account, but free slots and the hero card need every booking's times. Exposing the bookings
  table would leak who is booked when. One RPC also makes a single round trip per shop.
- **Rejected:** a public view (it can't vary masking by caller); computing slots in SQL (breaks the golden rule).
- **Where:** `packages/db/supabase/migrations/…_rls.sql`, `packages/db/src/state.ts`; pgTAP checks the masking.
- **Status:** default.

### T8 · Only the owner (or super admin) can edit a shop's row
- **What:** `shops` updates are owner-only; managers can't change shop details in Stage 1.
- **Why:** The row holds the UPI id, which §6 makes owner-only, and Postgres RLS can't restrict single columns for update.
- **Confirmed by M0-E:** opening hours are owner-only too, so nothing in the row needs manager write access.
- **Status:** agreed.

### T9 · Realtime channels are public in Stage 1 and carry ids only
- **What:** `shop:{id}` and `booking:{id}` Broadcast channels need no auth. Events carry ids and a timestamp, never names or
  times; clients refetch what they show through RLS.
- **Why:** Private channels need RLS on `realtime.messages` plus token refresh in every client. Since payloads carry nothing
  sensitive, the M0 risk is low.
- **Revisit:** Milestone 2 (Web Push), when private channels and RLS on `realtime.messages` arrive.
- **Status:** default.

### T10 · Dev-only demo sign-in
- **What:** `/login` shows buttons for the seeded users (customer, owner, manager, Raju, admin; password `demo-password`) only when
  `NEXT_PUBLIC_ENABLE_DEMO_LOGIN=true` and not in a production build. Staff can also use the local test phone numbers (code 123456).
- **Why:** Google OAuth and SMS need real credentials. Without demo users, the tracker and counter can't be tried locally.
- **Status:** default (development only).

### T11 · The seed builds a live demo day around the moment it runs
- **What:** Today's opening window, duty, break and bookings are placed relative to the seed time (window = now −3 h … +9 h);
  other days use 09:00–21:00. `pnpm db:reset` makes a fresh demo day.
- **Why:** Development happens at all hours (including after midnight IST). Fixed hours would show "closed" screens most of the time.
- **Status:** default (seed only).

### T12 · One `.env` at the repo root; Supabase CLI 3
- **What:** Web, worker and the Supabase CLI all read the root `.env`. The CLI goes through `packages/db/scripts/supabase.sh`, which
  loads it first. CLI 3 uses `supabase/config.jsonc`. Keys follow Supabase's current names: publishable key (browser) and secret key
  (worker only).
- **Why:** One file to fill in. The Google and SMS settings in the CLI config come from the same values the app uses.
- **Status:** default.

### T13 · Screens show core view-models and never compute times
- **What:** `trackerView` (A2) and `counterView` (X) in core return ready-to-show numbers: effective start, delay, ladder action,
  leave-at, minutes until leave, minutes left in the chair, break "back in", and the watchdog question. `apps/web/lib/data.ts` only
  wires `@barber/db` loads into core calls. `lib/format.ts` only formats.
- **Why:** The golden rule. It also makes every number on a screen unit-testable without a browser.
- **Status:** default.

### T14 · Tokens reach non-CSS places by reading `tokens.css` on the server
- **What:** The manifest colours, `<meta name="theme-color">` and the app icon read values from `tokens.css` at runtime
  (`apps/web/lib/tokens.ts`). The icon is drawn from tokens at `/icons/[size]`, because image files would hold raw colours.
- **Why:** Keeps T5's single source truly single, including for places that can't use CSS variables.
- **Rejected:** a Turbopack `?raw` text import (Turbopack won't load a CSS file as text); a generated JSON (an extra build step that can go stale).
- **Status:** default.

### T15 · The worker processes a shop while it is open and for 60 minutes after closing
- **What:** Each tick selects active shops whose opening interval contains now, or ended less than 60 minutes ago.
  M0 only logs them.
- **Why:** Overruns, billing and day auto-close (§9.1) happen after the last slot, so the tick must keep running past closing.
- **Status:** default.

### T16 · Command results are persisted from Milestone 1
- **What:** In M0, core's `execute` returns `Change[]` + `BookingEvent`s, but nothing writes them to Postgres yet. M1 adds one
  server action that applies the changes in a transaction and publishes the live event.
- **Why:** M0's scope is "screens render seeded data". Writing commands needs the Counter Board interactions designed in M1.
- **Status:** done (M2). See T18 for how a write runs.

### T17 · Migrations are edited in place until the first deploy
- **What:** While no database outside local development exists, schema changes edit the two M0 migration files instead of adding
  new ones. From the first shared or production database onwards, every change is a new migration.
- **Why:** Keeps the schema readable as one file during design. Nothing is lost: `pnpm db:reset` rebuilds local data from the seed.
- **Status:** ended 1 Dec 2026. The cloud project exists and has both migrations (`supabase db push`, schema only: the seed has
  known demo passwords and stays local). Every schema change from now on is a new migration file.

### T18 · Every write goes through the server and core; the browser never writes rows
- **What:** A tap or form calls a server action, which (1) identifies the caller from the session, (2) asks core `mayRun`
  (the M0-F privilege list for staff; a customer may only `book` for themselves, `check_in`, `cancel`, or accept the Shift
  offer on their own booking), (3) runs core `execute` on the freshly loaded day, and (4) writes the result with the
  `apply_changes` RPC in one transaction, then broadcasts `lanes.changed` / `booking.changed`. `apply_changes` checks every
  update's `before` values (optimistic: a mismatch raises 40001 and the server retries once on fresh state); the exclusion
  constraint still raises 23P01 for a double booking. The RPC is executable by `service_role` only.
- **Customers** can no longer insert or update `bookings`, `booking_items` or `booking_events` directly (RLS policies removed).
- **Undo** (5 s): the server returns an HMAC-signed token with the changes it wrote; the browser sends back only the token.
- **Why:** core is the only place times are calculated (the golden rule). Letting the browser write rows would let it write times.
- **Status:** default.

### T19 · Booking lock is per shop, not per barber
- **What:** `confirmBooking` takes `lock:shop:{id}` (5 s, 10 tries × 150 ms) around load → `book` → write.
- **Why:** architecture §4 says `lock:barber`, but "any barber" assignment reads every lane, so two customers confirming on
  different barbers can still race for the same free chair. One shop rarely confirms more than a few bookings a minute.
- **Status:** default.

### T20 · The customer's location is a 30-minute cookie, never stored
- **What:** "Use my location" writes `sc_loc` (lat/lng rounded to 3 decimals, about 100 m, 30 min). Pages read it per request
  for travel times (Routes API, traffic-aware, cached 10 min) and fall back to the default area. Nothing is saved in the database
  except `bookings.travel_min` at the moment of booking.
- **Why:** Leave-by and delay alerts need travel time; the address itself is not needed and is personal data.
- **Status:** default.

### T21 · The worker tick is a pure plan from core
- **What:** core `planTick(state, now, day)` returns the commands (watchdog, reassign moves, late moves, no-shows,
  `alert_sent`), the pushes, the counter chimes and whether to close the day. The worker only executes: each command in its
  own transaction (a conflict skips it until the next tick), pushes only for commands that were written, `close_day` RPC
  for auto-close (idempotent, snapshots the cashbook totals).
- **Late rule reference:** the cascade can't place an absent customer's predicted start before `now`, so "15 min past
  EffectiveStart" uses the predicted start while the shop is still busy, and the time we last told them once the chair is
  ready (`lateReference`).
- **Delays are whole minutes** in storage and in pushes.
- **Why:** keeps every rule testable in core without a database.
- **Status:** default.

### T22 · Customers sign in with our own Google button (Google Identity Services)
- **What:** `/login` and booking step 3 render Google's own button (`components/google-button.tsx`), not a redirect
  through Supabase. Google returns a signed ID token in a popup; `signInWithIdToken` (with a nonce: Google gets its
  SHA-256, Supabase the raw value) turns it into the session, and the customer stays on the page with the slot held.
  The client id is the same Google web client as before (`SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID`, or
  `NEXT_PUBLIC_GOOGLE_CLIENT_ID` where that isn't set); it is public, not a secret.
- **Fallback:** if Google's script doesn't load, or Google draws no button (this web address isn't allowed for the
  client id), the old "Continue with Google" redirect shows instead, so sign-in never disappears.
- **Setup:** each web address must be in the OAuth client's **Authorised JavaScript origins** (Google Cloud → Google
  Auth Platform → Clients), e.g. `http://localhost`, `http://localhost:3000`, `http://localhost:3100`, then the live domain.
- **Why:** the redirect's Google screen said "continue to <project>.supabase.co"; this one names SalonChalo and our
  own address, with no paid custom domain.
- **Status:** agreed (user, 1 Dec 2026).
