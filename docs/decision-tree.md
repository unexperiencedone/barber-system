# Decision tree

How every feature and decision descends from the product promise. Each node has an ID from `decisions.md`
(D = architecture, M0 = Milestone 0 review and follow-ups, B = build default, T = technical) or a section in `02-formulae.md` (§).
**Update this file in the same commit as any new decision.**

Legend: `[agreed]` signed off · `[default]` chosen by the build · `[provisional]` expected to change after pilot testing.

## Diagram

```mermaid
flowchart TD
  ROOT(["Product promise: tell the customer WHEN TO LEAVE<br/>and seat them on time"])

  ROOT --> SCOPE["Stage 1 thin product<br/>(no voice, QR, failover, speed learning)"]
  ROOT --> GOLD["Golden rule: only packages/core calculates times"]
  ROOT --> TIME["Time model"]
  ROOT --> UI["UI direction A + Counter X [provisional]"]
  ROOT --> INFRA["Infrastructure"]

  %% ---- Scope
  SCOPE --> D7["D7 Any barber only"]
  SCOPE --> D5["D5 Check-in: I'm here + counter approve"]
  SCOPE --> MANUAL["Start next is a manual tap"]
  SCOPE --> SB["s_b = 1.0 (no speed learning)"]
  D7 --> REASSIGN["§4.1 Reassign before shift"]
  D7 --> B2["B2 Walk-in with chosen barber is never moved"]
  MANUAL --> B4["B4 Start auto-closes a forgotten session,<br/>not a billing-pending one"]
  D5 --> Q3

  %% ---- Golden rule
  GOLD --> T2["T2 core: zero deps, injected clock, UTC"]
  GOLD --> CMDS["Typed commands (UI / worker / AI only call these)"]
  GOLD --> T3["T3 SDK implementations live outside core"]
  T3 --> D1["D1 live adapter -> Supabase Broadcast"]
  D1 --> T9["T9 Public channels, ids only (private in M2)"]
  T3 --> D6["D6 travel: Routes API, straight-line fallback"]
  CMDS --> B1["B1 ack_overrun (answer the chime)"]
  CMDS --> UNDO["5-s Undo = inverted row changes"]
  CMDS --> B10["B10 Extra commands: check_in, cancel, move, no-show, watchdog"]
  CMDS --> B9["B9 Walk-ins seated on 5-min steps"]
  CMDS --> T16["T16 Persisting Change[] arrives in M1"]
  GOLD --> T13["T13 Screens show core view-models"]
  T13 --> TRACKER
  T13 --> LANES

  %% ---- Time model
  TIME --> D4["D4 10-min start grid, 5-min durations"]
  D4 --> DUR["§2 Duration = ceil5(work + max buffer)"]
  D4 --> SLOTS["§3 Feasible slots"]
  DUR --> B6["B6 Facial buffer 10"]
  SLOTS --> CAP["§1 Lanes = min(barbers, chairs) + stations"]
  CAP --> B7["B7 Station busy for the whole booking"]
  SLOTS --> B8["B8 Slot must end by close"]
  SLOTS --> NEAR["§3.5 Free near you: Score = travel + margin + wait"]
  D6 --> NEAR
  NEAR --> HERO["Home hero card (best slot per tile)"]

  TIME --> Q1["M0-Q1 Add-ons never rejected:<br/>mutable expected_end"]
  Q1 --> DBG["DB no_barber_overlap guards SOLD time only"]
  Q1 --> PRED["§4 Predict cascade P_k, delay δ"]
  REASSIGN --> PRED
  Q1 --> WD["§6 Watchdog: +5 min, chime 3, pause 5"]
  WD --> B3["B3 Catch up after missed ticks"]
  WD --> B1
  WD --> B4
  PRED --> Q2["M0-Q2 Ladder: <10 absorb · 10–15 leave later ·<br/>≥15 Wait / Shift / Cancel"]
  Q2 --> QA["M0-A Shift = closest slot, same shop only"]
  PRED --> LEAVE["§5.1 Time to leave"]
  D6 --> LEAVE
  LEAVE --> B5["B5 Leave reminder outside the 3-alert cap"]
  LEAVE --> TRACKER["A2 Tracker countdown ring"]
  PRED --> Q3["M0-Q3 Arrival window follows EffectiveStart"]
  Q3 --> QB["M0-B Late > 15 min: move once, then no-show"]
  QB --> QC["M0-C No slot left today: no-show"]
  TIME --> CLOSE["§9.1 Day auto-close: AllFree ∧ NoLine ∧ ¬Held"]

  %% ---- UI
  UI --> T5["T5 One tokens file, no raw hex, contrast ≥ 4.5"]
  T5 --> PAL["Palette 3 · Barber Pole [provisional]"]
  T5 --> DEVT["/dev/tokens check page"]
  T5 --> T14["T14 Manifest, theme-color, icon read tokens.css"]
  UI --> HERO
  UI --> TRACKER
  UI --> LANES["Counter Board X: lane tile per barber"]
  LANES --> QD["M0-D Lanes in chair order"]
  UI --> QG["M0-G Name = token SalonChalo"]
  UI --> QH["M0-H English first"]
  UI --> QJ["M0-J Home map only after a service pick"]
  UI --> QK["M0-K Look: Electric Mint from Stitch"]
  UI --> UNDEC["Undecided settings: language, dark mode,<br/>haptics/chimes, app name"]

  %% ---- Infra
  INFRA --> D8["D8 pnpm + Turborepo monorepo"]
  INFRA --> D2["D2 Separate 60-s Node worker"]
  INFRA --> D3["D3 Auth: browse free; Google at booking; staff OTP"]
  INFRA --> T4["T4 Redis in M2 (HoldStore interface now)"]
  D8 --> T1["T1 pnpm 10, TypeScript 6"]
  D8 --> T12["T12 One root .env, Supabase CLI 3"]
  D3 --> T7["T7 Masking RPC shop_day_state for signed-out browsing"]
  T7 --> NEAR
  D3 --> T8["T8 Shop row editable by owner only (UPI id)"]
  T8 --> QE["M0-E Opening hours: owner only"]
  D3 --> QF["M0-F Dashboards per role + one privilege list"]
  QF --> LANES
  QF --> NOMONEY["Barbers see work, never money"]
  QE --> QI["M0-I UPI: staff confirm · M1 code-tagged QR · gateway with prepay"]
  D8 --> T17["T17 Migrations edited in place until first deploy"]
  D3 --> T10["T10 Dev-only demo sign-in"]
  D3 --> T11["T11 Seed builds a live day around seed time"]
  D2 --> T15["T15 Process open shops + 60 min after close"]
  T15 --> CLOSE
  D2 --> WD
  D2 --> PRED
  D2 --> QB
  D2 --> CLOSE
  T4 --> SLOTS
```

## Text tree

```
Product promise: tell the customer when to leave, and seat them on time
├── Stage 1 thin product                                      [agreed]
│   ├── D7 Any barber only                                    [agreed]
│   │   ├── §4.1 Reassign before shift ──────────────┐
│   │   └── B2 Walk-in with chosen barber never moved [default]
│   ├── D5 I'm here + counter approve                         [agreed] ──► M0-Q3
│   ├── Start next is a manual tap                            [agreed]
│   │   └── B4 Start auto-closes a forgotten session          [default]
│   └── s_b = 1.0, no speed learning                          [agreed]
├── Golden rule: only core calculates times                   [agreed]
│   ├── T2 Zero deps, injected clock, UTC inside              [default]
│   ├── T13 Screens show core view-models ──► Tracker, Lane tiles [default]
│   ├── Typed commands (set_status … complete, undo)
│   │   ├── B1 ack_overrun                                    [default]
│   │   ├── 5-s Undo = inverted row changes
│   │   ├── B9 Walk-ins seated on 5-min steps                 [default]
│   │   ├── B10 Extra commands (check_in, cancel, move…)      [default]
│   │   └── T16 Persisting Change[] arrives in M1             [default]
│   └── T3 SDK implementations outside core                   [default]
│       ├── D1 live adapter → Supabase Broadcast              [agreed]
│       │   └── T9 Public channels, ids only (private in M2)  [default]
│       └── D6 travel → Routes API / straight-line fallback   [agreed] ──► §3.5, §5.1
├── Time model
│   ├── D4 10-min grid, 5-min durations                       [agreed]
│   │   ├── §2 Duration ── B6 Facial buffer 10                [default]
│   │   └── §3 Feasible slots
│   │       ├── §1 Lanes + stations ── B7 station whole booking [default]
│   │       ├── B8 Slot must end by close                     [default]
│   │       └── §3.5 Free near you ──► Home hero card
│   ├── M0-Q1 Add-ons never rejected, mutable expected_end    [agreed]
│   │   ├── DB constraint guards sold time only
│   │   ├── §6 Watchdog ── B3 catch-up · B1 · B4              [default]
│   │   └── §4 Predict cascade (P_k, δ) ◄────────────────────┘
│   │       ├── M0-Q2 Ladder <10 / 10–15 / ≥15                [agreed]
│   │       │   └── M0-A Shift = same shop only               [agreed]
│   │       ├── §5.1 Time to leave ── B5 reminder not capped  [default]
│   │       │   └── A2 Tracker countdown ring
│   │       └── M0-Q3 Arrival window on EffectiveStart        [agreed]
│   │           └── M0-B Late >15: move once, then no-show    [agreed]
│   │               └── M0-C No slot today → no-show          [agreed]
│   └── §9.1 Day auto-close (AllFree ∧ NoLine ∧ ¬Held)        [agreed]
├── UI: Direction A + Counter X                               [provisional]
│   ├── T5 One tokens file, no raw hex, contrast ≥ 4.5        [default]
│   │   ├── Palette 3 · Barber Pole                           [provisional]
│   │   ├── /dev/tokens check page
│   │   └── T14 Manifest, theme-color, icon read tokens.css   [default]
│   ├── Home hero, Tracker ring, Lane tiles
│   │   └── M0-D Lanes in chair order                         [agreed]
│   ├── M0-G Name = token SalonChalo                          [agreed]
│   ├── M0-H English first                                    [agreed]
│   ├── M0-J Home map only after a service pick               [agreed]
│   ├── M0-K Look: Electric Mint from Stitch                  [agreed]
│   └── Undecided settings: dark mode, haptics/chimes         [default]
└── Infrastructure
    ├── D8 pnpm + Turborepo ── T1 pnpm 10, TS 6               [agreed / default]
    │   ├── T12 One root .env, Supabase CLI 3                 [default]
    │   └── T17 Migrations edited in place until first deploy [default]
    ├── D2 60-s worker ──► Watchdog, Predict, Late move, Day close [agreed]
    │   └── T15 Open shops + 60 min after close ──► §9.1      [default]
    ├── D3 Auth: browse free, Google at booking, staff OTP    [agreed]
    │   ├── T7 Masking RPC for signed-out browsing ──► §3.5   [default]
    │   ├── T8 Shop row owner-only (UPI id)                   [agreed]
    │   │   ├── M0-E Opening hours: owner only                [agreed]
    │   │   └── M0-I UPI: staff confirm; M1 QR; gateway later  [agreed]
    │   ├── M0-F Dashboards per role + one privilege list ──► Lanes [agreed]
    │   │   └── Barbers see their work, never money           [agreed]
    │   ├── T10 Dev-only demo sign-in                         [default]
    │   └── T11 Seed builds a live day around seed time       [default]
    └── T4 Redis in M2, HoldStore interface now               [default] ──► §3 slots (holds)
```

## How to read a change

Follow the arrows down. Changing a node can affect everything below it. Example: changing **D4** (the grid) changes
durations, slots, Free near you and the hero card. Changing **M0-Q1** changes the DB constraint, the watchdog, predict and every alert.
