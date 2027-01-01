---
name: verify-arena-release
description: >-
  Runs the full Ozzy Tutorials Arena verification pipeline: unit tests, TypeScript checks,
  production build, JS chunk privacy scan, HTTP discovery with dynamic REVIEW_PORT, and
  conditional desktop/mobile browser QA. Use before commits, releases, or after changing
  src/, public/, or tools/slides-header.html.
---

# Verify Arena Release

Execute these steps strictly in order using Windows PowerShell 5.1 (`;` and `$LASTEXITCODE`, never `&&`/`||`). Report every check honestly as `PASS`, `FAIL`, `BLOCKED`, or `NOT TESTED`.

## 1. Automated Unit, Type & Production Build Checks

```powershell
npm.cmd test; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm.cmd run typecheck; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm.cmd run build; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
```

- Never weaken test assertions to make a failing check pass.
- Confirm `build` completes static page generation cleanly using `next/font/local` (no external Google Fonts fetches).

## 2. JS Chunk Privacy & Bundle Leak Scan

Use `[System.IO.File]::ReadAllText` (handles bracketed `[slug]` filenames safely in PowerShell):

```powershell
$patterns = @("local-only","instructor-review","application_tasks","phase3_tasks","azmat\.hussain","pakistan-feasibility")
$files = Get-ChildItem -Path ".next\static\chunks" -Filter "*.js" -Recurse
$leaks = 0
foreach ($f in $files) {
  $text = [System.IO.File]::ReadAllText($f.FullName)
  foreach ($pat in $patterns) {
    if ($text -match $pat) {
      Write-Output "LEAK [$pat] in $($f.FullName)"
      $leaks++
    }
  }
}
Write-Output "Chunks scanned: $($files.Count), Leaks: $leaks"
if ($leaks -ne 0) { exit 1 }
```

## 3. Loopback Production Server & Discovery Check

1. Check if port `3211` is already occupied without terminating unrelated processes:
   ```powershell
   $port = 3211
   if (Get-NetTCPConnection -LocalPort 3211 -State Listen -ErrorAction SilentlyContinue) { $port = 3212 }
   Write-Output "Using REVIEW_PORT=$port"
   ```
2. Start `node .\node_modules\next\dist\bin\next start --hostname 127.0.0.1 --port $port` as a background daemon/process and record its PID.
3. Run discovery verification against that port:
   ```powershell
   $env:REVIEW_PORT = "$port"
   npm.cmd run test:discovery
   ```
4. Confirm canonical URLs, unique titles on static guide/workshop pages, sitemap parity, notebook downloads (`nbformat: 4`, `0` dirty code cells), `HTTP 200` on `/favicon.ico`, `/manifest.webmanifest`, `/icon-192.png`, and `/apple-touch-icon.png`, and HTTP `404` on all private paths (`/.local-only/*`, `/instructor/*`, `/resources/*.json`, `/tools/*`).
5. When `next.config.mjs` or metadata routes change, also confirm `$env:NEXT_BUILD_TARGET = "capacitor"; npm.cmd run build` exports cleanly to `out/`, then clear `NEXT_BUILD_TARGET`, remove temporary `out/`, and restore the standard production build.
6. Stop **only** the server PID you spawned (leave any pre-existing PID on `3211` untouched).

## 4. Conditional Browser UI & Mobile Check

Trigger a `browser` subagent (`Model: "flash"`) **only when** `src/app/`, `src/components/`, or `tools/slides-header.html` changed, or when the user explicitly requests a full visual sweep.

Verify against `http://127.0.0.1:<port>` (or the live site during post-deployment QA):
- Viewports: `1280×720`, `390×844`, and `320×480` (`0px` horizontal page overflow).
- Fonts: self-hosted `/_next/static/media/*.woff2` loaded with HTTP `200`, `0` requests to `fonts.googleapis.com` / `fonts.gstatic.com`.
- Rendering & errors: `0` console errors, `0` hydration warnings, `0` `.katex-error` elements.
- Interactions: tabs/sliders/drags (`touch-action: none` on draggable SVGs), keyboard/numeric alternatives, drill answer submission + misconception feedback, hash share-link restoration (e.g. `/linear-algebra/applications#sensor-noise`), Stage Mode (`?stage=1`).
- Always verify claimed origins and screenshots against the host-provided `BROWSER_HOST_FACTS` message.

## 5. Required Output Format

Return a concise Go/No-Go report listing:
- Overall verdict (`GO` / `NO-GO`).
- Table of checks with exact status (`PASS` / `FAIL` / `BLOCKED` / `NOT TESTED`) and quantitative evidence (test counts, static route count, chunk scan count, console/KaTeX error counts).
- Explicit note that physical classroom projector/touchscreen testing is `NOT TESTED` unless performed on actual hardware.
- Exact failing paths, commands, and errors for any `FAIL` or `BLOCKED` item.
