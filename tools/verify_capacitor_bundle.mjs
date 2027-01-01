import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const OUT_DIR = resolve(process.argv[2] || "out");

if (!existsSync(OUT_DIR)) {
  console.error(`FAIL: Missing export directory: ${OUT_DIR}`);
  process.exit(1);
}

const requiredFiles = [
  "index.html",
  "manifest.webmanifest",
  "favicon.ico",
  "llms.txt",
  "sitemap.xml",
];

const errors = [];
for (const rel of requiredFiles) {
  if (!existsSync(join(OUT_DIR, rel))) {
    errors.push(`Missing required static file: ${rel}`);
  }
}

let sitemapRoutes = 0;
const sitemapPath = join(OUT_DIR, "sitemap.xml");
if (existsSync(sitemapPath)) {
  const xml = readFileSync(sitemapPath, "utf8");
  const locs = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => m[1]);
  sitemapRoutes = locs.length;
  for (const loc of locs) {
    const pathname = new URL(loc).pathname.replace(/\/+$/, "") || "/";
    const candidate =
      pathname === "/"
        ? join(OUT_DIR, "index.html")
        : join(OUT_DIR, pathname.slice(1) + ".html");
    const candidateIndex = join(OUT_DIR, pathname.slice(1), "index.html");
    if (!existsSync(candidate) && !existsSync(candidateIndex)) {
      errors.push(`Missing exported HTML for sitemap route ${pathname}`);
    }
  }
}

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

const allFiles = walk(OUT_DIR);
const htmlFiles = allFiles.filter((f) => f.endsWith(".html"));
const jsFiles = allFiles.filter((f) => f.includes("_next") && f.endsWith(".js"));

const PRIVATE_RE =
  /local-only|instructor-review|application_tasks|phase3_tasks|azmat\.hussain|pakistan-feasibility|moodle|DMNS/i;
const GOOGLE_FONTS_RE = /fonts\.(googleapis|gstatic)\.com/i;
const VERCEL_INSIGHTS_RE = /\/_vercel\/insights\/script\.js/i;

let htmlInsightsHits = 0;
let googleFontHits = 0;
let privateHits = 0;

for (const f of htmlFiles) {
  const text = readFileSync(f, "utf8");
  if (VERCEL_INSIGHTS_RE.test(text)) {
    htmlInsightsHits++;
    errors.push(`Unexpected /_vercel/insights/script.js reference in HTML: ${f}`);
  }
  if (GOOGLE_FONTS_RE.test(text)) {
    googleFontHits++;
    errors.push(`External Google Fonts URL in HTML: ${f}`);
  }
  const pm = text.match(PRIVATE_RE);
  if (pm) {
    privateHits++;
    errors.push(`Private pattern [${pm[0]}] in HTML: ${f}`);
  }
}

for (const f of jsFiles) {
  const text = readFileSync(f, "utf8");
  if (GOOGLE_FONTS_RE.test(text)) {
    googleFontHits++;
    errors.push(`External Google Fonts URL in JS: ${f}`);
  }
  const pm = text.match(PRIVATE_RE);
  if (pm) {
    privateHits++;
    errors.push(`Private pattern [${pm[0]}] in JS: ${f}`);
  }
}

console.log(
  `Capacitor bundle audit: sitemapRoutes=${sitemapRoutes}, htmlFiles=${htmlFiles.length}, jsFiles=${jsFiles.length}, htmlInsightsHits=${htmlInsightsHits}, googleFontHits=${googleFontHits}, privateHits=${privateHits}, errors=${errors.length}`
);

if (errors.length > 0) {
  for (const err of errors) console.error("ERROR:", err);
  process.exit(1);
}
