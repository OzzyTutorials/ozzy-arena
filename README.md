# Ozzy Tutorials Arena (`ozzy-arena`)

Interactive dark-mode **Linear Algebra** & **Data Science** visual labs, seeded parameterized drills, and a 3-round Daily Intuition Challenge built for `@OzzyTutorials` and zero-login classroom integration.

> *"Mathematics wasn't meant to be memorized—it was meant to be seen."*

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

## Classroom & Canvas LMS Embeds

Every lab and drill supports:
- **Zero-login shareable presets** (e.g., `/lab/matrix-transformations?m=2,1,1,1` or `/drill/bayes-arena?seed=lecture1`)
- **Canvas LMS / Notion chrome-free embed mode** by appending `&embed=1` (via the one-click **Copy Canvas `<iframe>`** button)
- **Stage Mode** for classroom projector visibility.

## Local Development

```powershell
& 'h:\My Drive\Ozzy Tutorials\ozzy-arena\run-local.ps1'
```

Open `http://localhost:3000`.

## Deploying to `ozzytutorials.com` (Vercel — \$0/mo Free Hobby Tier)

1. Push `ozzy-arena/` to a GitHub repository (the `.gitignore` excludes `node_modules/` and `.next/`).
2. Import the repository in **Vercel** (`vercel.com/new`) — Next.js App Router and `vercel.json` (which sets `frame-ancestors *` so Canvas LMS and Notion iframes work out of the box) are detected automatically.
3. Attach your custom domain `ozzytutorials.com` in Vercel → Settings → Domains.
4. Submit `https://ozzytutorials.com/sitemap.xml` in Google Search Console.
