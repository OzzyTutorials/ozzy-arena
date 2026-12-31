// Gram-Schmidt Orthogonalization, Full/Reduced QR Factorization, Householder Reflections & Stability (R17).
import {
  assertMatrix,
  columnNum,
  dotNum,
  eyeNum,
  formatNum,
  frobeniusNorm,
  householderQR,
  matMul,
  matSub,
  matrixTol,
  norm2,
  orthogonalityError,
  transposeNum,
  zeros,
  type NumMatrix,
  type NumVector,
} from "@/lib/numeric";
import { createRng } from "@/lib/prng";

export const qrPath = "/linear-algebra/qr-factorization";

export type QRMethod = "cgs" | "mgs" | "householder";
export type QRMode = "reduced" | "full";

export interface GramSchmidtFrame {
  step: number;
  column: number;
  action: "select" | "project" | "residual" | "normalize" | "dependent-skip";
  title: string;
  detail: string;
  currentVec: NumVector;
  residualVec: NumVector;
  orthonormalCols: NumVector[];
  rEntry?: { i: number; j: number; value: number };
}

export interface QRFactorizationResult {
  method: QRMethod;
  mode: QRMode;
  m: number;
  n: number;
  rank: number;
  fullColumnRank: boolean;
  Q: NumMatrix;
  R: NumMatrix;
  orthogonalityError: number;
  reconstructionError: number;
  isUpperTriangular: boolean;
  positiveDiagonalNormalized: boolean;
  frames: GramSchmidtFrame[];
  explanation: string;
}

function isUpperTriangular(R: NumMatrix, tol = 1e-12): boolean {
  const scale = frobeniusNorm(R);
  const thr = Math.max(tol, matrixTol(R.length, R[0].length, scale));
  for (let i = 1; i < R.length; i++) {
    for (let j = 0; j < Math.min(i, R[i].length); j++) {
      if (Math.abs(R[i][j]) > thr) return false;
    }
  }
  return true;
}

/** Complete an orthonormal set of k columns in R^m to m columns using double-MGS on standard basis. */
function extendToFullQ(cols: NumVector[], m: number): NumMatrix {
  const basis = cols.map((c) => c.slice());
  for (let pass = 0; pass < 2 && basis.length < m; pass++) {
    for (let e = 0; e < m && basis.length < m; e++) {
      const cand = new Array<number>(m).fill(0);
      cand[e] = 1;
      for (let p = 0; p < 2; p++) {
        for (const b of basis) {
          const proj = dotNum(cand, b);
          for (let i = 0; i < m; i++) cand[i] -= proj * b[i];
        }
      }
      const nrm = norm2(cand);
      if (nrm > (pass === 0 ? 1e-6 : 1e-10)) {
        basis.push(cand.map((v) => v / nrm));
      }
    }
  }
  const Q = zeros(m, m);
  for (let j = 0; j < basis.length; j++) {
    for (let i = 0; i < m; i++) Q[i][j] = basis[j][i];
  }
  return Q;
}

function runGramSchmidt(
  A: readonly (readonly number[])[],
  modified: boolean,
  mode: QRMode
): QRFactorizationResult {
  const { m, n } = assertMatrix(A, 16, 16, "A");
  const k = Math.min(m, n);
  const scale = frobeniusNorm(A);
  const tol = matrixTol(m, n, scale);

  const qCols: NumVector[] = []; // accepted orthonormal columns (length <= min(m, n))
  const Rcols: NumVector[] = Array.from({ length: n }, () => new Array<number>(k).fill(0));
  const frames: GramSchmidtFrame[] = [];
  let rank = 0;

  for (let j = 0; j < n; j++) {
    const a = columnNum(A, j);
    const w = a.slice();

    frames.push({
      step: frames.length,
      column: j,
      action: "select",
      title: `Select column a${j + 1}`,
      detail: `Starting with a${j + 1} = (${a.map((x) => formatNum(x, 3)).join(", ")}). Norm = ${formatNum(norm2(a), 4)}.`,
      currentVec: a.slice(),
      residualVec: w.slice(),
      orthonormalCols: qCols.map((c) => c.slice()),
    });

    for (let i = 0; i < qCols.length; i++) {
      const qi = qCols[i];
      // CGS projects the original vector a; MGS projects the updated residual w.
      const rij = dotNum(qi, modified ? w : a);
      Rcols[j][i] = rij;
      for (let r = 0; r < m; r++) w[r] -= rij * qi[r];

      frames.push({
        step: frames.length,
        column: j,
        action: "project",
        title: `Remove projection onto q${i + 1}`,
        detail: `${modified ? "MGS" : "CGS"}: r${i + 1},${j + 1} = q${i + 1}ᵀ${modified ? "w" : "a"}${j + 1} = ${formatNum(rij, 4)}.`,
        currentVec: a.slice(),
        residualVec: w.slice(),
        orthonormalCols: qCols.map((c) => c.slice()),
        rEntry: { i, j, value: rij },
      });
    }

    const rNorm = norm2(w);
    frames.push({
      step: frames.length,
      column: j,
      action: "residual",
      title: `Inspect residual w${j + 1}`,
      detail: `Remaining orthogonal residual has norm ‖w${j + 1}‖ = ${formatNum(rNorm, 5)}.`,
      currentVec: a.slice(),
      residualVec: w.slice(),
      orthonormalCols: qCols.map((c) => c.slice()),
    });

    if (rNorm <= tol || qCols.length >= k) {
      if (j < k && qCols.length === j) {
        Rcols[j][j] = 0;
      }
      frames.push({
        step: frames.length,
        column: j,
        action: "dependent-skip",
        title: `Column a${j + 1} is dependent (or redundant)`,
        detail:
          rNorm <= tol
            ? `‖w${j + 1}‖ ≤ tol (${tol.toExponential(1)}), so a${j + 1} lies in the span of earlier columns. Skip normalization to avoid dividing by zero.`
            : `Already reached maximum basis size min(m, n) = ${k} in ℝ${m}; remaining column contributes to R without adding a new Q column.`,
        currentVec: a.slice(),
        residualVec: w.slice(),
        orthonormalCols: qCols.map((c) => c.slice()),
      });
    } else {
      const qNew = w.map((val) => val / rNorm);
      const rowIdx = qCols.length;
      qCols.push(qNew);
      Rcols[j][rowIdx] = rNorm;
      rank++;
      frames.push({
        step: frames.length,
        column: j,
        action: "normalize",
        title: `Normalize to form q${qCols.length}`,
        detail: `Set r${rowIdx + 1},${j + 1} = ‖w${j + 1}‖ = ${formatNum(rNorm, 4)} and q${qCols.length} = w${j + 1} / r${rowIdx + 1},${j + 1}.`,
        currentVec: a.slice(),
        residualVec: qNew.slice(),
        orthonormalCols: qCols.map((c) => c.slice()),
        rEntry: { i: rowIdx, j, value: rNorm },
      });
    }
  }

  let Q: NumMatrix;
  let R: NumMatrix;
  if (mode === "full") {
    Q = extendToFullQ(qCols, m);
    R = zeros(m, n);
    // Compute R = Q^T A for exact full alignment when rank-deficient or wide.
    const qtA = matMul(transposeNum(Q), A);
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        R[i][j] = i < rank ? Rcols[j][i] : i <= j && i < qCols.length ? qtA[i][j] : 0;
      }
    }
    if (rank < k) {
      // Ensure exact upper triangular form from completed basis.
      for (let i = 0; i < m; i++) {
        for (let j = 0; j < n; j++) {
          R[i][j] = i <= j ? qtA[i][j] : 0;
        }
      }
    }
  } else {
    // Reduced QR with k = min(m, n) columns in Q (completed if rank-deficient so Q^T Q = I).
    const fullQ = qCols.length < k ? extendToFullQ(qCols, m) : null;
    Q = zeros(m, k);
    for (let j = 0; j < k; j++) {
      const col = j < qCols.length ? qCols[j] : columnNum(fullQ!, j);
      for (let i = 0; i < m; i++) Q[i][j] = col[i];
    }
    R = zeros(k, n);
    for (let i = 0; i < k; i++) {
      for (let j = 0; j < n; j++) {
        R[i][j] = i <= j ? Rcols[j][i] : 0;
      }
    }
  }

  const fullColumnRank = rank === n;
  const positiveDiagonalNormalized =
    fullColumnRank && R.slice(0, n).every((row, i) => row[i] > 0);
  const orthoErr = orthogonalityError(Q);
  const reconErr = frobeniusNorm(matSub(A, matMul(Q, R)));

  let explanation: string;
  if (!fullColumnRank) {
    explanation = `Rank-deficient (${rank} < ${n} columns): some columns are linear combinations of earlier ones. Zero entries appear on the diagonal of R, and Q is completed to an orthonormal basis with zero rows/nonunique orthogonal directions.`;
  } else if (positiveDiagonalNormalized) {
    explanation = `${modified ? "Modified" : "Classical"} Gram–Schmidt produced full column rank with positive diagonal entries in R. Under the condition Rᵢᵢ > 0, the reduced QR factorization is mathematically unique.`;
  } else {
    explanation = "Valid QR factorization. Remember multiplying column j of Q and row j of R by −1 yields another equally valid QR factorization.";
  }

  return {
    method: modified ? "mgs" : "cgs",
    mode,
    m,
    n,
    rank,
    fullColumnRank,
    Q,
    R,
    orthogonalityError: orthoErr,
    reconstructionError: reconErr,
    isUpperTriangular: isUpperTriangular(R),
    positiveDiagonalNormalized,
    frames,
    explanation,
  };
}

export function qrFactorize(
  A: readonly (readonly number[])[],
  method: QRMethod = "householder",
  mode: QRMode = "reduced"
): QRFactorizationResult {
  if (method === "cgs") return runGramSchmidt(A, false, mode);
  if (method === "mgs") return runGramSchmidt(A, true, mode);

  const { m, n } = assertMatrix(A, 16, 16, "A");
  const hh = householderQR(A);
  const Q = mode === "full" ? hh.Q : hh.Q1;
  const R = mode === "full" ? hh.R : hh.R1;
  const scale = frobeniusNorm(A);
  const tol = matrixTol(m, n, scale);
  let rank = 0;
  for (let i = 0; i < Math.min(m, n); i++) {
    if (Math.abs(R[i][i]) > tol) rank++;
  }
  const fullColumnRank = rank === n;
  const positiveDiagonalNormalized =
    fullColumnRank && R.slice(0, n).every((row, i) => row[i] > 0);
  const orthoErr = orthogonalityError(Q);
  const reconErr = frobeniusNorm(matSub(A, matMul(Q, R)));

  return {
    method: "householder",
    mode,
    m,
    n,
    rank,
    fullColumnRank,
    Q,
    R,
    orthogonalityError: orthoErr,
    reconstructionError: reconErr,
    isUpperTriangular: isUpperTriangular(R),
    positiveDiagonalNormalized,
    frames: [],
    explanation:
      "Householder QR applies orthogonal reflections H = I − 2vvᵀ directly to A. It achieves near machine-precision orthogonality even on severely ill-conditioned matrices where both CGS and MGS lose orthogonality.",
  };
}

export interface StabilityComparison {
  family: "lauchli" | "hilbert";
  parameterLabel: string;
  matrix: NumMatrix;
  results: {
    method: QRMethod;
    label: string;
    orthogonalityError: number;
    reconstructionError: number;
  }[];
  explanation: string;
}

export function stabilityExperiment(
  logEps: number,
  family: "lauchli" | "hilbert" = "lauchli"
): StabilityComparison {
  let matrix: NumMatrix;
  let parameterLabel: string;

  if (family === "lauchli") {
    const clamped = Math.max(-9, Math.min(-1, logEps));
    const eps = Math.pow(10, clamped);
    matrix = [
      [1, 1, 1],
      [eps, 0, 0],
      [0, eps, 0],
      [0, 0, eps],
    ];
    parameterLabel = `ε = 10^(${clamped}) ≈ ${eps.toExponential(1)}`;
  } else {
    // 5x5 Hilbert matrix (progressively worse conditioned than 4x4)
    const size = Math.max(3, Math.min(7, Math.round(Math.abs(logEps) <= 7 ? Math.max(3, Math.min(7, Math.round(logEps))) : 5)));
    matrix = Array.from({ length: size }, (_, i) =>
      Array.from({ length: size }, (_, j) => 1 / (i + j + 1))
    );
    parameterLabel = `${size} × ${size} Hilbert matrix Hᵢⱼ = 1 / (i + j − 1)`;
  }

  const cgs = qrFactorize(matrix, "cgs", "reduced");
  const mgs = qrFactorize(matrix, "mgs", "reduced");
  const hh = qrFactorize(matrix, "householder", "reduced");

  const explanation =
    family === "lauchli"
      ? "On the Läuchli matrix, as ε shrinks below √(machine epsilon) ≈ 1.5×10⁻⁸, CGS catastrophically loses orthogonality in QᵀQ because subtracting projections cancels the leading 1. MGS delays loss of orthogonality here, while Householder stays near 10⁻¹⁶."
      : "Even Modified Gram–Schmidt loses orthogonality proportionally to κ(A) × ε_mach! On ill-conditioned Hilbert matrices, MGS does NOT eliminate numerical instability—only re-orthogonalization or Householder QR preserves full orthogonality.";

  return {
    family,
    parameterLabel,
    matrix,
    results: [
      { method: "cgs", label: "Classical Gram–Schmidt (CGS)", orthogonalityError: cgs.orthogonalityError, reconstructionError: cgs.reconstructionError },
      { method: "mgs", label: "Modified Gram–Schmidt (MGS)", orthogonalityError: mgs.orthogonalityError, reconstructionError: mgs.reconstructionError },
      { method: "householder", label: "Householder QR", orthogonalityError: hh.orthogonalityError, reconstructionError: hh.reconstructionError },
    ],
    explanation,
  };
}

/** Invariant-based grading accepting sign-flipped equivalent valid QR factorizations. */
export function gradeQrCandidate(
  A: NumMatrix,
  Q: NumMatrix,
  R: NumMatrix,
  tol = 1e-6
): { ok: boolean; message: string; orthoErr: number; reconErr: number } {
  try {
    const { m, n } = assertMatrix(A, 16, 16, "A");
    const { m: qm, n: qn } = assertMatrix(Q, 16, 16, "Q");
    const { m: rm, n: rn } = assertMatrix(R, 16, 16, "R");
    if (qm !== m || qn !== rm || rn !== n) {
      return { ok: false, message: `Dimension mismatch: Q is ${qm}×${qn}, R is ${rm}×${rn}, expected compatibility with A (${m}×${n}).`, orthoErr: Infinity, reconErr: Infinity };
    }
    const orthoErr = orthogonalityError(Q);
    const reconErr = frobeniusNorm(matSub(A, matMul(Q, R)));
    const scale = Math.max(1, frobeniusNorm(A));
    if (!isUpperTriangular(R, tol)) {
      return { ok: false, message: "R is not upper triangular: entries strictly below the main diagonal must vanish.", orthoErr, reconErr };
    }
    if (orthoErr > tol) {
      return { ok: false, message: `Columns of Q are not orthonormal: ‖QᵀQ − I‖_F = ${orthoErr.toExponential(2)}.`, orthoErr, reconErr };
    }
    if (reconErr > tol * scale) {
      return { ok: false, message: `QR does not reconstruct A: ‖A − QR‖_F = ${reconErr.toExponential(2)}.`, orthoErr, reconErr };
    }
    return {
      ok: true,
      message: "Valid QR factorization! Any sign-flipped column/row pair (Q D, D R) with D = diag(±1) satisfies all three invariants.",
      orthoErr,
      reconErr,
    };
  } catch (e) {
    return { ok: false, message: (e as Error).message, orthoErr: Infinity, reconErr: Infinity };
  }
}

export const QR_PRESETS: Record<string, NumMatrix> = {
  "3×2 Tall": [[1, 1], [1, 0], [0, 1]],
  "2×2 Planar": [[3, 1], [4, 2]],
  "3×3 Full": [[1, 1, 0], [1, 0, 1], [0, 1, 1]],
  "Dependent": [[1, 2, 3], [2, 4, 6], [1, 2, 3]],
  "Wide 2×3": [[1, 2, 1], [0, 1, 2]],
  "Zero": [[0, 0], [0, 0], [0, 0]],
};

export function qrQuestion(index: number) {
  const rng = createRng("r17-qr-" + index);
  const kind = index % 4;
  switch (kind) {
    case 0: {
      // Exact R_11 = ||a_1|| for 3-4-5 / 5-12-13 / 6-8-10 style columns
      const triples = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17]];
      const [a, b, c] = rng.pick(triples);
      return {
        prompt: `In reduced QR of A with first column a₁ = (${a}, ${b})ᵀ, what is R₁₁ = ‖a₁‖₂ (with positive diagonal convention)?`,
        answer: String(c),
        hint: "R₁₁ is the Euclidean length of the first column: √(a² + b²).",
        reason: `‖(${a}, ${b})‖ = √(${a * a} + ${b * b}) = ${c}.`,
      };
    }
    case 1: {
      // R_12 = q_1^T a_2
      const a1: [number, number] = [3, 4]; // norm 5
      const a2: [number, number] = [rng.pick([-5, 0, 5, 10]), rng.pick([-5, 0, 5])];
      const dot = a1[0] * a2[0] + a1[1] * a2[1];
      const ans = dot / 5;
      return {
        prompt: `If q₁ = (3/5, 4/5)ᵀ and a₂ = (${a2[0]}, ${a2[1]})ᵀ, find R₁₂ = q₁ᵀa₂.`,
        answer: String(ans),
        hint: "Compute the dot product of the unit vector q₁ with column a₂.",
        reason: `(3/5)(${a2[0]}) + (4/5)(${a2[1]}) = ${dot}/5 = ${ans}.`,
      };
    }
    case 2: {
      // Orthogonalization residual
      const q1: [number, number] = [1, 0];
      const x = rng.int(-4, 4);
      const y = rng.pick([1, 2, 3, -2, -3]);
      return {
        prompt: `After removing the projection of a₂ = (${x}, ${y})ᵀ onto q₁ = (1, 0)ᵀ, what is the norm ‖w₂‖ of the orthogonal residual (= R₂₂)?`,
        answer: String(Math.abs(y)),
        hint: "Subtract (q₁ᵀa₂)q₁ from a₂, then take the Euclidean length (always nonnegative).",
        reason: `w₂ = (${x}, ${y}) − (${x}, 0) = (0, ${y}), so R₂₂ = ‖w₂‖ = ${Math.abs(y)}.`,
      };
    }
    default: {
      // Number of sign ambiguities / shapes
      const m = rng.int(3, 6);
      const n = rng.int(2, m);
      return {
        prompt: `For a full-column-rank ${m} × ${n} matrix, how many columns does Q have in the reduced QR factorization?`,
        answer: String(n),
        hint: "Reduced QR retains one orthonormal column per column of A (matching the rank when full column rank).",
        reason: `Reduced Q is ${m} × ${n} and reduced R is ${n} × ${n}. Full QR would use Q of size ${m} × ${m}.`,
      };
    }
  }
}

export function parseQrParams(params: URLSearchParams): { tab: number; preset: string; mode: QRMode; logEps: number } {
  const t = Number(params.get("tab") ?? "0");
  const tab = Number.isInteger(t) && t >= 0 && t <= 3 ? t : 0;
  const p = params.get("preset") ?? "3×2 Tall";
  const preset = Object.hasOwn(QR_PRESETS, p) ? p : "3×2 Tall";
  const mode: QRMode = params.get("mode") === "full" ? "full" : "reduced";
  const le = Number(params.get("eps") ?? "-8");
  const logEps = Number.isFinite(le) ? Math.max(-9, Math.min(-1, Math.round(le))) : -8;
  return { tab, preset, mode, logEps };
}
