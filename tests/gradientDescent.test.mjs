import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { load, setParams } from "./render.mjs";

const {
  MAX_TRACE_RADIUS,
  GD_PRESETS,
  hessianMatrix,
  lossValue,
  lossGrad,
  conditionNumber,
  maxStableLr,
  optimalConstantLr,
  optimalContractionFactor,
  optimalHeavyBallParams,
  rotationCosSin,
  traceGradientDescent,
} = load("@/lib/gradientDescent");

const near = (a, b, tol = 1e-10) =>
  assert.ok(Math.abs(a - b) <= tol, `Expected ${a} ≈ ${b} (tol=${tol})`);

function rotateVec([x, y], angleDeg) {
  const [c, s] = rotationCosSin(angleDeg);
  return [c * x - s * y, s * x + c * y];
}

test("Isotropic bowl (κ = 1) converges exactly in 1 step at η = 1/λ", () => {
  for (const lam of [0.5, 4, 12.5, 40]) {
    for (const angleDeg of [0, 27, 90, 143]) {
      assert.equal(conditionNumber(lam, lam), 1);
      assert.equal(optimalContractionFactor(lam, lam), 0);
      near(optimalConstantLr(lam, lam), 1 / lam);
      const res = traceGradientDescent({
        lambda1: lam,
        lambda2: lam,
        angleDeg,
        w0: [-2.8, 2.0],
        lr: 1 / lam,
        momentum: 0,
        steps: 6,
      });
      assert.equal(res.diverged, false);
      assert.ok(Math.hypot(...res.vanilla.points[1].w) < 1e-12);
      assert.ok(res.vanilla.points[1].loss < 1e-24);
      assert.ok(res.vanilla.points[5].loss < 1e-24);
    }
  }
});

test("Optimal constant LR achieves exact (κ - 1) / (κ + 1) contraction bound", () => {
  const cases = [
    [20, 1, 25, [-2.6, 1.8]],
    [18, 2, 0, [3.0, 1.0]],
    [35, 5, 67, [-1.5, -2.5]],
    [12, 4, 135, [2.0, -1.0]],
  ];
  for (const [l1, l2, angleDeg, w0] of cases) {
    const kappa = conditionNumber(l1, l2);
    const etaOpt = optimalConstantLr(l1, l2);
    const rho = optimalContractionFactor(l1, l2);
    near(rho, (kappa - 1) / (kappa + 1), 1e-12);
    const res = traceGradientDescent({
      lambda1: l1,
      lambda2: l2,
      angleDeg,
      w0,
      lr: etaOpt,
      momentum: 0,
      steps: 25,
    });
    assert.equal(res.diverged, false);
    for (let t = 0; t < res.vanilla.points.length - 1; t++) {
      const rNow = Math.hypot(...res.vanilla.points[t].w);
      const rNext = Math.hypot(...res.vanilla.points[t + 1].w);
      assert.ok(
        rNext <= rho * rNow + 1e-11,
        `Step ${t}: ${rNext} exceeded bound ${rho * rNow}`
      );
    }
    // Exact equality when starting strictly along either eigenvector
    const [c, s] = rotationCosSin(angleDeg);
    const eigenRes = traceGradientDescent({
      lambda1: l1,
      lambda2: l2,
      angleDeg,
      w0: [2 * c, 2 * s],
      lr: etaOpt,
      momentum: 0,
      steps: 5,
    });
    near(Math.hypot(...eigenRes.vanilla.points[1].w) / 2, rho, 1e-12);
  }
  // Polyak Heavy-Ball optimal parameters beat Vanilla GD contraction rate
  const hb = optimalHeavyBallParams(20, 1);
  assert.ok(hb.contraction < optimalContractionFactor(20, 1));
  near(hb.contraction, (Math.sqrt(20) - 1) / (Math.sqrt(20) + 1), 1e-12);
});

test("Divergence detected for η > 2/λ₁ with finite clamped coordinates", () => {
  const edge = GD_PRESETS["divergence-edge"];
  near(maxStableLr(edge.lambda1), 0.1);
  assert.ok(edge.lr > maxStableLr(edge.lambda1));

  const edgeRes = traceGradientDescent({
    lambda1: edge.lambda1,
    lambda2: edge.lambda2,
    angleDeg: edge.angleDeg,
    w0: edge.w0,
    lr: edge.lr,
    momentum: edge.momentum,
    steps: edge.steps,
  });
  assert.equal(edgeRes.diverged, true);
  assert.equal(edgeRes.vanilla.diverged, true);
  // Heavy-Ball at β=0.72 stays stable because 0.105 < 2(1.72)/20 = 0.172
  assert.equal(edgeRes.momentumTrace.diverged, false);

  // Huge learning rate triggers clamping while keeping every coordinate & loss finite
  const blowup = traceGradientDescent({
    lambda1: 20,
    lambda2: 2,
    angleDeg: 33,
    w0: [-2.0, 1.5],
    lr: 0.5,
    momentum: 0.85,
    steps: 40,
  });
  assert.equal(blowup.diverged, true);
  assert.equal(blowup.vanilla.diverged, true);
  assert.equal(blowup.momentumTrace.diverged, true);
  assert.notEqual(blowup.vanilla.clampedAtStep, null);
  assert.notEqual(blowup.momentumTrace.clampedAtStep, null);
  for (const trace of [blowup.vanilla, blowup.momentumTrace]) {
    for (const pt of trace.points) {
      assert.ok(Number.isFinite(pt.w[0]) && Number.isFinite(pt.w[1]));
      assert.ok(Number.isFinite(pt.loss) && pt.loss >= 0);
      assert.ok(Number.isFinite(pt.gradNorm));
      assert.ok(pt.radius <= MAX_TRACE_RADIUS + 1e-8);
    }
  }
});

test("Rotation equivariance holds across angles θ for both Vanilla GD and Momentum", () => {
  const baseW0 = [-2.3, 1.7];
  const base = traceGradientDescent({
    lambda1: 18,
    lambda2: 2,
    angleDeg: 0,
    w0: baseW0,
    lr: 0.08,
    momentum: 0.65,
    steps: 20,
  });
  for (const theta of [17, 35, 90, 135, 217, 315]) {
    const rotW0 = rotateVec(baseW0, theta);
    const rot = traceGradientDescent({
      lambda1: 18,
      lambda2: 2,
      angleDeg: theta,
      w0: rotW0,
      lr: 0.08,
      momentum: 0.65,
      steps: 20,
    });
    for (let t = 0; t <= 20; t++) {
      const expectedV = rotateVec(base.vanilla.points[t].w, theta);
      const expectedM = rotateVec(base.momentumTrace.points[t].w, theta);
      near(rot.vanilla.points[t].w[0], expectedV[0], 1e-10);
      near(rot.vanilla.points[t].w[1], expectedV[1], 1e-10);
      near(rot.vanilla.points[t].loss, base.vanilla.points[t].loss, 1e-10);
      near(rot.momentumTrace.points[t].w[0], expectedM[0], 1e-10);
      near(rot.momentumTrace.points[t].w[1], expectedM[1], 1e-10);
      near(rot.momentumTrace.points[t].loss, base.momentumTrace.points[t].loss, 1e-10);
    }
  }
});

test("Flat semi-definite valley (λ₂ = 0) and zero Hessian stay finite and preserve nullspace", () => {
  assert.equal(conditionNumber(20, 0), Infinity);
  assert.equal(optimalContractionFactor(20, 0), 1);
  near(maxStableLr(20), 0.1);
  near(optimalConstantLr(20, 0), 0.1);

  const theta = 30;
  const [c, s] = rotationCosSin(theta);
  const w0 = [-2.0, 1.5];
  const valleyCoord0 = -s * w0[0] + c * w0[1];
  const res = traceGradientDescent({
    lambda1: 20,
    lambda2: 0,
    angleDeg: theta,
    w0,
    lr: 0.05,
    momentum: 0.6,
    steps: 18,
  });
  assert.equal(res.diverged, false);
  assert.equal(res.vanilla.diverged, false);
  near(res.vanilla.points[1].loss, 0, 1e-24);
  for (const trace of [res.vanilla, res.momentumTrace]) {
    for (const pt of trace.points) {
      assert.ok(Number.isFinite(pt.w[0]) && Number.isFinite(pt.w[1]));
      assert.ok(Number.isFinite(pt.loss));
      const vCoord = -s * pt.w[0] + c * pt.w[1];
      near(vCoord, valleyCoord0, 1e-12);
    }
  }

  // Completely flat zero Hessian
  const zeroH = hessianMatrix(0, 0, 45);
  assert.equal(lossValue(zeroH, [3, -2]), 0);
  assert.deepEqual(lossGrad(zeroH, [3, -2]), [0, 0]);
  assert.equal(conditionNumber(0, 0), Infinity);
  assert.equal(maxStableLr(0), Infinity);
  const zeroRes = traceGradientDescent({
    lambda1: 0,
    lambda2: 0,
    angleDeg: 45,
    w0: [2, -1],
    lr: 0.1,
    momentum: 0.8,
    steps: 10,
  });
  assert.equal(zeroRes.diverged, false);
  assert.equal(zeroRes.vanilla.finalLoss, 0);
  assert.deepEqual(zeroRes.vanilla.points[10].w, [2, -1]);

  // Invalid inputs fail loudly
  assert.throws(() => conditionNumber(-1, 2), RangeError);
  assert.throws(() => hessianMatrix(4, 2, NaN), RangeError);
  assert.throws(() => traceGradientDescent({
    lambda1: 4,
    lambda2: 2,
    angleDeg: 0,
    w0: [Infinity, 0],
    lr: 0.1,
    momentum: 0.5,
    steps: 5,
  }), RangeError);
});

test("Offline SSR renders all 3 lab presets and drill with zero katex-error/NaN/Infinity", () => {
  const LabPage = load("@/app/lab/gradient-descent-conditioning/page").default;
  const DrillPage = load("@/app/drill/optimization-conditioning-arena/page").default;

  for (const preset of ["narrow-canyon", "divergence-edge", "isotropic-bowl"]) {
    setParams(new URLSearchParams(`preset=${preset}`));
    const html = renderToStaticMarkup(createElement(LabPage));
    assert.doesNotMatch(html, /katex-error|NaN|Infinity/);
    assert.match(html, /touch-action:none|touch-none/);
    const inputs = html.match(/<input\b[^>]+>/g) ?? [];
    assert.ok(inputs.length >= 4, `Expected lab controls on preset ${preset}`);
    for (const el of inputs) {
      assert.match(el, /aria-label=/);
    }
    if (preset === "divergence-edge") {
      assert.match(html, /Divergence Alert/);
    }
    if (preset === "isotropic-bowl") {
      assert.match(html, /Exact 1-Step Convergence/);
    }
  }

  // Flat valley via query override renders cleanly without literal "Infinity"
  setParams(new URLSearchParams("preset=narrow-canyon&l2=0&lr=0.05"));
  const valleyHtml = renderToStaticMarkup(createElement(LabPage));
  assert.doesNotMatch(valleyHtml, /katex-error|NaN|Infinity/);
  assert.match(valleyHtml, /Semi-definite flat valley/);

  // Drill route
  setParams(new URLSearchParams("seed=br3check"));
  const drillHtml = renderToStaticMarkup(createElement(DrillPage));
  assert.doesNotMatch(drillHtml, /katex-error|NaN|Infinity/);
  assert.match(drillHtml, /Question 1 \/ 5/);
  assert.match(drillHtml, /\/lab\/gradient-descent-conditioning/);
});
