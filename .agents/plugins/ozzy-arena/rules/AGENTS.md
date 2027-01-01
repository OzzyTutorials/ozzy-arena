# Ozzy Tutorials Arena — Workspace Engineering Rules

These rules apply across the `ozzy-arena` repository (`https://www.ozzytutorials.com`) following completion of Linear Algebra Phases I–III (R0–R23).

## 1. Institutional Independence & Privacy Boundaries

- **Strict separation from institutional teaching:** Never integrate Moodle or any LMS, institutional authentication, grade synchronization, student records, university branding, course identifiers, or university-owned/confidential assessment banks into public code or assets.
- **Public vs. private file boundary:** Never expose `.local-only/`, `resources/*.json`, `tools/*_tasks.json`, `questions.xml`, instructor keys/notes/slides, or `outputs/` inside `src/`, `public/`, `sitemap.ts`, Git commits, or Vercel deployments. Workspace tooling (`.agents/`, `tests/`, public-safe `tools/`, and `shorts/*.py`) may be tracked in the private GitHub repository for CI and backup, but must never be exposed inside `src/`, `public/`, `sitemap.ts`, or Vercel deployments (keep excluded via `.vercelignore`).
- **Rights registers:** Do not silently alter ownership/clearance declarations or `localReview: true` flags in `resources/register.json`, `resources/applications.json`, or `resources/phase3.json` without explicit owner evidence.
- **Clean public notebooks:** All `.ipynb` downloads under `public/` must be `nbformat: 4` with empty `outputs: []`, `execution_count: null`, deterministic random seeds, and zero machine-specific paths or private solutions.
- **Safe Git practices:** Never run destructive Git commands (`git reset --hard`, `git clean -fd`, `git restore .`, `git checkout -- .`) and never blindly run `git add .` or `git add -A`. Stage only explicitly reviewed public release files.

## 2. Mathematical & Numerical Standards

- **Exact math first:** Use existing exact `BigInt` rational arithmetic (`src/lib/linear.ts`, `src/lib/projections.ts`, etc.) wherever exactness applies. Never determine rank, linear independence, orthogonality, invertibility, eigenvalue multiplicity, or definiteness from rounded display strings.
- **Reliable floating-point numerics:** Use `src/lib/numeric.ts` for floating-point decompositions: scale-aware `matrixTol(m, n, scale)`, cancellation-free `householderQR`, cyclic `jacobiSymmetric`, and one-sided `jacobiSVD` (do not form `A^T A` by default).
- **Degenerate cases & equivalent answers:** Explicitly validate dimensions and finiteness; handle zero vectors/matrices, singular/rank-deficient/rectangular inputs, repeated eigenvalues/singular values, sign ambiguity, and constant features. Grade nonunique answers by mathematical properties rather than single stored strings.
- **Separation of concerns:** Keep pure mathematical algorithms and grading logic in `src/lib/` completely separate from React rendering components in `src/components/`.

## 3. Routing, SSR, Fonts & Regression Invariants

- **Deep topic workshops (`/<track>/<slug>`):** Export Next.js `metadata` (`title`, `description`, `alternates.canonical`) and register the route in `src/app/sitemap.ts`. `src/components/shell/AppShell.tsx` now isolates `useSearchParams()` behind `<ShellChrome>`, so all routes SSR-render full page HTML automatically without an `isGuide` slug list.
- **Arena hub pairs (`/lab/<slug>` + `/drill/<slug>`):** Register every pair in `ARENA_MODULES` in `src/lib/catalog.ts` so the hub and sitemap stay aligned.
- **Preserved test invariants:**
  - Keep `/linear-algebra/page.tsx` hub links starting with `/linear-algebra/...` inside `{!embed && ...}` (`tests/classroom.test.mjs`).
  - Keep default initial SSR `<input>` counts at `3` on `/lab/least-squares-geometry` and `4` on `/lab/svd-pca-studio` (`tests/foundations.test.mjs`), placing extra controls behind toggle buttons.
  - Register every new `tests/*.test.mjs` suite explicitly inside `package.json` `scripts.test` (`npm test` enumerates test files).
- **Self-hosted fonts only:** Keep variable Latin `.woff2` SIL OFL 1.1 fonts under `src/app/fonts/` loaded via `next/font/local` in `src/app/layout.tsx`. Never reintroduce `next/font/google` (causes Vercel Linux build crashes on non-`.woff2` Google Fonts URLs and breaks offline static bundles).
- **Application studio links:** Deep links on `/linear-algebra/applications` restore cases via URL hash (`#<slug>`).

## 4. Mobile & Future Capacitor Readiness

- **Static-export compatibility:** Keep every workshop, lab, and drill 100% client-side/static-export safe (no Next.js Route Handlers, Server Actions, or runtime server database dependencies) so future `output: 'export'` / Capacitor packaging stays viable.
- **Centralized persistence:** Route all learner drill/daily persistence through `src/lib/progressStore.ts` instead of calling `window.localStorage` directly inside page or component files.
- **Touch & WCAG 2.2 AA accessibility:**
  - Set `touch-action: none` on draggable SVG surfaces and interactive plot handles.
  - Maintain `>= 44×44 px` touch targets (or generous invisible hit circles) and visible focus outlines.
  - Always provide keyboard-accessible and numeric-input alternatives for draggable vectors/points.
  - Respect `prefers-reduced-motion`, avoid color-only indicators, and keep wide display equations inside horizontal scroll containers so pages have `0px` horizontal overflow at `320×480` and `390×844`.
- **Desktop asset labeling:** Label `.ipynb` downloads as desktop Python assets on narrow mobile viewports.

## 5. Windows Shell & Mandatory Approval Gates

- **Windows PowerShell 5.1:** Do not use `&&`, `||`, `head`, `tail`, `grep`, or `rm -rf`. Use `;` and check `$LASTEXITCODE`. Use `[System.IO.File]::ReadAllText($path)` when scanning Next.js files containing `[slug]` brackets.
- **Local server ports:** Do not terminate pre-existing processes on port `3211`. Check whether `3211` is occupied and use a free loopback port (e.g., `3212` with `$env:REVIEW_PORT = "3212"`) for rehearsal and discovery checks. Use port `3279` for standalone export previews.
- **Explicit owner approval required before:** `git push`, Vercel deployment, public preview creation, changing `NEXT_PUBLIC_SITE_URL` / DNS / `vercel.json` headers, altering `resources/*.json` ownership clearance, distributing `.local-only/` packages, or adding new npm/Python dependencies.
- **Honest verification reporting:** Classify every check as `PASS`, `FAIL`, `BLOCKED`, or `NOT TESTED`. Never claim physical projector or touchscreen hardware testing occurred unless executed on actual hardware.
