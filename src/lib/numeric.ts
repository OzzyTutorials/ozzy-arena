// Shared validated IEEE-754 numerical linear algebra utilities.
// Pure functions with explicit dimension/finiteness checks and scale-aware tolerances.
// Do NOT use rounded display values to determine rank, orthogonality, or definiteness.

export type NumMatrix = number[][];
export type NumVector = number[];

export function assertVector(v: readonly number[], maxLen = 64, label = "vector"): void {
  if (!Array.isArray(v) || v.length < 1 || v.length > maxLen) {
    throw new RangeError(`Expected ${label} length between 1 and ${maxLen}.`);
  }
  for (let i = 0; i < v.length; i++) {
    if (typeof v[i] !== "number" || !Number.isFinite(v[i])) {
      throw new RangeError(`Nonfinite entry at ${label}[${i}].`);
    }
  }
}

export function assertMatrix(
  A: readonly (readonly number[])[],
  maxRows = 64,
  maxCols = 64,
  label = "matrix"
): { m: number; n: number } {
  if (!Array.isArray(A) || A.length < 1 || A.length > maxRows) {
    throw new RangeError(`Expected ${label} row count between 1 and ${maxRows}.`);
  }
  const n = A[0]?.length ?? 0;
  if (n < 1 || n > maxCols) {
    throw new RangeError(`Expected ${label} column count between 1 and ${maxCols}.`);
  }
  for (let i = 0; i < A.length; i++) {
    if (!Array.isArray(A[i]) || A[i].length !== n) {
      throw new RangeError(`Ragged ${label} at row ${i + 1}.`);
    }
    for (let j = 0; j < n; j++) {
      const val = A[i][j];
      if (typeof val !== "number" || !Number.isFinite(val)) {
        throw new RangeError(`Nonfinite entry at ${label}[${i}][${j}].`);
      }
    }
  }
  return { m: A.length, n };
}

/** Scale-aware numerical tolerance. Returns 0 when scale === 0 so exact zero stays rank 0. */
export function matrixTol(m: number, n: number, scale: number): number {
  if (!Number.isFinite(scale) || scale <= 0) return 0;
  return Math.max(m, n) * Number.EPSILON * scale * 16;
}

export function cloneMatrix(A: readonly (readonly number[])[]): NumMatrix {
  return A.map((row) => row.slice());
}

export function zeros(m: number, n: number): NumMatrix {
  return Array.from({ length: m }, () => new Array<number>(n).fill(0));
}

export function eyeNum(n: number): NumMatrix {
  const I = zeros(n, n);
  for (let i = 0; i < n; i++) I[i][i] = 1;
  return I;
}

export function transposeNum(A: readonly (readonly number[])[]): NumMatrix {
  const { m, n } = assertMatrix(A, 128, 128);
  const T = zeros(n, m);
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) T[j][i] = A[i][j];
  }
  return T;
}

export function matMul(A: readonly (readonly number[])[], B: readonly (readonly number[])[]): NumMatrix {
  const { m, n } = assertMatrix(A, 128, 128, "A");
  const { m: r, n: p } = assertMatrix(B, 128, 128, "B");
  if (n !== r) throw new RangeError(`Incompatible dimensions: ${m}x${n} and ${r}x${p}.`);
  const C = zeros(m, p);
  for (let i = 0; i < m; i++) {
    for (let k = 0; k < n; k++) {
      const aik = A[i][k];
      if (aik === 0) continue;
      for (let j = 0; j < p; j++) C[i][j] += aik * B[k][j];
    }
  }
  return C;
}

export function matVec(A: readonly (readonly number[])[], x: readonly number[]): NumVector {
  const { m, n } = assertMatrix(A, 128, 128, "A");
  assertVector(x, 128, "x");
  if (x.length !== n) throw new RangeError(`Expected vector length ${n}, got ${x.length}.`);
  const y = new Array<number>(m).fill(0);
  for (let i = 0; i < m; i++) {
    let sum = 0;
    for (let j = 0; j < n; j++) sum += A[i][j] * x[j];
    y[i] = sum;
  }
  return y;
}

export function dotNum(u: readonly number[], v: readonly number[]): number {
  assertVector(u, 128, "u");
  assertVector(v, 128, "v");
  if (u.length !== v.length) throw new RangeError("Vectors must share length.");
  let sum = 0;
  for (let i = 0; i < u.length; i++) sum += u[i] * v[i];
  return sum;
}

/** Overflow/underflow-safe Euclidean 2-norm. */
export function norm2(v: readonly number[]): number {
  assertVector(v, 128, "v");
  let scale = 0;
  for (let i = 0; i < v.length; i++) {
    const a = Math.abs(v[i]);
    if (a > scale) scale = a;
  }
  if (scale === 0) return 0;
  let sum = 0;
  for (let i = 0; i < v.length; i++) {
    const t = v[i] / scale;
    sum += t * t;
  }
  return scale * Math.sqrt(sum);
}

/** Overflow/underflow-safe Frobenius norm. */
export function frobeniusNorm(A: readonly (readonly number[])[]): number {
  const { m, n } = assertMatrix(A, 128, 128);
  let scale = 0;
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      const a = Math.abs(A[i][j]);
      if (a > scale) scale = a;
    }
  }
  if (scale === 0) return 0;
  let sum = 0;
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      const t = A[i][j] / scale;
      sum += t * t;
    }
  }
  return scale * Math.sqrt(sum);
}

export function matSub(A: readonly (readonly number[])[], B: readonly (readonly number[])[]): NumMatrix {
  const { m, n } = assertMatrix(A, 128, 128, "A");
  const { m: m2, n: n2 } = assertMatrix(B, 128, 128, "B");
  if (m !== m2 || n !== n2) throw new RangeError("Matrix dimensions must match.");
  return A.map((row, i) => row.map((val, j) => val - B[i][j]));
}

export function columnNum(A: readonly (readonly number[])[], j: number): NumVector {
  return A.map((row) => row[j]);
}

export function cleanZero(x: number, tol = 0): number {
  if (x === 0 || (tol > 0 && Math.abs(x) <= tol)) return 0;
  return Object.is(x, -0) ? 0 : x;
}

export function formatNum(x: number, digits = 4): string {
  if (!Number.isFinite(x)) return String(x);
  if (Math.abs(x) === 0) return "0";
  if (Math.abs(x) < 1e-4 || Math.abs(x) >= 1e5) return x.toExponential(Math.max(1, digits - 1));
  const rounded = Number(x.toFixed(digits));
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

export function symmetrize(A: readonly (readonly number[])[]): {
  sym: NumMatrix;
  skew: NumMatrix;
  isSymmetric: boolean;
  asymmetryNorm: number;
} {
  const { m, n } = assertMatrix(A, 64, 64);
  if (m !== n) throw new RangeError("Symmetry requires a square matrix.");
  const sym = zeros(n, n);
  const skew = zeros(n, n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      sym[i][j] = 0.5 * (A[i][j] + A[j][i]);
      skew[i][j] = 0.5 * (A[i][j] - A[j][i]);
    }
  }
  const asymmetryNorm = frobeniusNorm(skew);
  const scale = frobeniusNorm(A);
  const isSymmetric = asymmetryNorm <= matrixTol(n, n, scale);
  return { sym, skew, isSymmetric, asymmetryNorm };
}

export function orthogonalityError(Q: readonly (readonly number[])[]): number {
  const QtQ = matMul(transposeNum(Q), Q);
  const I = eyeNum(QtQ.length);
  return frobeniusNorm(matSub(QtQ, I));
}

export interface HouseholderQRResult {
  Q: NumMatrix;
  R: NumMatrix;
  Q1: NumMatrix;
  R1: NumMatrix;
  orthogonalityError: number;
  reconstructionError: number;
}

/**
 * Full and reduced Householder QR factorization for any m x n matrix (m, n >= 1).
 * Uses cancellation-free sign choice u[0] = x[0] + sign(x[0]) * ||x||_2.
 */
export function householderQR(A: readonly (readonly number[])[]): HouseholderQRResult {
  const { m, n } = assertMatrix(A, 64, 64, "A");
  const R = cloneMatrix(A);
  const Q = eyeNum(m);
  const steps = Math.min(m, n);

  for (let k = 0; k < steps; k++) {
    const x = new Array<number>(m - k);
    for (let i = k; i < m; i++) x[i - k] = R[i][k];
    const xNorm = norm2(x);
    if (xNorm === 0) continue;

    // Only apply reflector if subdiagonal entries are nonzero.
    let subNorm = 0;
    for (let i = 1; i < x.length; i++) subNorm = Math.hypot(subNorm, x[i]);
    if (subNorm === 0) continue;

    const v = x.slice();
    const sign = x[0] >= 0 ? 1 : -1;
    v[0] = x[0] + sign * xNorm;
    const vNorm = norm2(v);
    if (vNorm === 0) continue;
    for (let i = 0; i < v.length; i++) v[i] /= vNorm;

    // Apply H = I - 2 v v^T from the left to R[k:m, k:n].
    for (let j = k; j < n; j++) {
      let s = 0;
      for (let i = k; i < m; i++) s += v[i - k] * R[i][j];
      const twoS = 2 * s;
      for (let i = k; i < m; i++) R[i][j] -= twoS * v[i - k];
    }
    // Explicitly zero below diagonal for exact upper-triangular structure.
    for (let i = k + 1; i < m; i++) R[i][k] = 0;

    // Accumulate Q = Q H from the right on Q[0:m, k:m].
    for (let i = 0; i < m; i++) {
      let s = 0;
      for (let j = k; j < m; j++) s += Q[i][j] * v[j - k];
      const twoS = 2 * s;
      for (let j = k; j < m; j++) Q[i][j] -= twoS * v[j - k];
    }
  }

  const Q1 = Q.map((row) => row.slice(0, steps));
  const R1 = R.slice(0, steps).map((row) => row.slice());
  return {
    Q,
    R,
    Q1,
    R1,
    orthogonalityError: orthogonalityError(Q),
    reconstructionError: frobeniusNorm(matSub(A, matMul(Q, R))),
  };
}

/**
 * Solve R x = b where R is upper triangular (n x n) with nonzero diagonal.
 */
export function backSubstitute(R: readonly (readonly number[])[], b: readonly number[]): NumVector {
  const { m, n } = assertMatrix(R, 64, 64, "R");
  assertVector(b, 64, "b");
  if (m < n || b.length < n) throw new RangeError("Incompatible dimensions for back substitution.");
  let maxDiag = 0;
  for (let i = 0; i < n; i++) maxDiag = Math.max(maxDiag, Math.abs(R[i][i]));
  const tol = matrixTol(n, n, maxDiag);
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    if (Math.abs(R[i][i]) <= tol) {
      throw new Error(`Zero or numerically zero diagonal entry at R[${i}][${i}].`);
    }
    let rhs = b[i];
    for (let j = i + 1; j < n; j++) rhs -= R[i][j] * x[j];
    x[i] = rhs / R[i][i];
  }
  return x;
}

/**
 * Solve a square nonsingular system A x = b via Householder QR (never explicit inverse).
 */
export function solveLinearQR(A: readonly (readonly number[])[], b: readonly number[]): NumVector {
  const { m, n } = assertMatrix(A, 64, 64, "A");
  if (m !== n) throw new RangeError("Expected a square matrix.");
  const { Q1, R1 } = householderQR(A);
  const qty = matVec(transposeNum(Q1), b);
  return backSubstitute(R1, qty);
}

/**
 * Solve A x = b with Gaussian elimination with partial pivoting (for normal-equations conditioning comparisons only).
 */
export function solveGaussianPP(A: readonly (readonly number[])[], b: readonly number[]): NumVector {
  const { m, n } = assertMatrix(A, 64, 64, "A");
  assertVector(b, 64, "b");
  if (m !== n || b.length !== n) throw new RangeError("Expected matching square system.");
  const M = cloneMatrix(A);
  const rhs = b.slice();
  let scale = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) scale = Math.max(scale, Math.abs(M[i][j]));
  }
  const tol = n * Number.EPSILON * scale;

  for (let k = 0; k < n; k++) {
    let best = k;
    let bestVal = Math.abs(M[k][k]);
    for (let i = k + 1; i < n; i++) {
      const av = Math.abs(M[i][k]);
      if (av > bestVal) {
        bestVal = av;
        best = i;
      }
    }
    if (bestVal <= tol) {
      throw new Error("Matrix is singular or numerically singular in floating-point elimination.");
    }
    if (best !== k) {
      [M[k], M[best]] = [M[best], M[k]];
      [rhs[k], rhs[best]] = [rhs[best], rhs[k]];
    }
    for (let i = k + 1; i < n; i++) {
      const factor = M[i][k] / M[k][k];
      M[i][k] = 0;
      for (let j = k + 1; j < n; j++) M[i][j] -= factor * M[k][j];
      rhs[i] -= factor * rhs[k];
    }
  }
  return backSubstitute(M, rhs);
}

export interface JacobiSymmetricResult {
  eigenvalues: NumVector;
  Q: NumMatrix;
  iterations: number;
  orthogonalityError: number;
  reconstructionError: number;
}

/**
 * Cyclic Jacobi eigensolver for real symmetric n x n matrices (1 <= n <= 16).
 * Returns eigenvalues sorted descending and orthonormal eigenvector columns Q.
 */
export function jacobiSymmetric(A: readonly (readonly number[])[]): JacobiSymmetricResult {
  const { m, n } = assertMatrix(A, 16, 16, "A");
  if (m !== n) throw new RangeError("Symmetric eigensolver requires a square matrix.");
  const { sym, isSymmetric } = symmetrize(A);
  if (!isSymmetric) {
    throw new RangeError("Input matrix is not symmetric within scale-aware tolerance.");
  }
  const S = cloneMatrix(sym);
  const V = eyeNum(n);
  const scale = frobeniusNorm(S);
  const tol = scale === 0 ? 0 : Number.EPSILON * scale * 0.5;
  const maxSweeps = 100;
  let iterations = 0;

  if (n > 1 && scale > 0) {
    for (let sweep = 0; sweep < maxSweeps; sweep++) {
      let offNorm = 0;
      for (let p = 0; p < n - 1; p++) {
        for (let q = p + 1; q < n; q++) {
          offNorm = Math.hypot(offNorm, S[p][q]);
        }
      }
      if (offNorm <= tol) break;
      iterations++;

      for (let p = 0; p < n - 1; p++) {
        for (let q = p + 1; q < n; q++) {
          const apq = S[p][q];
          if (Math.abs(apq) <= tol * 1e-2) continue;
          const app = S[p][p];
          const aqq = S[q][q];
          const tau = (aqq - app) / (2 * apq);
          const t =
            tau >= 0
              ? 1 / (tau + Math.hypot(1, tau))
              : -1 / (-tau + Math.hypot(1, tau));
          const c = 1 / Math.hypot(1, t);
          const s = t * c;

          S[p][p] = app - t * apq;
          S[q][q] = aqq + t * apq;
          S[p][q] = 0;
          S[q][p] = 0;

          for (let r = 0; r < n; r++) {
            if (r === p || r === q) continue;
            const srp = S[r][p];
            const srq = S[r][q];
            S[r][p] = c * srp - s * srq;
            S[p][r] = S[r][p];
            S[r][q] = s * srp + c * srq;
            S[q][r] = S[r][q];
          }
          for (let r = 0; r < n; r++) {
            const vrp = V[r][p];
            const vrq = V[r][q];
            V[r][p] = c * vrp - s * vrq;
            V[r][q] = s * vrp + c * vrq;
          }
        }
      }
    }
  }

  // Sort eigenvalues descending and canonicalize leading nonzero entry sign per column.
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => S[b][b] - S[a][a]);
  const eigenvalues = order.map((idx) => cleanZero(S[idx][idx]));
  const Q = zeros(n, n);
  for (let col = 0; col < n; col++) {
    const src = order[col];
    let maxAbs = -1;
    let maxSign = 1;
    for (let row = 0; row < n; row++) {
      const val = V[row][src];
      if (Math.abs(val) > maxAbs + 1e-12) {
        maxAbs = Math.abs(val);
        maxSign = val >= 0 ? 1 : -1;
      }
    }
    for (let row = 0; row < n; row++) Q[row][col] = V[row][src] * maxSign;
  }

  const reconstructed = zeros(n, n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      let sum = 0;
      for (let k = 0; k < n; k++) sum += Q[i][k] * eigenvalues[k] * Q[j][k];
      reconstructed[i][j] = sum;
    }
  }

  return {
    eigenvalues,
    Q,
    iterations,
    orthogonalityError: orthogonalityError(Q),
    reconstructionError: frobeniusNorm(matSub(sym, reconstructed)),
  };
}

/** Complete an orthonormal set of r vectors in R^m to a full m x m orthonormal matrix via Householder/MGS. */
function completeOrthonormalBasis(cols: NumVector[], m: number): NumMatrix {
  const basis: NumVector[] = cols.map((c) => c.slice());
  // Double-orthogonalize candidate standard basis vectors against current basis.
  for (let e = 0; e < m && basis.length < m; e++) {
    let bestVec: NumVector | null = null;
    let bestNorm = -1;
    // Try standard basis vector e first (or pick best remaining if needed).
    const cand = new Array<number>(m).fill(0);
    cand[e] = 1;
    for (let pass = 0; pass < 2; pass++) {
      for (const b of basis) {
        const proj = dotNum(cand, b);
        for (let i = 0; i < m; i++) cand[i] -= proj * b[i];
      }
    }
    const nrm = norm2(cand);
    if (nrm > 1e-6) {
      bestVec = cand.map((val) => val / nrm);
      bestNorm = nrm;
    }
    if (bestVec && bestNorm > 0) basis.push(bestVec);
  }
  // Fallback sweep if any basis vectors were nearly aligned with earlier standard axes.
  let guard = 0;
  while (basis.length < m && guard < m) {
    const e = guard++;
    const cand = new Array<number>(m).fill(0);
    cand[e] = 1;
    for (let pass = 0; pass < 2; pass++) {
      for (const b of basis) {
        const proj = dotNum(cand, b);
        for (let i = 0; i < m; i++) cand[i] -= proj * b[i];
      }
    }
    const nrm = norm2(cand);
    if (nrm > 1e-10) basis.push(cand.map((val) => val / nrm));
  }
  const M = zeros(m, m);
  for (let j = 0; j < basis.length; j++) {
    for (let i = 0; i < m; i++) M[i][j] = basis[j][i];
  }
  return M;
}

export interface SVDResult {
  m: number;
  n: number;
  U: NumMatrix; // m x m
  S: NumVector; // length min(m, n), sorted descending, nonnegative
  V: NumMatrix; // n x n
  Ur: NumMatrix; // reduced m x k (k = min(m, n))
  Vr: NumMatrix; // reduced n x k
  Uc: NumMatrix; // compact m x r (r = numerical rank)
  Sc: NumVector; // compact length r
  Vc: NumMatrix; // compact n x r
  rank: number;
  tol: number;
  condition2: number;
  frobeniusNorm: number;
  spectralNorm: number;
  pinv: NumMatrix; // n x m Moore-Penrose pseudoinverse
  reconstructionError: number;
  uOrthogonalityError: number;
  vOrthogonalityError: number;
}

function buildSigmaMatrix(m: number, n: number, s: readonly number[]): NumMatrix {
  const Sigma = zeros(m, n);
  for (let i = 0; i < Math.min(m, n, s.length); i++) Sigma[i][i] = s[i];
  return Sigma;
}

function canonicalizeSign(u: NumVector, v: NumVector): void {
  const pivot = u.reduce(
    (best, val, i) => (Math.abs(val) > Math.abs(best.val) + 1e-12 ? { val, i } : best),
    { val: u[0], i: 0 }
  );
  if (pivot.val < 0) {
    for (let i = 0; i < u.length; i++) u[i] = -u[i];
    for (let j = 0; j < v.length; j++) v[j] = -v[j];
  }
}

/**
 * One-sided Jacobi SVD for rectangular m x n matrices (1 <= m, n <= 64).
 * Never forms A^T A, preserving tiny singular values and high conditioning.
 */
export function jacobiSVD(A: readonly (readonly number[])[]): SVDResult {
  const { m, n } = assertMatrix(A, 64, 64, "A");
  if (m < n) {
    // Compute SVD of A^T = V_t Sigma U_t^T, then A = U_t Sigma V_t^T.
    const trans = jacobiSVD(transposeNum(A));
    const Sigma = buildSigmaMatrix(m, n, trans.S);
    const reconErr = frobeniusNorm(matSub(A, matMul(matMul(trans.V, Sigma), transposeNum(trans.U))));
    return {
      m,
      n,
      U: trans.V,
      S: trans.S,
      V: trans.U,
      Ur: trans.Vr,
      Vr: trans.Ur,
      Uc: trans.Vc,
      Sc: trans.Sc,
      Vc: trans.Uc,
      rank: trans.rank,
      tol: trans.tol,
      condition2: trans.condition2,
      frobeniusNorm: trans.frobeniusNorm,
      spectralNorm: trans.spectralNorm,
      pinv: transposeNum(trans.pinv),
      reconstructionError: reconErr,
      uOrthogonalityError: trans.vOrthogonalityError,
      vOrthogonalityError: trans.uOrthogonalityError,
    };
  }

  // Tall or square case: m >= n.
  // Scale matrix by max abs entry to prevent overflow/underflow in column dot products.
  let maxAbs = 0;
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      const a = Math.abs(A[i][j]);
      if (a > maxAbs) maxAbs = a;
    }
  }
  const fNorm = frobeniusNorm(A);

  if (maxAbs === 0) {
    const U = eyeNum(m);
    const V = eyeNum(n);
    const S = new Array<number>(n).fill(0);
    return {
      m,
      n,
      U,
      S,
      V,
      Ur: U.map((r) => r.slice(0, n)),
      Vr: cloneMatrix(V),
      Uc: Array.from({ length: m }, () => []),
      Sc: [],
      Vc: Array.from({ length: n }, () => []),
      rank: 0,
      tol: 0,
      condition2: Infinity,
      frobeniusNorm: 0,
      spectralNorm: 0,
      pinv: zeros(n, m),
      reconstructionError: 0,
      uOrthogonalityError: 0,
      vOrthogonalityError: 0,
    };
  }

  const W = A.map((row) => row.map((v) => v / maxAbs));
  const V = eyeNum(n);
  const convTol = Number.EPSILON * 2;
  const maxSweeps = 80;

  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    let converged = true;
    for (let p = 0; p < n - 1; p++) {
      for (let q = p + 1; q < n; q++) {
        let app = 0;
        let aqq = 0;
        let apq = 0;
        for (let i = 0; i < m; i++) {
          const wp = W[i][p];
          const wq = W[i][q];
          app += wp * wp;
          aqq += wq * wq;
          apq += wp * wq;
        }
        if (app === 0 || aqq === 0) continue;
        const denom = Math.sqrt(app * aqq);
        if (Math.abs(apq) <= convTol * denom) continue;
        converged = false;

        const zeta = (aqq - app) / (2 * apq);
        const t =
          zeta >= 0
            ? 1 / (zeta + Math.hypot(1, zeta))
            : -1 / (-zeta + Math.hypot(1, zeta));
        const c = 1 / Math.hypot(1, t);
        const s = t * c;

        for (let i = 0; i < m; i++) {
          const wp = W[i][p];
          const wq = W[i][q];
          W[i][p] = c * wp - s * wq;
          W[i][q] = s * wp + c * wq;
        }
        for (let i = 0; i < n; i++) {
          const vp = V[i][p];
          const vq = V[i][q];
          V[i][p] = c * vp - s * vq;
          V[i][q] = s * vp + c * vq;
        }
      }
    }
    if (converged) break;
  }

  // Extract singular values (unscaled) and sort descending.
  const rawSigmas = Array.from({ length: n }, (_, j) => norm2(columnNum(W, j)) * maxAbs);
  const order = Array.from({ length: n }, (_, j) => j).sort((a, b) => rawSigmas[b] - rawSigmas[a]);
  const S = order.map((j) => rawSigmas[j]);
  const sigma1 = S[0] ?? 0;
  const tol = matrixTol(m, n, sigma1);
  let rank = 0;
  for (let j = 0; j < n; j++) {
    if (S[j] > tol) rank++;
  }

  const sortedVCols: NumVector[] = order.map((j) => columnNum(V, j));
  const uCols: NumVector[] = [];
  for (let j = 0; j < rank; j++) {
    const src = order[j];
    const scaledCol = columnNum(W, src);
    const colNorm = norm2(scaledCol);
    const u = scaledCol.map((val) => val / colNorm);
    // Re-orthogonalize against earlier accepted left singular vectors for full precision.
    for (let pass = 0; pass < 2; pass++) {
      for (const prev of uCols) {
        const proj = dotNum(u, prev);
        for (let i = 0; i < m; i++) u[i] -= proj * prev[i];
      }
      const nrm = norm2(u);
      if (nrm > 0) for (let i = 0; i < m; i++) u[i] /= nrm;
    }
    canonicalizeSign(u, sortedVCols[j]);
    uCols.push(u);
  }

  const fullU = completeOrthonormalBasis(uCols, m);
  const fullV = zeros(n, n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) fullV[i][j] = sortedVCols[j][i];
  }

  const Ur = fullU.map((row) => row.slice(0, n));
  const Vr = cloneMatrix(fullV);
  const Uc = fullU.map((row) => row.slice(0, rank));
  const Sc = S.slice(0, rank);
  const Vc = fullV.map((row) => row.slice(0, rank));

  const pinv = zeros(n, m);
  for (let k = 0; k < rank; k++) {
    const invS = 1 / Sc[k];
    for (let i = 0; i < n; i++) {
      const vik = Vc[i][k] * invS;
      for (let j = 0; j < m; j++) {
        pinv[i][j] += vik * Uc[j][k];
      }
    }
  }

  const condition2 =
    rank === 0 || rank < Math.min(m, n)
      ? Infinity
      : S[0] / S[rank - 1];

  const Sigma = buildSigmaMatrix(m, n, S);
  const reconstructionError = frobeniusNorm(matSub(A, matMul(matMul(fullU, Sigma), transposeNum(fullV))));

  return {
    m,
    n,
    U: fullU,
    S,
    V: fullV,
    Ur,
    Vr,
    Uc,
    Sc,
    Vc,
    rank,
    tol,
    condition2,
    frobeniusNorm: fNorm,
    spectralNorm: sigma1,
    pinv,
    reconstructionError,
    uOrthogonalityError: orthogonalityError(fullU),
    vOrthogonalityError: orthogonalityError(fullV),
  };
}
