import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { load, setParams, source } from "./render.mjs";

const {
  sigmoid,
  logit,
  normalCdf,
  optimalThreshold,
  confusionFromRates,
  scoreFromThreshold,
  thresholdFromScore,
  computeGaussianRocPr,
} = load("@/lib/classificationMetrics");

const near = (actual, expected, tol = 1e-6, msg = "") =>
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${msg ? msg + ": " : ""}expected ${expected}, got ${actual} (tol ${tol})`
  );

function assertAllFinite(value, path = "root") {
  if (typeof value === "number") {
    assert.ok(Number.isFinite(value), `Non-finite number at ${path}: ${value}`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => assertAllFinite(item, `${path}[${idx}]`));
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, val] of Object.entries(value)) {
      if (key === "score" || key === "scoreThreshold" || key === "optimalScoreThreshold") {
        assert.ok(!Number.isNaN(val), `NaN at ${path}.${key}`);
        continue;
      }
      assertAllFinite(val, `${path}.${key}`);
    }
  }
}

test("sigmoid and logit are overflow-safe, finite, and inverse-consistent", () => {
  assert.equal(sigmoid(0), 0.5);
  assert.equal(sigmoid(1000), 1);
  assert.equal(sigmoid(-1000), 0);
  assert.ok(Number.isFinite(sigmoid(1000)));
  assert.ok(Number.isFinite(sigmoid(-1000)));
  assert.equal(sigmoid(Infinity), 1);
  assert.equal(sigmoid(-Infinity), 0);
  assert.ok(Number.isNaN(sigmoid(NaN)));

  // Symmetry: sigmoid(z) + sigmoid(-z) === 1
  for (const z of [0.1, 1.5, 8, 25, 100, 1000]) {
    near(sigmoid(z) + sigmoid(-z), 1, 1e-12, `symmetry at z=${z}`);
  }

  // Clamped logit finiteness at boundaries
  assert.ok(Number.isFinite(logit(0)));
  assert.ok(Number.isFinite(logit(1)));
  assert.ok(Number.isFinite(logit(-0.5)));
  assert.ok(Number.isFinite(logit(1.5)));
  assert.equal(logit(0.5), 0);

  // Round-trip inverse on interior probabilities
  for (const p of [0.001, 0.01, 0.1, 0.25, 0.5, 0.75, 0.9, 0.99, 0.999]) {
    near(sigmoid(logit(p)), p, 1e-12, `round-trip at p=${p}`);
  }

  // Normal CDF sanity
  assert.equal(normalCdf(0), 0.5);
  near(normalCdf(-1.959964), 0.025, 1e-5);
  near(normalCdf(1.959964), 0.975, 1e-5);
});

test("d' = 0 produces chance ROC-AUC = 0.50 and flat PR curve equal to prevalence", () => {
  for (const prevalence of [0.01, 0.25, 0.5, 0.9]) {
    const res = computeGaussianRocPr({
      separationD: 0,
      posSdRatio: 1,
      prevalence,
      threshold: 0.5,
      costFP: 1,
      costFN: 1,
    });
    near(res.rocAuc, 0.5, 1e-12, `exact rocAuc at prev=${prevalence}`);
    near(res.rocAucTrap, 0.5, 1e-3, `trapezoid rocAuc at prev=${prevalence}`);
    near(res.prAuc, prevalence, 1e-3, `prAuc equals base rate at prev=${prevalence}`);
    near(res.metrics.precision, prevalence, 1e-6, `precision equals base rate at prev=${prevalence}`);
    assertAllFinite(res);
  }
});

test("ROC-AUC is strictly invariant to prevalence while Precision and PR-AUC shift sharply", () => {
  const prevalences = [0.001, 0.01, 0.5, 0.9];
  const results = prevalences.map((prevalence) =>
    computeGaussianRocPr({
      separationD: 2.2,
      posSdRatio: 1,
      prevalence,
      threshold: 0.5,
      costFP: 1,
      costFN: 1,
    })
  );

  const baselineAuc = results[0].rocAuc;
  const baselineTrap = results[0].rocAucTrap;
  assert.ok(baselineAuc > 0.93 && baselineAuc < 0.95, `expected ~0.940, got ${baselineAuc}`);

  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    near(r.rocAuc, baselineAuc, 1e-12, `rocAuc invariance at prev=${prevalences[i]}`);
    near(r.rocAucTrap, baselineTrap, 1e-12, `rocAucTrap invariance at prev=${prevalences[i]}`);
    near(r.rocAucTrap, r.rocAuc, 3e-3, `analytic vs trap ROC-AUC at prev=${prevalences[i]}`);
    if (i > 0) {
      assert.ok(
        r.prAuc > results[i - 1].prAuc,
        `PR-AUC should increase with prevalence: ${results[i - 1].prAuc} -> ${r.prAuc}`
      );
      assert.ok(
        r.metrics.precision > results[i - 1].metrics.precision,
        `Precision should increase with prevalence: ${results[i - 1].metrics.precision} -> ${r.metrics.precision}`
      );
    }
  }

  // Classic imbalance trap: 1% prevalence, d' = 2.2, tau = 0.50 -> ROC-AUC ~0.940, Precision ~6.0%
  const trap = results[1];
  assert.ok(trap.rocAuc > 0.935, `Expected high ROC-AUC at 1%, got ${trap.rocAuc}`);
  assert.ok(trap.metrics.precision < 0.1, `Expected collapsed Precision at 1%, got ${trap.metrics.precision}`);
  assert.ok(trap.metrics.recall > 0.85, `Expected high Recall at tau=0.50, got ${trap.metrics.recall}`);
});

test("optimalThreshold computes exact calibrated Bayes cutoff and lowers expected cost", () => {
  near(optimalThreshold({ prevalence: 0.5, costFP: 1, costFN: 1 }), 0.5, 1e-12);
  near(optimalThreshold({ prevalence: 0.01, costFP: 1, costFN: 1 }), 0.5, 1e-12);
  near(optimalThreshold({ prevalence: 0.5, costFP: 1, costFN: 10 }), 1 / 11, 1e-12);
  near(optimalThreshold({ prevalence: 0.5, costFP: 1, costFN: 9 }), 0.1, 1e-12);
  near(optimalThreshold({ prevalence: 0.5, costFP: 0, costFN: 0 }), 0.5, 1e-12);
  assert.equal(optimalThreshold({ prevalence: 0.5, costFP: 0, costFN: 5 }), 0);
  assert.equal(optimalThreshold({ prevalence: 0.5, costFP: 5, costFN: 0 }), 1);

  const atDefault = computeGaussianRocPr({
    separationD: 2.2,
    posSdRatio: 1,
    prevalence: 0.5,
    threshold: 0.5,
    costFP: 1,
    costFN: 10,
  });
  near(atDefault.optimalThreshold, 1 / 11, 1e-12);
  near(atDefault.optimalSliderThreshold, 1 / 11, 1e-6);
  assert.ok(
    atDefault.optimalThreshold < 0.5,
    `Asymmetric FN=10x FP should shift optimal threshold left: ${atDefault.optimalThreshold}`
  );
  assert.ok(
    atDefault.optimalExpectedCost < atDefault.metrics.expectedCost,
    `Optimal cost (${atDefault.optimalExpectedCost}) must beat tau=0.50 (${atDefault.metrics.expectedCost})`
  );

  // Moving to optimal threshold achieves optimal expected cost
  const atOpt = computeGaussianRocPr({
    separationD: 2.2,
    posSdRatio: 1,
    prevalence: 0.5,
    threshold: atDefault.optimalSliderThreshold,
    costFP: 1,
    costFN: 10,
  });
  near(atOpt.metrics.expectedCost, atDefault.optimalExpectedCost, 1e-6);
});

test("extreme thresholds, tpr=0/fpr=0, and boundary prevalences are NaN/Infinity-free", () => {
  // Direct confusionFromRates extreme checks
  const allNeg = confusionFromRates({ tpr: 0, fpr: 0, prevalence: 0.01, costFP: 1, costFN: 5 });
  assertAllFinite(allNeg);
  assert.equal(allNeg.precision, 0);
  assert.equal(allNeg.recall, 0);
  assert.equal(allNeg.f1, 0);
  assert.equal(allNeg.specificity, 1);
  near(allNeg.accuracy, 0.99, 1e-12);
  near(allNeg.balancedAccuracy, 0.5, 1e-12);
  near(allNeg.expectedCost, 0.05, 1e-12);

  const allPos = confusionFromRates({ tpr: 1, fpr: 1, prevalence: 0.01, costFP: 1, costFN: 5 });
  assertAllFinite(allPos);
  near(allPos.precision, 0.01, 1e-12);
  assert.equal(allPos.recall, 1);
  assert.equal(allPos.specificity, 0);
  near(allPos.expectedCost, 0.99, 1e-12);

  // Full curve sweep at extreme thresholds and unequal SD ratios
  for (const threshold of [0, 1e-12, 0.5, 1 - 1e-12, 1]) {
    for (const prevalence of [0.0001, 0.01, 0.5, 0.9999]) {
      for (const posSdRatio of [0.6, 1, 1.8]) {
        const res = computeGaussianRocPr({
          separationD: 2.2,
          posSdRatio,
          prevalence,
          threshold,
          costFP: 1,
          costFN: 10,
        });
        assertAllFinite(res);
        assert.ok(res.metrics.precision >= 0 && res.metrics.precision <= 1);
        assert.ok(res.metrics.recall >= 0 && res.metrics.recall <= 1);
        assert.ok(res.metrics.f1 >= 0 && res.metrics.f1 <= 1);
        assert.ok(res.rocAuc >= 0 && res.rocAuc <= 1);
        assert.ok(res.prAuc >= 0 && res.prAuc <= 1);
        const sumRates =
          res.metrics.tpRate + res.metrics.fpRate + res.metrics.fnRate + res.metrics.tnRate;
        near(sumRates, 1, 1e-12, "confusion rates sum to 1");
      }
    }
  }

  // score/threshold round-trip
  for (const d of [0, 0.5, 2.2, 3.5]) {
    for (const tau of [0.01, 0.1, 0.5, 0.9, 0.99]) {
      near(thresholdFromScore(scoreFromThreshold(tau, d), d), tau, 1e-9);
    }
  }
});

test("SSR renders DS-6 lab presets and drill cleanly with zero katex-error, NaN, or Infinity", () => {
  const labPage = load("@/app/lab/logistic-roc-pr/page").default;
  const drillPage = load("@/app/drill/classification-metrics-arena/page").default;

  for (const query of ["", "preset=imbalance-trap", "preset=coin-flip", "preset=asymmetric-cost"]) {
    setParams(new URLSearchParams(query));
    const html = renderToStaticMarkup(createElement(labPage));
    assert.ok(html.length > 500, `Lab SSR unexpectedly short for "${query}"`);
    assert.doesNotMatch(html, /katex-error|\bNaN\b|\bInfinity\b/, `Bad token in lab SSR for "${query}"`);
    assert.match(html, /touch-action:\s*none|touch-none/, "Draggable SVG must set touch-action: none");
    assert.match(html, /role="slider"/, "Draggable threshold must have keyboard slider semantics");
    assert.match(html, /aria-label=/, "Controls must include aria-labels");
    assert.match(html, /href="\/drill\/classification-metrics-arena"/, "Lab must link to paired drill");
  }

  // Verify preset-specific SSR readouts
  setParams(new URLSearchParams("preset=imbalance-trap"));
  const trapHtml = renderToStaticMarkup(createElement(labPage));
  assert.match(trapHtml, /0\.940/, "imbalance-trap must show ROC-AUC 0.940");
  assert.match(trapHtml, /6\.0%/, "imbalance-trap must show Precision ~6.0%");

  setParams(new URLSearchParams("preset=coin-flip"));
  const coinHtml = renderToStaticMarkup(createElement(labPage));
  assert.match(coinHtml, /0\.500/, "coin-flip must show ROC-AUC 0.500");

  setParams(new URLSearchParams("preset=asymmetric-cost"));
  const costHtml = renderToStaticMarkup(createElement(labPage));
  assert.match(costHtml, /0\.091/, "asymmetric-cost must show calibrated optimal cutoff 0.091");

  // Classroom embed propagation
  setParams(new URLSearchParams("preset=imbalance-trap&embed=1&stage=1"));
  const embedHtml = renderToStaticMarkup(createElement(labPage));
  assert.match(embedHtml, /data-stage="true"/, "stage=1 must enable Stage Mode");
  assert.match(embedHtml, /embed=1/, "embed=1 must propagate to drill link");

  // Drill SSR
  for (const query of ["", "seed=test42", "seed=ds6z&embed=1"]) {
    setParams(new URLSearchParams(query));
    const html = renderToStaticMarkup(createElement(drillPage));
    assert.ok(html.length > 400, `Drill SSR unexpectedly short for "${query}"`);
    assert.doesNotMatch(html, /katex-error|\bNaN\b|\bInfinity\b/, `Bad token in drill SSR for "${query}"`);
    assert.match(html, /href="\/lab\/logistic-roc-pr/, "Drill must link back to lab");
  }

  // Persistence & privacy boundary: no direct localStorage calls
  for (const file of [
    "lib/classificationMetrics.ts",
    "app/lab/logistic-roc-pr/page.tsx",
    "app/drill/classification-metrics-arena/page.tsx",
  ]) {
    assert.doesNotMatch(
      source(file),
      /localStorage|sessionStorage|document\.cookie|DMNS|moodle|\.local-only/i,
      `Forbidden reference in ${file}`
    );
  }
});
