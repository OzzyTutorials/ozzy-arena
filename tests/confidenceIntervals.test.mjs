import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { load, setParams, source } from "./render.mjs";

const {
  erfc,
  standardNormalCdf,
  standardNormalPdf,
  probit,
  normalCriticalZ,
  computeNormalCI,
  simulateCoverageExperiment,
  computeNormalCredibleInterval,
  waldProportionCI,
  wilsonProportionCI,
  parseConfidencePreset,
  normalPdf,
} = load("@/lib/confidenceIntervals");

const near = (actual, expected, tol = 1e-9, label = "") => {
  assert.ok(
    Math.abs(actual - expected) < tol,
    `${label ? label + ": " : ""}${actual} ≠ ${expected} (|diff| = ${Math.abs(actual - expected)})`
  );
};

test("probit and normalCriticalZ match high-precision references and invert standardNormalCdf", () => {
  assert.equal(probit(0.5), 0);
  near(standardNormalCdf(0), 0.5, 1e-14, "Phi(0)");
  near(erfc(0), 1, 1e-14, "erfc(0)");
  near(standardNormalPdf(0), 1 / Math.sqrt(2 * Math.PI), 1e-14, "phi(0)");

  // Reference critical values (known to 15+ digits)
  const criticalRefs = [
    [0.8, 1.2815515655446004],
    [0.9, 1.6448536269514722],
    [0.95, 1.959963984540054],
    [0.98, 2.3263478740408408],
    [0.99, 2.5758293035489004],
    [0.995, 2.807033768343811],
    [0.999, 3.2905267314919255],
  ];
  for (const [level, expectedZ] of criticalRefs) {
    near(normalCriticalZ(level), expectedZ, 1e-7, `z*(${level})`);
    near(normalCriticalZ(level), expectedZ, 1e-11, `high-prec z*(${level})`);
  }

  // Round-trip, symmetry, and monotonicity across arbitrary levels in (0.5, 0.999)
  let prevZ = 0;
  for (const level of [0.51, 0.6, 0.68268949, 0.75, 0.85, 0.92, 0.96, 0.975, 0.992, 0.998, 0.9989]) {
    const z = normalCriticalZ(level);
    assert.ok(z > prevZ, `normalCriticalZ must strictly increase at ${level}`);
    prevZ = z;
    const coverage = standardNormalCdf(z) - standardNormalCdf(-z);
    near(coverage, level, 1e-11, `coverage round-trip at ${level}`);
  }

  // Tail symmetry across probit(p) (1 - 1e-6 in IEEE-754 shifts q by ~2.9e-17 => ~6e-12 in z)
  for (const p of [1e-6, 0.0005, 0.01, 0.025, 0.1, 0.25, 0.49]) {
    const symTol = p < 1e-4 ? 1e-11 : 1e-13;
    near(probit(p), -probit(1 - p), symTol, `symmetry p=${p}`);
    near(standardNormalCdf(probit(p)), p, 1e-13, `CDF(probit(${p}))`);
    near(standardNormalCdf(probit(1 - p)), 1 - p, 1e-13, `CDF(probit(${1 - p}))`);
  }

  // Domain validation guards
  for (const bad of [0, 1, -0.1, 1.5, Number.NaN, Infinity, -Infinity]) {
    assert.throws(() => probit(bad), RangeError, `probit(${bad})`);
    assert.throws(() => normalCriticalZ(bad), RangeError, `normalCriticalZ(${bad})`);
  }
});

test("computeNormalCI enforces 1/sqrt(n) scaling, sigma=0, and input validation", () => {
  const base = computeNormalCI(50, 12, 25, 0.95);
  const quad = computeNormalCI(50, 12, 100, 0.95);
  const nine = computeNormalCI(50, 12, 225, 0.95);

  near(quad.marginOfError, base.marginOfError / 2, 1e-12, "4x n halves MoE");
  near(quad.width, base.width / 2, 1e-12, "4x n halves width");
  near(nine.width, base.width / 3, 1e-12, "9x n thirds width");
  near(base.upper - base.lower, base.width, 1e-12, "width = upper - lower");
  near((base.lower + base.upper) / 2, 50, 1e-12, "symmetric around mean");

  // Degenerate zero-variance case
  const zeroSd = computeNormalCI(42.5, 0, 16, 0.95);
  assert.equal(zeroSd.standardError, 0);
  assert.equal(zeroSd.marginOfError, 0);
  assert.equal(zeroSd.lower, 42.5);
  assert.equal(zeroSd.upper, 42.5);
  assert.equal(zeroSd.width, 0);

  // Invalid inputs throw RangeError
  assert.throws(() => computeNormalCI(Number.NaN, 10, 25, 0.95), RangeError);
  assert.throws(() => computeNormalCI(50, -1, 25, 0.95), RangeError);
  assert.throws(() => computeNormalCI(50, Infinity, 25, 0.95), RangeError);
  assert.throws(() => computeNormalCI(50, 10, 0, 0.95), RangeError);
  assert.throws(() => computeNormalCI(50, 10, 25.5, 0.95), RangeError);
  assert.throws(() => computeNormalCI(50, 10, 25, 0), RangeError);
  assert.throws(() => computeNormalCI(50, 10, 25, 1), RangeError);
});

test("simulateCoverageExperiment is deterministic, invariant-preserving, and handles sigma=0", () => {
  const runA = simulateCoverageExperiment("ci-100", {
    trueMean: 50,
    sigma: 10,
    n: 25,
    level: 0.95,
    trials: 100,
  });
  const runB = simulateCoverageExperiment("ci-100", {
    trueMean: 50,
    sigma: 10,
    n: 25,
    level: 0.95,
    trials: 100,
  });
  const runC = simulateCoverageExperiment("other-seed", {
    trueMean: 50,
    sigma: 10,
    n: 25,
    level: 0.95,
    trials: 100,
  });

  assert.deepEqual(runA, runB);
  assert.notDeepEqual(runA.intervals, runC.intervals);
  assert.equal(runA.intervals.length, 100);
  assert.equal(runA.capturedCount + runA.missedCount, 100);
  near(runA.empiricalCoverage, runA.capturedCount / 100, 1e-15);

  for (const iv of runA.intervals) {
    assert.equal(iv.captures, iv.lower <= 50 && 50 <= iv.upper);
  }

  // Large-trial empirical coverage near nominal 95%
  const bigRun = simulateCoverageExperiment("coverage-check", {
    trueMean: 10,
    sigma: 5,
    n: 36,
    level: 0.95,
    trials: 2000,
  });
  assert.ok(
    bigRun.empiricalCoverage >= 0.935 && bigRun.empiricalCoverage <= 0.965,
    `Unexpected 95% empirical coverage: ${bigRun.empiricalCoverage}`
  );

  // Zero variance guarantees 100% coverage
  const deg = simulateCoverageExperiment("zero-sd", {
    trueMean: 7,
    sigma: 0,
    n: 10,
    level: 0.95,
    trials: 50,
  });
  assert.equal(deg.capturedCount, 50);
  assert.equal(deg.missedCount, 0);
  assert.equal(deg.empiricalCoverage, 1);

  assert.throws(
    () =>
      simulateCoverageExperiment("bad", {
        trueMean: 0,
        sigma: 1,
        n: 10,
        level: 0.95,
        trials: 0,
      }),
    RangeError
  );
  assert.throws(
    () =>
      simulateCoverageExperiment("bad", {
        trueMean: 0,
        sigma: 1,
        n: 10,
        level: 0.95,
        trials: 5001,
      }),
    RangeError
  );
});

test("computeNormalCredibleInterval matches exact flat-prior limit, precision weights, and degeneracies", () => {
  // Flat prior limit (priorSd === Infinity) MUST equal frequentist CI identically
  for (const level of [0.9, 0.95, 0.99]) {
    const freq = computeNormalCI(66, 12, 16, level);
    const bayesFlat = computeNormalCredibleInterval(50, Infinity, 66, 12, 16, level);
    assert.equal(bayesFlat.isFlatPrior, true);
    assert.equal(bayesFlat.priorPrecision, 0);
    assert.equal(bayesFlat.priorWeight, 0);
    assert.equal(bayesFlat.dataWeight, 1);
    near(bayesFlat.posteriorMean, freq.sampleMean, 1e-14, "flat mean");
    near(bayesFlat.posteriorSd, freq.standardError, 1e-14, "flat sd");
    near(bayesFlat.lower, freq.lower, 1e-14, "flat lower");
    near(bayesFlat.upper, freq.upper, 1e-14, "flat upper");
    near(bayesFlat.width, freq.width, 1e-14, "flat width");
  }

  // Exact conjugate weights: tau0=3, sigma=12, n=4 => SE=6 => dataWeight = 9/(9+36) = 0.2
  const shrunk = computeNormalCredibleInterval(50, 3, 60, 12, 4, 0.95);
  near(shrunk.priorWeight, 0.8, 1e-14, "prior weight");
  near(shrunk.dataWeight, 0.2, 1e-14, "data weight");
  near(shrunk.priorWeight + shrunk.dataWeight, 1, 1e-14, "weights sum to 1");
  near(shrunk.posteriorMean, 52, 1e-14, "shrunk posterior mean");
  near(
    shrunk.posteriorPrecision,
    shrunk.priorPrecision + shrunk.dataPrecision,
    1e-14,
    "precision additivity"
  );
  near(
    shrunk.posteriorSd,
    1 / Math.sqrt(shrunk.posteriorPrecision),
    1e-14,
    "posterior SD"
  );

  // Large-n convergence toward frequentist CI
  const largeN = computeNormalCredibleInterval(50, 3, 66, 12, 100000, 0.95);
  const largeFreq = computeNormalCI(66, 12, 100000, 0.95);
  assert.ok(largeN.dataWeight > 0.9998);
  near(largeN.posteriorMean, largeFreq.sampleMean, 0.003);
  near(largeN.lower, largeFreq.lower, 0.003);

  // Extreme scale stability without overflow
  const hugePrior = computeNormalCredibleInterval(0, 1e120, 10, 2, 4, 0.95);
  assert.ok(Number.isFinite(hugePrior.posteriorMean));
  near(hugePrior.dataWeight, 1, 1e-12);
  near(hugePrior.posteriorSd, 1, 1e-12);

  // Degenerate zero-noise and point-mass cases
  const zeroData = computeNormalCredibleInterval(50, 4, 66, 0, 4, 0.95);
  assert.equal(zeroData.posteriorMean, 66);
  assert.equal(zeroData.posteriorSd, 0);
  assert.equal(zeroData.dataWeight, 1);

  const pointPrior = computeNormalCredibleInterval(50, 0, 66, 12, 4, 0.95);
  assert.equal(pointPrior.posteriorMean, 50);
  assert.equal(pointPrior.posteriorSd, 0);
  assert.equal(pointPrior.priorWeight, 1);

  assert.throws(
    () => computeNormalCredibleInterval(50, 0, 66, 0, 4, 0.95),
    RangeError,
    "conflicting point masses"
  );
  assert.throws(
    () => computeNormalCredibleInterval(50, -1, 66, 12, 4, 0.95),
    RangeError,
    "negative priorSd"
  );
  assert.throws(
    () => computeNormalCredibleInterval(50, Number.NaN, 66, 12, 4, 0.95),
    RangeError,
    "NaN priorSd"
  );
  assert.throws(() => normalPdf(0, 0, 0), RangeError);
});

test("waldProportionCI exposes 0/n, n/n collapse and overshoot while wilsonProportionCI stays in [0, 1]", () => {
  const z = normalCriticalZ(0.95);
  const z2 = z * z;

  for (const n of [1, 5, 20, 100]) {
    const w0 = waldProportionCI(0, n, 0.95);
    const s0 = wilsonProportionCI(0, n, 0.95);
    assert.equal(w0.collapsed, true);
    assert.equal(w0.lower, 0);
    assert.equal(w0.upper, 0);
    assert.equal(w0.width, 0);

    assert.equal(s0.collapsed, false);
    assert.equal(s0.lower, 0);
    assert.ok(s0.upper > 0 && s0.upper < 1, `Wilson 0/${n} upper=${s0.upper}`);
    near(s0.upper, z2 / (n + z2), 1e-12, `exact Wilson 0/${n} upper`);

    const wn = waldProportionCI(n, n, 0.95);
    const sn = wilsonProportionCI(n, n, 0.95);
    assert.equal(wn.collapsed, true);
    assert.equal(wn.lower, 1);
    assert.equal(wn.upper, 1);
    assert.equal(wn.width, 0);

    assert.equal(sn.collapsed, false);
    assert.equal(sn.upper, 1);
    assert.ok(sn.lower > 0 && sn.lower < 1, `Wilson ${n}/${n} lower=${sn.lower}`);
    near(sn.lower, 1 - s0.upper, 1e-12, `symmetry ${n}/${n}`);
  }

  // Wald overshoot at 1/20
  const w1 = waldProportionCI(1, 20, 0.95);
  assert.equal(w1.overshootsUnitInterval, true);
  assert.ok(w1.lower < 0, `Expected Wald 1/20 lower < 0, got ${w1.lower}`);

  const s1 = wilsonProportionCI(1, 20, 0.95);
  assert.equal(s1.overshootsUnitInterval, false);
  assert.ok(s1.lower >= 0 && s1.upper <= 1 && s1.lower < s1.upper);

  // Full grid symmetry & containment check
  for (let k = 0; k <= 20; k++) {
    const lo = wilsonProportionCI(k, 20, 0.95);
    const hi = wilsonProportionCI(20 - k, 20, 0.95);
    assert.ok(lo.lower >= 0 && lo.upper <= 1 && lo.lower <= lo.upper);
    near(lo.lower, 1 - hi.upper, 1e-12);
    near(lo.upper, 1 - hi.lower, 1e-12);
  }

  // Invalid binomial counts
  assert.throws(() => waldProportionCI(-1, 20, 0.95), RangeError);
  assert.throws(() => waldProportionCI(21, 20, 0.95), RangeError);
  assert.throws(() => wilsonProportionCI(1.5, 20, 0.95), RangeError);
  assert.throws(() => wilsonProportionCI(0, 0, 0.95), RangeError);
  assert.throws(() => wilsonProportionCI(0, 20, 1.0), RangeError);

  // Preset parsing
  assert.equal(parseConfidencePreset("wald-zero-trap"), "wald-zero-trap");
  assert.equal(parseConfidencePreset("bayes-shrinkage"), "bayes-shrinkage");
  assert.equal(parseConfidencePreset("misconception-100"), "misconception-100");
  assert.equal(parseConfidencePreset("unknown"), "misconception-100");
  assert.equal(parseConfidencePreset(null), "misconception-100");
});

test("Offline SSR renders DS-5 lab (all 3 presets) and drill cleanly with zero KaTeX/NaN/Infinity errors", () => {
  const LabPage = load("@/app/lab/confidence-intervals/page").default;
  const DrillPage = load("@/app/drill/confidence-interval-arena/page").default;

  const labCases = [
    ["", /#00FF88/i, /#FF5C8A/i, /Captures μ/],
    ["preset=misconception-100&stage=1", /data-stage="true"/, /Re-simulate 100 Intervals/, /ci-100/],
    ["preset=wald-zero-trap", /\[0\.0%, 0\.0%\]/, /Wilson Score/, /COLLAPSED TO ZERO WIDTH/],
    ["preset=bayes-shrinkage", /Bayesian/, /Credible Interval/, /Prior weight:/],
    ["preset=bayes-shrinkage&flat=1", /Flat Prior Active/, /100\.0%/, /τ₀ = ∞/],
    ["embed=1", /\/drill\/confidence-interval-arena\?embed=1/, /DS-5/, /aria-label=/],
  ];

  for (const [query, ...patterns] of labCases) {
    setParams(new URLSearchParams(query));
    const html = renderToStaticMarkup(createElement(LabPage));
    assert.doesNotMatch(html, /katex-error/i, `katex-error in lab?${query}`);
    assert.doesNotMatch(html, /\bNaN\b/, `NaN in lab?${query}`);
    assert.doesNotMatch(html, /\bInfinity\b/, `Infinity in lab?${query}`);
    for (const pat of patterns) {
      assert.match(html, pat, `Expected ${pat} in lab?${query}`);
    }
  }

  for (const query of ["", "seed=ds5-check", "stage=1&embed=1"]) {
    setParams(new URLSearchParams(query));
    const html = renderToStaticMarkup(createElement(DrillPage));
    assert.doesNotMatch(html, /katex-error/i, `katex-error in drill?${query}`);
    assert.doesNotMatch(html, /\bNaN\b/, `NaN in drill?${query}`);
    assert.doesNotMatch(html, /\bInfinity\b/, `Infinity in drill?${query}`);
    assert.match(html, /Question 1 \/ 5/);
    assert.match(html, /\/lab\/confidence-intervals\?preset=/);
    if (query.includes("embed=1")) {
      assert.match(html, /embed=1/);
    }
  }

  // Persistence boundary & privacy scan on all new DS-5 source files
  const files = [
    "lib/confidenceIntervals.ts",
    "app/lab/confidence-intervals/layout.tsx",
    "app/lab/confidence-intervals/page.tsx",
    "app/drill/confidence-interval-arena/layout.tsx",
    "app/drill/confidence-interval-arena/page.tsx",
  ];
  for (const file of files) {
    assert.doesNotMatch(
      source(file),
      /localStorage|sessionStorage|document\.cookie|fetch\(|XMLHttpRequest|DMNS|moodle|\.local-only/i,
      `Disallowed token in ${file}`
    );
  }
});
