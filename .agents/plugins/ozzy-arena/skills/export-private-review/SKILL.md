---
name: export-private-review
description: >-
  Runs and verifies all three independent local-only teaching export profiles (introductory,
  Phase II applications, and Phase III geometry/spectral/data-science) using tools/export.mjs,
  tools/export_lessons.py, and Quarto Reveal.js, ensuring strict separation from public routes
  and deployments. Use when updating notebooks, lessons, task banks, PDF worksheets, or slides.
---

# Export Private Review Packages

All generated learner and instructor review packages live strictly under `.local-only/` and must never enter `src/`, `public/`, Git commits, or Vercel deployments.

## The Three Export Profiles

| Profile | Local Register (Do Not Clear Silently) | Private Tasks Bank | Output Directory | Commands |
|---|---|---|---|---|
| **Introductory** | `resources/register.json` | — | `.local-only/independent/` | `test:notebooks`, `test:exports`, `export:independent` |
| **Phase II Applications** | `resources/applications.json` | `tools/application_tasks.json` | `.local-only/applications/` | `test:application-notebooks`, `test:applications`, `export:applications` |
| **Phase III** | `resources/phase3.json` | `tools/phase3_tasks.json` | `.local-only/phase3/` | `test:phase3-notebooks`, `test:phase3-exports`, `export:phase3` |

## Step-by-Step Procedure

1. **Validate Rights & Clean Notebooks First:**
   - Confirm `localReview: true` flags in `resources/*.json` are preserved unless the owner gave explicit clearance evidence.
   - Verify public notebooks under `public/linear-algebra/notebooks/*.ipynb` have zero saved outputs and `execution_count: null`.
2. **Run Notebook Verification in Fresh Kernels:**
   ```powershell
   npm.cmd run test:notebooks; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
   npm.cmd run test:application-notebooks; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
   npm.cmd run test:phase3-notebooks; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
   ```
   *(Run only the relevant profile when doing a targeted update.)*
3. **Run Export Tests & Build Archives:**
   - Introductory:
     ```powershell
     npm.cmd run test:exports; if ($LASTEXITCODE -eq 0) { npm.cmd run export:independent }
     ```
   - Phase II Applications:
     ```powershell
     npm.cmd run test:applications; if ($LASTEXITCODE -eq 0) { npm.cmd run export:applications }
     ```
   - Phase III:
     ```powershell
     npm.cmd run test:phase3-exports; if ($LASTEXITCODE -eq 0) { npm.cmd run export:phase3 }
     ```
4. **Verify Common Failure Modes:**
   - **Quarto YAML colons:** Always quote YAML title strings that contain colons (e.g., `title: "Linear algebra: Geometry, Spectral Theory and Data Science"`).
   - **CSP & offline safety:** Confirm standalone `study.html` and `instructor/notes.html` enforce restrictive CSP with zero external runtime fetches, and `study.html` works with JavaScript disabled.
   - **Slides & portrait readability:** Serve the unpacked directory on loopback-only port `3279` when doing browser checks and verify keyboard navigation (`End` reaches last slide), mobile portrait layout (`320×480` / `360×800`), and slide position persistence across resize and reload (`1280×720 → 360×800 → 1024×768`).
   - **Separation check:** Confirm `learner.zip` contains no instructor answers/notes/XML banks, and confirm `.local-only/`, `resources/*.json`, and `tools/*_tasks.json` remain excluded from Git and `.vercelignore`.
5. **Honest Reporting:**
   - State exact file counts/paths generated under `.local-only/` and note physical projector/touchscreen checks as `NOT TESTED` unless performed on actual hardware.
