/**
 * Pure exact 2D regularized least-squares engine (no React).
 *
 * Solves:
 *   Ridge (L2): min_beta 0.5 * (beta - ols)^T Q (beta - ols) + 0.5 * lambda * ||beta||_2^2
 *   Lasso (L1): min_beta 0.5 * (beta - ols)^T Q (beta - ols) + lambda * ||beta||_1
 *
 * where Q = [[q11, q12], [q12, q22]] is symmetric positive semidefinite (PSD) and lambda >= 0.
 *
 * Domain & degeneracy guarantees:
 * - Rejects nonfinite inputs, negative lambda, and strictly indefinite Q.
 * - Handles rank-1 collinear PSD matrices (det(Q) = 0) and Q = 0 without NaN or cancellation.
 * - Solves Lasso analytically over all 4 active/zero regimes and verifies KKT optimality
 *   so there is zero coordinate-descent drift.
 * - Reuses scale-aware matrixTol and cyclic jacobiSymmetric from src/lib/numeric.ts.
 */

import { jacobiSymmetric, matrixTol } from "@/lib/numeric";

export type Vec2 = [number, number];

export type LassoRegime = "zero" | "x-only" | "y-only" | "both";

export interface KKTCheck {
  ok: boolean;
  maxViolation: number;
  gradient: Vec2;
  subgradientBounds: [boolean, boolean];
  residuals: Vec2;
}

export interface RegularizationPathPoint {
  lambda: number;
  ridge: Vec2;
  lasso: Vec2;
  ridgeL2: number;
  lassoL1: number;
}

export interface RegularizationPath {
  lambdaMax: number;
  maxLambda: number;
  points: RegularizationPathPoint[];
  kinks: number[];
}

export type ContourGeometry =
  | { kind: "empty" }
  | { kind: "ellipse"; points: Vec2[] }
  | { kind: "parallel-lines"; lines: [[Vec2, Vec2], [Vec2, Vec2]] };

export type RegularizationPresetId =
  | "diamond-corner"
  | "collinear-split"
  | "orthonormal-soft";

export interface RegularizationPreset {
  id: RegularizationPresetId;
  label: string;
  shortLabel: string;
  description: string;
  ols: Vec2;
  q11: number;
  q12: number;
  q22: number;
  lambda: number;
}

export const REGULARIZATION_PRESETS: Record<
  RegularizationPresetId,
  RegularizationPreset
> = {
  "diamond-corner": {
    id: "diamond-corner",
    label: "Diamond Corner Lock",
    shortLabel: "Corner Lock",
    description:
      "Correlated PD curvature where the RSS ellipse strikes the sharp L₁ vertex (β₂ = 0) while Ridge stays strictly nonzero.",
    ols: [2.4, 0.9],
    q11: 1.6,
    q12: 0.7,
    q22: 1.2,
    lambda: 2.0,
  },
  "collinear-split": {
    id: "collinear-split",
    label: "Collinear Feature Split",
    shortLabel: "Collinear Split",
    description:
      "Strongly correlated features (r = 0.95) producing a narrow diagonal canyon: Ridge splits weight nearly equally while Lasso drops one feature.",
    ols: [2.2, 0.2],
    q11: 1.5,
    q12: 1.425,
    q22: 1.5,
    lambda: 0.8,
  },
  "orthonormal-soft": {
    id: "orthonormal-soft",
    label: "Orthonormal Soft-Threshold",
    shortLabel: "Orthonormal (Q = I)",
    description:
      "Uncorrelated unit-norm design (Q = I): circular contours verify exact soft-thresholding S_λ(β_OLS) vs. Ridge scaling β_OLS / (1 + λ).",
    ols: [2.2, 1.1],
    q11: 1.0,
    q12: 0.0,
    q22: 1.0,
    lambda: 1.25,
  },
};

export const REGULARIZATION_PRESET_ORDER: RegularizationPresetId[] = [
  "diamond-corner",
  "collinear-split",
  "orthonormal-soft",
];

function cleanZero(x: number): number {
  return x === 0 || Object.is(x, -0) ? 0 : x;
}

function assertFinite(x: number, label: string): void {
  if (typeof x !== "number" || !Number.isFinite(x)) {
    throw new RangeError(`Expected finite number for ${label}.`);
  }
}

function assertVec2(v: readonly [number, number], label = "vector"): void {
  if (!Array.isArray(v) || v.length !== 2) {
    throw new RangeError(`Expected 2D ${label}.`);
  }
  assertFinite(v[0], `${label}[0]`);
  assertFinite(v[1], `${label}[1]`);
}

function assertLambda(lambda: number): void {
  assertFinite(lambda, "lambda");
  if (lambda < 0) {
    throw new RangeError("Regularization penalty lambda must be nonnegative.");
  }
}

interface AnalyzedQ {
  scale: number;
  q11s: number;
  q12s: number;
  q22s: number;
  detQs: number;
  isZero: boolean;
  isSingular: boolean;
  trace: number;
  traces: number;
}

/** Validates symmetry-implicit PSD Q and returns scale-normalized invariants. */
function analyzeQ(q11: number, q12: number, q22: number): AnalyzedQ {
  assertFinite(q11, "q11");
  assertFinite(q12, "q12");
  assertFinite(q22, "q22");

  const scale = Math.max(Math.abs(q11), Math.abs(q22), Math.abs(q12));
  if (scale === 0) {
    return {
      scale: 0,
      q11s: 0,
      q12s: 0,
      q22s: 0,
      detQs: 0,
      isZero: true,
      isSingular: true,
      trace: 0,
      traces: 0,
    };
  }

  const q11s = q11 / scale;
  const q12s = q12 / scale;
  const q22s = q22 / scale;
  const diagTol = matrixTol(2, 2, 1);
  if (q11s < -diagTol || q22s < -diagTol) {
    throw new RangeError("Quadratic curvature matrix Q must be positive semidefinite.");
  }
  const safeQ11s = q11s < 0 ? 0 : q11s;
  const safeQ22s = q22s < 0 ? 0 : q22s;
  const rawDet = safeQ11s * safeQ22s - q12s * q12s;
  const detTol = Math.max(Number.EPSILON * 64, diagTol);
  if (rawDet < -detTol) {
    throw new RangeError("Quadratic curvature matrix Q must be positive semidefinite.");
  }

  const isSingular = rawDet <= detTol;
  const detQs = isSingular ? 0 : rawDet;
  return {
    scale,
    q11s: safeQ11s,
    q12s,
    q22s: safeQ22s,
    detQs,
    isZero: false,
    isSingular,
    trace: q11 + q22,
    traces: safeQ11s + safeQ22s,
  };
}

/** Exact soft-thresholding operator S_lambda(z) = sign(z) * max(|z| - lambda, 0). */
export function softThreshold(z: number, lambda: number): number {
  assertFinite(z, "z");
  assertLambda(lambda);
  if (lambda === 0) return cleanZero(z);
  const mag = Math.abs(z);
  if (mag <= lambda) return 0;
  return cleanZero(z > 0 ? mag - lambda : -(mag - lambda));
}

/** L1 norm (diamond radius) ||beta||_1 = |beta1| + |beta2|. */
export function l1Radius(b: readonly [number, number]): number {
  assertVec2(b, "beta");
  return cleanZero(Math.abs(b[0]) + Math.abs(b[1]));
}

/** L2 norm (disk radius) ||beta||_2 = sqrt(beta1^2 + beta2^2), overflow-safe. */
export function l2Radius(b: readonly [number, number]): number {
  assertVec2(b, "beta");
  return cleanZero(Math.hypot(b[0], b[1]));
}

/** Unpenalized quadratic loss 0.5 * (beta - ols)^T Q (beta - ols). */
export function quadraticLoss(
  ols: readonly [number, number],
  q11: number,
  q12: number,
  q22: number,
  beta: readonly [number, number]
): number {
  assertVec2(ols, "ols");
  assertVec2(beta, "beta");
  analyzeQ(q11, q12, q22);
  const d1 = beta[0] - ols[0];
  const d2 = beta[1] - ols[1];
  const val = 0.5 * (q11 * d1 * d1 + 2 * q12 * d1 * d2 + q22 * d2 * d2);
  return val < 0 ? 0 : cleanZero(val);
}

/** Gradient g(beta) = Q * (beta - ols). */
export function quadraticGradient(
  ols: readonly [number, number],
  q11: number,
  q12: number,
  q22: number,
  beta: readonly [number, number]
): Vec2 {
  assertVec2(ols, "ols");
  assertVec2(beta, "beta");
  analyzeQ(q11, q12, q22);
  const d1 = beta[0] - ols[0];
  const d2 = beta[1] - ols[1];
  return [cleanZero(q11 * d1 + q12 * d2), cleanZero(q12 * d1 + q22 * d2)];
}

/** Ridge objective: 0.5*(beta - ols)^T Q (beta - ols) + 0.5*lambda*||beta||_2^2. */
export function ridgeObjective(
  ols: readonly [number, number],
  q11: number,
  q12: number,
  q22: number,
  lambda: number,
  beta: readonly [number, number]
): number {
  assertLambda(lambda);
  const loss = quadraticLoss(ols, q11, q12, q22, beta);
  return cleanZero(loss + 0.5 * lambda * (beta[0] * beta[0] + beta[1] * beta[1]));
}

/** Lasso objective: 0.5*(beta - ols)^T Q (beta - ols) + lambda*||beta||_1. */
export function lassoObjective(
  ols: readonly [number, number],
  q11: number,
  q12: number,
  q22: number,
  lambda: number,
  beta: readonly [number, number]
): number {
  assertLambda(lambda);
  const loss = quadraticLoss(ols, q11, q12, q22, beta);
  return cleanZero(loss + lambda * (Math.abs(beta[0]) + Math.abs(beta[1])));
}

/**
 * Exact Lasso all-zero threshold lambda_max = max(|g_1(0)|, |g_2(0)|) where g(0) = -Q * ols.
 * For every lambda >= lambda_max, beta_Lasso = (0, 0) is KKT optimal.
 */
export function lassoZeroThreshold(
  ols: readonly [number, number],
  q11: number,
  q12: number,
  q22: number
): number {
  assertVec2(ols, "ols");
  const info = analyzeQ(q11, q12, q22);
  if (info.isZero) return 0;
  const c1 = q11 * ols[0] + q12 * ols[1];
  const c2 = q12 * ols[0] + q22 * ols[1];
  return cleanZero(Math.max(Math.abs(c1), Math.abs(c2)));
}

/**
 * Exact 2x2 Ridge solver for (Q + lambda I) beta = Q ols.
 * Uses a cancellation-free determinant formula so singular collinear Q remains exact
 * even at very small lambda > 0. Returns the continuous minimum-norm limit when
 * lambda === 0 and Q is singular PSD.
 */
export function solveRidge2D(
  ols: readonly [number, number],
  q11: number,
  q12: number,
  q22: number,
  lambda: number
): Vec2 {
  assertVec2(ols, "ols");
  assertLambda(lambda);
  const info = analyzeQ(q11, q12, q22);

  if (info.isZero) return [0, 0];

  const c1 = q11 * ols[0] + q12 * ols[1];
  const c2 = q12 * ols[0] + q22 * ols[1];

  if (lambda === 0) {
    if (!info.isSingular) {
      return [cleanZero(ols[0]), cleanZero(ols[1])];
    }
    // Rank-1 PSD: minimum-norm solution of Q beta = c is c / tr(Q).
    return [cleanZero(c1 / info.trace), cleanZero(c2 / info.trace)];
  }

  // Jointly rescale (Q, lambda) to avoid overflow/underflow.
  const s = Math.max(info.scale, lambda);
  const q11n = info.q11s * (info.scale / s);
  const q12n = info.q12s * (info.scale / s);
  const q22n = info.q22s * (info.scale / s);
  const lamN = lambda / s;
  const detQn = info.detQs * (info.scale / s) * (info.scale / s);
  const traceQn = q11n + q22n;
  const c1n = q11n * ols[0] + q12n * ols[1];
  const c2n = q12n * ols[0] + q22n * ols[1];

  // Cancellation-free closed form from (q22+λ)c1 - q12*c2 = det(Q)*ols1 + λ*c1.
  const denom = detQn + lamN * traceQn + lamN * lamN;
  const b1 = (detQn * ols[0] + lamN * c1n) / denom;
  const b2 = (detQn * ols[1] + lamN * c2n) / denom;
  return [cleanZero(b1), cleanZero(b2)];
}

/**
 * Verifies exact first-order KKT subgradient optimality for 2D Lasso:
 *   beta_i > 0  => g_i + lambda = 0
 *   beta_i < 0  => g_i - lambda = 0
 *   beta_i = 0  => |g_i| <= lambda
 * where g(beta) = Q * (beta - ols).
 */
export function verifyLassoKKT(
  ols: readonly [number, number],
  q11: number,
  q12: number,
  q22: number,
  lambda: number,
  beta: readonly [number, number],
  tol?: number
): KKTCheck {
  assertVec2(ols, "ols");
  assertVec2(beta, "beta");
  assertLambda(lambda);
  const info = analyzeQ(q11, q12, q22);

  const g1 = (q11 * beta[0] + q12 * beta[1]) - (q11 * ols[0] + q12 * ols[1]);
  const g2 = (q12 * beta[0] + q22 * beta[1]) - (q12 * ols[0] + q22 * ols[1]);

  const coordResidual = (bi: number, gi: number): number => {
    if (bi > 0) return Math.abs(gi + lambda);
    if (bi < 0) return Math.abs(gi - lambda);
    return Math.max(0, Math.abs(gi) - lambda);
  };

  const r1 = coordResidual(beta[0], g1);
  const r2 = coordResidual(beta[1], g2);
  const maxViolation = cleanZero(Math.max(r1, r2));

  const magScale = Math.max(
    info.scale * Math.max(Math.abs(ols[0]), Math.abs(ols[1]), Math.abs(beta[0]), Math.abs(beta[1])),
    lambda,
    1
  );
  const effectiveTol =
    tol !== undefined ? tol : Math.max(1e-9, matrixTol(2, 2, magScale) * 8);
  assertFinite(effectiveTol, "tol");
  if (effectiveTol < 0) throw new RangeError("Tolerance must be nonnegative.");

  const b1Ok = r1 <= effectiveTol;
  const b2Ok = r2 <= effectiveTol;
  return {
    ok: b1Ok && b2Ok,
    maxViolation,
    gradient: [cleanZero(g1), cleanZero(g2)],
    subgradientBounds: [b1Ok, b2Ok],
    residuals: [cleanZero(r1), cleanZero(r2)],
  };
}

/**
 * Exact analytical 2D Lasso solver (zero coordinate-descent drift).
 * Enumerates all 4 active/zero regimes:
 *   1. (0, 0)
 *   2. (+, 0) / (-, 0)
 *   3. (0, +) / (0, -)
 *   4. (+, +) / (+, -) / (-, +) / (-, -)   (when Q is strictly PD)
 * and selects the exact KKT-optimal candidate (breaking collinear ties toward sparsity).
 */
export function solveLasso2D(
  ols: readonly [number, number],
  q11: number,
  q12: number,
  q22: number,
  lambda: number
): Vec2 {
  assertVec2(ols, "ols");
  assertLambda(lambda);
  const info = analyzeQ(q11, q12, q22);

  if (info.isZero) return [0, 0];

  // Work in Q-normalized scale so extreme Q values cannot overflow det(Q).
  const { q11s, q12s, q22s, detQs, scale } = info;
  const lamS = lambda / scale;
  const c1s = q11s * ols[0] + q12s * ols[1];
  const c2s = q12s * ols[0] + q22s * ols[1];

  if (lambda === 0) {
    if (!info.isSingular) {
      return [cleanZero(ols[0]), cleanZero(ols[1])];
    }
    return [cleanZero(c1s / info.traces), cleanZero(c2s / info.traces)];
  }

  const lambdaMaxS = Math.max(Math.abs(c1s), Math.abs(c2s));
  if (lamS >= lambdaMaxS) {
    return [0, 0];
  }

  interface Candidate {
    beta: Vec2;
    violation: number;
    objective: number;
    zeros: number;
  }

  const candidates: Candidate[] = [];
  const consider = (rawB1: number, rawB2: number) => {
    if (!Number.isFinite(rawB1) || !Number.isFinite(rawB2)) return;
    const b1 = cleanZero(rawB1);
    const b2 = cleanZero(rawB2);
    const g1 = q11s * b1 + q12s * b2 - c1s;
    const g2 = q12s * b1 + q22s * b2 - c2s;
    const r1 = b1 > 0 ? Math.abs(g1 + lamS) : b1 < 0 ? Math.abs(g1 - lamS) : Math.max(0, Math.abs(g1) - lamS);
    const r2 = b2 > 0 ? Math.abs(g2 + lamS) : b2 < 0 ? Math.abs(g2 - lamS) : Math.max(0, Math.abs(g2) - lamS);
    const violation = Math.max(r1, r2);
    const d1 = b1 - ols[0];
    const d2 = b2 - ols[1];
    const loss = Math.max(0, 0.5 * (q11s * d1 * d1 + 2 * q12s * d1 * d2 + q22s * d2 * d2));
    const objective = loss + lamS * (Math.abs(b1) + Math.abs(b2));
    const zeros = (b1 === 0 ? 1 : 0) + (b2 === 0 ? 1 : 0);
    candidates.push({ beta: [b1, b2], violation, objective, zeros });
  };

  // Regime 1: (0, 0)
  consider(0, 0);

  // Regime 2: (+, 0) and (-, 0)
  if (q11s > 0) {
    const b1 = softThreshold(c1s, lamS) / q11s;
    if (b1 !== 0) consider(b1, 0);
  }

  // Regime 3: (0, +) and (0, -)
  if (q22s > 0) {
    const b2 = softThreshold(c2s, lamS) / q22s;
    if (b2 !== 0) consider(0, b2);
  }

  // Regime 4: (+, +), (+, -), (-, +), (-, -) for strictly PD Q
  if (!info.isSingular && detQs > 0) {
    for (const s1 of [1, -1] as const) {
      for (const s2 of [1, -1] as const) {
        const rhs1 = c1s - s1 * lamS;
        const rhs2 = c2s - s2 * lamS;
        const b1 = (q22s * rhs1 - q12s * rhs2) / detQs;
        const b2 = (q11s * rhs2 - q12s * rhs1) / detQs;
        if (s1 * b1 > 0 && s2 * b2 > 0) {
          consider(b1, b2);
        }
      }
    }
  }

  const gradScale = Math.max(
    Math.abs(c1s),
    Math.abs(c2s),
    lamS,
    1e-30
  );
  const kktTol = Math.max(matrixTol(2, 2, gradScale) * 16, Number.EPSILON * 64 * gradScale);
  const valid = candidates.filter((c) => c.violation <= kktTol);

  if (valid.length > 0) {
    const minObj = Math.min(...valid.map((c) => c.objective));
    const objTol = Math.max(1e-12 * Math.max(1, Math.abs(minObj)), Number.EPSILON * 64 * Math.max(1, Math.abs(minObj)));
    const nearBest = valid.filter((c) => c.objective <= minObj + objTol);
    nearBest.sort((a, b) => {
      if (b.zeros !== a.zeros) return b.zeros - a.zeros;
      if (a.violation !== b.violation) return a.violation - b.violation;
      return a.objective - b.objective;
    });
    return nearBest[0].beta;
  }

  // Fallback: minimum KKT violation (should never trigger for valid PSD inputs).
  candidates.sort((a, b) => a.violation - b.violation || a.objective - b.objective);
  return candidates[0].beta;
}

/** Classifies which coordinates of beta are strictly zero. */
export function computeLassoRegime(beta: readonly [number, number]): LassoRegime {
  assertVec2(beta, "beta");
  const z1 = beta[0] === 0;
  const z2 = beta[1] === 0;
  if (z1 && z2) return "zero";
  if (z2) return "x-only";
  if (z1) return "y-only";
  return "both";
}

/**
 * True when Lasso locks at least one coordinate to exact zero while Ridge keeps
 * both coordinates strictly nonzero (beyond numerical cancellation noise).
 */
export function isSparseCornerLock(
  ridge: readonly [number, number],
  lasso: readonly [number, number]
): boolean {
  assertVec2(ridge, "ridge");
  assertVec2(lasso, "lasso");
  const lassoHasZero = lasso[0] === 0 || lasso[1] === 0;
  const ridgeScale = Math.max(Math.abs(ridge[0]), Math.abs(ridge[1]), 1);
  const tol = ridgeScale * 1e-10;
  const ridgeBothNonzero = Math.abs(ridge[0]) > tol && Math.abs(ridge[1]) > tol;
  return lassoHasZero && ridgeBothNonzero;
}

/** Analytical Lasso piecewise-linear transition thresholds in (0, lambda_max). */
export function lassoKinkLambdas(
  ols: readonly [number, number],
  q11: number,
  q12: number,
  q22: number
): number[] {
  assertVec2(ols, "ols");
  const info = analyzeQ(q11, q12, q22);
  if (info.isZero) return [];
  const lambdaMax = lassoZeroThreshold(ols, q11, q12, q22);
  if (lambdaMax === 0) return [];

  const c1 = q11 * ols[0] + q12 * ols[1];
  const c2 = q12 * ols[0] + q22 * ols[1];
  const raw: number[] = [];
  const pushIfInside = (lam: number) => {
    if (Number.isFinite(lam) && lam > 1e-12 * lambdaMax && lam < lambdaMax * (1 - 1e-12)) {
      raw.push(lam);
    }
  };

  // Active-set transitions from 1-sparse boundaries: q12*(c1 - s1*lam)/q11 - c2 = +-lam
  if (q11 > 0) {
    for (const s1 of [1, -1] as const) {
      const rhs = (q12 / q11) * c1 - c2;
      for (const s2 of [1, -1] as const) {
        const coeff = s2 + (q12 / q11) * s1;
        if (Math.abs(coeff) > 1e-14) pushIfInside(rhs / coeff);
      }
    }
  }
  if (q22 > 0) {
    for (const s2 of [1, -1] as const) {
      const rhs = (q12 / q22) * c2 - c1;
      for (const s1 of [1, -1] as const) {
        const coeff = s1 + (q12 / q22) * s2;
        if (Math.abs(coeff) > 1e-14) pushIfInside(rhs / coeff);
      }
    }
  }

  raw.sort((a, b) => a - b);
  const deduped: number[] = [];
  for (const lam of raw) {
    if (deduped.length === 0 || Math.abs(lam - deduped[deduped.length - 1]) > 1e-9 * lambdaMax) {
      // Confirm this candidate actually marks a sparsity boundary on the real solution.
      const eps = Math.min(1e-6 * lambdaMax, lam * 0.25, (lambdaMax - lam) * 0.25);
      const rLo = computeLassoRegime(solveLasso2D(ols, q11, q12, q22, lam - eps));
      const rHi = computeLassoRegime(solveLasso2D(ols, q11, q12, q22, lam + eps));
      if (rLo !== rHi) deduped.push(lam);
    }
  }
  return deduped;
}

/**
 * Computes exact Ridge and Lasso regularization paths across lambda in [0, lambda_max * 1.15].
 * Exact Lasso piecewise-linear kink points and lambda_max are merged into the sorted grid
 * so plotted elbows land accurately at zero-locking transitions.
 */
export function computeRegularizationPath(
  ols: readonly [number, number],
  q11: number,
  q12: number,
  q22: number,
  steps = 80
): RegularizationPath {
  assertVec2(ols, "ols");
  analyzeQ(q11, q12, q22);
  if (!Number.isInteger(steps) || steps < 2 || steps > 1000) {
    throw new RangeError("Path steps must be an integer between 2 and 1000.");
  }

  const lambdaMax = lassoZeroThreshold(ols, q11, q12, q22);
  const maxLambda = lambdaMax > 0 ? lambdaMax * 1.15 : 1;
  const kinks = lassoKinkLambdas(ols, q11, q12, q22);

  const lambdas: number[] = [];
  for (let i = 0; i < steps; i++) {
    lambdas.push((i / (steps - 1)) * maxLambda);
  }
  if (lambdaMax > 0) lambdas.push(lambdaMax);
  for (const k of kinks) lambdas.push(k);

  lambdas.sort((a, b) => a - b);
  const merged: number[] = [];
  const dedupeTol = 1e-12 * maxLambda;
  for (const lam of lambdas) {
    if (merged.length === 0 || lam - merged[merged.length - 1] > dedupeTol) {
      merged.push(cleanZero(lam));
    }
  }

  const points: RegularizationPathPoint[] = merged.map((lambda) => {
    const ridge = solveRidge2D(ols, q11, q12, q22, lambda);
    const lasso = solveLasso2D(ols, q11, q12, q22, lambda);
    return {
      lambda,
      ridge,
      lasso,
      ridgeL2: l2Radius(ridge),
      lassoL1: l1Radius(lasso),
    };
  });

  return {
    lambdaMax,
    maxLambda,
    points,
    kinks,
  };
}

/** Implied feature correlation r = q12 / sqrt(q11 * q22), or null if a feature has zero variance. */
export function correlationFromQ(q11: number, q12: number, q22: number): number | null {
  analyzeQ(q11, q12, q22);
  const denom = Math.sqrt(Math.max(0, q11 * q22));
  if (denom === 0) return null;
  return cleanZero(Math.max(-1, Math.min(1, q12 / denom)));
}

/** Spectral condition number lambda_1 / lambda_2 of Q (Infinity when singular). */
export function conditionNumber2D(q11: number, q12: number, q22: number): number {
  const info = analyzeQ(q11, q12, q22);
  if (info.isZero || info.isSingular) return Infinity;
  const eig = jacobiSymmetric([
    [q11, q12],
    [q12, q22],
  ]);
  const [e1, e2] = eig.eigenvalues;
  if (e2 <= matrixTol(2, 2, e1)) return Infinity;
  return e1 / e2;
}

/**
 * Generates exact RSS contour geometry for {beta : 0.5*(beta-ols)^T Q (beta-ols) = level}.
 * Uses jacobiSymmetric from src/lib/numeric.ts and degrades cleanly to parallel lines
 * for rank-1 collinear Q.
 */
export function rssContourGeometry(
  ols: readonly [number, number],
  q11: number,
  q12: number,
  q22: number,
  level: number,
  samples = 96,
  lineExtent = 12
): ContourGeometry {
  assertVec2(ols, "ols");
  assertFinite(level, "level");
  const info = analyzeQ(q11, q12, q22);
  if (level <= 0 || info.isZero) return { kind: "empty" };

  const eig = jacobiSymmetric([
    [q11, q12],
    [q12, q22],
  ]);
  const [e1, e2] = eig.eigenvalues;
  const v1: Vec2 = [eig.Q[0][0], eig.Q[1][0]];
  const v2: Vec2 = [eig.Q[0][1], eig.Q[1][1]];
  const tol = matrixTol(2, 2, Math.max(e1, 1e-30));

  if (e1 <= tol) return { kind: "empty" };

  if (info.isSingular || e2 <= tol) {
    const offset = Math.sqrt((2 * level) / e1);
    const makeLine = (sign: 1 | -1): [Vec2, Vec2] => {
      const cx = ols[0] + sign * offset * v1[0];
      const cy = ols[1] + sign * offset * v1[1];
      return [
        [cx - lineExtent * v2[0], cy - lineExtent * v2[1]],
        [cx + lineExtent * v2[0], cy + lineExtent * v2[1]],
      ];
    };
    return { kind: "parallel-lines", lines: [makeLine(1), makeLine(-1)] };
  }

  const a1 = Math.sqrt((2 * level) / e1);
  const a2 = Math.sqrt((2 * level) / e2);
  const pts: Vec2[] = [];
  for (let i = 0; i < samples; i++) {
    const theta = (2 * Math.PI * i) / samples;
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    pts.push([
      ols[0] + a1 * c * v1[0] + a2 * s * v2[0],
      ols[1] + a1 * c * v1[1] + a2 * s * v2[1],
    ]);
  }
  return { kind: "ellipse", points: pts };
}
