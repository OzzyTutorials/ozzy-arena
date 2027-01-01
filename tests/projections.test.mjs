import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { load, setParams } from "./render.mjs";

const {
  SENSOR_FIXTURE,
  classifyVectorSet,
  projectOntoVector,
  projectOntoSubspace,
  orthonormalProjector,
  classifyProjectionMatrix,
  fundamentalDecomposition,
  checkOrthogonalComplementVector,
  projectionQuestion,
  parseProjectionParams,
  MATRIX_DETECTIVE_PRESETS,
} = load("@/lib/projections");
const { multiply, transpose, same } = load("@/lib/matrices");

test("R16 sensor regression fixture produces exact [10/3, 16/3, 26/3] and residual [-1/3, -1/3, 1/3] in N(A^T)", () => {
  const res = projectOntoSubspace(SENSOR_FIXTURE.b, SENSOR_FIXTURE.A);
  assert.deepEqual(res.projection, ["10/3", "16/3", "26/3"]);
  assert.deepEqual(res.residual, ["-1/3", "-1/3", "1/3"]);
  assert.equal(res.isIdempotent, true);
  assert.equal(res.isEuclideanSymmetric, true);
  assert.equal(res.normalResidualZero, true);
  // Check A^T r = 0 directly
  const atr = multiply(transpose(SENSOR_FIXTURE.A), res.residual.map((s) => [s])).map((r) => r[0]);
  assert.deepEqual(atr, ["0", "0"]);
  // Check P^2 = P and P^T = P directly
  assert.equal(same(multiply(res.projectionMatrix, res.projectionMatrix), res.projectionMatrix), true);
  assert.equal(same(transpose(res.projectionMatrix), res.projectionMatrix), true);
});

test("Direction projection handles zero direction, orthogonality, Pythagoras, and full/zero subspaces", () => {
  const zeroDir = projectOntoVector(["3", "4"], ["0", "0"]);
  assert.equal(zeroDir.defined, false);
  assert.match(zeroDir.reason, /zero subspace/i);

  const p = projectOntoVector(["1", "3"], ["2", "1"]);
  assert.equal(p.defined, true);
  assert.equal(p.scalar, "1");
  assert.deepEqual(p.projection, ["2", "1"]);
  assert.deepEqual(p.residual, ["-1", "2"]);
  assert.equal(p.innerWithDirection, "0");
  assert.equal(p.pythagoreanHolds, true);

  // Zero subspace projection is 0 and P = 0
  const zeroSub = projectOntoSubspace(["3", "-2", "5"], []);
  assert.equal(zeroSub.caseKind, "zero");
  assert.deepEqual(zeroSub.projection, ["0", "0", "0"]);
  assert.deepEqual(zeroSub.residual, ["3", "-2", "5"]);

  // Full space projection returns original vector and P = I
  const fullSub = projectOntoSubspace(["3", "-2"], [["1", "1"], ["0", "1"]]);
  assert.equal(fullSub.caseKind, "full");
  assert.deepEqual(fullSub.projection, ["3", "-2"]);
  assert.deepEqual(fullSub.residual, ["0", "0"]);
  assert.deepEqual(fullSub.projectionMatrix, [["1", "0"], ["0", "1"]]);

  // Rank-deficient spanning columns still yield the unique projection onto Col(A)
  const rankDef = projectOntoSubspace(["1", "3"], [["2", "4"], ["1", "2"]]);
  assert.equal(rankDef.fullColumnRank, false);
  assert.deepEqual(rankDef.projection, ["2", "1"]);
  assert.equal(rankDef.isIdempotent, true);
  assert.equal(rankDef.isEuclideanSymmetric, true);
});

test("Weighted inner products distinguish W-self-adjointness from ordinary symmetry", () => {
  const res = projectOntoSubspace(["1", "0"], [["1"], ["1"]], ["1", "4"]);
  assert.equal(res.isIdempotent, true);
  assert.equal(res.isWeightedSelfAdjoint, true);
  assert.equal(res.isEuclideanSymmetric, false);
  assert.deepEqual(res.projectionMatrix, [["1/5", "4/5"], ["1/5", "4/5"]]);
  assert.throws(() => projectOntoSubspace(["1", "0"], [["1"], ["1"]], ["1", "-2"]));
  assert.throws(() => projectOntoSubspace(["1", "0"], [["1"], ["1"]], ["1", "0"]));
});

test("Orthonormal projector P = QQ^T and matrix detective classify orthogonal, oblique, weighted, and non-projections", () => {
  const qRes = orthonormalProjector([["3/5", "0"], ["4/5", "0"], ["0", "1"]]);
  assert.equal(qRes.isOrthonormal, true);
  assert.equal(same(multiply(qRes.P, qRes.P), qRes.P), true);
  assert.equal(same(transpose(qRes.P), qRes.P), true);

  for (const preset of MATRIX_DETECTIVE_PRESETS) {
    const info = classifyProjectionMatrix(preset.matrix, preset.weights);
    assert.equal(info.kind, preset.expected, preset.id);
  }
});

test("Vector set classification and nonunique orthogonal complement checker work accurately", () => {
  const zeroSet = classifyVectorSet([["0", "0"], ["1", "2"]]);
  assert.equal(zeroSet.orthogonal, true);
  assert.equal(zeroSet.hasZeroVector, true);
  assert.equal(zeroSet.independent, false);
  assert.equal(zeroSet.orthonormal, false);

  const onSet = classifyVectorSet([["3/5", "4/5"], ["-4/5", "3/5"]]);
  assert.equal(onSet.orthonormal, true);
  assert.equal(onSet.independent, true);

  const basis = [["1", "2", "1"], ["0", "1", "-1"]];
  assert.equal(checkOrthogonalComplementVector(basis, ["-3", "1", "1"]).ok, true);
  assert.equal(checkOrthogonalComplementVector(basis, ["6", "-2", "-2"]).ok, true); // scaled equivalent
  assert.equal(checkOrthogonalComplementVector(basis, ["0", "0", "0"]).ok, false);
  assert.equal(checkOrthogonalComplementVector(basis, ["1", "0", "0"]).ok, false);
});

test("Fundamental decomposition splits domain and codomain orthogonally and verifies practice & SSR", () => {
  const dec = fundamentalDecomposition(SENSOR_FIXTURE.A, ["1", "2"], SENSOR_FIXTURE.b);
  assert.deepEqual(dec.ATbLeft, ["0", "0"]);
  assert.deepEqual(dec.codomainProj.projection, ["10/3", "16/3", "26/3"]);
  assert.deepEqual(dec.AxRow, dec.Ax);

  for (let i = 0; i < 20; i++) {
    const q = projectionQuestion(i);
    assert.ok(q.prompt && q.answer && q.hint && q.reason);
  }

  const parsed = parseProjectionParams(new URLSearchParams("tab=1&u=1,2&v=3,-1&w=4"));
  assert.deepEqual(parsed, { tab: 1, u: [1, 2], v: [3, -1], w: 4 });

  setParams(new URLSearchParams());
  const html = renderToStaticMarkup(createElement(load("@/app/linear-algebra/orthogonality/page").default));
  assert.match(html, /<h1[^>]*>Orthogonality and projections<\/h1>/);
  assert.doesNotMatch(html, /katex-error|NaN|Infinity|DMNS|moodle|\.local-only/i);
  for (const ctrl of html.match(/<input[^>]*type="range"[^>]*>/g) ?? []) {
    assert.match(ctrl, /aria-label=/);
  }
});
