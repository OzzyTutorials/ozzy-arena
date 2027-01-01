import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { load } from "./render.mjs";

const FORBIDDEN_RE =
  /local-only|instructor-review|application_tasks|phase3_tasks|azmat\.hussain|pakistan-feasibility|moodle|DMNS/i;
const DS_NOTEBOOKS = [
  "bayesian-ab-fdr",
  "logistic-roc-pr",
  "optimization-conditioning",
  "regularization-bias-variance",
];

test("All 6 VideoObject JSON-LD entries include valid ISO 8601 uploadDate and duration", () => {
  const { VERIFIED_VIDEOS } = load("@/lib/videos");
  const { getRouteStructuredData } = load("@/lib/structuredData");
  const schema = getRouteStructuredData("/videos");

  assert.equal(schema["@type"], "ItemList");
  assert.equal(schema.itemListElement.length, 6);

  for (const [i, entry] of schema.itemListElement.entries()) {
    const item = entry.item;
    assert.equal(item["@type"], "VideoObject");
    assert.equal(item.uploadDate, VERIFIED_VIDEOS[i].uploadDate);
    assert.match(item.uploadDate, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/);
    assert.equal(item.duration, VERIFIED_VIDEOS[i].duration);
    assert.match(item.duration, /^PT(\d+H)?(\d+M)?(\d+S)?$/);
  }
});

test("formatPresetSignature emits enumerated preset/tab/mode values and strips arbitrary data", () => {
  const { formatPresetSignature } = load("@/components/shell/ArenaTelemetry");

  assert.equal(
    formatPresetSignature(new URLSearchParams("preset=imbalance-trap&stage=1")),
    "preset=imbalance-trap"
  );
  assert.equal(
    formatPresetSignature(new URLSearchParams("p=0.001&sens=0.99&fpr=0.01")),
    "fpr,p,sens"
  );
  assert.equal(
    formatPresetSignature(new URLSearchParams("tab=peeking&embed=1&seed=abc123")),
    "seed,tab=peeking"
  );
  assert.equal(
    formatPresetSignature(new URLSearchParams("mode=bad value with spaces&stage=1")),
    "mode"
  );
  assert.equal(formatPresetSignature(new URLSearchParams("stage=1&embed=1")), "");
});

test("public/llms.txt covers all 16 Arena lab/drill pairs and 4 DS notebooks without leaks", () => {
  const { SITE_URL } = load("@/lib/site");
  const { ARENA_MODULES } = load("@/lib/catalog");
  const llms = readFileSync("public/llms.txt", "utf8");

  assert.equal(ARENA_MODULES.length, 16);
  assert.doesNotMatch(llms, FORBIDDEN_RE);

  for (const mod of ARENA_MODULES) {
    assert.ok(llms.includes(`${SITE_URL}${mod.labPath}`), `llms.txt missing ${mod.labPath}`);
    assert.ok(llms.includes(`${SITE_URL}${mod.drillPath}`), `llms.txt missing ${mod.drillPath}`);
  }
  for (const nb of DS_NOTEBOOKS) {
    assert.ok(
      llms.includes(`${SITE_URL}/data-science/notebooks/${nb}.ipynb`),
      `llms.txt missing notebook ${nb}`
    );
  }
});

test("4 Data Science notebooks are clean nbformat v4 assets linked on /data-science", () => {
  for (const nb of DS_NOTEBOOKS) {
    const raw = readFileSync(`public/data-science/notebooks/${nb}.ipynb`, "utf8");
    assert.doesNotMatch(raw, FORBIDDEN_RE);
    assert.doesNotMatch(raw, /https?:\/\/|file:\/\/|C:\\\\|\/Users\//i);
    const parsed = JSON.parse(raw);
    assert.equal(parsed.nbformat, 4, `${nb} must be nbformat 4`);
    const codeCells = parsed.cells.filter((c) => c.cell_type === "code");
    assert.ok(codeCells.length >= 3, `${nb} expected >= 3 code cells`);
    const combined = codeCells.map((c) => c.source.join("")).join("\n");
    assert.match(combined, /assert /);
    for (const cell of codeCells) {
      assert.deepEqual(cell.outputs, [], `${nb} has saved outputs`);
      assert.equal(cell.execution_count, null, `${nb} has non-null execution_count`);
    }
  }

  const html = renderToStaticMarkup(createElement(load("@/app/data-science/page").default));
  for (const nb of DS_NOTEBOOKS) {
    assert.ok(
      html.includes(`href="/data-science/notebooks/${nb}.ipynb"`),
      `/data-science missing download link for ${nb}`
    );
  }
  assert.match(html, /Desktop Python asset \(\.ipynb\)/i);
  assert.ok(html.includes('href="/data-science/notebooks/requirements.txt"'));
});
