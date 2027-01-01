import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { load, setParams, source } from "./render.mjs";

const LabPage = load("@/app/lab/correlation-leverage/page").default;

function renderQuery(query) {
  setParams(new URLSearchParams(query));
  const html = renderToStaticMarkup(createElement(LabPage));
  assert.doesNotMatch(html, /katex-error/i, `katex-error in ?${query}`);
  assert.doesNotMatch(html, /\bNaN\b/, `NaN in ?${query}`);
  assert.doesNotMatch(html, /\bInfinity\b/, `Infinity in ?${query}`);
  return html;
}

test("Offline SSR renders default correlation-leverage lab with WCAG touch and keyboard controls", () => {
  const html = renderQuery("");
  assert.match(html, /DS-3 · INTERACTIVE VISUAL LAB/);
  assert.match(html, /data-stage="false"/);
  assert.match(html, /href="\/drill\/correlation-calibration"/);
  assert.match(html, /Stage Mode/);
  assert.doesNotMatch(html, /Exit Stage Mode/);

  // Touch & keyboard accessibility attributes
  assert.match(html, /touch-none/);
  assert.match(html, /r="26"/);
  assert.match(html, /role="slider"/);
  assert.match(html, /tabIndex="0"|tabindex="0"/i);
  assert.match(html, /aria-label="Leverage outlier position"/);
  assert.match(html, /aria-valuetext="x = 9\.0, y = 1\.5"/);
  assert.match(html, /aria-label="Outlier x coordinate"/);
  assert.match(html, /aria-label="Outlier y coordinate"/);
  assert.match(html, /min="0\.3"/);
  assert.match(html, /max="9\.7"/);
  assert.match(html, /step="0\.1"/);
  assert.match(html, /min-h-\[44px\]/);

  // Default shows robust fit line and hides SSE squares
  assert.match(html, /stroke-dasharray="7 4"/);
  assert.doesNotMatch(html, /<rect /);
});

test("URL presets parabola and monotonic restore expected outlier states", () => {
  const parabolaHtml = renderQuery("preset=parabola");
  assert.match(parabolaHtml, /aria-pressed="true"[^>]*>Parabola/);
  assert.match(parabolaHtml, /aria-valuetext="x = 5\.0, y = 1\.6"/);
  assert.match(parabolaHtml, /Pearson r/);

  const monotonicHtml = renderQuery("preset=monotonic");
  assert.match(monotonicHtml, /aria-pressed="true"[^>]*>Monotonic/);
  assert.match(monotonicHtml, /aria-valuetext="x = 8\.8, y = 9\.3"/);
  assert.match(monotonicHtml, /Spearman ρ/);
});

test("Query overrides ox, oy, squares, robust, stage, and embed render deterministically", () => {
  const html = renderQuery("ox=9.2&oy=1.2&squares=1&robust=0&stage=1&embed=1");
  assert.match(html, /data-stage="true"/);
  assert.match(html, /9\.2/);
  assert.match(html, /1\.2/);
  assert.match(html, /aria-valuetext="x = 9\.2, y = 1\.2"/);
  assert.match(html, /Exit Stage Mode/);
  assert.match(html, /href="\/drill\/correlation-calibration\?embed=1"/);
  // SSE squares enabled, robust dashed fit disabled
  assert.match(html, /<rect /);
  assert.doesNotMatch(html, /stroke-dasharray="7 4"/);
});

test("Invalid query parameters fall back or clamp safely without NaN, Infinity, or KaTeX errors", () => {
  const bogusHtml = renderQuery("preset=bogus&ox=NaN&oy=999");
  assert.match(bogusHtml, /aria-pressed="true"[^>]*>Single Leverage Hijack/);
  assert.match(bogusHtml, /aria-valuetext="x = 9\.0, y = 9\.7"/);
  assert.match(bogusHtml, /value="9"/);
  assert.match(bogusHtml, /value="9\.7"/);

  const infLowHtml = renderQuery("ox=Infinity&oy=-5");
  assert.match(infLowHtml, /aria-valuetext="x = 9\.0, y = 0\.3"/);

  assert.doesNotMatch(
    source("app/lab/correlation-leverage/page.tsx"),
    /localStorage|sessionStorage|document\.cookie|fetch\(|XMLHttpRequest|DMNS|moodle|\.local-only/i
  );
});
