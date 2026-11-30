# Barber Slot Booking PWA — Formulae & Scheduling Rules (v0.4, Milestone 0 review 1 Dec 2026)

> **Changelog v0.4 (1 Dec 2026):** add-ons and overruns move a mutable `expected_end` and are never rejected (§2, §3.1, §6);
> delay ladder boundaries changed to `<10 / 10–<15 / ≥15` with Wait / Shift / Cancel (§5.3); arrival window now relative to
> `EffectiveStart` with a 15-min late edge, plus the late-customer move rule replacing the old no-show rule (§7); new parameters in §12.
> Each change is explained (what + why) in `decisions.md` (M0-Q1 … M0-C).

All times are in minutes unless stated. All of these live in `packages/core` and are the **only** place times are calculated.
Values in `[brackets]` are tunable shop/platform settings with proposed defaults.

## Symbols

| Symbol | Meaning |
| --- | --- |
| `t` | Current time ("now") |
| `S_k` | Booked slot start of booking *k* |
| `D_k` | Planned duration of booking *k* |
| `P_k` | Predicted actual start of booking *k* |
| `δ_k` | Predicted delay of booking *k* = `P_k − S_k` |
| `s_b` | Speed factor of barber *b* (1.0 = normal) |
| `B_on(t)` | Barbers on duty and not on break at time *t* |
| `C(t)` | Chairs usable at time *t* |
| `T_travel` | Customer's travel time to the shop |
| `G` | Slot grid step for **start times** `[10]` (agreed) |
| `⌈x⌉_G` | x rounded **up** to a multiple of G |
| `⌈x⌉_5` | x rounded **up** to a multiple of 5 min (durations and extensions) |

---

## 1. Shop capacity (lanes)

```
Lanes(t) = min( B_on(t), C(t) )
```

Station limit for any service needing a shared station *x* (wash basin, facial room):

```
Concurrent sessions using x at time t  ≤  count(x)
```

A barber can only be assigned a slot if, for every minute of that slot, **(a)** they are on duty, **(b)** a chair is free (`active sessions < C`), **(c)** every station the services need has spare capacity.

Example: 5 barbers, 4 chairs → 4 lanes. 4 chairs, 2 barbers → 2 lanes. One facial room → never two facials at once.

---

## 2. Service duration

For a booking with services *i = 1..n* done by barber *b*:

```
Work_b   = s_b × Σ base_i
Buffer   = max_i( buffer_i )          // buffers do NOT stack; one cleanup per visit
D_b      = ⌈ Work_b + Buffer ⌉_5        // durations use 5-min steps, NOT the 10-min grid
```

Buffer defaults `[buffer_i]`: quick services (haircut, beard, trim) = **5**; facial / colour / heavy styling = **10–15**.

**Stage 1:** `s_b = 1.0` for everyone (fixed durations set by the owner; playbook 7.3.1).

**Add-on mid-chair** (service *a* added to an in-service booking):

```
planned_end_new = planned_end_old + ⌈ s_b × base_a ⌉_5
```
(no extra buffer; the original buffer already covers cleanup and payment)

`planned_end` here means the booking's **`expected_end`** (mutable). An add-on is **never rejected**, whether the customer is in the chair
or not yet started; the booking's sold range `[slot_start, planned_end)` stays as booked, and later bookings adjust through §4 / §4.1
(decision M0-Q1).

Worked example: Haircut 20 + Beard 10, buffers 5 and 5, `s_b = 1.0`
→ Work = 30, Buffer = 5, D = ⌈35⌉₅ = **35 min**.

### 2.1 Speed factor learning (Stage 2, defined now)

After each completed booking with real `started_at` and `ended_at`:

```
r      = (ended_at − started_at − Buffer) / Σ base_i       // observed ratio
r'     = clamp(r, 0.6, 1.6)                                // ignore wild outliers
s_b    ← (1 − α)·s_b + α·r'          α = [0.1]
s_b    ← clamp(s_b, 0.75, 1.30)
```

Only used once `speed_samples ≥ [10]`; until then `s_b = 1.0`. Only bookings closed by a human action (Paid & Done / Gone QR) count, **not** watchdog-closed ones.

---

## 3. Slot generation

### 3.1 Earliest free time of a barber

```
F_b(t) = max( t, E_b )
```
where `E_b` = expected end of the barber's current session (or `t` if free).
`E_b` is the session's mutable `expected_end` (add-ons and watchdog extensions included).
If the session is overrunning (`t > E_b`), the watchdog has already extended it: `E_b = t + [5]` (see §6).

### 3.2 Feasible start times for barber *b*

Candidate starts on the grid: `c ∈ { ⌈t + lead⌉_G , … , close − D_b }`, `lead = [10]` min (cannot book a slot starting in less than 10 min from home).

`c` is feasible if:
1. `b` has all requested skills,
2. interval `[c, c + D_b)` does not overlap `b`'s other bookings, breaks, or off-time,
3. lane and station limits (§1) hold for the whole interval,
4. `c ≥ F_b(t)`,
5. no live hold exists on `(b, c)` by another customer.

### 3.3 "Any barber" (the only mode in Stage 1)

Stage 1 customers cannot pick a barber; every app booking is "any barber". Offer the union of feasible starts across qualified barbers, deduplicated by time. At booking, assign:

```
b* = argmin_b ( earliest feasible start ≥ chosen c )
tie-break: longest idle time  →  lowest current-day load
```

### 3.4 Map pin: "Free at …"

```
NextFree(shop) = min over qualified barbers of the earliest feasible start
                 for the shop's default service (usually Haircut)
Pin colour:  green  if NextFree − t ≤ [20]
             amber  if ≤ [60]
             grey   otherwise / closed
```

### 3.5 Home: "Currently free slots near you"

For each active shop within `[3] km` of the customer that offers the chosen (or default) service:

```
T_travel(shop)  = traffic-aware travel time from Routes API (live traffic, cached [10] min)
ArriveAt(shop)  = t + T_travel(shop) + m                         m = [3]
SeatAt(shop)    = earliest feasible start ≥ ArriveAt(shop)       (§3.2, any barber; on the 10-min grid)
Wait(shop)      = SeatAt(shop) − ArriveAt(shop)
Score(shop)     = SeatAt(shop) − t   =  T_travel + m + Wait     // "minutes until you're in the chair"
```

Sort by `Score` ascending; show the top `[5]`. Each card: shop, `SeatAt`, travel time, distance. Tie-break: shorter travel, then rating.

A shop that is free right now but 25 min away in traffic ranks below one 8 min away with a 5-min wait — distance alone is never used for ranking.

### 3.6 Previous bookings → Rebook

Show the customer's last `[3]` completed bookings (distinct shop + service set). **Rebook** opens C4 for the same shop and services with the soonest slot pre-selected.

---

## 4. Predicted start and delay (per lane, cascading)

Bookings on barber *b* sorted by `S_k`. Let `E_0` = expected end of the current session (or `t` if free).

```
P_1 = max( S_1, E_0 )
P_k = max( S_k, P_{k−1} + D_{k−1} )        for k ≥ 2
δ_k = P_k − S_k
```

**Why the buffer absorbs small overruns:** each `D` already includes a buffer, and gaps between bookings (`S_k − (S_{k−1} + D_{k−1})`) absorb further slack. A delay only reaches booking *k* if the overrun exceeds the accumulated slack before it.

### 4.1 Reassign before shifting (any-barber bookings only)

If `δ_k > 0`, try every other qualified barber *b'*: if `F_{b'}` makes `P_k' ≤ S_k + [5]`, move it to *b'*. (In Stage 1 every app booking is "any barber", so this applies to all of them. Once specific-barber booking ships, those bookings are never silently moved.)

Moving a booking only changes **who will serve it**. The barber still starts the service with a manual **Start next** tap; nothing starts automatically in Stage 1.

---

## 5. Customer alerts

### 5.1 Time to leave

```
EffectiveStart_k = max( S_k, P_k )
T_leave_k        = EffectiveStart_k − T_travel − m        m = [3] min margin
```

`T_travel` comes from the Routes API (driving/two-wheeler, cached `[10]` min). If location is denied: straight-line distance ÷ `[15 km/h]`, rounded up to 5 min.

### 5.2 When to notify (debounce)

Send a delay alert for booking *k* (only while status = `confirmed`, i.e. not yet arrived) when **either**:

```
(a)  | δ_k − δ_last_notified | ≥ [10]
(b)  t ≥ T_leave_k − [5]  and the leave reminder has not been sent yet
```

After sending, set `δ_last_notified = δ_k`. Never more than `[3]` delay alerts per booking.

Message template: "Quick update: your slot is now {EffectiveStart}. Leave {δ} minutes later and you'll walk straight in."

### 5.3 Delay ladder (which action at which delay)

| Predicted delay `δ_k` | Action | Stage |
| --- | --- | --- |
| `0 < δ < 10` | Absorbed / reassign (§4.1). No message unless rule (b) fires | 1 |
| `10 ≤ δ < 15` | "Leave later" message (§5.2) | 1 |
| `δ ≥ 15` | Stage 1: message with **Wait** (keep, new time) · **Shift** (closest best slot at the *same shop*, see below) · **Cancel**. Stage 2: also offer other shops ranked by `Total = T_travel(shop') + max(0, NextFree(shop') − (t + T_travel(shop')))` | 1 / 2 |

**Shift (same shop):** the feasible start `c` (§3.2, any barber, `c ≥ ⌈t + lead⌉_G`) minimising `|c − S_k|`. Offered only if
`|c − S_k| < δ_k` (closer to the original time than waiting); otherwise only Wait / Cancel. (Decisions M0-Q2, M0-A.)

The leave reminder (rule 5.2(b)) is sent once and does not count toward the `[3]` delay-alert cap.

---

## 6. Drift watchdog (ghost sessions)

For an `in_service` booking with expected end `E`:

```
while t > E:  E ← E + [5]    extensions n ← n + 1     // catches up after missed ticks (decision B3)
if n = [3]: chime on Counter Board: "Is {customer} still in {barber}'s chair?"
if n = [5] and still unanswered:  pause new instant bookings for that barber
                                   (bookings starting within the next [60] min)
answer = ack_overrun command ("still in chair"), or any of add_service / free_chair / complete (decision B1)
```

Auto-close: when the next booking for the same barber is started (`mark_arrived`+`start`), the previous session — if still in the chair (not `billing_pending`) — closes as `completed` with event `source = system` and is flagged `payment_missing` (decision B4).

---

## 7. Arrival, early/late and no-show

| Rule | Formula |
| --- | --- |
| EffectiveStart | `E*_k = max(S_k, P_k)` (the window follows the cascade, decision M0-Q3) |
| Arrival match window | `E*_k − [45] ≤ arrived_at ≤ E*_k + [15]` |
| Outside window | Counter handles manually (offer walk-in or next slot) |
| Geofence (Stage 2 QR) | `haversine(phone, shop) ≤ [150] m` |
| Late move | if `confirmed` and `t ≥ E*_k + [15]` and `late_moves < [1]` → move to the earliest feasible slot at the **same shop** (§3.2, any barber, `≥ ⌈t + lead⌉_G`), `late_moves += 1`, push "We moved you to {time} · Cancel" (M0-B) |
| No-show | if `confirmed` and `t ≥ E*_k + [15]` and (`late_moves ≥ [1]` **or** no feasible slot remains today) → `no_show`, release the lane, recompute §4 (M0-B, M0-C) |
| Late but inside window | Seat when the barber is next free; if this pushes others, they shift via §4 |

---

## 8. Concurrency rules

| Rule | Value |
| --- | --- |
| Slot hold TTL | `[120]` s, one active hold per customer |
| Barber mutex during confirm | `[5]` s |
| Final guard | Postgres exclusion constraint (no overlap per barber) |
| Alternative-slot hold (Stage 2 failover) | `[120]` s |

---

## 9. Money

```
Total_k     = Σ price_i  (snapshot at booking)  + Σ price_addons
Cashbook    : per barber  Σ payments.amount  split by method (cash | upi)
Day close   : Σ all payments, count of services, walk-ins vs app, unpaid sessions flagged
```
All money stored as integer paise.

### 9.1 Day auto-close

Checked on every worker tick once `t ≥ closing_time`:

```
AllFree   = no booking in status in_service (incl. billing_pending)
NoLine    = no booking in status arrived, and no confirmed booking with slot_start ≤ t + [30]
Held      = owner tapped "Keep day open" (until they tap "Close day" or the next day starts)

auto-close the day  if  AllFree AND NoLine AND NOT Held
```

While any of these fails, the day stays open and the Counter Board shows "Day will close when the last customer is done". The owner can always close manually from S6. Unpaid sessions at close are flagged, not dropped.

---

## 10. Pilot metrics (from `booking_events`)

| Metric | Formula | Target (to agree) |
| --- | --- | --- |
| On-time rate | `#(started_at − S_k ≤ 5) / #(arrived app bookings)` | ≥ 80 % |
| Counter usage | `#(closed by Paid&Done or Gone) / #(completed)` | ≥ 85 % |
| No-show rate | `#no_show / #confirmed` | ≤ 10 % |
| Alerts per booking | `#delay alerts / #app bookings` | ≤ 0.5 |
| Owner retention | shops with ≥ 1 counter action/day in week 3 / shops started | ≥ 70 % |
| Repeat customers | customers with ≥ 2 bookings / customers with ≥ 1 | ≥ 30 % |

---

## 11. Worked example (one lane, 10-min grid)

Raju, `s = 1.0`. Now `t = 16:00`. Current session (Rahul, haircut + beard) expected end `E_0 = 16:10`.

| Booking | Services | D | S | P | δ |
| --- | --- | --- | --- | --- | --- |
| Amit | Haircut | 25 | 16:20 | max(16:20, 16:10) = 16:20 | 0 |
| Sanjay | Beard | 15 | 16:50 | max(16:50, 16:45) = 16:50 | 0 |

Note the slots start on the 10-min grid (16:20, 16:50) while durations stay exact (25, 15).

Owner adds a Hair spa (base 20) to Rahul at 16:02 → `E_0 = 16:30`.

| Booking | P | δ | Action |
| --- | --- | --- | --- |
| Amit | 16:30 | 10 | Try reassign to Vikash (free at 16:20) → succeeds, δ = 0 |
| Sanjay | max(16:50, 16:30) = 16:50 | 0 | None (Amit moved, so Raju is free before 16:50) |

If Vikash had been busy: Amit δ = 10 → rule 5.2(a) fires → "Your slot is now 4:30 PM. Leave 10 minutes later."

---

## 12. Parameters to agree

| Parameter | Proposed |
| --- | --- |
| Grid step G (slot start times) | ✅ **10 min (agreed)**; durations and watchdog extensions still move in 5-min steps |
| Min booking lead | 10 min |
| Buffer quick / heavy | 5 / 10–15 min |
| Alert debounce | 10 min, max 3 alerts |
| Leave margin m | 3 min |
| Early / late window | 45 / **15** min, relative to EffectiveStart (v0.4) |
| Late move after / max late moves | EffectiveStart + 15 min / **1** move, then no-show (v0.4) |
| Delay ladder | message at δ ≥ 10; Wait / Shift / Cancel at δ ≥ 15 (v0.4) |
| Watchdog chime / pause | after 3 / 5 extensions |
| Hold TTL | 120 s |
| Pin green / amber | ≤ 20 / ≤ 60 min |
| "Free near you" radius / count | 3 km / top 5 |
| Auto-close look-ahead | no confirmed booking in the next 30 min |
| Instant-booking pause window | 60 min (watchdog §6) |
| Reassign tolerance | 5 min (§4.1) |
| Undo window | 5 s |
| Barber mutex | 5 s |
| Travel fallback speed / cache | 15 km/h, rounded up to 5 min / 10 min |
