// Pure mathematical engine for BR-5: Bias–Variance Tradeoff, QR Polynomials & CV Data Leakage.
// Zero React dependencies. Uses Householder QR and scale-aware tolerances from @/lib/numeric.
// NEVER forms X^T X normal equations.

import {
  frobeniusNorm,
  householderQR,
  matVec,
  matrixTol,
  transposeNum,
  type NumMatrix,
} from "@/lib/numeric";
import { createRng } from "@/lib/prng";

export type BiasVariancePresetId = "overfit-wiggly" | "sweet-spot" | "cv-leakage-trap";

export interface BiasVariancePreset {
  id: BiasVariancePresetId;
  shortLabel: string;
  title: string;
  mode: "poly" | "cv";
  description: string;
  degree: number;
  sampleN: number;
  noiseSd: number;
  trials: number;
  ridgeLambda: number;
  nSamples: number;
  nNoiseFeatures: number;
  topK: number;
  folds: number;
}

export const BIAS_VARIANCE_PRESET_ORDER: readonly BiasVariancePresetId[] = [
  "overfit-wiggly",
  "sweet-spot",
  "cv-leakage-trap",
];

export const BIAS_VARIANCE_PRESETS: Record<BiasVariancePresetId, BiasVariancePreset> = {
  "overfit-wiggly": {
    id: "overfit-wiggly",
    shortLabel: "Overfit Wiggly (d=9)",
    title: "High-Variance Polynomial Overfitting",
    mode: "poly",
    description:
      "Degree 9 on n = 12 noisy points bends wildly to chase noise, driving variance far above the σ² floor while training MSE approaches zero.",
    degree: 9,
    sampleN: 12,
    noiseSd: 0.35,
    trials: 40,
    ridgeLambda: 0,
    nSamples: 40,
    nNoiseFeatures: 60,
    topK: 8,
    folds: 5,
  },
  "sweet-spot": {
    id: "sweet-spot",
    shortLabel: "Sweet Spot (d=3)",
    title: "Balanced Complexity Near Irreducible Floor",
    mode: "poly",
    description:
      "Degree 3 with n = 24 samples captures the nonlinear signal cleanly with low variance, hugging the irreducible σ² noise floor.",
    degree: 3,
    sampleN: 24,
    noiseSd: 0.35,
    trials: 40,
    ridgeLambda: 0,
    nSamples: 40,
    nNoiseFeatures: 60,
    topK: 8,
    folds: 5,
  },
  "cv-leakage-trap": {
    id: "cv-leakage-trap",
    shortLabel: "CV Leakage Trap",
    title: "Pre-Split Feature Screening on Pure Noise",
    mode: "cv",
    description:
      "With Y ⊥ X (zero true signal), screening top-K features before splitting invents a large fake R², whereas screening inside each train fold exposes honest null performance.",
    degree: 9,
    sampleN: 12,
    noiseSd: 0.35,
    trials: 40,
    ridgeLambda: 0,
    nSamples: 40,
    nNoiseFeatures: 60,
    topK: 8,
    folds: 5,
  },
};

export interface PolynomialQRModel {
  degree: number;
  coeffs: number[];
  meanX: number;
  halfRange: number;
  ridgeLambda: number;
  effectiveRank: number;
  stabilized: boolean;
  orthogonalityError: number;
}

export interface SimulationOptions {
  degree: number;
  sampleN: number;
  noiseSd: number;
  trials?: number;
  ridgeLambda?: number;
  evalCount?: number;
  maxDegree?: number;
}

export interface DegreeMsePoint {
  degree: number;
  biasSq: number;
  variance: number;
  noiseVar: number;
  expectedTestMse: number;
  meanTrainMse: number;
}

export interface BiasVarianceResult {
  degree: number;
  sampleN: number;
  noiseSd: number;
  ridgeLambda: number;
  trials: number;
  biasSq: number;
  variance: number;
  noiseVar: number;
  expectedTestMse: number;
  identityResidual: number;
  meanTrainMse: number;
  evalXs: number[];
  trueYs: number[];
  meanPredYs: number[];
  curves: number[][];
  sampleXs: number[];
  sampleYs: number[];
  mseByDegree: DegreeMsePoint[];
}

export interface CVLeakageOptions {
  nSamples?: number;
  nNoiseFeatures?: number;
  topK?: number;
  folds?: number;
}

export interface CVLeakageResult {
  nSamples: number;
  nNoiseFeatures: number;
  topK: number;
  folds: number;
  leakyR2: number;
  cleanR2: number;
  leakyMse: number;
  cleanMse: number;
  nullMse: number;
  leakageGap: number;
  foldLeakyR2s: number[];
  foldCleanR2s: number[];
  foldLeakyMses: number[];
  foldCleanMses: number[];
  topFeatureIndices: number[];
  sortedAbsCorrs: number[];
  ys: number[];
  leakyPreds: number[];
  cleanPreds: number[];
}

const MAX_QR_DIM = 64;

function assertFiniteArray(arr: readonly number[], label: string): void {
  if (!Array.isArray(arr) || arr.length < 1) {
    throw new RangeError(`Expected non-empty ${label} array.`);
  }
  for (let i = 0; i < arr.length; i++) {
    if (typeof arr[i] !== "number" || !Number.isFinite(arr[i])) {
      throw new RangeError(`Nonfinite value at ${label}[${i}].`);
    }
  }
}

/**
 * Smooth bounded nonlinear ground truth on [-1, 1]:
 *   f(x) = sin(pi * x) + 0.35 * x
 */
export function trueSignal(x: number): number {
  if (!Number.isFinite(x)) {
    throw new RangeError("Expected finite input x for trueSignal.");
  }
  return Math.sin(Math.PI * x) + 0.35 * x;
}

/**
 * Normalize xs into [-1, 1] via u = (x - meanX) / halfRange where meanX is the domain midpoint.
 * If all xs coincide (span === 0), sets halfRange = 1 so every node maps cleanly to u = 0.
 */
function normalizeNodes(xs: readonly number[]): { meanX: number; halfRange: number; us: number[] } {
  let minX = xs[0];
  let maxX = xs[0];
  for (let i = 1; i < xs.length; i++) {
    if (xs[i] < minX) minX = xs[i];
    if (xs[i] > maxX) maxX = xs[i];
  }
  const meanX = 0.5 * (minX + maxX);
  const rawHalf = 0.5 * (maxX - minX);
  const halfRange = rawHalf > 0 ? rawHalf : 1;
  const us = xs.map((x) => (rawHalf > 0 ? (x - meanX) / halfRange : 0));
  return { meanX, halfRange, us };
}

function buildVandermonde(us: readonly number[], degree: number): NumMatrix {
  const n = us.length;
  const p = degree + 1;
  const V: NumMatrix = Array.from({ length: n }, () => new Array<number>(p).fill(0));
  for (let i = 0; i < n; i++) {
    V[i][0] = 1;
    const u = us[i];
    for (let j = 1; j < p; j++) {
      V[i][j] = V[i][j - 1] * u;
    }
  }
  return V;
}

/**
 * Rank-truncated back-substitution using scale-aware matrixTol.
 * Handles zero or numerically rank-deficient diagonals cleanly without NaN/Infinity.
 */
function rankTruncatedBackSubstitute(
  R1: NumMatrix,
  qty: readonly number[],
  p: number
): { coeffs: number[]; effectiveRank: number } {
  const rows = R1.length;
  const k = Math.min(rows, p);
  let maxDiag = 0;
  for (let i = 0; i < k; i++) {
    const d = Math.abs(R1[i][i]);
    if (d > maxDiag) maxDiag = d;
  }
  const tol = matrixTol(rows, p, maxDiag);
  const coeffs = new Array<number>(p).fill(0);
  let effectiveRank = 0;
  for (let i = k - 1; i >= 0; i--) {
    const diag = R1[i][i];
    if (!Number.isFinite(diag) || Math.abs(diag) <= tol) {
      coeffs[i] = 0;
      continue;
    }
    let rhs = qty[i];
    for (let j = i + 1; j < p; j++) {
      rhs -= R1[i][j] * coeffs[j];
    }
    const val = rhs / diag;
    coeffs[i] = Number.isFinite(val) ? val : 0;
    effectiveRank++;
  }
  return { coeffs, effectiveRank };
}

/**
 * Fit a polynomial regression model using Householder QR on a [-1, 1]-normalized Vandermonde basis.
 * NEVER forms normal equations (V^T V).
 *
 * - When ridgeLambda > 0 (and n + p <= 64), solves the augmented QR system:
 *     min_c || [V; sqrt(lambda) I] c - [y; 0] ||_2^2
 * - When degree + 1 > xs.length (underdetermined) or R is numerically rank-deficient,
 *   applies tiny ridge stabilization (when dimensions fit) or rank-truncated QR back-solve
 *   so outputs are ALWAYS finite.
 */
export function fitPolynomialQR(
  xs: readonly number[],
  ys: readonly number[],
  degree: number,
  ridgeLambda = 0
): PolynomialQRModel {
  assertFiniteArray(xs, "xs");
  assertFiniteArray(ys, "ys");
  if (xs.length !== ys.length) {
    throw new RangeError(`xs length (${xs.length}) must match ys length (${ys.length}).`);
  }
  if (!Number.isSafeInteger(degree) || degree < 0 || degree > MAX_QR_DIM - 1) {
    throw new RangeError(`Expected integer degree between 0 and ${MAX_QR_DIM - 1}.`);
  }
  if (typeof ridgeLambda !== "number" || !Number.isFinite(ridgeLambda) || ridgeLambda < 0) {
    throw new RangeError("Expected finite ridgeLambda >= 0.");
  }

  const n = xs.length;
  const p = degree + 1;
  if (n > MAX_QR_DIM) {
    throw new RangeError(`fitPolynomialQR supports up to ${MAX_QR_DIM} samples for Householder QR.`);
  }

  const { meanX, halfRange, us } = normalizeNodes(xs);

  // Exact zero-response shortcut preserves zero coefficients with no rounding noise.
  let maxAbsY = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.abs(ys[i]);
    if (a > maxAbsY) maxAbsY = a;
  }
  if (maxAbsY === 0) {
    return {
      degree,
      coeffs: new Array<number>(p).fill(0),
      meanX,
      halfRange,
      ridgeLambda,
      effectiveRank: 0,
      stabilized: false,
      orthogonalityError: 0,
    };
  }

  const V = buildVandermonde(us, degree);
  const vFrob = frobeniusNorm(V);
  const underdetermined = p > n;

  let effLambda = ridgeLambda;
  let stabilized = false;
  if (effLambda === 0 && underdetermined && n + p <= MAX_QR_DIM) {
    // Tiny scale-aware ridge stabilization keeps underdetermined interpolation finite and well-behaved.
    const sqrtEps = Math.max(vFrob, 1) * 1e-6;
    effLambda = sqrtEps * sqrtEps;
    stabilized = true;
  }

  if (effLambda > 0 && n + p <= MAX_QR_DIM) {
    const sqrtLam = Math.sqrt(effLambda);
    const augA: NumMatrix = V.map((row) => row.slice());
    const augY: number[] = ys.slice();
    for (let j = 0; j < p; j++) {
      const ridgeRow = new Array<number>(p).fill(0);
      ridgeRow[j] = sqrtLam;
      augA.push(ridgeRow);
      augY.push(0);
    }
    const { Q1, R1, orthogonalityError } = householderQR(augA);
    const qty = matVec(transposeNum(Q1), augY);
    const { coeffs, effectiveRank } = rankTruncatedBackSubstitute(R1, qty, p);
    return {
      degree,
      coeffs,
      meanX,
      halfRange,
      ridgeLambda,
      effectiveRank,
      stabilized,
      orthogonalityError,
    };
  }

  // Direct Householder QR on V (also handles large n + p > 64 or rank-deficient / constant x).
  const { Q1, R1, orthogonalityError } = householderQR(V);
  const qty = matVec(transposeNum(Q1), ys);
  const { coeffs, effectiveRank } = rankTruncatedBackSubstitute(R1, qty, p);

  return {
    degree,
    coeffs,
    meanX,
    halfRange,
    ridgeLambda,
    effectiveRank,
    stabilized: stabilized || effectiveRank < Math.min(n, p) || underdetermined,
    orthogonalityError,
  };
}

/**
 * Evaluate a fitted QR polynomial model at input x using Horner's method in normalized coordinates.
 */
export function evaluatePolynomial(model: PolynomialQRModel, x: number): number {
  if (!Number.isFinite(x)) {
    throw new RangeError("Expected finite evaluation point x.");
  }
  const u = (x - model.meanX) / model.halfRange;
  const c = model.coeffs;
  let acc = 0;
  for (let j = c.length - 1; j >= 0; j--) {
    acc = acc * u + c[j];
  }
  return acc;
}

function makeEvalGrid(count: number, bound = 0.88): number[] {
  const xs = new Array<number>(count);
  if (count === 1) {
    xs[0] = 0;
    return xs;
  }
  for (let i = 0; i < count; i++) {
    xs[i] = -bound + (2 * bound * i) / (count - 1);
  }
  return xs;
}

function sampleStratifiedNodes(rng: ReturnType<typeof createRng>, sampleN: number): number[] {
  const xs = new Array<number>(sampleN);
  for (let i = 0; i < sampleN; i++) {
    const lo = -1 + (2 * i) / sampleN;
    const hi = -1 + (2 * (i + 1)) / sampleN;
    const mid = 0.5 * (lo + hi);
    const halfCell = 0.5 * (hi - lo);
    // Keep nodes distinct and spanning nearly all of [-1, 1] without extreme boundary gaps.
    xs[i] = mid + (rng.next() * 2 - 1) * halfCell * 0.58;
  }
  return xs;
}

interface TrialDataset {
  xs: number[];
  ys: number[];
}

function evaluateEnsembleForDegree(
  datasets: readonly TrialDataset[],
  evalXs: readonly number[],
  trueYs: readonly number[],
  degree: number,
  noiseSd: number,
  ridgeLambda: number,
  keepCurves: number
): {
  biasSq: number;
  variance: number;
  noiseVar: number;
  expectedTestMse: number;
  identityResidual: number;
  meanTrainMse: number;
  meanPredYs: number[];
  curves: number[][];
} {
  const T = datasets.length;
  const M = evalXs.length;
  const preds: number[][] = new Array(T);
  const meanPredYs = new Array<number>(M).fill(0);
  let trainMseSum = 0;

  for (let t = 0; t < T; t++) {
    const { xs, ys } = datasets[t];
    const model = fitPolynomialQR(xs, ys, degree, ridgeLambda);

    let sseTrain = 0;
    for (let i = 0; i < xs.length; i++) {
      const err = evaluatePolynomial(model, xs[i]) - ys[i];
      sseTrain += err * err;
    }
    trainMseSum += sseTrain / xs.length;

    const row = new Array<number>(M);
    for (let j = 0; j < M; j++) {
      const yhat = evaluatePolynomial(model, evalXs[j]);
      row[j] = yhat;
      meanPredYs[j] += yhat;
    }
    preds[t] = row;
  }

  for (let j = 0; j < M; j++) {
    meanPredYs[j] /= T;
  }

  let biasSqSum = 0;
  let varSum = 0;
  let reducibleMseSum = 0;

  for (let j = 0; j < M; j++) {
    const bias = meanPredYs[j] - trueYs[j];
    biasSqSum += bias * bias;
    for (let t = 0; t < T; t++) {
      const diffMean = preds[t][j] - meanPredYs[j];
      varSum += diffMean * diffMean;
      const diffTrue = preds[t][j] - trueYs[j];
      reducibleMseSum += diffTrue * diffTrue;
    }
  }

  const biasSq = biasSqSum / M;
  const variance = varSum / (M * T);
  const noiseVar = noiseSd * noiseSd;
  const expectedTestMse = reducibleMseSum / (M * T) + noiseVar;
  const identityResidual = Math.abs(expectedTestMse - (biasSq + variance + noiseVar));
  const meanTrainMse = trainMseSum / T;

  return {
    biasSq,
    variance,
    noiseVar,
    expectedTestMse,
    identityResidual,
    meanTrainMse,
    meanPredYs,
    curves: preds.slice(0, keepCurves),
  };
}

/**
 * Monte Carlo simulation of polynomial QR fits against trueSignal(x) over a fixed dense grid evalXs.
 * Uses population variance across trials so the exact decomposition holds to machine precision:
 *   expectedTestMse === biasSq + variance + noiseVar
 */
export function simulateBiasVarianceEnsemble(
  seed: string | number,
  options: SimulationOptions
): BiasVarianceResult {
  const {
    degree,
    sampleN,
    noiseSd,
    trials = 40,
    ridgeLambda = 0,
    evalCount = 41,
    maxDegree = Math.max(10, degree),
  } = options;

  if (!Number.isSafeInteger(degree) || degree < 0 || degree > 12) {
    throw new RangeError("Expected integer degree between 0 and 12.");
  }
  if (!Number.isSafeInteger(sampleN) || sampleN < 3 || sampleN > 40) {
    throw new RangeError("Expected integer sampleN between 3 and 40.");
  }
  if (!Number.isFinite(noiseSd) || noiseSd < 0 || noiseSd > 5) {
    throw new RangeError("Expected finite noiseSd between 0 and 5.");
  }
  if (!Number.isSafeInteger(trials) || trials < 2 || trials > 120) {
    throw new RangeError("Expected integer trials between 2 and 120.");
  }
  if (!Number.isFinite(ridgeLambda) || ridgeLambda < 0 || ridgeLambda > 100) {
    throw new RangeError("Expected finite ridgeLambda between 0 and 100.");
  }
  if (!Number.isSafeInteger(evalCount) || evalCount < 5 || evalCount > 101) {
    throw new RangeError("Expected integer evalCount between 5 and 101.");
  }
  const hiDegree = Math.max(degree, Math.min(12, Math.max(1, maxDegree)));

  const rng = createRng(`br5-bv-${seed}`);
  const datasets: TrialDataset[] = new Array(trials);
  for (let t = 0; t < trials; t++) {
    const xs = sampleStratifiedNodes(rng, sampleN);
    const ys = xs.map((x) => trueSignal(x) + (noiseSd === 0 ? 0 : rng.normal(0, noiseSd)));
    datasets[t] = { xs, ys };
  }

  const evalXs = makeEvalGrid(evalCount, 0.88);
  const trueYs = evalXs.map((x) => trueSignal(x));

  const mseByDegree: DegreeMsePoint[] = [];
  let activeStats: ReturnType<typeof evaluateEnsembleForDegree> | null = null;

  for (let d = 0; d <= hiDegree; d++) {
    const res = evaluateEnsembleForDegree(
      datasets,
      evalXs,
      trueYs,
      d,
      noiseSd,
      ridgeLambda,
      d === degree ? Math.min(trials, 24) : 0
    );
    mseByDegree.push({
      degree: d,
      biasSq: res.biasSq,
      variance: res.variance,
      noiseVar: res.noiseVar,
      expectedTestMse: res.expectedTestMse,
      meanTrainMse: res.meanTrainMse,
    });
    if (d === degree) {
      activeStats = res;
    }
  }

  if (!activeStats) {
    activeStats = evaluateEnsembleForDegree(
      datasets,
      evalXs,
      trueYs,
      degree,
      noiseSd,
      ridgeLambda,
      Math.min(trials, 24)
    );
  }

  return {
    degree,
    sampleN,
    noiseSd,
    ridgeLambda,
    trials,
    biasSq: activeStats.biasSq,
    variance: activeStats.variance,
    noiseVar: activeStats.noiseVar,
    expectedTestMse: activeStats.expectedTestMse,
    identityResidual: activeStats.identityResidual,
    meanTrainMse: activeStats.meanTrainMse,
    evalXs,
    trueYs,
    meanPredYs: activeStats.meanPredYs,
    curves: activeStats.curves,
    sampleXs: datasets[0].xs,
    sampleYs: datasets[0].ys,
    mseByDegree,
  };
}

function absPearsonCorr(
  X: readonly (readonly number[])[],
  colIdx: number,
  ys: readonly number[],
  indices: readonly number[]
): number {
  const m = indices.length;
  if (m < 2) return 0;
  let sumX = 0;
  let sumY = 0;
  for (let k = 0; k < m; k++) {
    const i = indices[k];
    sumX += X[i][colIdx];
    sumY += ys[i];
  }
  const meanX = sumX / m;
  const meanY = sumY / m;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let k = 0; k < m; k++) {
    const i = indices[k];
    const dx = X[i][colIdx] - meanX;
    const dy = ys[i] - meanY;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  if (sxx <= 0 || syy <= 0) return 0;
  return Math.abs(sxy / Math.sqrt(sxx * syy));
}

function selectTopFeatures(
  X: readonly (readonly number[])[],
  nFeatures: number,
  ys: readonly number[],
  indices: readonly number[],
  topK: number
): { topIndices: number[]; allAbsCorrs: number[] } {
  const allAbsCorrs = new Array<number>(nFeatures);
  const scored = new Array<{ idx: number; score: number }>(nFeatures);
  for (let j = 0; j < nFeatures; j++) {
    const c = absPearsonCorr(X, j, ys, indices);
    allAbsCorrs[j] = c;
    scored[j] = { idx: j, score: c };
  }
  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
  const topIndices = scored.slice(0, topK).map((s) => s.idx);
  return { topIndices, allAbsCorrs };
}

/**
 * Fit linear OLS with intercept [1, x_{j1}, ..., x_{jk}] using Householder QR (never X^T X).
 */
function fitSelectedOlsQR(
  X: readonly (readonly number[])[],
  ys: readonly number[],
  trainIndices: readonly number[],
  featureIndices: readonly number[]
): number[] {
  const nTrain = trainIndices.length;
  const p = featureIndices.length + 1;

  let ySum = 0;
  for (let r = 0; r < nTrain; r++) ySum += ys[trainIndices[r]];
  const yMean = ySum / nTrain;

  if (featureIndices.length === 0 || nTrain <= 1) {
    const coeffs = new Array<number>(p).fill(0);
    coeffs[0] = yMean;
    return coeffs;
  }

  const A: NumMatrix = Array.from({ length: nTrain }, (_, r) => {
    const row = new Array<number>(p);
    row[0] = 1;
    const src = X[trainIndices[r]];
    for (let c = 0; c < featureIndices.length; c++) {
      row[c + 1] = src[featureIndices[c]];
    }
    return row;
  });
  const b = trainIndices.map((idx) => ys[idx]);

  if (p > nTrain && nTrain + p <= MAX_QR_DIM) {
    // Underdetermined fold safety via tiny ridge stabilization in augmented QR.
    const sqrtLam = Math.max(frobeniusNorm(A), 1) * 1e-6;
    const augA = A.map((row) => row.slice());
    const augB = b.slice();
    for (let j = 0; j < p; j++) {
      const rr = new Array<number>(p).fill(0);
      rr[j] = sqrtLam;
      augA.push(rr);
      augB.push(0);
    }
    const { Q1, R1 } = householderQR(augA);
    const qty = matVec(transposeNum(Q1), augB);
    return rankTruncatedBackSubstitute(R1, qty, p).coeffs;
  }

  const { Q1, R1 } = householderQR(A);
  const qty = matVec(transposeNum(Q1), b);
  return rankTruncatedBackSubstitute(R1, qty, p).coeffs;
}

function predictSelectedOls(
  coeffs: readonly number[],
  row: readonly number[],
  featureIndices: readonly number[]
): number {
  let y = coeffs[0];
  for (let c = 0; c < featureIndices.length; c++) {
    y += coeffs[c + 1] * row[featureIndices[c]];
  }
  return y;
}

/**
 * Demonstrate K-Fold CV data leakage on PURE i.i.d. noise (Y ⊥ X):
 * - Leaky pipeline screens topK features by |corr(X_j, Y)| across ALL samples BEFORE splitting.
 * - Clean pipeline screens topK features strictly INSIDE each training fold only.
 * Both pipelines fit OLS via Householder QR.
 */
export function compareCleanVsLeakyCV(
  seed: string | number,
  options: CVLeakageOptions = {}
): CVLeakageResult {
  const {
    nSamples = 40,
    nNoiseFeatures = 60,
    topK = 8,
    folds = 5,
  } = options;

  if (!Number.isSafeInteger(nSamples) || nSamples < 6 || nSamples > MAX_QR_DIM) {
    throw new RangeError(`Expected integer nSamples between 6 and ${MAX_QR_DIM}.`);
  }
  if (!Number.isSafeInteger(nNoiseFeatures) || nNoiseFeatures < 1 || nNoiseFeatures > 200) {
    throw new RangeError("Expected integer nNoiseFeatures between 1 and 200.");
  }
  if (!Number.isSafeInteger(folds) || folds < 2 || folds > Math.min(10, nSamples)) {
    throw new RangeError(`Expected integer folds between 2 and ${Math.min(10, nSamples)}.`);
  }
  if (!Number.isSafeInteger(topK) || topK < 1 || topK > Math.min(nNoiseFeatures, 20)) {
    throw new RangeError(`Expected integer topK between 1 and ${Math.min(nNoiseFeatures, 20)}.`);
  }

  const rng = createRng(`br5-cv-${seed}`);
  const X: NumMatrix = Array.from({ length: nSamples }, () =>
    Array.from({ length: nNoiseFeatures }, () => rng.normal(0, 1))
  );
  const ys = Array.from({ length: nSamples }, () => rng.normal(0, 1));

  // Balanced shuffled fold assignments.
  const order = rng.shuffle(Array.from({ length: nSamples }, (_, i) => i));
  const foldIndices: number[][] = Array.from({ length: folds }, () => []);
  for (let pos = 0; pos < nSamples; pos++) {
    foldIndices[pos % folds].push(order[pos]);
  }
  const allIndices = Array.from({ length: nSamples }, (_, i) => i);

  // Global null MSE around overall sample mean.
  let yMeanAll = 0;
  for (let i = 0; i < nSamples; i++) yMeanAll += ys[i];
  yMeanAll /= nSamples;
  let totalSst = 0;
  for (let i = 0; i < nSamples; i++) {
    const d = ys[i] - yMeanAll;
    totalSst += d * d;
  }
  const nullMse = totalSst / nSamples;

  // Leaky screening across ENTIRE dataset before splitting.
  const { topIndices: leakyFeatures, allAbsCorrs } = selectTopFeatures(
    X,
    nNoiseFeatures,
    ys,
    allIndices,
    topK
  );
  const sortedAbsCorrs = allAbsCorrs.slice().sort((a, b) => b - a);

  const leakyPreds = new Array<number>(nSamples).fill(0);
  const cleanPreds = new Array<number>(nSamples).fill(0);
  const foldLeakyR2s = new Array<number>(folds).fill(0);
  const foldCleanR2s = new Array<number>(folds).fill(0);
  const foldLeakyMses = new Array<number>(folds).fill(0);
  const foldCleanMses = new Array<number>(folds).fill(0);

  let totalLeakySse = 0;
  let totalCleanSse = 0;

  for (let f = 0; f < folds; f++) {
    const testIdx = foldIndices[f];
    const trainIdx: number[] = [];
    for (let g = 0; g < folds; g++) {
      if (g !== f) {
        for (const i of foldIndices[g]) trainIdx.push(i);
      }
    }

    // Leaky fold fit (reusing full-dataset selected features).
    const leakyCoeffs = fitSelectedOlsQR(X, ys, trainIdx, leakyFeatures);

    // Clean fold fit (screening strictly INSIDE training fold).
    const { topIndices: foldCleanFeatures } = selectTopFeatures(
      X,
      nNoiseFeatures,
      ys,
      trainIdx,
      topK
    );
    const cleanCoeffs = fitSelectedOlsQR(X, ys, trainIdx, foldCleanFeatures);

    let foldMeanY = 0;
    for (const i of testIdx) foldMeanY += ys[i];
    foldMeanY /= testIdx.length;

    let foldSst = 0;
    let foldLeakySse = 0;
    let foldCleanSse = 0;

    for (const i of testIdx) {
      const lPred = predictSelectedOls(leakyCoeffs, X[i], leakyFeatures);
      const cPred = predictSelectedOls(cleanCoeffs, X[i], foldCleanFeatures);
      leakyPreds[i] = lPred;
      cleanPreds[i] = cPred;

      const le = ys[i] - lPred;
      const ce = ys[i] - cPred;
      const dy = ys[i] - foldMeanY;
      foldLeakySse += le * le;
      foldCleanSse += ce * ce;
      foldSst += dy * dy;
    }

    totalLeakySse += foldLeakySse;
    totalCleanSse += foldCleanSse;
    foldLeakyMses[f] = foldLeakySse / testIdx.length;
    foldCleanMses[f] = foldCleanSse / testIdx.length;
    foldLeakyR2s[f] = foldSst > 1e-12 ? 1 - foldLeakySse / foldSst : 0;
    foldCleanR2s[f] = foldSst > 1e-12 ? 1 - foldCleanSse / foldSst : 0;
  }

  const leakyMse = totalLeakySse / nSamples;
  const cleanMse = totalCleanSse / nSamples;
  const leakyR2 = nullMse > 1e-12 ? 1 - leakyMse / nullMse : 0;
  const cleanR2 = nullMse > 1e-12 ? 1 - cleanMse / nullMse : 0;

  return {
    nSamples,
    nNoiseFeatures,
    topK,
    folds,
    leakyR2,
    cleanR2,
    leakyMse,
    cleanMse,
    nullMse,
    leakageGap: leakyR2 - cleanR2,
    foldLeakyR2s,
    foldCleanR2s,
    foldLeakyMses,
    foldCleanMses,
    topFeatureIndices: leakyFeatures,
    sortedAbsCorrs,
    ys,
    leakyPreds,
    cleanPreds,
  };
}
