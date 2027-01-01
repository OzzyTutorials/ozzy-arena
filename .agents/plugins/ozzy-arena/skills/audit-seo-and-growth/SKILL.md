---
name: audit-seo-and-growth
description: >-
  Audits sitemap coverage, canonicals, PWA manifest/icons, route-specific Schema.org JSON-LD,
  AI agent-readiness scores, zero-PII telemetry funnels, and YouTube-to-Lab conversion gaps
  to produce ranked next-module and companion-Short briefs for Ozzy Tutorials Arena.
---

# Audit SEO, Structured Data & Growth Opportunities

Run this read-only runbook when evaluating organic search readiness, `@OzzyTutorials` video funnel performance, or deciding which Data Science / ML Math modules to build next. Never modify application source files or add third-party tracking/cookies during an audit.

## 1. Technical SEO, PWA & Structured Data Audit

1. Confirm sitemap parity (`58+` unique canonical URLs) via `src/app/sitemap.ts` and `npm.cmd run test:discovery`.
2. Verify every sitemap route emits valid Schema.org JSON-LD (`WebApplication` on `/`, `ItemList` + `VideoObject` on `/videos`, `CollectionPage` on hubs, `LearningResource` on labs, drills, guides, and workshops) via `src/lib/structuredData.ts`.
3. Verify `/favicon.ico`, `/icon-192.png`, `/icon-512.png`, `/apple-touch-icon.png`, `/manifest.webmanifest`, `/robots.txt`, and `/opengraph-image` return `HTTP 200` on loopback or production.
4. Check `src/app/opengraph-image.tsx` copy matches current live module, topic, and notebook counts.

## 2. AI Agent Readiness Check

Fetch the public read-only Is Agentic report for `https://www.ozzytutorials.com` (never hammer rate limits — 120 req/60s):
- API: `GET https://is-agentic.com/api/v1/report?url=https%3A%2F%2Fwww.ozzytutorials.com` (note: `404` means no scan exists yet; flag as `NOT TESTED` or suggest `npx is-agentic www.ozzytutorials.com --json` when owner wants a live scan).
- Prioritize `essential` failures → `essential` partials → `recommended` issues.

## 3. Zero-PII Telemetry Funnel & Search/Video Review

Interpret aggregate, cookieless signals only (zero user IDs, cookies, or LMS data):
- **Vercel Web Analytics events (`src/lib/telemetry.ts`):**
  - `lab_preset_loaded` (`lab`, `preset`) — measures YouTube Short / share-link arrival.
  - `drill_completed` (`drill`, `attempts`, `streak`) — measures practice retention per drill.
  - `daily_completed` (`score`) — measures `/daily` habit loop completion.
  - `notebook_downloaded` (`notebook`) — measures desktop Python engagement.
- **External data (only when supplied by owner or verified):** Google Search Console impressions/CTR/position and `@OzzyTutorials` YouTube Studio click-through rates. Clearly label missing external data as `[ASSUMPTION]` / `NOT AVAILABLE` rather than inventing numbers.

## 4. Ranked Next-Module & Companion-Short Briefs

Identify the top 2–3 highest-leverage opportunities by intersecting:
- Search intent & quantitative interview demand (`search_web`).
- Catalog asymmetry (e.g., Data Science / ML Math modules with high search intent and zero current deep workshops or Python notebooks).
- Companion `@OzzyTutorials` YouTube Short visual hook potential with deterministic URL query presets.

For each brief, specify:
1. Target route (`/lab/<slug>` + `/drill/<slug>` or `/data-science/<slug>`).
2. Exact core mathematical theorem/algorithm & degenerate cases to test.
3. Exact URL query preset for the companion Short / `/videos` card.
4. Target primary query, Schema.org type, and clean `.ipynb` notebook companion.
5. Honest `[VERIFIED]` vs. `[ASSUMPTION]` labels and effort estimate.
