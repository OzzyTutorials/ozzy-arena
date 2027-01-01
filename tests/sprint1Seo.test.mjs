import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { load, source } from "./render.mjs";

test("Homepage unifies Phases I-III, links /data-science, and removes stale under-review text", () => {
  const html = renderToStaticMarkup(createElement(load("@/app/page").default));
  for (const href of [
    "/linear-algebra",
    "/linear-algebra/learn",
    "/linear-algebra/orthogonality",
    "/linear-algebra/svd",
    "/linear-algebra/pca",
    "/linear-algebra/applications",
    "/linear-algebra/python",
    "/data-science",
    "/daily",
  ]) {
    assert.ok(html.includes(`href="${href}"`), `Homepage missing link ${href}`);
  }
  assert.ok(html.includes("Companion to Eigenvectors &amp; PageRank Short"));
  assert.doesNotMatch(html, /under review|Loading Ozzy Tutorials Arena/i);
});

test("Data Science hub renders all DS and Bridge labs plus Phase III cross-links", () => {
  const html = renderToStaticMarkup(createElement(load("@/app/data-science/page").default));
  const { ARENA_MODULES } = load("@/lib/catalog");
  for (const mod of ARENA_MODULES.filter((m) => m.track === "data-science" || m.track === "bridge")) {
    assert.ok(html.includes(`href="${mod.labPath}"`), `Missing lab ${mod.labPath}`);
    assert.ok(html.includes(`href="${mod.drillPath}"`), `Missing drill ${mod.drillPath}`);
  }
  for (const href of ["/linear-algebra/least-squares", "/linear-algebra/svd", "/linear-algebra/pca", "/linear-algebra/python"]) {
    assert.ok(html.includes(`href="${href}"`), `Missing cross-link ${href}`);
  }
  assert.doesNotMatch(html, /under review|Loading Ozzy Tutorials Arena/i);
});

test("AppShell isolates useSearchParams without loading placeholder or stale review banner", () => {
  const appShell = source("components/shell/AppShell.tsx");
  assert.doesNotMatch(appShell, /Optional practice under review|Loading Ozzy Tutorials Arena|outsideCourse|isGuide/);
  assert.match(appShell, /href:\s*"\/data-science"/);
});

test("Sitemap includes /data-science and contains no duplicate URLs", () => {
  const { SITE_URL } = load("@/lib/site");
  const entries = load("@/app/sitemap").default();
  const urls = entries.map((e) => e.url);
  assert.ok(urls.includes(`${SITE_URL}/data-science`), "Sitemap missing /data-science");
  assert.equal(new Set(urls).size, urls.length, "Sitemap contains duplicate URLs");
});
