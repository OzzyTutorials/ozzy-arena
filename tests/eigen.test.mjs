import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { load, setParams } from "./render.mjs";

const {
  analyzeEigen,
  checkEigenvectorCandidate,
  characteristicPolynomial,
  matrixDynamics,
  eigenQuestion,
} = load("@/lib/eigen");

test("Eigenanalysis handles real distinct, repeated diagonalizable, defective, and complex matrices", () => {
  const stretch = analyzeEigen([["2", "1"], ["1", "2"]]);
  assert.equal(stretch.diagonalizableReal, true);
  assert.equal(stretch.defective, false);
  assert.ok(stretch.reconstructionError < 1e-12);
  assert.equal(stretch.traceCheck.matches, true);
  assert.equal(stretch.detCheck.matches, true);

  const scalar = analyzeEigen([["2", "0"], ["0", "2"]]);
  assert.equal(scalar.hasRepeated, true);
  assert.equal(scalar.diagonalizableReal, true);
  assert.equal(scalar.eigenvalues[0].geometricMultiplicity, 2);

  const defective = analyzeEigen([["2", "1"], ["0", "2"]]);
  assert.equal(defective.hasRepeated, true);
  assert.equal(defective.diagonalizableReal, false);
  assert.equal(defective.diagonalizableComplex, false);
  assert.equal(defective.defective, true);

  const rot = analyzeEigen([["0", "-1"], ["1", "0"]]);
  assert.equal(rot.hasComplex, true);
  assert.equal(rot.diagonalizableReal, false);
  assert.equal(rot.diagonalizableComplex, true);
  assert.equal(rot.detCheck.matches, true);
  assert.equal(rot.traceCheck.matches, true);

  const rep3 = analyzeEigen([["2", "0", "0"], ["0", "2", "0"], ["0", "0", "5"]]);
  assert.equal(rep3.diagonalizableReal, true);
  assert.ok(rep3.reconstructionError < 1e-12);
  assert.equal(characteristicPolynomial([["2", "0", "0"], ["0", "2", "0"], ["0", "0", "5"]]).detExact, "20");
});

test("Eigenvector checker rejects zero, accepts scaled equivalents, and distinguishes λ = 0 and λ < 0", () => {
  assert.equal(checkEigenvectorCandidate([["2", "1"], ["1", "2"]], ["0", "0"]).ok, false);
  assert.equal(checkEigenvectorCandidate([["2", "1"], ["1", "2"]], ["0", "0"]).isZero, true);
  assert.equal(checkEigenvectorCandidate([["2", "1"], ["1", "2"]], ["3", "3"]).lambda, "3");
  assert.equal(checkEigenvectorCandidate([["2", "1"], ["1", "2"]], ["-1", "1"]).lambda, "1");
  assert.equal(checkEigenvectorCandidate([["1", "0"], ["0", "0"]], ["0", "5"]).lambda, "0");
  assert.equal(checkEigenvectorCandidate([["0", "1"], ["1", "0"]], ["1", "-1"]).lambda, "-1");
  assert.equal(checkEigenvectorCandidate([["2", "1"], ["1", "2"]], ["1", "2"]).ok, false);
});

test("Alternating Markov dynamics, near-repeated warning, practice, and SSR work", () => {
  const states = matrixDynamics([[0, 1], [1, 0]], [1, 0], 4);
  assert.deepEqual(states[0], [1, 0]);
  assert.deepEqual(states[1], [0, 1]);
  assert.deepEqual(states[2], [1, 0]);

  const nearRep = analyzeEigen([["1", "0"], ["0", "1.0000001"]]);
  assert.equal(nearRep.nearRepeatedWarning, true);

  for (let i = 0; i < 16; i++) {
    const q = eigenQuestion(i);
    assert.ok(q.prompt && q.answer && q.hint && q.reason);
  }
  setParams(new URLSearchParams());
  const html = renderToStaticMarkup(createElement(load("@/app/linear-algebra/eigenvalues/page").default));
  assert.match(html, /<h1[^>]*>Eigenvalues, eigenvectors and diagonalization<\/h1>/);
  assert.doesNotMatch(html, /katex-error|NaN|Infinity|DMNS|moodle|\.local-only/i);
});
