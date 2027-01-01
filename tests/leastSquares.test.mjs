import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { load, setParams } from "./render.mjs";

const {
  solveLeastSquares,
  fitPolynomial,
  compareNormalVsQr,
  sensorNetworkModel,
  leastSquaresQuestion,
} = load("@/lib/leastSquares");

test("Full-rank least squares matches R16 sensor fixture and satisfies A^T r ≈ 0", () => {
  const A = [[1, 0], [0, 1], [1, 1]];
  const b = [3, 5, 9];
  const res = solveLeastSquares(A, b);
  assert.equal(res.fullColumnRank, true);
  assert.equal(res.uniqueCoefficients, true);
  assert.equal(res.methodUsed, "qr");
  assert.ok(Math.abs(res.bHat[0] - 10 / 3) < 1e-12);
  assert.ok(Math.abs(res.bHat[1] - 16 / 3) < 1e-12);
  assert.ok(Math.abs(res.bHat[2] - 26 / 3) < 1e-12);
  assert.ok(res.normalResidualNorm < 1e-12);
});

test("Rank-deficient least squares keeps bHat unique while flagging nonunique xHat", () => {
  const A = [[1, 0, 1], [0, 1, 1], [1, 1, 2]];
  const b = [3, 5, 9];
  const res = solveLeastSquares(A, b);
  assert.equal(res.fullColumnRank, false);
  assert.equal(res.uniqueCoefficients, false);
  assert.equal(res.methodUsed, "svd-pinv");
  assert.ok(Math.abs(res.bHat[0] - 10 / 3) < 1e-12);
  assert.ok(Math.abs(res.bHat[1] - 16 / 3) < 1e-12);
  assert.ok(Math.abs(res.bHat[2] - 26 / 3) < 1e-12);
  assert.ok(res.normalResidualNorm < 1e-12);
  assert.equal(res.nullBasis.length, 1);
});

test("Constant responses, degenerate predictors, and weighted least squares behave honestly", () => {
  const constFit = fitPolynomial([{ x: 0, y: 3 }, { x: 1, y: 3 }, { x: 2, y: 3 }], 1);
  assert.equal(constFit.constantResponse, true);
  assert.equal(constFit.r2, null);
  assert.ok(constFit.sse < 1e-24);

  const degFit = fitPolynomial([{ x: 2, y: 1 }, { x: 2, y: 2 }, { x: 2, y: 4 }], 1);
  assert.equal(degFit.degeneratePredictor, true);
  assert.equal(degFit.uniqueCoefficients, false);

  const wFit = solveLeastSquares([[1, 0], [0, 1], [1, 1]], [3, 5, 9], [1, 1, 100]);
  assert.ok(wFit.normalResidualNorm < 1e-11);
  // With weight 100 on the third equation, fitted sum x+y pulls close to 9
  assert.ok(Math.abs(wFit.bHat[2] - 9) < 0.05);
  assert.throws(() => solveLeastSquares([[1], [1]], [1, 2], [1, 0]));
  assert.throws(() => solveLeastSquares([[1], [1]], [1, 2], [1, -1]));
});

test("Householder QR stays accurate where explicit normal equations fail", () => {
  const comp = compareNormalVsQr(-9);
  assert.equal(comp.normalFailed, true);
  assert.ok(comp.qrError < 1e-14, `Expected accurate QR solve, got ${comp.qrError}`);
});

test("Sensor scenarios, practice questions, and SSR rendering succeed", () => {
  const clean = sensorNetworkModel("clean", 0);
  assert.ok(clean.fit.sse < 1e-24);
  const red = sensorNetworkModel("redundant", 1);
  assert.ok(red.fit.normalResidualNorm < 1e-12);
  for (let i = 0; i < 16; i++) {
    const q = leastSquaresQuestion(i);
    assert.ok(q.prompt && q.answer && q.hint && q.reason);
  }
  setParams(new URLSearchParams());
  const html = renderToStaticMarkup(createElement(load("@/app/linear-algebra/least-squares/page").default));
  assert.match(html, /<h1[^>]*>Least squares and approximation<\/h1>/);
  assert.doesNotMatch(html, /katex-error|NaN|Infinity|DMNS|moodle|\.local-only/i);
});
