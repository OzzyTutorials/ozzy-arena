import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { load, setParams } from "./render.mjs";

const {
  spectralDecompose,
  analyzeQuadraticForm,
  rayleighQuotient,
  choleskyFactor,
  spectralQuestion,
} = load("@/lib/spectral");

test("Spectral theorem yields real eigenvalues, orthonormal Q, and exact reconstruction including repeated eigenspaces", () => {
  const rep = [[2, 1, 1], [1, 2, 1], [1, 1, 2]];
  const res = spectralDecompose(rep);
  assert.equal(res.hasRepeatedEigenvalue, true);
  assert.ok(res.orthogonalityError < 1e-12);
  assert.ok(res.reconstructionError < 1e-12);
  assert.ok(Math.abs(res.eigenvalues[0] - 4) < 1e-12);
  assert.ok(Math.abs(res.eigenvalues[1] - 1) < 1e-12);
  assert.ok(Math.abs(res.eigenvalues[2] - 1) < 1e-12);
});

test("Quadratic forms classify all definiteness cases and symmetrize unsymmetric inputs", () => {
  assert.equal(analyzeQuadraticForm([[0, 0], [0, 0]]).definiteness, "zero");
  assert.equal(analyzeQuadraticForm([[3, 1], [1, 2]]).definiteness, "positive-definite");
  assert.equal(analyzeQuadraticForm([[1, 1], [1, 1]]).definiteness, "positive-semidefinite");
  assert.equal(analyzeQuadraticForm([[-3, 1], [1, -2]]).definiteness, "negative-definite");
  assert.equal(analyzeQuadraticForm([[-1, -1], [-1, -1]]).definiteness, "negative-semidefinite");
  assert.equal(analyzeQuadraticForm([[1, 2], [2, 1]]).definiteness, "indefinite");

  const unsym = analyzeQuadraticForm([[2, 2], [0, 2]]);
  assert.equal(unsym.isSymmetric, false);
  assert.deepEqual(unsym.sym, [[2, 1], [1, 2]]);
  assert.equal(unsym.definiteness, "positive-definite");
});

test("Rayleigh quotient is bounded by min and max eigenvalues and undefined at zero", () => {
  const M = [[3, 1], [1, 2]];
  const info = analyzeQuadraticForm(M);
  assert.equal(rayleighQuotient(M, [0, 0]), null);
  for (let deg = 0; deg <= 180; deg += 5) {
    const r = (deg * Math.PI) / 180;
    const val = rayleighQuotient(M, [Math.cos(r), Math.sin(r)]);
    assert.ok(val >= info.eigenvalues[1] - 1e-12 && val <= info.eigenvalues[0] + 1e-12);
  }
});

test("Cholesky accepts SPD and rejects unsymmetric, PSD, zero, and indefinite matrices", () => {
  const ok = choleskyFactor([[4, 2], [2, 5]]);
  assert.equal(ok.ok, true);
  assert.ok(ok.reconstructionError < 1e-14);
  assert.equal(choleskyFactor([[2, 2], [0, 2]]).ok, false); // unsymmetric even though PD!
  assert.equal(choleskyFactor([[1, 1], [1, 1]]).ok, false); // PSD
  assert.equal(choleskyFactor([[0, 0], [0, 0]]).ok, false); // zero
  assert.equal(choleskyFactor([[1, 2], [2, 1]]).ok, false); // indefinite
});

test("Spectral practice questions and SSR rendering succeed", () => {
  for (let i = 0; i < 16; i++) {
    const q = spectralQuestion(i);
    assert.ok(q.prompt && q.answer && q.hint && q.reason);
  }
  setParams(new URLSearchParams());
  const html = renderToStaticMarkup(createElement(load("@/app/linear-algebra/spectral-theorem/page").default));
  assert.match(html, /<h1[^>]*>Symmetric matrices, spectral theorem and quadratic forms<\/h1>/);
  assert.doesNotMatch(html, /katex-error|NaN|Infinity|DMNS|moodle|\.local-only/i);
});
