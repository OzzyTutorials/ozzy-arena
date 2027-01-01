// Exercise the original UI when rolling back. The pilot branch is covered in pilots.test.mjs.
process.env.NEXT_PUBLIC_ARENA_PILOTS = "off";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { load, setParams } from "./render.mjs";

const { createRng } = load("@/lib/prng");
const {
  REGULARIZATION_PRESETS,
  computeLassoRegime,
  computeRegularizationPath,
  isSparseCornerLock,
  l1Radius,
  l2Radius,
  lassoObjective,
  lassoZeroThreshold,
  ridgeObjective,
  rssContourGeometry,
  softThreshold,
  solveLasso2D,
  solveRidge2D,
  verifyLassoKKT,
} = load("@/lib/regularization");

test("Exact orthonormal soft-thresholding and Ridge shrinkage match closed forms", () => {
  const zs = [-3.5, -1.25, -1.0, -0.4, 0, 0.4, 1.0, 1.25, 2.75];
  const lambdas = [0, 0.25, 1.0, 1.25, 4.0];

  for (const z1 of zs) {
    for (const z2 of [-2.2, 0, 1.8]) {
      for (const lam of lambdas) {
        const lasso = solveLasso2D([z1, z2], 1, 0, 1, lam);
        assert.equal(lasso[0], softThreshold(z1, lam));
        assert.equal(lasso[1], softThreshold(z2, lam));

        const ridge = solveRidge2D([z1, z2], 1, 0, 1, lam);
        assert.ok(Math.abs(ridge[0] - z1 / (1 + lam)) < 1e-13);
        assert.ok(Math.abs(ridge[1] - z2 / (1 + lam)) < 1e-13);

        const kkt = verifyLassoKKT([z1, z2], 1, 0, 1, lam, lasso);
        assert.equal(kkt.ok, true, `KKT failed for z=(${z1},${z2}), lam=${lam}: ${kkt.maxViolation}`);
      }
    }
  }
});

test("150+ randomized orthonormal, correlated, ill-conditioned & singular 2D problems satisfy exact KKT", () => {
  const rng = createRng("br4-kkt-sweep-v1");
  let checked = 0;

  // 120 correlated & orthonormal PD problems
  for (let i = 0; i < 120; i++) {
    const o1 = (rng.next() * 2 - 1) * 5;
    const o2 = (rng.next() * 2 - 1) * 5;
    const q11 = 0.2 + rng.next() * 5;
    const q22 = 0.2 + rng.next() * 5;
    const r = i % 10 === 0 ? 0 : (rng.next() * 2 - 1) * 0.995;
    const q12 = r * Math.sqrt(q11 * q22);
    const lMax = lassoZeroThreshold([o1, o2], q11, q12, q22);
    const lam = lMax * (i % 5 === 0 ? 0 : i % 7 === 0 ? 1.05 : rng.next() * 1.1);

    const lasso = solveLasso2D([o1, o2], q11, q12, q22, lam);
    const kkt = verifyLassoKKT([o1, o2], q11, q12, q22, lam, lasso);
    assert.equal(
      kkt.ok,
      true,
      `PD case ${i} failed KKT (err=${kkt.maxViolation}, r=${r}, lam=${lam}, lMax=${lMax})`
    );

    // Ridge first-order optimality: (Q + lam*I) beta - Q ols = 0
    const ridge = solveRidge2D([o1, o2], q11, q12, q22, lam);
    const g1 = (q11 + lam) * ridge[0] + q12 * ridge[1] - (q11 * o1 + q12 * o2);
    const g2 = q12 * ridge[0] + (q22 + lam) * ridge[1] - (q12 * o1 + q22 * o2);
    const scale = Math.max(q11, q22, lam, 1) * Math.max(Math.abs(o1), Math.abs(o2), 1);
    assert.ok(Math.hypot(g1, g2) < 1e-11 * scale, `Ridge residual too large at case ${i}: ${Math.hypot(g1, g2)}`);

    // Lasso optimality strictly beats or ties perturbed neighbors
    const fStar = lassoObjective([o1, o2], q11, q12, q22, lam, lasso);
    const fZero = lassoObjective([o1, o2], q11, q12, q22, lam, [0, 0]);
    const fRidge = lassoObjective([o1, o2], q11, q12, q22, lam, ridge);
    assert.ok(fStar <= fZero + 1e-11 * Math.max(1, fZero));
    assert.ok(fStar <= fRidge + 1e-11 * Math.max(1, fRidge));

    // Ridge strictly beats Lasso on Ridge objective
    const rStar = ridgeObjective([o1, o2], q11, q12, q22, lam, ridge);
    const rLasso = ridgeObjective([o1, o2], q11, q12, q22, lam, lasso);
    assert.ok(rStar <= rLasso + 1e-11 * Math.max(1, rLasso));

    checked++;
  }

  // 30 singular collinear rank-1 PSD problems (det Q = 0)
  for (let i = 0; i < 30; i++) {
    const a = (rng.next() * 2 - 1) * 3;
    const b = i % 3 === 0 ? a : (rng.next() * 2 - 1) * 3;
    const q11 = a * a;
    const q12 = a * b;
    const q22 = b * b;
    const o1 = (rng.next() * 2 - 1) * 4;
    const o2 = (rng.next() * 2 - 1) * 4;
    const lMax = lassoZeroThreshold([o1, o2], q11, q12, q22);
    const lam = lMax > 0 ? lMax * (i % 4 === 0 ? 0.5 : rng.next() * 1.2) : 0.5;

    const lasso = solveLasso2D([o1, o2], q11, q12, q22, lam);
    const kkt = verifyLassoKKT([o1, o2], q11, q12, q22, lam, lasso);
    assert.equal(kkt.ok, true, `Singular case ${i} failed KKT (err=${kkt.maxViolation})`);

    const ridge = solveRidge2D([o1, o2], q11, q12, q22, lam);
    assert.ok(Number.isFinite(ridge[0]) && Number.isFinite(ridge[1]));
    checked++;
  }

  assert.ok(checked >= 150);
});

test("Collinear equal-weight Ridge split, zero-penalty limit, and lambda_max separation hold", () => {
  // Singular perfectly collinear Q = [[1, 1], [1, 1]] with asymmetric OLS (5, 1)
  const ridge = solveRidge2D([5, 1], 1, 1, 1, 1);
  assert.ok(Math.abs(ridge[0] - 2) < 1e-14);
  assert.ok(Math.abs(ridge[1] - 2) < 1e-14);

  // Cancellation-free behavior at tiny lambda = 1e-12
  const ridgeTiny = solveRidge2D([5, 1], 1, 1, 1, 1e-12);
  assert.ok(Math.abs(ridgeTiny[0] - 3 / (1 + 0.5e-12)) < 1e-12);
  assert.ok(Math.abs(ridgeTiny[0] - ridgeTiny[1]) < 1e-14);

  // Continuous minimum-norm limit at lambda = 0 for singular Q
  const ridgeZero = solveRidge2D([5, 1], 1, 1, 1, 0);
  assert.deepEqual(ridgeZero, [3, 3]);

  // PD lambda = 0 returns exact ols
  assert.deepEqual(solveRidge2D([2.4, 0.9], 1.6, 0.7, 1.2, 0), [2.4, 0.9]);
  assert.deepEqual(solveLasso2D([2.4, 0.9], 1.6, 0.7, 1.2, 0), [2.4, 0.9]);

  // Zero Q matrix degeneracy
  assert.equal(lassoZeroThreshold([2, 3], 0, 0, 0), 0);
  assert.deepEqual(solveRidge2D([2, 3], 0, 0, 0, 0.5), [0, 0]);
  assert.deepEqual(solveLasso2D([2, 3], 0, 0, 0, 0.5), [0, 0]);
  assert.equal(rssContourGeometry([2, 3], 0, 0, 0, 1).kind, "empty");

  // lambda >= lambda_max => Lasso = (0, 0) while Ridge != (0, 0) for nonzero Q*ols
  const ols = [2.4, 0.9];
  const lMax = lassoZeroThreshold(ols, 1.6, 0.7, 1.2);
  for (const mult of [1.0, 1.01, 2.5, 10]) {
    const lam = lMax * mult;
    const lasso = solveLasso2D(ols, 1.6, 0.7, 1.2, lam);
    const ridge = solveRidge2D(ols, 1.6, 0.7, 1.2, lam);
    assert.deepEqual(lasso, [0, 0]);
    assert.ok(l2Radius(ridge) > 0, `Ridge must remain nonzero at lam=${lam}`);
  }
  const justBelow = solveLasso2D(ols, 1.6, 0.7, 1.2, lMax * 0.999);
  assert.ok(l1Radius(justBelow) > 0, "Lasso must be nonzero strictly below lambda_max");

  // Norms & validation guards
  assert.equal(l1Radius([-3, 4]), 7);
  assert.equal(l2Radius([-3, 4]), 5);
  assert.throws(() => softThreshold(1, -0.1));
  assert.throws(() => solveRidge2D([1, 1], 1, 2, 1, 0.5)); // indefinite det = -3
  assert.throws(() => solveLasso2D([1, 1], 1, 0, 1, Number.NaN));
  assert.throws(() => computeRegularizationPath([1, 1], 1, 0, 1, 1));
});

test("Presets and regularization paths produce exact geometric regimes and contours", () => {
  // diamond-corner: Lasso locks beta_2 = 0 while Ridge stays nonzero
  const dc = REGULARIZATION_PRESETS["diamond-corner"];
  const dcRidge = solveRidge2D(dc.ols, dc.q11, dc.q12, dc.q22, dc.lambda);
  const dcLasso = solveLasso2D(dc.ols, dc.q11, dc.q12, dc.q22, dc.lambda);
  assert.equal(computeLassoRegime(dcLasso), "x-only");
  assert.equal(dcLasso[1], 0);
  assert.equal(isSparseCornerLock(dcRidge, dcLasso), true);

  // collinear-split: Ridge shares weight much more evenly than Lasso
  const cs = REGULARIZATION_PRESETS["collinear-split"];
  const csRidge = solveRidge2D(cs.ols, cs.q11, cs.q12, cs.q22, cs.lambda);
  const csLasso = solveLasso2D(cs.ols, cs.q11, cs.q12, cs.q22, cs.lambda);
  assert.ok(Math.abs(csRidge[0] - csRidge[1]) < 0.25);
  assert.equal(isSparseCornerLock(csRidge, csLasso), true);

  // orthonormal-soft: Q = I
  const os = REGULARIZATION_PRESETS["orthonormal-soft"];
  assert.equal(os.q11, 1);
  assert.equal(os.q12, 0);
  assert.equal(os.q22, 1);
  const osLasso = solveLasso2D(os.ols, os.q11, os.q12, os.q22, os.lambda);
  assert.equal(osLasso[0], softThreshold(os.ols[0], os.lambda));
  assert.equal(osLasso[1], softThreshold(os.ols[1], os.lambda));

  // Path endpoints, kink inclusion & rank-1 parallel contour lines
  const path = computeRegularizationPath(dc.ols, dc.q11, dc.q12, dc.q22, 60);
  assert.ok(path.points.length >= 60);
  assert.equal(path.points[0].lambda, 0);
  assert.ok(Math.abs(path.points[path.points.length - 1].lambda - path.lambdaMax * 1.15) < 1e-12);
  assert.ok(path.kinks.length === 1, "Expected 1 interior active-set kink for diamond-corner");
  assert.deepEqual(path.points[path.points.length - 1].lasso, [0, 0]);
  assert.ok(path.points[path.points.length - 1].ridgeL2 > 0);

  const ellipse = rssContourGeometry(dc.ols, dc.q11, dc.q12, dc.q22, 0.5, 48);
  assert.equal(ellipse.kind, "ellipse");
  assert.equal(ellipse.points.length, 48);

  const parallel = rssContourGeometry([1, 1], 1, 1, 1, 0.5);
  assert.equal(parallel.kind, "parallel-lines");
  assert.equal(parallel.lines.length, 2);
});

test("Offline SSR rendering succeeds for lab (all 3 presets) and drill without errors", () => {
  const LabPage = load("@/app/lab/ridge-lasso-geometry/page").default;
  for (const preset of ["diamond-corner", "collinear-split", "orthonormal-soft"]) {
    setParams(new URLSearchParams({ preset }));
    const html = renderToStaticMarkup(createElement(LabPage));
    assert.match(html, /Ridge \(L₂\) vs\. Lasso \(L₁\)/);
    assert.match(html, /touch-action:none/);
    assert.match(html, /SPARSE CORNER LOCK/);
    assert.match(html, /aria-label="Penalty strength lambda"/);
    assert.match(html, /VERIFIED/);
    assert.doesNotMatch(html, /katex-error|NaN|Infinity|DMNS|moodle|\.local-only/i);
  }

  // Stage mode check
  setParams(new URLSearchParams({ preset: "diamond-corner", stage: "1" }));
  const stageHtml = renderToStaticMarkup(createElement(LabPage));
  assert.match(stageHtml, /data-stage="true"/);
  assert.doesNotMatch(stageHtml, /katex-error|NaN|Infinity/i);

  // Drill SSR check
  const DrillPage = load("@/app/drill/regularization-geometry-arena/page").default;
  setParams(new URLSearchParams({ seed: "verify1" }));
  const drillHtml = renderToStaticMarkup(createElement(DrillPage));
  assert.match(drillHtml, /Regularization Geometry Arena/);
  assert.match(drillHtml, /verify1/);
  assert.match(drillHtml, /\/lab\/ridge-lasso-geometry/);
  assert.doesNotMatch(drillHtml, /katex-error|NaN|Infinity|DMNS|moodle|\.local-only/i);
});
