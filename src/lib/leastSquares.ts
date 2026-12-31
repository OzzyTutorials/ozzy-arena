// Least Squares Approximation, Normal Equations vs QR, Weighted LS, and Polynomial Fitting (R18).
import {
  assertMatrix,
  assertVector,
  backSubstitute,
  dotNum,
  householderQR,
  jacobiSVD,
  matMul,
  matVec,
  norm2,
  solveGaussianPP,
  transposeNum,
  type NumMatrix,
  type NumVector,
} from "@/lib/numeric";
import { createRng } from "@/lib/prng";

export const leastSquaresPath = "/linear-algebra/least-squares";

export interface LeastSquaresResult {
  m: number;
  n: number;
  rank: number;
  fullColumnRank: boolean;
  uniqueCoefficients: boolean;
  methodUsed: "qr" | "svd-pinv";
  xHat: NumVector;
  bHat: NumVector;
  residual: NumVector;
  sse: number;
  sst: number;
  r2: number | null;
  normalResidualNorm: number; // ||A^T W (b - A xHat)||_2
  conditionA: number;
  conditionATA: number;
  nullBasis: NumVector[];
  constantResponse: boolean;
  weights: NumVector;
  explanation: string;
}

/**
 * Solves weighted or unweighted least squares min || W^{1/2} (A x - b) ||_2.
 * Uses Householder QR when A has full column rank, and one-sided Jacobi SVD (minimum-norm A^+ b)
 * when A is rank-deficient or underdetermined.
 */
export function solveLeastSquares(
  A: readonly (readonly number[])[],
  b: readonly number[],
  weights?: readonly number[]
): LeastSquaresResult {
  const { m, n } = assertMatrix(A, 64, 64, "A");
  assertVector(b, 64, "b");
  if (b.length !== m) throw new RangeError(`Expected b of length ${m}, got ${b.length}.`);
  const w = weights ? weights.slice() : new Array<number>(m).fill(1);
  if (w.length !== m) throw new RangeError(`Expected ${m} weights, got ${w.length}.`);
  for (let i = 0; i < m; i++) {
    if (!Number.isFinite(w[i]) || w[i] <= 0) {
      throw new RangeError(`Weight w[${i}] must be finite and strictly positive.`);
    }
  }

  const sqrtW = w.map((val) => Math.sqrt(val));
  const Aw = A.map((row, i) => row.map((val) => val * sqrtW[i]));
  const bw = b.map((val, i) => val * sqrtW[i]);

  const svd = jacobiSVD(Aw);
  const rank = svd.rank;
  const fullColumnRank = rank === n && m >= n;

  let xHat: NumVector;
  let methodUsed: "qr" | "svd-pinv";
  if (fullColumnRank) {
    const qr = householderQR(Aw);
    const qtb = matVec(transposeNum(qr.Q1), bw);
    xHat = backSubstitute(qr.R1, qtb);
    methodUsed = "qr";
  } else {
    xHat = matVec(svd.pinv, bw);
    methodUsed = "svd-pinv";
  }

  const bHat = matVec(A, xHat);
  const residual = b.map((bi, i) => bi - bHat[i]);
  const weightedResidual = residual.map((ri, i) => w[i] * ri);
  const sse = residual.reduce((acc, ri, i) => acc + w[i] * ri * ri, 0);

  const wSum = w.reduce((acc, wi) => acc + wi, 0);
  const bMean = b.reduce((acc, bi, i) => acc + w[i] * bi, 0) / wSum;
  const sst = b.reduce((acc, bi, i) => acc + w[i] * (bi - bMean) ** 2, 0);
  const constantResponse = sst <= 1e-24 * Math.max(1, bMean * bMean);
  const r2 = constantResponse ? null : Math.max(0, 1 - sse / sst);

  const normalResidual = matVec(transposeNum(A), weightedResidual);
  const normalResidualNorm = norm2(normalResidual);

  const nullBasis: NumVector[] = [];
  for (let j = rank; j < n; j++) {
    nullBasis.push(svd.V.map((row) => row[j]));
  }

  const conditionA = svd.condition2;
  const conditionATA = Number.isFinite(conditionA) ? conditionA * conditionA : Infinity;

  let explanation: string;
  if (constantResponse && fullColumnRank) {
    explanation = "All responses are equal (SST = 0), so the constant mean fits with zero error and R² is undefined (0/0).";
  } else if (!fullColumnRank) {
    explanation = `Column space is rank-deficient (rank ${rank} < ${n} columns). The fitted vector b̂ = Ax̂ is STILL unique, while the coefficient vector x̂ is NOT unique (you can add any vector from N(A)). Displayed x̂ is the minimum-norm solution A⁺b.`;
  } else {
    explanation = `Full column rank (${rank} = ${n}): both b̂ and x̂ are unique. Solved via Householder QR without forming AᵀA, satisfying AᵀW(b − Ax̂) ≈ 0.`;
  }

  return {
    m,
    n,
    rank,
    fullColumnRank,
    uniqueCoefficients: fullColumnRank,
    methodUsed,
    xHat,
    bHat,
    residual,
    sse,
    sst,
    r2,
    normalResidualNorm,
    conditionA,
    conditionATA,
    nullBasis,
    constantResponse,
    weights: w,
    explanation,
  };
}

export interface DataPoint {
  x: number;
  y: number;
  w?: number;
}

export interface PolyFitResult extends LeastSquaresResult {
  degree: number;
  designMatrix: NumMatrix;
  degeneratePredictor: boolean;
  predict: (x: number) => number;
}

export function fitPolynomial(
  points: readonly DataPoint[],
  degree: number,
  useWeights = false
): PolyFitResult {
  if (!points.length || !Number.isInteger(degree) || degree < 0 || degree > 4) {
    throw new RangeError("Provide at least 1 point and polynomial degree 0–4.");
  }
  const designMatrix: NumMatrix = points.map((pt) =>
    Array.from({ length: degree + 1 }, (_, d) => Math.pow(pt.x, d))
  );
  const b = points.map((pt) => pt.y);
  const w = useWeights ? points.map((pt) => pt.w ?? 1) : undefined;
  const distinctX = new Set(points.map((pt) => pt.x)).size;
  const degeneratePredictor = distinctX < degree + 1;
  const base = solveLeastSquares(designMatrix, b, w);
  const predict = (x: number) =>
    base.xHat.reduce((acc, coef, d) => acc + coef * Math.pow(x, d), 0);

  return {
    ...base,
    degree,
    designMatrix,
    degeneratePredictor,
    predict,
    explanation: degeneratePredictor
      ? `Degenerate predictor set: only ${distinctX} distinct x-value(s) for a degree-${degree} polynomial (${degree + 1} coefficients). The fitted values b̂ are unique, but the polynomial coefficients are NOT uniquely determined.`
      : base.explanation,
  };
}

export interface NormalVsQrComparison {
  delta: number;
  conditionA: number;
  conditionATA: number;
  trueX: NumVector;
  qrX: NumVector;
  qrError: number;
  normalX: NumVector | null;
  normalError: number | null;
  normalFailed: boolean;
  explanation: string;
}

/**
 * Läuchli conditioning benchmark comparing explicit normal equations (A^T A x = A^T b)
 * against Householder QR. Demonstrates κ(A^T A) = κ(A)^2 in IEEE-754 double precision.
 */
export function compareNormalVsQr(logDelta: number): NormalVsQrComparison {
  const clamped = Math.max(-9, Math.min(-1, logDelta));
  const delta = Math.pow(10, clamped);
  const A: NumMatrix = [
    [1, 1],
    [delta, 0],
    [0, delta],
  ];
  const trueX: NumVector = [1, 2];
  const b = matVec(A, trueX);

  const svd = jacobiSVD(A);
  const conditionA = svd.condition2;
  const conditionATA = conditionA * conditionA;

  // QR solve
  const qr = householderQR(A);
  const qrX = backSubstitute(qr.R1, matVec(transposeNum(qr.Q1), b));
  const qrError = norm2([qrX[0] - trueX[0], qrX[1] - trueX[1]]);

  // Explicit normal equations (A^T A) x = A^T b
  const AT = transposeNum(A);
  const ATA = matMul(AT, A);
  const ATb = matVec(AT, b);
  let normalX: NumVector | null = null;
  let normalError: number | null = null;
  let normalFailed = false;
  try {
    normalX = solveGaussianPP(ATA, ATb);
    normalError = norm2([normalX[0] - trueX[0], normalX[1] - trueX[1]]);
    if (!Number.isFinite(normalError)) normalFailed = true;
  } catch {
    normalFailed = true;
  }

  const explanation = normalFailed
    ? `At δ = ${delta.toExponential(1)}, forming AᵀA collapses 1 + δ² to 1 in double precision! Normal equations fail completely while Householder QR still recovers x = (1, 2) accurately.`
    : `Squaring the condition number gives κ(AᵀA) ≈ ${conditionATA.toExponential(1)} vs κ(A) ≈ ${conditionA.toExponential(1)}. Normal equations lose roughly twice as many digits of accuracy as QR.`;

  return {
    delta,
    conditionA,
    conditionATA,
    trueX,
    qrX,
    qrError,
    normalX,
    normalError,
    normalFailed,
    explanation,
  };
}

export interface SensorScenario {
  mode: "clean" | "noisy" | "redundant";
  A: NumMatrix;
  b: NumVector;
  trueXY: [number, number];
  fit: LeastSquaresResult;
}

export function sensorNetworkModel(
  mode: "clean" | "noisy" | "redundant",
  noiseOffset: number,
  weights?: NumVector
): SensorScenario {
  const trueXY: [number, number] = [3, 5];
  const baseA: NumMatrix =
    mode === "redundant"
      ? [
          [1, 0],
          [0, 1],
          [1, 1],
          [1, 1],
          [2, 1],
        ]
      : [
          [1, 0],
          [0, 1],
          [1, 1],
        ];
  const baseB =
    mode === "clean"
      ? [3, 5, 8]
      : mode === "noisy"
      ? [3, 5, 8 + noiseOffset]
      : [3, 5, 8 + noiseOffset, 8 - noiseOffset * 0.5, 11 + noiseOffset * 0.25];
  const w = weights && weights.length === baseA.length ? weights : undefined;
  return {
    mode,
    A: baseA,
    b: baseB,
    trueXY,
    fit: solveLeastSquares(baseA, baseB, w),
  };
}

export function leastSquaresQuestion(index: number) {
  const rng = createRng("r18-ls-" + index);
  const kind = index % 4;
  switch (kind) {
    case 0: {
      // Through-origin fit on x = [1, 2, 2]
      const beta = rng.pick([-2, -1, 1, 2, 3]);
      const t = rng.pick([-1, 1, 2]);
      const y = [beta + 2 * t, 2 * beta - t, 2 * beta];
      return {
        prompt: `Find the least-squares slope β̂ for ŷ = βx given x = (1, 2, 2)ᵀ and y = (${y.join(", ")})ᵀ.`,
        answer: String(beta),
        hint: "Use β̂ = (xᵀy) / (xᵀx). Here xᵀx = 1 + 4 + 4 = 9.",
        reason: `xᵀy = ${dotNum([1, 2, 2], y)} and xᵀx = 9, so β̂ = ${beta}.`,
      };
    }
    case 1: {
      // Sum of squared residuals at optimal constant model = SST
      const c = rng.int(1, 5);
      const pts = [c - 1, c, c + 1];
      return {
        prompt: `Find the best constant fit ŷ = μ (in least squares) to the responses (${pts.join(", ")}).`,
        answer: String(c),
        hint: "The least-squares constant approximation minimizes Σ(yᵢ − μ)² and equals the arithmetic mean.",
        reason: `(${pts.join(" + ")}) / 3 = ${c}.`,
      };
    }
    case 2: {
      // Conditioning square factor
      const kExp = rng.int(2, 6);
      return {
        prompt: `If a full-column-rank matrix A has condition number κ₂(A) = 10^${kExp}, what is log₁₀(κ₂(AᵀA))?`,
        answer: String(2 * kExp),
        hint: "The singular values of AᵀA are the squares of the singular values of A.",
        reason: `κ₂(AᵀA) = κ₂(A)² = 10^${2 * kExp}, so its base-10 logarithm is ${2 * kExp}.`,
      };
    }
    default: {
      const m = rng.int(4, 8);
      const n = rng.int(2, 3);
      return {
        prompt: `In an inconsistent system Ax = b with ${m} equations and ${n} independent columns, how many equations define the normal equations AᵀAx̂ = Aᵀb?`,
        answer: String(n),
        hint: "Check the dimensions of AᵀA: (n × m)(m × n).",
        reason: `AᵀA is ${n} × ${n}, giving ${n} normal equations for the ${n} unknown coefficients.`,
      };
    }
  }
}

export function parseLsParams(params: URLSearchParams): { degree: number; logDelta: number } {
  const d = Number(params.get("deg") ?? "1");
  const ld = Number(params.get("delta") ?? "-8");
  return {
    degree: Number.isInteger(d) && d >= 0 && d <= 3 ? d : 1,
    logDelta: Number.isFinite(ld) ? Math.max(-9, Math.min(-1, Math.round(ld))) : -8,
  };
}
