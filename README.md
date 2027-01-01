# Ozzy Tutorials Arena (`ozzy-arena`)

Interactive **Linear Algebra** & **Data Science** visual labs, seeded parameterized drills, and a 3-round Daily Intuition Challenge built for `@OzzyTutorials` and independent practice.

> *"Mathematics wasn't meant to be memorized—it was meant to be seen."*

## Six-route design pilot

The pilot is enabled by default on `/`, `/lab/ridge-lasso-geometry`, `/lab/bias-variance-cv`, `/lab/bayes-base-rate`, `/linear-algebra/learn/vectors`, and `/linear-algebra/systems`. The `/videos` index uses the same shell. Set `NEXT_PUBLIC_ARENA_PILOTS=off` before building to restore the previous versions. No data migration is needed.

The static HTML contains the default figure and question. A small query reader restores a shared experiment after hydration. Keep model parsing in `src/lib/pilot*.ts`, mathematical solvers in their existing modules, and visual tokens under `.pilot` in `src/app/pilots.css`. The shared plot surface stays dark in either reading theme. Use the existing storage driver for appearance.

| Local rehearsal | Expected observation |
| --- | --- |
| `/lab/ridge-lasso-geometry?preset=cross` | Ridge β₂ crosses zero at 0.5. Lasso β₂ remains zero on either side. |
| `/lab/ridge-lasso-geometry?preset=asym&view=paths` | The first Lasso kink is 3.078. Equal weights instead vanish together at 3.42. |
| `/lab/bias-variance-cv?mode=leakage&seed=study` | Both screens use identical folds. Switch to overfitting to change the degree. |
| `/lab/bayes-base-rate?p=0.001&sens=0.99&fpr=0.01` | Exactly 99 of 1,098 expected alarms are true. |
| `/linear-algebra/learn/vectors` | Moving the tail to (3, 0) moves the tip to (7, −1). |
| `/linear-algebra/systems` | Previous and Current inspect the last operation without changing history. |

Run the builds sequentially because they share `.next`. For a static rehearsal set `NEXT_BUILD_TARGET=capacitor`, build, and run `npm run verify:capacitor`. Clear that variable before the web build. Run `npm run typecheck`, `npm test` and `npm run build`. Start the production server on loopback with `npm run start -- --hostname 127.0.0.1 --port 3212`. In another terminal set `REVIEW_PORT=3212`, then run `npm run test:discovery` and `npm run test:pilots:browser`.

The browser test uses Node 22 and an isolated Chromium profile. Set `EDGE_PATH` for a different executable and optionally `PILOT_SCREENSHOTS` to an existing output directory. Phone emulation checks layout and touch events. Verify gestures on physical iOS and Android devices before expanding the pilot.

## All 10 Live Modules (10 Interactive Labs + 10 Seeded Drills)

- **Home Hub (`/`)** & **Daily Intuition Challenge (`/daily`)**
- **LA-1:** `/lab/matrix-transformations` + `/drill/transformation-detective`
- **LA-2:** `/lab/rank-and-systems` + `/drill/rank-nullity-arena`
- **LA-3:** `/lab/eigen-explorer` + `/drill/eigen-intuition`
- **LA-4:** `/lab/orthogonality-projections` + `/drill/projection-challenge`
- **DS-1:** `/lab/distribution-traps` + `/drill/eda-detective`
- **DS-2:** `/lab/bayes-base-rate` + `/drill/bayes-arena`
- **DS-3:** `/lab/correlation-leverage` + `/drill/correlation-calibration`
- **DS-4:** `/lab/ab-testing-power` + `/drill/hypothesis-decision-arena`
- **BR-1 (LA ↔ DS Bridge):** `/lab/least-squares-geometry` + `/drill/least-squares-arena`
- **BR-2 (LA ↔ DS Bridge):** `/lab/svd-pca-studio` + `/drill/pca-variance-arena`

## Linear Algebra

Start at /linear-algebra and choose vectors, systems or transformations.
Use /linear-algebra/start for an optional prerequisite check and a map of the nine guides. Each set has five questions with immediate feedback. Skipped or missed questions suggest paper practice and worked examples. Answers live in component state only and do not enter guide reminders, progress storage or exports.
Open /linear-algebra/transformations to compare two planar maps, practice basis images and construct an inverse using exact row operations. The graphs are approximate. The draggable plane includes a rotation versus interpolation comparison for the half turn.
Open /linear-algebra/matrices for interactive matrix arithmetic and transpose. Explore shapes from 1 × 1 to 4 × 4 with exact fractions, select a result cell to trace its inputs or practice independently.
Open /linear-algebra/systems to practice exact row operations, back-substitution, solution families and scanner readings. The workshop accepts one to four equations in one to three unknowns. Links share the starting matrix and mode, without answer history.
Open /linear-algebra/challenges for 24 reasoning cases across eight activities. The case selector and Copy link reproduce the question. Structured answers use exact arithmetic, including alternative valid constructions. Explanations are for self-review against worked arguments and rubrics. Notes, choices and checks stay in page memory and clear on reload.
Open /linear-algebra/scanner to select up to four pair sums, vary a signed offset on the final reading, test a reconstruction and send the exact augmented matrix to elimination. The source controls generate small integers. The unknowns range over the reals. Shared configurations include the synthetic source, pair list and offset in tenths.
Open /linear-algebra/python for three introductory notebooks, four Phase II application notebooks and six Phase III notebooks. Open /linear-algebra/applications for eight Phase II structural cases and eight Phase III geometry, spectral and data-science cases. They contain original synthetic examples, use local Python packages and require no site connection after installation.

## Phase III workshops

- `/linear-algebra/orthogonality` — Closest-point laboratory, orthogonal decomposition, weighted self-adjointness, projection matrix detective, and four-subspaces bridge.
- `/linear-algebra/qr-factorization` — Step-by-step Gram–Schmidt, full/reduced QR explorer, and CGS vs MGS vs Householder numerical stability.
- `/linear-algebra/least-squares` — Polynomial and weighted least squares, rank-deficient uniqueness, normal equations vs QR conditioning, and sensor reconstruction.
- `/linear-algebra/eigenvalues` — Algebraic vs geometric multiplicity, `A = PDP⁻¹`, matrix dynamics, Markov spectral behavior, and counterexamples.
- `/linear-algebra/spectral-theorem` — Real spectral decomposition, quadratic-form landscapes, definiteness, Rayleigh quotients, and Cholesky requirements.
- `/linear-algebra/svd` — Transformation decomposition, unit circle to ellipse, Eckart–Young low-rank compression, and Moore–Penrose pseudoinverses.
- `/linear-algebra/pca` — PC1 discovery, centering/standardization, covariance vs SVD agreement, scree plots, and reconstruction error.

Phase III independent private review exports live under `.local-only/phase3/` via:

```powershell
npm.cmd run test:phase3-notebooks
npm.cmd run test:phase3-exports
npm.cmd run export:phase3
```
Open /linear-algebra/vectors for the vector playground and span challenges.
Use Copy link to share a configuration. Stage mode enlarges the display.
Topic worksheets print without solutions. All practice is independent and ungraded.
Legacy numeric bookmarks resolve to topics. No LMS is required.

- Introductory labs accept decimal numbers, including scientific notation. Nonzero magnitudes start at 1e-15 and end at 4 for the transformation lab or 1e6 for systems. Inputs must retain their decimal value after conversion to a JavaScript number and back. The solver uses exact fractions for these values. Plots and displayed approximations do not determine rank.

## Local development

Use Node 22.14 or a compatible version with TypeScript stripping. Install project dependencies with `npm install` if needed. From this checkout run

```powershell
npm test
npm run typecheck
npm run build
.\run-local.ps1
```

Open `http://127.0.0.1:3000/linear-algebra` or use the port shown in the terminal. The launcher runs in place. Stop it with Ctrl+C before building again.

For a production-mode rehearsal after building, run `node .\node_modules\next\dist\bin\next start --hostname 127.0.0.1`. Check keyboard controls, narrow screens, stage mode, the three system outcomes and the two composition orders. In each lab open the drill and return to verify the preset.


## Notebook verification

Use a separate Python 3.13 environment. The notebook checks run each example and selected parameter changes in fresh kernels and temporary working directories, leaving the downloads free of saved output. They run separately from the Node suite.

```powershell
python -m pip install -r public/linear-algebra/notebooks/requirements.txt
npm run test:notebooks
```

## Public study guides and private teaching resources

Open /linear-algebra/learn for the study index. Its nine static topic routes have individual titles, canonical URLs and linked examples. Set NEXT_PUBLIC_SITE_URL to the approved public origin before any release build. The existing fallback is https://www.ozzytutorials.com. The only video reference here is the existing channel. The #experiment anchors are stable destinations for future video descriptions.

Review on a device is off by default. When enabled, it stores topic IDs, interval levels and due dates in one local key. Clearing review deletes that key. The hub offers immediate review after a miss and 1, 3 and 7 day intervals after due checks. These are practice reminders, with no formal mastery claim.

The neutral library is src/content/concepts.json. Its routing and optional review logic live in src/lib/guides.ts. Each record has an objective, prerequisite, definition, worked steps, misconception feedback, transfer problem and answer. Ownership status, permitted draft use, version and verification references are in resources/register.json. The exporter reads only the listed lesson records and four known notebook assets. Keep institutional material, private assessments, identities, grades and keys from other sources out of the library.

### Build a private review copy

Use Python 3.11 or newer with the packages in tools/export-requirements.txt and Quarto CLI (tested with 1.10.18). The npm wrapper uses EXPORT_PYTHON if available, then python or a compatible bundled Python. The web build does not invoke the exporter. Run locally from the repository root.

```powershell
python -m pip install -r tools/export-requirements.txt
npm run test:exports
npm run export:independent
```

The private output is .local-only/independent/linear-algebra.zip with unpacked files beside it. Neither version belongs under public/. The HTML study edition uses native keyboard-operable disclosures and works without scripts. Use this as the text alternative to the print PDF. The instructor directory includes a separate answer key, editable Quarto source, self-contained Reveal.js slides and a practice question bank. Both HTML formats block external connections via content security policies. The slideshow requires JavaScript. Notebook packages must be installed before disconnecting. The full ZIP contains instructor answers and is intended only for private review.

The local checks cover XML structure, scoring and feedback. An authorized administrator would need to verify import and accessibility in an approved test environment before institutional use. Confirm ownership, outside-work and conflict disclosures, permitted distribution, accessibility, compatible formats and local assessment rules with the institution. No institutional authorization or reuse license is inferred from technical compatibility. No LMS is contacted.

### Integrated applications and separate teaching packages

The optional /linear-algebra/applications page uses local state. Each case link restores the chosen topic. Use the prediction prompts to pause a demonstration or video, change one input and compare the result with the corresponding notebook. The public examples and arguments live in `src/content/applications.json`. Classroom worksheet extensions and solutions live separately in `tools/application_tasks.json`. Keep that file outside the public app, together with the draft review register in `resources/applications.json`. The question bank provides self-check practice only. It includes answers and shares prompts with the study guide.

Use the same Python, Quarto and notebook dependencies as above. These commands run the application profile separately from the introductory package.

```powershell
npm.cmd run test:application-notebooks
npm.cmd run test:applications
npm.cmd run export:applications
```

The exporter validates the case list and generates a separate local directory under `.local-only/applications/`. `learner.zip` contains a standalone HTML study guide with feedback, an eight-page printable workbook with space for answers, four notebooks, the requirements file and a short reading guide. `instructor-review.zip` also includes the written solutions, a practice XML bank, editable Quarto and 33 self-contained Reveal.js slides. Keep the instructor archive and the unpacked directory private. For classroom preparation, review the learner edition separately and verify applicable rights, policy and accessibility requirements before distribution. No export requires a public account, analytics, an LMS connection or student records.

Verify the graphics case at k = 0, the cycle at t = -2, the ranking case at step 10 and the LU example at zero gap. For the teaching edition, check the last slide after a portrait resize and reload. In the study guide, use the contents links and open a feedback disclosure with Enter. The slide deck needs JavaScript. The study guide works without it.

### Local verification

In Four spaces, switch from Column space to Null space, Left null space and Row space twice. Check that exactly one “Trace the row operations” disclosure remains, each vector entry form resets and the left null trace starts with Aᵀ.

At `/linear-algebra/fundamental-subspaces`, try Wide and transpose it. In Column space compare (1, 0) with (3, 6). In Same output vary t, then h. In Pivot challenge compare R1 and A1, then reduce by columns. Check the empty basis for Zero. Run `node --experimental-strip-types --test tests/fundamental.test.mjs` for the focused suite.

At `/linear-algebra/bases`, choose Dependent and try (1, 1, −1), then remove v3. In Basis builder compare cards A and B with A and C on the plane, and add E to test membership. In Change coordinates, (2, 1) has coefficients (3/2, −1/2) in Diagonals. Collapse C and move to (1, 1) to switch from no representation to infinitely many. Try both practice modes and inspect the worked row operations. Run `node --experimental-strip-types --test tests/bases.test.mjs` for the focused suite.

At `/linear-algebra/vector-spaces`, use Two axes with u = (1, 0) and v = (2, 0). Move v to (0, 1) for a counterexample and then (1, 1) for an invalid premise. Check the zero test on the line with offsets 0 and 1. In Beyond arrows, compare cancellation of the quadratic coefficient with preservation of symmetry. Try a wrong step and a corrected step in the proof builder. The counterexample checker accepts any valid witness using exact rational entries up to 16 characters. Run `node --experimental-strip-types --test tests/spaces.test.mjs` for the focused suite.

The diagram samples inputs in half steps from −2 through 2. Its membership rules apply to the whole displayed set, including sums outside the input range. A successful trial tests one case only. The general arguments use real scalars. Activities keep answers in memory and leave the independent export library unchanged.

The two workshops at `/linear-algebra/factorization` and `/linear-algebra/markov-chains` use in-memory practice and exact rational arithmetic. They do not change the private export library. Run the focused checks with `node --experimental-strip-types --test tests/factorization.test.mjs tests/markov.test.mjs`.

- For elementary matrices, compare EA with AE. In LU & pivoting, use Late swap to see 1/2 and 1/4 exchange places in the first column of L. At every step PA = LW, with W becoming U. Use Two swaps to test Pb = (3, 1, 2) for b = (1, 2, 3). Under Singular, changing b₁ from 1 to 2 changes the default system from infinitely many solutions to none.
- For Markov chains, use column distributions. The Service preset gives 4/5 online after one step and 19/25 after two. In Alternating, start at 100% and then 50% online. Compare the exact table with the graph and verify the three-state challenge returns to the start after three steps.

The public workshop at `/linear-algebra/determinants` follows span, elimination and inverses. It keeps activity state in memory and leaves the independent export library unchanged. Its 2D controls cover half steps from −3 to 3 and the 3D controls use integer steps in that range. Matrix calculations and practice answers use exact fractions. Only the diagrams use approximate projection coordinates.

For a browser check, swap u and v in the opening example (5 becomes −5 with unchanged area). Select Coplanar in Volume & cofactors and raise the z coordinate of w by one (0 becomes 1). Compare row 1 with column 3 and the scalar triple product. In Rules compare multiplying one row by −2 with multiplying the whole 2 × 2 matrix (−10 versus 20). In Applications select Dependent and change the target from (1, 2) to (1, 3). In Practice check sign feedback, equivalent fractions and a zero denominator. Repeat with keyboard controls. Use `node --experimental-strip-types --test tests/determinants.test.mjs` for the focused suite.

The foundations tests check the guide dependency order, both question sets, skipped answers, the two population axes in the PCA lab and the constant-response case in least squares. For browser review, try all five skips, the alternate set, a reload, and the direct topic links. On the PCA sliders, switch which axis has the larger spread and then match them. In least squares, set all three responses equal and confirm the zero-error explanation.

For slide changes, run `npm run test:exports` and regenerate the package. Open the exported instructor deck, press End and check that the final slide, its URL fragment and counter stay the same through 1280 × 720 → 360 × 800 → 1024 × 768 and a reload. Repeat on a worked example. Check that the compact layout wraps at 18 px or larger, with the controls below the text. At 320 × 480, use Up and Down to read a long slide and Left and Right to change slides. Check both navigation buttons and return to the title with Home.

Run npm test and npm run typecheck. With the local production build running on loopback port 3211, run npm run test:discovery. Override REVIEW_PORT for a different local port. This check verifies initial content, metadata, sitemap links, absent private routes and a missing topic. It does not contact a live site.
