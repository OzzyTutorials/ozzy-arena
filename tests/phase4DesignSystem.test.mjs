// Exercise the original UI when rolling back. The pilot branch is covered in pilots.test.mjs.
process.env.NEXT_PUBLIC_ARENA_PILOTS = "off";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { load, setParams, source } from "./render.mjs";

test("Obsidian Observatory tokens, unified amber focus ring, and print rules are intact", () => {
  const tw = readFileSync("tailwind.config.ts", "utf8");
  for (const hex of ["#030509", "#070A10", "#0D121C", "#ECF2FA", "#FFCD72"]) {
    assert.ok(tw.includes(hex), `tailwind.config.ts missing token ${hex}`);
  }

  const { OZZY_COLORS } = load("@/lib/theme");
  assert.equal(OZZY_COLORS.bg, "#030509");
  assert.equal(OZZY_COLORS.panel, "#0D121C");
  assert.equal(OZZY_COLORS.cyan, "#00D9FF");
  assert.equal(OZZY_COLORS.green, "#00FF88");
  assert.equal(OZZY_COLORS.coral, "#FF5C8A");

  const css = source("app/globals.css");
  assert.match(css, /\.ozzy-stage\s*\{/);
  assert.match(css, /background-color:\s*#070a10/i);
  assert.match(css, /outline:\s*2\.5px solid #ffcd72/i);
  assert.doesNotMatch(css, /outline:\s*3px solid #00d9ff/i);
  assert.match(css, /@media print[\s\S]*background:\s*white\s*!important/);
});

test("AppShell uses single-bar header without mobile nav scrollbar and preserves /videos", () => {
  const shell = source("components/shell/AppShell.tsx");

  assert.doesNotMatch(shell, /<nav[^>]*overflow-x-auto/);
  assert.match(shell, /aria-controls="ozzy-mobile-nav"/);
  assert.match(shell, /Open navigation menu/);
  assert.match(shell, /href:\s*"\/videos"/);
  assert.match(shell, /Ozzy Tutorials/);
  assert.match(shell, /id="ozzy-mobile-nav"/);
});

test("ArenaHomeClient renders live interactive hero stage and hides zero-state stats strip", () => {
  setParams(new URLSearchParams());
  const { ARENA_MODULES } = load("@/lib/catalog");
  const HomePage = load("@/app/page").default;
  const html = renderToStaticMarkup(createElement(HomePage));

  assert.match(html, /Lasso Zero-Snap/);
  assert.match(html, /Orthogonal Projection/);
  assert.match(html, /touch-action:none/);
  assert.match(html, /href="#arena-catalog"/);
  assert.match(html, /href="\/videos"/);
  assert.doesNotMatch(html, /Daily Streak/);
  assert.doesNotMatch(html, /0\/0/);

  for (const mod of ARENA_MODULES) {
    assert.ok(html.includes(mod.id), `Home missing module ${mod.id}`);
  }
});

test("Flagship labs use collapsed native <details> LabProofDrawer while keeping SSR proofs", () => {
  const rlPage = load("@/app/lab/ridge-lasso-geometry/page").default;
  setParams(new URLSearchParams({ preset: "diamond-corner" }));
  const rlHtml = renderToStaticMarkup(createElement(rlPage));
  assert.match(rlHtml, /<details class="ozzy-panel rounded-2xl group min-w-0">/);
  assert.match(rlHtml, /Mathematical Proof, KKT Optimality &amp; Q Curvature Controls/);
  assert.match(rlHtml, /KKT VERIFIED/);
  assert.match(rlHtml, /ozzy-stage/);
  assert.doesNotMatch(rlHtml, /katex-error/);

  const bvPage = load("@/app/lab/bias-variance-cv/page").default;
  setParams(new URLSearchParams({ preset: "overfit-wiggly" }));
  const bvHtml = renderToStaticMarkup(createElement(bvPage));
  assert.match(bvHtml, /<details class="ozzy-panel rounded-2xl group min-w-0">/);
  assert.match(bvHtml, /Householder QR Stability &amp; Decomposition Identity/);
  assert.match(bvHtml, /IDENTITY VERIFIED/);
  assert.match(bvHtml, /ozzy-stage/);
  assert.doesNotMatch(bvHtml, /katex-error/);
});
