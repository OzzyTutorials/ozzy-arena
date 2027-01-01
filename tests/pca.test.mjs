import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { load, setParams } from "./render.mjs";

const {
  PCA_DATASETS,
  analyzePCA,
  isSameDirection,
  pcaQuestion,
} = load("@/lib/pca");

test("PCA centered means vanish, SVD and covariance eigenvalues agree, and EVRs sum to 1", () => {
  for (const divisor of ["n-1", "n"]) {
    const res = analyzePCA(PCA_DATASETS.telemetry4d.data, {
      center: true,
      standardize: true,
      divisor,
    });
    assert.equal(res.insufficientSamples, false);
    assert.ok(res.centeredMeansCheck.every((m) => Math.abs(m) < 1e-12));
    assert.ok(res.svdCovMaxDiff < 1e-11, `SVD vs Cov mismatch: ${res.svdCovMaxDiff}`);
    const evrSum = res.evr.reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(evrSum - 1) < 1e-12);
    // Reconstruction errors must be nonincreasing in k
    for (let i = 1; i < res.reconstructionErrors.length; i++) {
      assert.ok(res.reconstructionErrors[i] <= res.reconstructionErrors[i - 1] + 1e-12);
    }
    assert.ok(res.reconstructionErrors[res.p] < 1e-12);
  }
});

test("PCA handles zero variance, constant features, tied eigenvalues, and n=1 safely", () => {
  const zero = analyzePCA(PCA_DATASETS.zeroVariance.data, { center: true, standardize: false, divisor: "n-1" });
  assert.equal(zero.evr, null);
  assert.equal(zero.uniqueLeadingDirection, false);

  const constant = analyzePCA(PCA_DATASETS.constantFeature.data, { center: true, standardize: true, divisor: "n-1" });
  assert.deepEqual(constant.constantFeatures, [1]);
  assert.ok(constant.scores.flat().every(Number.isFinite));

  const tied = analyzePCA([[1, 0], [-1, 0], [0, 1], [0, -1]], { center: true, standardize: false, divisor: "n" });
  assert.equal(tied.uniqueLeadingDirection, false);

  const one = analyzePCA([[2, 3]], { center: true, standardize: false, divisor: "n-1" });
  assert.equal(one.insufficientSamples, true);
});

test("Sign-invariant direction check, practice, and SSR succeed", () => {
  assert.equal(isSameDirection([1, 2], [-2, -4]), true);
  assert.equal(isSameDirection([1, 0], [0, 1]), false);
  for (let i = 0; i < 16; i++) {
    const q = pcaQuestion(i);
    assert.ok(q.prompt && q.answer && q.hint && q.reason);
  }
  setParams(new URLSearchParams());
  const html = renderToStaticMarkup(createElement(load("@/app/linear-algebra/pca/page").default));
  assert.match(html, /<h1[^>]*>Principal Component Analysis<\/h1>/);
  assert.doesNotMatch(html, /katex-error|NaN|Infinity|DMNS|moodle|\.local-only/i);
});
