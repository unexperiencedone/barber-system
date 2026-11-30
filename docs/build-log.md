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
