// Exercise the original UI when rolling back. The pilot branch is covered in pilots.test.mjs.
process.env.NEXT_PUBLIC_ARENA_PILOTS = "off";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { load, setParams, source } from "./render.mjs";

const {
  BIAS_VARIANCE_PRESETS,
  compareCleanVsLeakyCV,
  evaluatePolynomial,
  fitPolynomialQR,
  simulateBiasVarianceEnsemble,
  trueSignal,
} = load("@/lib/biasVariance");

function assertAllFinite(arr, label) {
  for (let i = 0; i < arr.length; i++) {
    assert.ok(Number.isFinite(arr[i]), `Nonfinite value in ${label}[${i}]: ${arr[i]}`);
  }
}

test("Exact Bias^2 + Variance + sigma^2 decomposition holds across degrees and Ridge penalties", () => {
  const configs = [
    { degree: 0, sampleN: 12, noiseSd: 0.35, trials: 30, ridgeLambda: 0 },
    { degree: 1, sampleN: 12, noiseSd: 0.35, trials: 30, ridgeLambda: 0 },
    { degree: 3, sampleN: 24, noiseSd: 0.35, trials: 40, ridgeLambda: 0 },
    { degree: 6, sampleN: 16, noiseSd: 0.4, trials: 30, ridgeLambda: 0.05 },
    { degree: 9, sampleN: 12, noiseSd: 0.35, trials: 40, ridgeLambda: 0 },
    { degree: 9, sampleN: 12, noiseSd: 0.35, trials: 30, ridgeLambda: 0.5 },
    { degree: 11, sampleN: 12, noiseSd: 0.35, trials: 25, ridgeLambda: 0 },
  ];

  for (const cfg of configs) {
    const res = simulateBiasVarianceEnsemble("bv1", cfg);
    assert.ok(
      res.identityResidual < 1e-10,
      `Identity violated for d=${cfg.degree}, n=${cfg.sampleN}, lam=${cfg.ridgeLambda}: residual=${res.identityResidual}`
    );
    const recomputed = res.biasSq + res.variance + res.noiseVar;
    assert.ok(Math.abs(res.expectedTestMse - recomputed) < 1e-10);
    assert.equal(res.noiseVar, cfg.noiseSd * cfg.noiseSd);
    assert.ok(res.biasSq >= 0 && res.variance >= 0 && res.noiseVar >= 0);
    assertAllFinite(res.meanPredYs, "meanPredYs");
    assertAllFinite(res.trueYs, "trueYs");
    for (const curve of res.curves) assertAllFinite(curve, "curve");
    for (const pt of res.mseByDegree) {
      assert.ok(Number.isFinite(pt.expectedTestMse) && Number.isFinite(pt.meanTrainMse));
      assert.ok(Math.abs(pt.expectedTestMse - (pt.biasSq + pt.variance + pt.noiseVar)) < 1e-10);
    }
  }

  // Bias drops dramatically from degree 0/1 to degree 3 on trueSignal(x) = sin(pi*x) + 0.35*x
  const deg1 = simulateBiasVarianceEnsemble("bv1", { degree: 1, sampleN: 24, noiseSd: 0.35, trials: 40 });
  const deg3 = simulateBiasVarianceEnsemble("bv1", { degree: 3, sampleN: 24, noiseSd: 0.35, trials: 40 });
  const deg9 = simulateBiasVarianceEnsemble("bv1", { degree: 9, sampleN: 12, noiseSd: 0.35, trials: 40 });
  assert.ok(deg3.biasSq < deg1.biasSq * 0.2, `Expected d=3 bias^2 (${deg3.biasSq}) << d=1 (${deg1.biasSq})`);
  assert.ok(deg9.variance > deg3.variance * 4, `Expected d=9 variance (${deg9.variance}) >> d=3 (${deg3.variance})`);

  // Ridge reduces variance on high-degree fit while modestly increasing bias^2
  const deg9Ridge = simulateBiasVarianceEnsemble("bv1", {
    degree: 9,
    sampleN: 12,
    noiseSd: 0.35,
    trials: 40,
    ridgeLambda: 0.2,
  });
  assert.ok(
    deg9Ridge.variance < deg9.variance,
    `Expected Ridge to reduce variance (${deg9Ridge.variance} vs ${deg9.variance})`
  );
  assert.ok(deg9Ridge.biasSq >= deg9.biasSq - 1e-12);
});

test("Householder QR achieves exact interpolation (meanTrainMse < 1e-18) when degree = n - 1", () => {
  for (const n of [4, 7, 10, 12]) {
    const xs = Array.from({ length: n }, (_, i) => -1 + (2 * i) / (n - 1));
    const ys = xs.map((x) => trueSignal(x) + 0.2 * Math.cos(3 * x));
    const model = fitPolynomialQR(xs, ys, n - 1, 0);
    assertAllFinite(model.coeffs, "coeffs");
    assert.ok(model.orthogonalityError < 1e-12, `Q orthogonality error: ${model.orthogonalityError}`);

    let sse = 0;
    for (let i = 0; i < n; i++) {
      const err = evaluatePolynomial(model, xs[i]) - ys[i];
      sse += err * err;
    }
    const mse = sse / n;
    assert.ok(mse < 1e-18, `Expected interpolation MSE < 1e-18 for n=${n}, got ${mse}`);
  }

  // Also verify across ensemble trials when degree = sampleN - 1
  const ens = simulateBiasVarianceEnsemble("interp-check", {
    degree: 11,
    sampleN: 12,
    noiseSd: 0.35,
    trials: 25,
    ridgeLambda: 0,
  });
  assert.ok(ens.meanTrainMse < 1e-18, `Expected ensemble meanTrainMse < 1e-18, got ${ens.meanTrainMse}`);
  assert.ok(ens.identityResidual < 1e-10);
});

test("Augmented QR Ridge satisfies first-order optimality without normal equations", () => {
  const xs = [-1, -0.6, -0.25, 0.1, 0.45, 0.8, 1];
  const ys = xs.map((x) => trueSignal(x) + 0.3 * x * x);
  const degree = 5;
  const lam = 0.75;
  const model = fitPolynomialQR(xs, ys, degree, lam);

  // Verify KKT gradient V^T (V c - y) + lam * c = 0 independently
  const V = xs.map((x) => {
    const u = (x - model.meanX) / model.halfRange;
    return Array.from({ length: degree + 1 }, (_, j) => u ** j);
  });
  const resid = V.map((row, i) => {
    let pred = 0;
    for (let j = 0; j < row.length; j++) pred += row[j] * model.coeffs[j];
    return pred - ys[i];
  });
  let maxGrad = 0;
  for (let j = 0; j <= degree; j++) {
    let g = lam * model.coeffs[j];
    for (let i = 0; i < xs.length; i++) g += V[i][j] * resid[i];
    maxGrad = Math.max(maxGrad, Math.abs(g));
  }
  assert.ok(maxGrad < 1e-12, `Ridge optimality gradient too large: ${maxGrad}`);
  assert.ok(model.orthogonalityError < 1e-12);

  // Confirm source reuses householderQR + matrixTol and never forms normal equations
  const src = source("lib/biasVariance.ts");
  assert.match(src, /householderQR/);
  assert.match(src, /matrixTol/);
  assert.doesNotMatch(src, /matMul\s*\(\s*transposeNum\s*\(\s*V/);
});

test("Constant y, zero noise, duplicate/constant x, and underdetermined degree >= n stay safe", () => {
  // Constant y
  const xs = [-1, -0.3, 0.2, 0.8, 1];
  const constY = [3.5, 3.5, 3.5, 3.5, 3.5];
  const mConst = fitPolynomialQR(xs, constY, 4, 0);
  assertAllFinite(mConst.coeffs, "constY coeffs");
  for (const x of [-0.9, 0, 0.5]) {
    assert.ok(Math.abs(evaluatePolynomial(mConst, x) - 3.5) < 1e-12);
  }

  // Exact zero y
  const mZero = fitPolynomialQR(xs, [0, 0, 0, 0, 0], 6, 0);
  assert.deepEqual(mZero.coeffs, [0, 0, 0, 0, 0, 0, 0]);
  assert.equal(evaluatePolynomial(mZero, 0.4), 0);

  // Constant x (all nodes identical)
  const mSameX = fitPolynomialQR([2, 2, 2, 2], [1, 3, 5, 7], 3, 0);
  assertAllFinite(mSameX.coeffs, "sameX coeffs");
  assert.ok(Math.abs(evaluatePolynomial(mSameX, 2) - 4) < 1e-12);

  // Duplicate x nodes with degree = n - 1
  const mDupX = fitPolynomialQR([-1, -1, 0, 1], [1, 3, 0, 2], 3, 0);
  assertAllFinite(mDupX.coeffs, "dupX coeffs");
  assert.ok(Math.abs(evaluatePolynomial(mDupX, -1) - 2) < 1e-12);
  assert.ok(Math.abs(evaluatePolynomial(mDupX, 0) - 0) < 1e-12);
  assert.ok(Math.abs(evaluatePolynomial(mDupX, 1) - 2) < 1e-12);

  // Underdetermined degree + 1 > n (both ridge=0 and ridge>0)
  const mUnder = fitPolynomialQR([-1, -0.2, 0.3, 0.9], [0.1, -0.8, 1.1, 0.2], 10, 0);
  assertAllFinite(mUnder.coeffs, "underdetermined coeffs");
  assert.equal(mUnder.stabilized, true);
  assert.ok(Number.isFinite(evaluatePolynomial(mUnder, 0)));

  // Large n + p > 64 fallback path (degree=15, n=52, ridge=0)
  const bigXs = Array.from({ length: 52 }, (_, i) => -1 + (2 * i) / 51);
  const bigYs = bigXs.map((x) => trueSignal(x));
  const mBig = fitPolynomialQR(bigXs, bigYs, 15, 0);
  assertAllFinite(mBig.coeffs, "big coeffs");
  assert.ok(Math.abs(evaluatePolynomial(mBig, 0.25) - trueSignal(0.25)) < 1e-6);

  // Zero noise ensemble
  const zeroNoise = simulateBiasVarianceEnsemble("zero-sig", {
    degree: 9,
    sampleN: 12,
    noiseSd: 0,
    trials: 20,
    ridgeLambda: 0,
  });
  assert.equal(zeroNoise.noiseVar, 0);
  assert.ok(zeroNoise.identityResidual < 1e-10);
  assert.ok(Number.isFinite(zeroNoise.expectedTestMse));

  // Underdetermined ensemble (degree 11 on sampleN 6)
  const underEns = simulateBiasVarianceEnsemble("under-ens", {
    degree: 11,
    sampleN: 6,
    noiseSd: 0.3,
    trials: 12,
    ridgeLambda: 0,
    maxDegree: 11,
  });
  assert.ok(underEns.identityResidual < 1e-10);
  assert.ok(Number.isFinite(underEns.expectedTestMse));
  assertAllFinite(underEns.meanPredYs, "underEns meanPredYs");

  // Input validation
  assert.throws(() => fitPolynomialQR([1, 2], [1], 1));
  assert.throws(() => fitPolynomialQR([1, Number.NaN], [1, 2], 1));
  assert.throws(() => fitPolynomialQR([1, 2], [1, 2], -1));
  assert.throws(() => fitPolynomialQR([1, 2], [1, 2], 1, -0.5));
});

test("Pure-noise K-Fold CV exposes massive pre-split feature screening leakage (gap > 0.25)", () => {
  const preset = BIAS_VARIANCE_PRESETS["cv-leakage-trap"];
  const cvOpts = {
    nSamples: preset.nSamples,
    nNoiseFeatures: preset.nNoiseFeatures,
    topK: preset.topK,
    folds: preset.folds,
  };

  // Default lab seed must show strong leakage illusion gap
  const defaultRes = compareCleanVsLeakyCV("bv1", cvOpts);
  assert.ok(
    defaultRes.leakyR2 - defaultRes.cleanR2 > 0.25,
    `Expected default seed bv1 leakage gap > 0.25, got leaky=${defaultRes.leakyR2}, clean=${defaultRes.cleanR2}`
  );
  assert.ok(defaultRes.leakyR2 > 0.2, `Expected positive fake leakyR2, got ${defaultRes.leakyR2}`);
  assert.ok(defaultRes.cleanR2 < 0.15, `Expected honest near/below-zero cleanR2, got ${defaultRes.cleanR2}`);
  assert.ok(Number.isFinite(defaultRes.nullMse) && defaultRes.nullMse > 0);
  assert.equal(defaultRes.foldLeakyR2s.length, preset.folds);
  assert.equal(defaultRes.foldCleanR2s.length, preset.folds);
  assertAllFinite(defaultRes.foldLeakyR2s, "foldLeakyR2s");
  assertAllFinite(defaultRes.foldCleanR2s, "foldCleanR2s");

  // Verify across multiple independent seeds that average gap is strongly > 0.25
  let gapSum = 0;
  const seeds = ["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8"];
  for (const s of seeds) {
    const r = compareCleanVsLeakyCV(s, cvOpts);
    assert.ok(Number.isFinite(r.leakyR2) && Number.isFinite(r.cleanR2));
    gapSum += r.leakyR2 - r.cleanR2;
  }
  const meanGap = gapSum / seeds.length;
  assert.ok(meanGap > 0.4, `Expected average pure-noise leakage gap > 0.40, got ${meanGap}`);
});

test("Offline SSR rendering succeeds for all 3 lab presets, stage mode, and drill with zero localStorage", () => {
  const LabPage = load("@/app/lab/bias-variance-cv/page").default;
  for (const preset of ["overfit-wiggly", "sweet-spot", "cv-leakage-trap"]) {
    setParams(new URLSearchParams({ preset }));
    const html = renderToStaticMarkup(createElement(LabPage));
    assert.match(html, /Bias–Variance Tradeoff/);
    assert.doesNotMatch(html, /katex-error|NaN|Infinity|DMNS|moodle|\.local-only/i);

    if (preset === "cv-leakage-trap") {
      assert.match(html, /Screen BEFORE Split \(LEAKY\)/);
      assert.match(html, /Screen INSIDE Each Train Fold \(CLEAN\)/);
      assert.match(html, /Pure-Noise CV Parameters/);
    } else {
      assert.match(html, /VERIFIED/);
      assert.match(html, /Degree vs\. MSE U-Curve/);
    }

    const inputs = html.match(/<input\b[^>]+>/g) ?? [];
    assert.ok(inputs.length >= 4, `Expected >= 4 range inputs on preset ${preset}`);
    for (const el of inputs) {
      assert.match(el, /aria-label=/);
    }
  }

  // Stage mode check
  setParams(new URLSearchParams({ preset: "overfit-wiggly", stage: "1" }));
  const stageHtml = renderToStaticMarkup(createElement(LabPage));
  assert.match(stageHtml, /data-stage="true"/);
  assert.doesNotMatch(stageHtml, /katex-error|NaN|Infinity/i);

  // Drill SSR check
  const DrillPage = load("@/app/drill/generalization-arena/page").default;
  setParams(new URLSearchParams({ seed: "verify-bv" }));
  const drillHtml = renderToStaticMarkup(createElement(DrillPage));
  assert.match(drillHtml, /Generalization &amp; CV Leakage Arena/);
  assert.match(drillHtml, /verify-bv/);
  assert.match(drillHtml, /\/lab\/bias-variance-cv/);
  assert.doesNotMatch(drillHtml, /katex-error|NaN|Infinity|DMNS|moodle|\.local-only/i);

  // Route metadata canonicals
  const labMeta = load("@/app/lab/bias-variance-cv/layout").metadata;
  const drillMeta = load("@/app/drill/generalization-arena/layout").metadata;
  assert.equal(labMeta.alternates.canonical, "/lab/bias-variance-cv");
  assert.equal(drillMeta.alternates.canonical, "/drill/generalization-arena");

  // Ensure zero direct localStorage / sessionStorage / fetch usage in all 5 src files
  const files = [
    "lib/biasVariance.ts",
    "app/lab/bias-variance-cv/layout.tsx",
    "app/lab/bias-variance-cv/page.tsx",
    "app/drill/generalization-arena/layout.tsx",
    "app/drill/generalization-arena/page.tsx",
  ];
  for (const file of files) {
    assert.doesNotMatch(
      source(file),
      /localStorage|sessionStorage|document\.cookie|fetch\(|XMLHttpRequest|DMNS|moodle|\.local-only/i,
      `Disallowed direct API or private marker in ${file}`
    );
  }
});
