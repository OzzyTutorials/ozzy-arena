import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { load, setParams } from "./render.mjs";

function walkSrcFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkSrcFiles(full));
    else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

test("All sitemap routes have route-specific JSON-LD including VideoObject items on /videos", () => {
  const { SITE_URL } = load("@/lib/site");
  const { ARENA_MODULES } = load("@/lib/catalog");
  const { VERIFIED_VIDEOS } = load("@/lib/videos");
  const { getRouteStructuredData } = load("@/lib/structuredData");
  const entries = load("@/app/sitemap").default();
  const expectedCount = 38 + ARENA_MODULES.length * 2;

  assert.equal(entries.length, expectedCount, `Expected ${expectedCount} sitemap URLs, got ${entries.length}`);

  const dedicatedPaths = new Set(["/", "/linear-algebra/learn"]);
  for (const entry of entries) {
    const pathname = new URL(entry.url).pathname;
    if (dedicatedPaths.has(pathname) || pathname.startsWith("/linear-algebra/learn/")) {
      assert.equal(getRouteStructuredData(pathname), null, `Expected null for dedicated schema route ${pathname}`);
      continue;
    }
    const schema = getRouteStructuredData(pathname);
    assert.ok(schema, `Missing JSON-LD schema for sitemap route ${pathname}`);
    assert.equal(schema["@context"], "https://schema.org", pathname);
    assert.equal(schema.url, `${SITE_URL}${pathname}`, `Schema URL mismatch for ${pathname}`);
  }

  const videoSchema = getRouteStructuredData("/videos");
  assert.equal(videoSchema["@type"], "ItemList");
  assert.equal(videoSchema.itemListElement.length, VERIFIED_VIDEOS.length);
  for (const [i, item] of videoSchema.itemListElement.entries()) {
    assert.equal(item["@type"], "ListItem");
    assert.equal(item.position, i + 1);
    assert.equal(item.item["@type"], "VideoObject");
    assert.equal(item.item.contentUrl, VERIFIED_VIDEOS[i].youtubeUrl);
    assert.equal(item.item.embedUrl, `https://www.youtube.com/embed/${VERIFIED_VIDEOS[i].id}`);
  }
});

test("Async StorageDriver round-trips cleanly and progressStore.ts is the sole localStorage file", async () => {
  const {
    configureStorageDriver,
    resetStorageDriver,
    readStorageItem,
    writeStorageItem,
    removeStorageItem,
  } = load("@/lib/progressStore");

  const backing = new Map();
  configureStorageDriver({
    getItem: async (k) => (backing.has(k) ? backing.get(k) : null),
    setItem: async (k, v) => {
      backing.set(k, v);
    },
    removeItem: async (k) => {
      backing.delete(k);
    },
  });

  try {
    assert.equal(await readStorageItem("test-key"), null);
    await writeStorageItem("test-key", JSON.stringify({ ok: true }));
    assert.equal(await readStorageItem("test-key"), JSON.stringify({ ok: true }));
    await removeStorageItem("test-key");
    assert.equal(await readStorageItem("test-key"), null);
  } finally {
    resetStorageDriver();
  }

  const lsFiles = [];
  for (const file of walkSrcFiles("src")) {
    const text = readFileSync(file, "utf8");
    if (text.includes("localStorage")) {
      lsFiles.push(file.replaceAll("\\", "/"));
    }
  }
  assert.deepEqual(lsFiles, ["src/lib/progressStore.ts"]);
});

test("PWA manifest, static ICO/PNG brand icons, and mobile .ipynb labels are valid", () => {
  const manifest = load("@/app/manifest").default();
  assert.equal(manifest.background_color, "#000000");
  assert.equal(manifest.theme_color, "#000000");
  assert.equal(manifest.display, "standalone");

  const iconSrcs = manifest.icons.map((i) => i.src);
  for (const expected of ["/favicon.ico", "/icon-192.png", "/icon-512.png"]) {
    assert.ok(iconSrcs.includes(expected), `Manifest missing icon ${expected}`);
  }

  const ico = readFileSync("public/favicon.ico");
  assert.ok(ico.length > 22);
  assert.deepEqual([...ico.subarray(0, 4)], [0x00, 0x00, 0x01, 0x00]);

  for (const pngPath of [
    "public/apple-touch-icon.png",
    "public/icon-192.png",
    "public/icon-512.png",
  ]) {
    const png = readFileSync(pngPath);
    assert.ok(statSync(pngPath).size > 200, `${pngPath} unexpectedly small`);
    assert.deepEqual([...png.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
  }

  setParams(new URLSearchParams());
  const pythonHtml = renderToStaticMarkup(createElement(load("@/app/linear-algebra/python/page").default));
  assert.match(pythonHtml, /Desktop Python/i);
});

test("Zero-PII telemetry helpers are safe no-ops in Node SSR context", () => {
  const {
    trackLabPresetLoaded,
    trackDrillCompleted,
    trackDailyCompleted,
    trackNotebookDownloaded,
  } = load("@/lib/telemetry");

  assert.doesNotThrow(() => {
    trackLabPresetLoaded("bayes-base-rate", "fpr,p,sens");
    trackDrillCompleted("bayes-arena", 5, 4);
    trackDailyCompleted(285);
    trackNotebookDownloaded("projections-qr");
  });
});
