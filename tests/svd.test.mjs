import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { load, setParams } from "./render.mjs";

const {
  computeSVD,
  lowRankApproximation,
  moorePenroseAnalysis,
  verifySingularTriplet,
  svdQuestion,
  SVD_PRESETS,
} = load("@/lib/svd");

test("One-sided Jacobi SVD reconstructs square, tall, wide, rank-deficient, zero, and ill-conditioned matrices", () => {
  for (const [name, { A }] of Object.entries(SVD_PRESETS)) {
    const res = computeSVD(A);
    assert.ok(res.reconstructionError < 1e-11, `${name} recon=${res.reconstructionError}`);
    assert.ok(res.uOrthogonalityError < 1e-11, `${name} U ortho`);
    assert.ok(res.vOrthogonalityError < 1e-11, `${name} V ortho`);
    for (let i = 0; i < res.S.length; i++) {
      assert.ok(res.S[i] >= 0);
      if (i > 0) assert.ok(res.S[i - 1] >= res.S[i]);
    }
  }

  // Preserves tiny singular value 1e-10 without A^T A squaring loss!
  const ill = computeSVD([[1, 0], [0, 1e-10]]);
  assert.equal(ill.rank, 2);
  assert.ok(Math.abs(ill.S[1] - 1e-10) < 1e-22, `Lost precision on tiny sigma: ${ill.S[1]}`);
  assert.ok(Math.abs(ill.condition2 - 1e10) / 1e10 < 1e-10);
});

test("Moore-Penrose pseudoinverse satisfies all 4 conditions and gives minimum-norm solution", () => {
  for (const [name, { A, b }] of Object.entries(SVD_PRESETS)) {
    const mp = moorePenroseAnalysis(A, b);
    assert.equal(mp.allHold, true, `Moore-Penrose failed for ${name}`);
    if (mp.altSolution) {
      assert.ok(mp.minNormLength < mp.altSolutionLength, `Not minimum norm for ${name}`);
    }
  }
});

test("Eckart-Young-Mirsky error formulas match both spectral and Frobenius norms", () => {
  const A = [[4, 1, 0], [1, 3, 2], [0, 2, 1], [1, 0, 2]];
  for (let k = 0; k <= 3; k++) {
    const lr = lowRankApproximation(A, k);
    assert.ok(Math.abs(lr.actualFrobError - lr.theoryFrobError) < 1e-11);
    assert.ok(Math.abs(lr.actualSpectralError - lr.theorySpectralError) < 1e-11);
  }
  const full = lowRankApproximation(A, 3);
  assert.ok(Math.abs(full.retainedEnergy - 1) < 1e-12);
});

test("Sign-ambiguity tolerant triplet checker, practice, and SSR succeed", () => {
  const A = [[3, 0], [0, 1]];
  assert.equal(verifySingularTriplet(A, [1, 0], [1, 0], 3), true);
  assert.equal(verifySingularTriplet(A, [-1, 0], [1, 0], 3), true); // flipped sign accepted!
  assert.equal(verifySingularTriplet(A, [1, 0], [1, 0], -3), false);

  for (let i = 0; i < 16; i++) {
    const q = svdQuestion(i);
    assert.ok(q.prompt && q.answer && q.hint && q.reason);
  }
  setParams(new URLSearchParams());
  const html = renderToStaticMarkup(createElement(load("@/app/linear-algebra/svd/page").default));
  assert.match(html, /<h1[^>]*>Singular Value Decomposition and pseudoinverses<\/h1>/);
  assert.doesNotMatch(html, /katex-error|NaN|Infinity|DMNS|moodle|\.local-only/i);
});
