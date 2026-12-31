// Symmetric Matrices, Real Spectral Theorem, Quadratic Forms, Rayleigh Quotients & Cholesky (R20).
import {
  assertMatrix,
  assertVector,
  columnNum,
  dotNum,
  frobeniusNorm,
  jacobiSymmetric,
  matMul,
  matSub,
  matVec,
  matrixTol,
  norm2,
  symmetrize,
  transposeNum,
  zeros,
  type NumMatrix,
  type NumVector,
} from "@/lib/numeric";
import { createRng } from "@/lib/prng";

export const spectralPath = "/linear-algebra/spectral-theorem";

export type Definiteness =
  | "zero"
  | "positive-definite"
  | "positive-semidefinite"
  | "negative-definite"
  | "negative-semidefinite"
  | "indefinite";

export interface SpectralTerm {
  lambda: number;
  q: NumVector;
  outer: NumMatrix; // λ q q^T
}

export interface SpectralResult {
  A: NumMatrix;
  eigenvalues: number[];
  Q: NumMatrix;
  terms: SpectralTerm[];
  orthogonalityError: number;
  reconstructionError: number;
  hasRepeatedEigenvalue: boolean;
}

export function spectralDecompose(A: readonly (readonly number[])[]): SpectralResult {
  const { m, n } = assertMatrix(A, 16, 16, "A");
  if (m !== n) throw new RangeError("Spectral theorem requires a square matrix.");
  const jac = jacobiSymmetric(A);
  const terms: SpectralTerm[] = jac.eigenvalues.map((lambda, k) => {
    const q = columnNum(jac.Q, k);
    const outer: NumMatrix = Array.from({ length: n }, (_, i) =>
      Array.from({ length: n }, (_, j) => lambda * q[i] * q[j])
    );
    return { lambda, q, outer };
  });
  const scale = frobeniusNorm(A);
  const tol = Math.max(1e-8, scale * 1e-8);
  let hasRepeatedEigenvalue = false;
  for (let i = 1; i < n; i++) {
    if (Math.abs(jac.eigenvalues[i - 1] - jac.eigenvalues[i]) <= tol) {
      hasRepeatedEigenvalue = true;
      break;
    }
  }
  return {
    A: A.map((r) => r.slice()),
    eigenvalues: jac.eigenvalues,
    Q: jac.Q,
    terms,
    orthogonalityError: jac.orthogonalityError,
    reconstructionError: jac.reconstructionError,
    hasRepeatedEigenvalue,
  };
}

export interface QuadraticFormAnalysis {
  input: NumMatrix;
  sym: NumMatrix;
  skew: NumMatrix;
  isSymmetric: boolean;
  eigenvalues: number[];
  Q: NumMatrix;
  definiteness: Definiteness;
  definitenessLabel: string;
  explanation: string;
  evalForm: (x: NumVector) => number;
}

export function analyzeQuadraticForm(M: readonly (readonly number[])[]): QuadraticFormAnalysis {
  const { m, n } = assertMatrix(M, 16, 16, "M");
  if (m !== n) throw new RangeError("Quadratic form requires a square matrix.");
  const { sym, skew, isSymmetric } = symmetrize(M);
  const spec = spectralDecompose(sym);
  const scale = frobeniusNorm(sym);
  const tol = matrixTol(n, n, scale);

  const pos = spec.eigenvalues.some((l) => l > tol);
  const neg = spec.eigenvalues.some((l) => l < -tol);
  const zero = spec.eigenvalues.some((l) => Math.abs(l) <= tol);

  let definiteness: Definiteness;
  let definitenessLabel: string;
  let explanation: string;

  if (!pos && !neg) {
    definiteness = "zero";
    definitenessLabel = "Zero form (both positive & negative semidefinite)";
    explanation = "Every eigenvalue of the symmetric part S is zero, so xᵀMx = 0 for all x.";
  } else if (pos && !neg && !zero) {
    definiteness = "positive-definite";
    definitenessLabel = "Positive definite (PD)";
    explanation = "All eigenvalues of S are strictly positive: xᵀSx > 0 for every nonzero x. Level sets are ellipses/ellipsoids with a unique strict minimum at 0.";
  } else if (pos && !neg && zero) {
    definiteness = "positive-semidefinite";
    definitenessLabel = "Positive semidefinite (PSD)";
    explanation = "All eigenvalues of S are nonnegative with at least one zero: xᵀSx ≥ 0 everywhere, and zero occurs along a nonzero valley direction.";
  } else if (neg && !pos && !zero) {
    definiteness = "negative-definite";
    definitenessLabel = "Negative definite (ND)";
    explanation = "All eigenvalues of S are strictly negative: xᵀSx < 0 for every nonzero x. Unique strict maximum at 0.";
  } else if (neg && !pos && zero) {
    definiteness = "negative-semidefinite";
    definitenessLabel = "Negative semidefinite (NSD)";
    explanation = "All eigenvalues of S are nonpositive with at least one zero: xᵀSx ≤ 0 everywhere, with a flat ridge of zeros.";
  } else {
    definiteness = "indefinite";
    definitenessLabel = "Indefinite (saddle)";
    explanation = "S has both positive and negative eigenvalues: xᵀSx takes both signs. Level curves form hyperbolas around a saddle point at 0.";
  }

  if (!isSymmetric) {
    explanation += " Note: the input matrix is not symmetric; the skew-symmetric part K = (M − Mᵀ)/2 satisfies xᵀKx = 0 for all x, so the quadratic form depends only on S = (M + Mᵀ)/2.";
  }

  return {
    input: M.map((r) => r.slice()),
    sym,
    skew,
    isSymmetric,
    eigenvalues: spec.eigenvalues,
    Q: spec.Q,
    definiteness,
    definitenessLabel,
    explanation,
    evalForm: (x: NumVector) => dotNum(x, matVec(sym, x)),
  };
}

export function rayleighQuotient(M: readonly (readonly number[])[], x: readonly number[]): number | null {
  assertVector(x, 16, "x");
  const { sym } = symmetrize(M);
  const xx = dotNum(x, x);
  if (xx === 0) return null;
  return dotNum(x, matVec(sym, x)) / xx;
}

export type CholeskyResult =
  | { ok: true; L: NumMatrix; reconstructionError: number }
  | { ok: false; reason: string };

/**
 * Standard Cholesky factorization A = L L^T restricted strictly to real symmetric positive-definite matrices.
 * Explicitly rejects unsymmetric matrices (even when x^T A x > 0) and non-PD matrices.
 */
export function choleskyFactor(A: readonly (readonly number[])[]): CholeskyResult {
  const { m, n } = assertMatrix(A, 16, 16, "A");
  if (m !== n) return { ok: false, reason: "Cholesky factorization requires a square matrix." };
  const { isSymmetric } = symmetrize(A);
  if (!isSymmetric) {
    return {
      ok: false,
      reason: "Input matrix is not symmetric (Aᵀ ≠ A). Standard Cholesky factorization applies only to symmetric positive-definite matrices.",
    };
  }
  const scale = frobeniusNorm(A);
  const tol = matrixTol(n, n, scale);
  if (scale === 0) {
    return { ok: false, reason: "The zero matrix is only positive semidefinite (pivot 0 at row 1); Cholesky requires strict positive definiteness." };
  }
  const L = zeros(n, n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = A[i][j];
      for (let k = 0; k < j; k++) sum -= L[i][k] * L[j][k];
      if (i === j) {
        if (sum <= tol) {
          return {
            ok: false,
            reason: `Failed at pivot (${i + 1}, ${i + 1}): remaining diagonal ${sum.toExponential(2)} ≤ 0. The matrix is not positive definite.`,
          };
        }
        L[i][j] = Math.sqrt(sum);
      } else {
        L[i][j] = sum / L[j][j];
      }
    }
  }
  const reconErr = frobeniusNorm(matSub(A, matMul(L, transposeNum(L))));
  return { ok: true, L, reconstructionError: reconErr };
}

export const SPECTRAL_PRESETS: Record<string, NumMatrix> = {
  "Ellipse (PD)": [[3, 1], [1, 2]],
  "Valley (PSD)": [[1, 1], [1, 1]],
  "Saddle (Indefinite)": [[1, 2], [2, 1]],
  "Concave (ND)": [[-3, 1], [1, -2]],
  "3×3 Repeated λ": [[2, 1, 1], [1, 2, 1], [1, 1, 2]],
  "Unsymmetric": [[2, 2], [0, 2]],
};

export function spectralQuestion(index: number) {
  const rng = createRng("r20-spec-" + index);
  const kind = index % 4;
  switch (kind) {
    case 0: {
      const a = rng.int(1, 5);
      const d = rng.int(1, 5);
      const b = rng.int(-3, 3);
      // Symmetric part of [[a, b], [0, d]] has off-diagonal b/2
      return {
        prompt: `For the quadratic form q(x, y) = ${a}x² + ${2 * b}xy + ${d}y², what is the off-diagonal entry S₁₂ of its symmetric matrix S?`,
        answer: String(b),
        hint: "Split the cross term 2bxy equally between S₁₂ and S₂₁.",
        reason: `S₁₂ = S₂₁ = ${2 * b}/2 = ${b}.`,
      };
    }
    case 1: {
      const l1 = rng.int(2, 7);
      const l2 = rng.int(-3, l1 - 1);
      return {
        prompt: `A real symmetric matrix has eigenvalues ${l1} and ${l2}. What is the MAXIMUM value of its Rayleigh quotient R(x) over nonzero x?`,
        answer: String(l1),
        hint: "By the Rayleigh–Ritz theorem, min R(x) = λ_min and max R(x) = λ_max.",
        reason: `The maximum of R(x) over nonzero vectors is the largest eigenvalue, ${l1}.`,
      };
    }
    case 2: {
      const l1 = rng.int(1, 5);
      const l2 = rng.int(-4, -1);
      return {
        prompt: `A symmetric matrix has eigenvalues ${l1} and ${l2}. Enter 1 if it is positive definite, 0 if semidefinite, or -1 if indefinite.`,
        answer: "-1",
        hint: "Check the signs of all eigenvalues.",
        reason: `It has both positive (${l1}) and negative (${l2}) eigenvalues, so it is indefinite.`,
      };
    }
    default: {
      const c = rng.pick([2, 3, 4]);
      return {
        prompt: `In the spectral expansion A = QΛQᵀ of a real orthogonal matrix Q (2×2), what is QᵀQ? Enter the trace tr(QᵀQ).`,
        answer: "2",
        hint: "Orthogonal matrices satisfy QᵀQ = I.",
        reason: "QᵀQ = I₂, whose trace is 1 + 1 = 2.",
      };
    }
  }
}

export function parseSpectralParams(params: URLSearchParams): { a: number; b: number; c: number } {
  const read = (key: string, fb: number) => {
    const v = Number(params.get(key) ?? fb);
    return Number.isFinite(v) ? Math.max(-4, Math.min(4, v)) : fb;
  };
  return { a: read("a", 3), b: read("b", 1), c: read("c", 2) };
}
