---
name: scaffold-arena-module
description: >-
  Guides scaffolding of new interactive Ozzy Tutorials Arena modules across both supported
  architectures: deep topic workshops (/<track>/<slug>) and Arena hub lab + seeded drill
  pairs (/lab/<slug> + /drill/<slug>), enforcing exact/numeric math, mobile readiness,
  AppShell SSR, sitemap, and test registration. Use when adding or upgrading any lab, drill,
  or topic workshop.
---

# Scaffold Arena Module

Choose the matching module blueprint below and obey all rules in `rules/AGENTS.md`.

## Blueprint A — Deep Topic Workshop (`/<track>/<slug>`)

Use for full 4-level university topic pages (matching `/linear-algebra/orthogonality`, `/qr-factorization`, `/svd`, `/pca`, etc.).

1. **Pure Math Engine (`src/lib/<topic>.ts`):**
   - Separate all mathematical logic from React components.
   - Use exact `BigInt` rationals where exactness holds; use `src/lib/numeric.ts` (`matrixTol`, `householderQR`, `jacobiSymmetric`, `jacobiSVD`) for floating-point decompositions.
   - Document supported dimensions, domain assumptions, degenerate inputs (zero, singular, rank-deficient, repeated values, constant features), and numerical limits.
2. **Interactive Studio (`src/components/math/<Topic>Studio.tsx`):**
   - Follow the learning cycle: `PREDICT → EXPERIMENT → OBSERVE → EXPLAIN → PRACTISE → TRANSFER`.
   - Reuse shared helpers (`WorkshopTools.tsx`, `MathTex.tsx`, `NumberEntry.tsx`).
   - Mobile & accessibility: set `touch-action: none` on draggable SVG surfaces, provide `>= 44×44 px` hit targets, include keyboard/numeric-input alternatives, respect `prefers-reduced-motion`, and wrap wide display KaTeX in horizontal scroll containers.
   - Include reset controls, presets, reproducible examples, and misconception-diagnosing feedback.
3. **Server Page Route (`src/app/<track>/<slug>/page.tsx`):**
   - Export static `metadata` with unique `title`, `description`, and `alternates: { canonical: "/<track>/<slug>" }`.
   - Structure content with progressive disclosure across Levels 1–4 (Foundations, Core University Math, Applications/Python, Advanced Challenges).
   - Keep zero server-only runtime APIs (no Route Handlers or Server Actions) for future `output: 'export'` compatibility.
4. **Navigation, SSR & Discovery Registration:**
   - Add the route to `src/app/sitemap.ts` (note: `AppShell.tsx` now SSR-renders all routes automatically via `<ShellChrome>`, so no `isGuide` list entry is needed).
   - Link it from the relevant track hub (preserving `/linear-algebra/page.tsx` link-prefix rules tested by `tests/classroom.test.mjs`).
5. **Optional Companion Notebook (`public/<track>/notebooks/<slug>.ipynb`):**
   - Deterministic random seed, `nbformat: 4`, completely stripped of saved outputs/execution counts (`outputs: []`, `execution_count: null`), zero local paths or private solutions.
   - Label `.ipynb` download buttons as desktop Python assets on narrow mobile viewports.
6. **Regression Test Suite (`tests/<topic>.test.mjs`):**
   - Cover exact reference fixtures, independent invariants, randomized seeded properties, zero/singular/rank-deficient/rectangular/repeated edge cases, and invalid dimensions/nonfinite inputs.
   - **Critical:** Register `tests/<topic>.test.mjs` explicitly in `package.json` under `scripts.test`.

## Blueprint B — Arena Hub Lab + Seeded Drill Pair (`/lab/<slug>` + `/drill/<slug>`)

Use for paired visual sandbox + 5-question parameterized practice modules on the Arena hub.

1. **Catalog Entry (`src/lib/catalog.ts`):**
   - Add entry to `ARENA_MODULES` with `id`, `track`, `title`, `subtitle`, `status`, `labPath`, `drillPath`, `drillSlug`, `skills`, and `youtubeUrl` (never invent placeholder video URLs).
2. **Visual Lab (`src/app/lab/<slug>/page.tsx`):**
   - Wrap client interactive view in `<Suspense>`, use `ShareEmbedBar`, `MathTex`, and `classroom.ts` query parsing (exposing deterministic URL query presets for `@OzzyTutorials` YouTube Shorts deep links).
   - Label any linked `.ipynb` download buttons as desktop Python assets on narrow mobile viewports.
   - Enforce `touch-action: none` on drag surfaces, keyboard alternatives, `prefers-reduced-motion`, and `390×844` / `320×480` responsiveness.
   - Do not alter default initial SSR `<input>` counts on existing labs guarded by `tests/foundations.test.mjs` (`least-squares-geometry`: `3`, `svd-pca-studio`: `4`).
3. **Seeded Drill (`src/app/drill/<slug>/page.tsx`):**
   - Use `createRng` / `randomSeedTag` (`src/lib/prng.ts`) for reproducible seeded questions.
   - Route all score/streak persistence through `useArenaProgress()` (`src/lib/progressStore.ts`); never touch `window.localStorage` directly.
   - Provide `labReturnPath` back to the paired lab with preset restoration.
   - Grade equivalent valid answers by mathematical properties and show misconception-specific explanatory feedback.
4. **Unit Tests:**
   - Add `tests/<slug>.test.mjs` and register it explicitly in `package.json` `scripts.test`.

## Completion Check Before Handoff

Run `npm.cmd test; if ($LASTEXITCODE -eq 0) { npm.cmd run typecheck }` and list:
- All created/edited files and new routes/IDs.
- Test pass count and any edge cases requiring browser/mobile QA.
- Confirmation that no private files or unrelated directories were touched.
