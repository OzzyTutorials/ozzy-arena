// Singular Value Decomposition (one-sided Jacobi), Low-Rank Approximation, Eckart-Young & Moore-Penrose Pseudoinverse (R21).
import {
  assertMatrix,
  columnNum,
  frobeniusNorm,
  jacobiSVD,
  matMul,
  matSub,
  matVec,
  norm2,
  symmetrize,
  transposeNum,
  zeros,
  type NumMatrix,
  type NumVector,
  type SVDResult,
} from "@/lib/numeric";
import { createRng } from "@/lib/prng";

export const svdPath = "/linear-algebra/svd";

export interface FourSubspacesSVD {
  col: NumVector[]; // first r columns of U
  leftNull: NumVector[]; // last m-r columns of U
  row: NumVector[]; // first r columns of V
  nullSpace: NumVector[]; // last n-r columns of V
}

export interface FullSVDAnalysis extends SVDResult {
  subspaces: FourSubspacesSVD;
  explanation: string;
}

export function computeSVD(A: readonly (readonly number[])[]): FullSVDAnalysis {
  const svd = jacobiSVD(A);
  const subspaces: FourSubspacesSVD = {
    col: Array.from({ length: svd.rank }, (_, j) => columnNum(svd.U, j)),
    leftNull: Array.from({ length: svd.m - svd.rank }, (_, j) => columnNum(svd.U, svd.rank + j)),
    row: Array.from({ length: svd.rank }, (_, j) => columnNum(svd.V, j)),
    nullSpace: Array.from({ length: svd.n - svd.rank }, (_, j) => columnNum(svd.V, svd.rank + j)),
  };

  let explanation: string;
  if (svd.rank === 0) {
    explanation = "Zero matrix: all singular values vanish (σ = 0), Col(A) = {0}, Row(A) = {0}, and A⁺ = 0.";
  } else if (svd.rank < Math.min(svd.m, svd.n)) {
    explanation = `Rank-deficient (${svd.rank} < min(${svd.m}, ${svd.n})). The compact SVD discards zero singular values and supplies orthonormal bases for all four fundamental subspaces.`;
  } else {
    explanation = `Full rank ${svd.rank} (${svd.m}×${svd.n}). Condition number κ₂(A) = σ₁/σᵣ ≈ ${svd.condition2.toExponential(2)}. Computed directly via one-sided Jacobi rotations without forming AᵀA.`;
  }

  return { ...svd, subspaces, explanation };
}

export interface LowRankResult {
  k: number;
  maxRank: number;
  approx: NumMatrix;
  actualFrobError: number;
  theoryFrobError: number;
  actualSpectralError: number;
  theorySpectralError: number;
  retainedEnergy: number | null; // null if A = 0
  uniqueBestApprox: boolean;
  storedEntries: number;
  rawEntries: number;
  savingsRatio: number; // positive = saved, negative = overhead
  explanation: string;
}

export function lowRankApproximation(
  A: readonly (readonly number[])[],
  kRaw: number
): LowRankResult {
  const svd = jacobiSVD(A);
  const maxRank = svd.S.length;
  const k = Math.max(0, Math.min(maxRank, Math.floor(kRaw)));

  const approx = zeros(svd.m, svd.n);
  for (let idx = 0; idx < k; idx++) {
    const sig = svd.S[idx];
    for (let i = 0; i < svd.m; i++) {
      const ui = svd.U[i][idx] * sig;
      for (let j = 0; j < svd.n; j++) {
        approx[i][j] += ui * svd.V[j][idx];
      }
    }
  }

  const diff = matSub(A, approx);
  const actualFrobError = frobeniusNorm(diff);
  const theoryFrobError = Math.sqrt(
    svd.S.slice(k).reduce((acc, s) => acc + s * s, 0)
  );
  const actualSpectralError = jacobiSVD(diff).spectralNorm;
  const theorySpectralError = k < maxRank ? svd.S[k] : 0;

  const totalEnergy = svd.S.reduce((acc, s) => acc + s * s, 0);
  const retainedEnergy =
    totalEnergy === 0
      ? null
      : svd.S.slice(0, k).reduce((acc, s) => acc + s * s, 0) / totalEnergy;

  const tol = svd.tol;
  const uniqueBestApprox =
    k === 0 || k === maxRank
      ? true
      : svd.S[k - 1] - svd.S[k] > Math.max(tol, svd.spectralNorm * 1e-8);

  // Storage for U_k (m*k) + S_k (k) + V_k (n*k) = k*(m + n + 1)
  const storedEntries = k * (svd.m + svd.n + 1);
  const rawEntries = svd.m * svd.n;
  const savingsRatio = rawEntries === 0 ? 0 : 1 - storedEntries / rawEntries;

  const explanation =
    totalEnergy === 0
      ? "The zero matrix has zero energy; every rank-k approximation is identically 0."
      : savingsRatio > 0
      ? `Rank ${k} stores ${storedEntries} numbers vs ${rawEntries} raw entries (${(savingsRatio * 100).toFixed(1)}% compression savings), retaining ${((retainedEnergy ?? 0) * 100).toFixed(1)}% of squared Frobenius energy.`
      : `Overhead warning: rank ${k} stores ${storedEntries} numbers vs ${rawEntries} raw entries (${(-savingsRatio * 100).toFixed(1)}% LARGER than storing A directly!). Compression only saves space when k(m + n + 1) < mn.`;

  return {
    k,
    maxRank,
    approx,
    actualFrobError,
    theoryFrobError,
    actualSpectralError,
    theorySpectralError,
    retainedEnergy,
    uniqueBestApprox,
    storedEntries,
    rawEntries,
    savingsRatio,
    explanation,
  };
}

export interface MoorePenroseReport {
  A: NumMatrix;
  pinv: NumMatrix;
  rank: number;
  cond1: number; // ||A A^+ A - A||_F
  cond2: number; // ||A^+ A A^+ - A^+||_F
  cond3: number; // ||(A A^+)^T - A A^+||_F
  cond4: number; // ||(A^+ A)^T - A^+ A||_F
  allHold: boolean;
  minNormSolution?: NumVector;
  minNormLength?: number;
  altSolution?: NumVector;
  altSolutionLength?: number;
  explanation: string;
}

export function moorePenroseAnalysis(
  A: readonly (readonly number[])[],
  b?: readonly number[]
): MoorePenroseReport {
  const svd = jacobiSVD(A);
  const P = svd.pinv;
  const AP = matMul(A, P);
  const PA = matMul(P, A);
  const cond1 = frobeniusNorm(matSub(matMul(AP, A), A));
  const cond2 = frobeniusNorm(matSub(matMul(PA, P), P));
  const cond3 = symmetrize(AP).asymmetryNorm;
  const cond4 = symmetrize(PA).asymmetryNorm;

  const scaleA = Math.max(1, svd.frobeniusNorm);
  const scaleP = Math.max(1, frobeniusNorm(P));
  const allHold =
    cond1 <= 1e-9 * scaleA &&
    cond2 <= 1e-9 * scaleP &&
    cond3 <= 1e-9 * Math.max(1, frobeniusNorm(AP)) &&
    cond4 <= 1e-9 * Math.max(1, frobeniusNorm(PA));

  let minNormSolution: NumVector | undefined;
  let minNormLength: number | undefined;
  let altSolution: NumVector | undefined;
  let altSolutionLength: number | undefined;

  if (b && b.length === svd.m) {
    minNormSolution = matVec(P, b);
    minNormLength = norm2(minNormSolution);
    if (svd.rank < svd.n) {
      const z = columnNum(svd.V, svd.rank);
      altSolution = minNormSolution.map((val, i) => val + z[i]);
      altSolutionLength = norm2(altSolution);
    }
  }

  const explanation =
    svd.rank === 0
      ? "For the zero matrix, A⁺ = 0 satisfies all four Moore–Penrose axioms and maps every b to the minimum-norm least-squares vector 0."
      : svd.rank === svd.m && svd.m === svd.n
      ? "For square invertible A, the Moore–Penrose pseudoinverse reduces exactly to A⁻¹."
      : "For rectangular or rank-deficient A, A⁺ gives the unique minimum-norm least-squares solution x⁺ = A⁺b. Adding any nonzero vector in N(A) leaves Ax unchanged but strictly increases ‖x‖₂.";

  return {
    A: A.map((r) => r.slice()),
    pinv: P,
    rank: svd.rank,
    cond1,
    cond2,
    cond3,
    cond4,
    allHold,
    minNormSolution,
    minNormLength,
    altSolution,
    altSolutionLength,
    explanation,
  };
}

/** Original synthetic 16x16 grayscale matrices for low-rank compression experiments. */
export const SYNTHETIC_IMAGES: Record<string, NumMatrix> = {
  "Geometric frame": Array.from({ length: 16 }, (_, i) =>
    Array.from({ length: 16 }, (_, j) =>
      (i >= 2 && i <= 13 && j >= 2 && j <= 13)
        ? (i >= 5 && i <= 10 && j >= 5 && j <= 10 ? 0.2 : 0.95)
        : 0.05
    )
  ),
  "Rank-2 plaid": Array.from({ length: 16 }, (_, i) =>
    Array.from({ length: 16 }, (_, j) =>
      Math.max(0, Math.min(1, 0.5 + 0.3 * Math.sin(i * 0.8) + 0.2 * Math.cos(j * 0.9)))
    )
  ),
  "Diagonal wave": Array.from({ length: 16 }, (_, i) =>
    Array.from({ length: 16 }, (_, j) => 0.5 + 0.5 * Math.sin((i + j) * 0.55))
  ),
  "Radial target": Array.from({ length: 16 }, (_, i) =>
    Array.from({ length: 16 }, (_, j) => {
      const r = Math.hypot(i - 7.5, j - 7.5);
      return Math.exp(-(r * r) / 18) * (0.6 + 0.4 * Math.cos(r * 1.1));
    })
  ),
};

export const SVD_PRESETS: Record<string, { A: NumMatrix; b: NumVector }> = {
  "2×2 Shear": { A: [[1.5, 1], [0, 1]], b: [1, 2] },
  "2×2 Collapsed (rank 1)": { A: [[2, 1], [1, 0.5]], b: [2, 3] },
  "3×2 Tall": { A: [[1, 0], [0, 1], [1, 1]], b: [3, 5, 9] },
  "2×3 Wide": { A: [[1, 1, 0], [0, 1, 1]], b: [3, 2] },
  "3×3 Zero": { A: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], b: [1, 2, 3] },
};

/** Sign-ambiguity tolerant comparison of a candidate singular direction pair (u, v). */
export function verifySingularTriplet(
  A: NumMatrix,
  u: NumVector,
  v: NumVector,
  sigma: number,
  tol = 1e-6
): boolean {
  if (sigma < 0) return false;
  if (Math.abs(norm2(u) - 1) > tol || Math.abs(norm2(v) - 1) > tol) return false;
  const Av = matVec(A, v);
  const diff1 = norm2(Av.map((val, i) => val - sigma * u[i]));
  const diff2 = norm2(Av.map((val, i) => val + sigma * u[i]));
  return Math.min(diff1, diff2) <= tol * Math.max(1, frobeniusNorm(A));
}

export function svdQuestion(index: number) {
  const rng = createRng("r21-svd-" + index);
  const kind = index % 4;
  switch (kind) {
    case 0: {
      const s1 = rng.pick([4, 6, 8, 10]);
      const s2 = rng.pick([1, 2]);
      return {
        prompt: `A matrix has nonzero singular values σ₁ = ${s1} and σ₂ = ${s2}. What is its spectral 2-norm condition number κ₂(A)?`,
        answer: String(s1 / s2),
        hint: "For a full-rank matrix, κ₂(A) = σ_max / σ_min.",
        reason: `κ₂(A) = ${s1} / ${s2} = ${s1 / s2}.`,
      };
    }
    case 1: {
      const s1 = 3;
      const s2 = 4;
      return {
        prompt: `A matrix has singular values σ₁ = ${s2} and σ₂ = ${s1}. What is its Frobenius norm ‖A‖_F?`,
        answer: "5",
        hint: "‖A‖_F = √(σ₁² + σ₂² + ...).",
        reason: "√(4² + 3²) = √25 = 5.",
      };
    }
    case 2: {
      const s1 = rng.int(5, 10);
      const s2 = rng.int(1, 4);
      return {
        prompt: `By Eckart–Young–Mirsky, what is the best rank-1 approximation error ‖A − A₁‖₂ if σ = (${s1}, ${s2}, 0)?`,
        answer: String(s2),
        hint: "In the spectral 2-norm, truncating after k singular values leaves error σ_{k+1}.",
        reason: `σ₂ = ${s2} is the smallest achievable 2-norm error among all rank-1 matrices.`,
      };
    }
    default: {
      const m = 10;
      const n = 10;
      const k = rng.int(1, 4);
      return {
        prompt: `Storing a rank-${k} SVD of a ${m}×${n} matrix uses k(m + n + 1) numbers. How many numbers are stored?`,
        answer: String(k * (m + n + 1)),
        hint: `Compute ${k} × (${m} + ${n} + 1).`,
        reason: `${k} × 21 = ${k * 21} numbers (compared to ${m * n} raw entries).`,
      };
    }
  }
}

export function parseSvdParams(params: URLSearchParams): { k: number; preset: string } {
  const kRaw = Number(params.get("k") ?? "2");
  const k = Number.isInteger(kRaw) && kRaw >= 0 && kRaw <= 16 ? kRaw : 2;
  const p = params.get("preset") ?? "2×2 Shear";
  return { k, preset: Object.hasOwn(SVD_PRESETS, p) ? p : "2×2 Shear" };
}
