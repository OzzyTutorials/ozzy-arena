import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { load, setParams, source } from "./render.mjs";

const YT_VIDEO_RE = /^https:\/\/www\.youtube\.com\/(watch\?v=|shorts\/)([A-Za-z0-9_-]{11})$/;

test("Verified video catalog uses valid 11-char YouTube IDs and internal preset paths", () => {
  const { VERIFIED_VIDEOS } = load("@/lib/videos");

  assert.equal(VERIFIED_VIDEOS.length, 6);
  const seenIds = new Set();
  for (const v of VERIFIED_VIDEOS) {
    const m = v.youtubeUrl.match(YT_VIDEO_RE);
    assert.ok(m, `Invalid YouTube URL for ${v.id}: ${v.youtubeUrl}`);
    assert.equal(m[2], v.id, `Video ID mismatch for ${v.id}`);
    assert.equal(v.verifiedLive, true);
    assert.ok(!seenIds.has(v.id), `Duplicate video ID ${v.id}`);
    seenIds.add(v.id);
    assert.ok(v.experimentPath.startsWith("/"), `Expected internal path: ${v.experimentPath}`);
    assert.ok(v.secondaryPath.startsWith("/"), `Expected internal path: ${v.secondaryPath}`);
  }
});

test("Catalog links DS-1 and DS-2 to verified YouTube URLs while preserving LA-1..LA-4 invariants", () => {
  const { ARENA_MODULES, YOUTUBE_CHANNEL_URL } = load("@/lib/catalog");
  const ds1 = ARENA_MODULES.find((m) => m.id === "DS-1");
  const ds2 = ARENA_MODULES.find((m) => m.id === "DS-2");
  assert.equal(ds1?.youtubeUrl, "https://www.youtube.com/watch?v=76TYaBFozDc");
  assert.equal(ds2?.youtubeUrl, "https://www.youtube.com/shorts/KK_bEibHUfs");
  for (const id of ["LA-1", "LA-2", "LA-3", "LA-4"]) {
    const mod = ARENA_MODULES.find((m) => m.id === id);
    assert.ok(mod?.videoTieIn, `${id} missing videoTieIn`);
    assert.equal(mod?.youtubeUrl, YOUTUBE_CHANNEL_URL, `${id} should keep channel URL`);
  }
});

test("/videos SSR renders only the 6 verified videos and no stale review or upcoming copy", () => {
  const { VERIFIED_VIDEOS } = load("@/lib/videos");
  const html = renderToStaticMarkup(createElement(load("@/app/videos/page").default));
  for (const v of VERIFIED_VIDEOS) {
    assert.ok(html.includes(v.youtubeUrl), `Missing YouTube URL ${v.youtubeUrl}`);
    const escapedExp = v.experimentPath.replaceAll("&", "&amp;");
    const escapedSec = v.secondaryPath.replaceAll("&", "&amp;");
    assert.ok(html.includes(`href="${escapedExp}"`), `Missing experiment link ${v.experimentPath}`);
    assert.ok(html.includes(`href="${escapedSec}"`), `Missing secondary link ${v.secondaryPath}`);
  }
  assert.doesNotMatch(html, /under review|Loading Ozzy Tutorials Arena|Upcoming Videos|UPCOMING_COMPANION_PRESETS/i);
});

test("Bayes lab URL preset loads 9.0% posterior and shows Short link & preset button", () => {
  setParams(new URLSearchParams("p=0.001&sens=0.99&fpr=0.01"));
  const html = renderToStaticMarkup(createElement(load("@/app/lab/bayes-base-rate/page").default));
  assert.ok(html.includes("9.0%"), "Expected 9.0% posterior for 0.1% / 99% / 1% preset");
  assert.ok(html.includes("99% Accurate → 91% Wrong (Short)"), "Missing Short preset button");
  assert.ok(html.includes("https://www.youtube.com/shorts/KK_bEibHUfs"), "Missing Short external link");
  setParams(new URLSearchParams());
});

test("Distribution Traps lab displays verified Levels of Measurement video link", () => {
  setParams(new URLSearchParams());
  const html = renderToStaticMarkup(createElement(load("@/app/lab/distribution-traps/page").default));
  assert.ok(html.includes("https://www.youtube.com/watch?v=76TYaBFozDc"), "Missing Levels of Measurement link");
});

test("Sitemap includes /videos with dynamic ARENA_MODULES parity and navigation points to /videos", () => {
  const { SITE_URL } = load("@/lib/site");
  const { ARENA_MODULES } = load("@/lib/catalog");
  const entries = load("@/app/sitemap").default();
  const urls = entries.map((e) => e.url);
  const expectedCount = 38 + ARENA_MODULES.length * 2;
  assert.ok(urls.includes(`${SITE_URL}/videos`), "Sitemap missing /videos");
  assert.equal(new Set(urls).size, urls.length, "Sitemap contains duplicate URLs");
  assert.equal(urls.length, expectedCount, `Expected ${expectedCount} sitemap URLs, got ${urls.length}`);

  for (const file of [
    "components/shell/AppShell.tsx",
    "components/shell/ArenaHomeClient.tsx",
    "app/data-science/page.tsx",
    "app/linear-algebra/learn/page.tsx",
    "app/daily/page.tsx",
  ]) {
    assert.ok(source(file).includes('href: "/videos"') || source(file).includes('href="/videos"'), `${file} missing /videos link`);
  }
});
