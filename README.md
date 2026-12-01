# SalonChalo: barber slot booking (Milestone 0)

A PWA that tells a customer **when to leave home** and seats them on time, plus a Counter Board for the shop.
Product name, language, dark mode and haptics/chimes are settings (`apps/web/lib/settings.ts`), not decisions yet.

| Read                                                 | For                                                     |
| ---------------------------------------------------- | ------------------------------------------------------- |
| [`docs/01-architecture.md`](docs/01-architecture.md) | Screens, data model, security, stack                    |
| [`docs/02-formulae.md`](docs/02-formulae.md)         | Every scheduling formula (the spec for `packages/core`) |
| [`docs/decisions.md`](docs/decisions.md)             | What was decided and why, for everything                |
| [`docs/decision-tree.md`](docs/decision-tree.md)     | How the decisions depend on each other                  |
| [`docs/build-log.md`](docs/build-log.md)             | What was built, step by step, and any deviations        |

## Layout

```
apps/web        Next.js 16 PWA (customer app, Counter Board, admin)    → only shows what core computes
apps/worker     60-second tick (M0: logs which shops it would process)
packages/core   Pure TypeScript: every time calculation, commands, live + travel interfaces (no deps)
packages/db     Supabase migrations, RLS, seed, pgTAP tests, generated types, state loader, Realtime adapter
packages/ui     tokens.css (the ONLY file with colours), contrast check, shared components
```

**Golden rule:** only `packages/core` calculates times. Screens and the worker call core functions or commands.

## Run it locally

Needs Node 22 (`.nvmrc`), Docker (for the local Supabase stack) and corepack.

```sh
corepack enable                # provides the pinned pnpm 10
pnpm install
cp .env.example .env           # then paste the two keys printed by `pnpm db:status`
pnpm db:start                  # local Supabase: Postgres + PostGIS, migrations and seed applied
pnpm dev                       # web on http://localhost:3000 + worker (logs every 60 s)
```

The local Supabase keys are the same on every machine. `pnpm db:status` prints them as `PUBLISHABLE_KEY` →
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SECRET_KEY` → `SUPABASE_SECRET_KEY`. Without `GOOGLE_ROUTES_API_KEY`, travel
times use the straight-line fallback (15 km/h, rounded up to 5 min).

### Try the screens

| Screen             | URL                                                  | Sign in as                                                               |
| ------------------ | ---------------------------------------------------- | ------------------------------------------------------------------------ |
| Home (Direction A) | `/`                                                  | anyone (signed out works; signed in shows Previous bookings)             |
| Tracker (A2)       | `/b/55555555-0000-0000-0000-000000000001`            | **customer**                                                             |
| Counter Board (X)  | `/shop/11111111-0000-0000-0000-000000000001/counter` | **owner**, **manager** or **raju** (Raju: own lane only)                 |
| Staff dashboards   | `/staff` (sends each role to its own)                | **owner** / **manager** → shop, **raju** → My day, **admin** → All shops |
| Design tokens      | `/dev/tokens`                                        | anyone (development only)                                                |

`/login` has dev-only demo buttons (seeded users, password `demo-password`). Staff phone OTP also works locally with
the test numbers `+91 90000 00001` (owner), `…02` (manager) and `…03` (Raju), code `123456`. Google sign-in needs
`SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` / `_SECRET` in `.env`, and the app's address (e.g. `http://localhost:3000`)
in that OAuth client's Authorised JavaScript origins for our own Google button (decision T22).

The seed builds **today** around the moment it runs (someone in a chair, someone arrived, a check-in waiting, a break).
Run `pnpm db:reset` for a fresh demo day.

## Checks

```sh
pnpm test         # all unit tests; core coverage must stay ≥ 90 %; WCAG contrast ≥ 4.5:1 for every token pair
pnpm db:test      # pgTAP: overlap constraint (an overlapping booking is rejected), RLS, masking
pnpm typecheck
pnpm lint         # ESLint (bans raw colours everywhere and Date.now() in core) + repo-wide hex scan
pnpm format:check
pnpm db:types     # regenerate packages/db/src/database.types.ts after a migration
```

CI (`.github/workflows/ci.yml`) runs all of these, the web production build, and a check that the generated types match
the schema.

## Changing the palette

Edit section 1 of `packages/ui/tokens.css`, then open `/dev/tokens`. Every screen follows; `pnpm test` fails if any
text/background pair drops below 4.5:1. Hex/rgb/hsl/oklch colours anywhere else fail lint.
