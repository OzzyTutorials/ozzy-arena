// Exact rational arithmetic for Orthogonality, Orthogonal Complements, and Projections (R16).
// Supports small classroom vectors/matrices (dimension 1–4) with optional positive diagonal weights.
import { canonical, exact, inspect, type Grid } from "@/lib/linear";
import { column, grid, multiply, same, transpose } from "@/lib/matrices";
import { fourSpaces } from "@/lib/fundamental";
import { createRng } from "@/lib/prng";

export const projectionsPath = "/linear-algebra/orthogonality";

const { rational, display, plus, difference, product, divide } = exact;

const zeroQ = rational("0");
const oneQ = rational("1");

function neg(a: string): string {
  return display(difference(zeroQ, rational(a)));
}

function add(a: string, b: string): string {
  return display(plus(rational(a), rational(b)));
}

function sub(a: string, b: string): string {
  return display(difference(rational(a), rational(b)));
}

function mul(a: string, b: string): string {
  return display(product(rational(a), rational(b)));
}

function div(a: string, b: string): string {
  const q = rational(b);
  if (q.n === 0n) throw new RangeError("Division by zero.");
  return display(divide(rational(a), q));
}

export function rationalToNumber(raw: string): number {
  const q = rational(raw);
  return Number(q.n) / Number(q.d);
}

export function isZeroVector(v: string[]): boolean {
  return v.every((s) => rational(s).n === 0n);
}

export function defaultWeights(dim: number): string[] {
  return Array.from({ length: dim }, () => "1");
}

export function validateWeights(weights: string[] | undefined, dim: number): string[] {
  if (!weights) return defaultWeights(dim);
  if (weights.length !== dim) {
    throw new RangeError(`Expected ${dim} inner-product weights, got ${weights.length}.`);
  }
  return weights.map((raw, i) => {
    const val = canonical(raw);
    if (rational(val).n <= 0n) {
      throw new RangeError(`Weight w${i + 1} must be strictly positive for a valid inner product.`);
    }
    return val;
  });
}

function checkVector(raw: string[], maxLen = 4, label = "vector"): string[] {
  if (!raw.length || raw.length > maxLen) {
    throw new RangeError(`Expected ${label} length between 1 and ${maxLen}.`);
  }
  return raw.map((s) => canonical(s));
}

function checkMatrix(raw: Grid, maxRows = 4, maxCols = 4, label = "matrix"): Grid {
  const m = raw.length;
  const n = raw[0]?.length ?? 0;
  if (!m || !n || m > maxRows || n > maxCols || raw.some((r) => r.length !== n)) {
    throw new RangeError(`Expected ${label} dimensions between 1x1 and ${maxRows}x${maxCols}.`);
  }
  return raw.map((row) => row.map((s) => canonical(s)));
}

function diagMatrix(weights: string[]): Grid {
  const n = weights.length;
  return grid(n, n, (i, j) => (i === j ? weights[i] : "0"));
}

function invertExact(A: Grid): Grid | null {
  const n = A.length;
  if (n !== A[0].length) return null;
  const aug: Grid = A.map((row, i) => [
    ...row,
    ...Array.from({ length: n }, (_, j) => (i === j ? "1" : "0")),
  ]);
  // Perform Gauss-Jordan elimination over exact rationals (handles any n <= 4).
  const Q = aug.map((r) => r.map(rational));
  for (let col = 0; col < n; col++) {
    let pivotRow = -1;
    for (let r = col; r < n; r++) {
      if (Q[r][col].n !== 0n) {
        pivotRow = r;
        break;
      }
    }
    if (pivotRow === -1) return null;
    if (pivotRow !== col) [Q[col], Q[pivotRow]] = [Q[pivotRow], Q[col]];
    const pv = Q[col][col];
    Q[col] = Q[col].map((x) => divide(x, pv));
    for (let r = 0; r < n; r++) {
      if (r === col || Q[r][col].n === 0n) continue;
      const factor = Q[r][col];
      Q[r] = Q[r].map((x, j) => difference(x, product(factor, Q[col][j])));
    }
  }
  return Q.map((row) => row.slice(n).map(display));
}

export function weightedInner(uRaw: string[], vRaw: string[], weightsRaw?: string[]): string {
  const u = checkVector(uRaw, 8, "u");
  const v = checkVector(vRaw, 8, "v");
  if (u.length !== v.length) throw new RangeError("Vectors must have the same dimension.");
  const w = validateWeights(weightsRaw, u.length);
  let total = zeroQ;
  for (let i = 0; i < u.length; i++) {
    total = plus(total, product(product(rational(w[i]), rational(u[i])), rational(v[i])));
  }
  return display(total);
}

export function weightedNormSquared(uRaw: string[], weightsRaw?: string[]): string {
  return weightedInner(uRaw, uRaw, weightsRaw);
}

export interface VectorSetClassification {
  orthogonal: boolean;
  orthonormal: boolean;
  hasZeroVector: boolean;
  independent: boolean;
  pairwiseProducts: { i: number; j: number; value: string }[];
  squaredNorms: string[];
  explanation: string;
}

export function classifyVectorSet(vectorsRaw: Grid, weightsRaw?: string[]): VectorSetClassification {
  const n = vectorsRaw.length;
  if (!n) {
    return {
      orthogonal: true,
      orthonormal: true,
      hasZeroVector: false,
      independent: true,
      pairwiseProducts: [],
      squaredNorms: [],
      explanation: "The empty set is vacuously orthogonal, orthonormal, and linearly independent.",
    };
  }
  const dim = vectorsRaw[0].length;
  const vecs = vectorsRaw.map((v, i) => checkVector(v, 4, `v${i + 1}`));
  if (vecs.some((v) => v.length !== dim)) {
    throw new RangeError("All vectors in the set must share the same dimension.");
  }
  const w = validateWeights(weightsRaw, dim);
  const pairwiseProducts: { i: number; j: number; value: string }[] = [];
  let orthogonal = true;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const value = weightedInner(vecs[i], vecs[j], w);
      pairwiseProducts.push({ i, j, value });
      if (value !== "0") orthogonal = false;
    }
  }
  const squaredNorms = vecs.map((v) => weightedNormSquared(v, w));
  const hasZeroVector = squaredNorms.some((s) => s === "0");
  const orthonormal = orthogonal && squaredNorms.every((s) => s === "1");
  const systemRows = Array.from({ length: dim }, (_, r) => [...vecs.map((v) => v[r]), "0"]);
  const independent = inspect(systemRows).nullity === 0;

  let explanation: string;
  if (!orthogonal) {
    const bad = pairwiseProducts.find((p) => p.value !== "0")!;
    explanation = `Not orthogonal: ⟨v${bad.i + 1}, v${bad.j + 1}⟩ = ${bad.value} ≠ 0.`;
  } else if (hasZeroVector) {
    explanation =
      "Every pair has inner product 0, so the set satisfies pairwise orthogonality. However, the zero vector makes it linearly dependent and prevents normalization (it is not orthonormal).";
  } else if (orthonormal) {
    explanation = "Pairwise orthogonal and every vector has unit length (⟨vᵢ, vᵢ⟩ = 1). This set is orthonormal and automatically linearly independent.";
  } else {
    explanation = "Pairwise orthogonal with all vectors nonzero, so the set is linearly independent. Normalize each vector by dividing by its length to make it orthonormal.";
  }

  return { orthogonal, orthonormal, hasZeroVector, independent, pairwiseProducts, squaredNorms, explanation };
}

export type VectorProjectionResult =
  | { defined: false; reason: string }
  | {
      defined: true;
      scalar: string;
      projection: string[];
      residual: string[];
      innerWithDirection: string;
      vNormSquared: string;
      projNormSquared: string;
      residualNormSquared: string;
      pythagoreanHolds: boolean;
      projectionMatrix: Grid;
      weights: string[];
    };

export function projectOntoVector(
  vRaw: string[],
  uRaw: string[],
  weightsRaw?: string[]
): VectorProjectionResult {
  const v = checkVector(vRaw, 4, "v");
  const u = checkVector(uRaw, 4, "u");
  if (v.length !== u.length) throw new RangeError("Vectors v and u must have the same dimension.");
  const w = validateWeights(weightsRaw, u.length);
  const uu = weightedInner(u, u, w);
  if (uu === "0") {
    return {
      defined: false,
      reason:
        "The direction formula (⟨u, v⟩ / ⟨u, u⟩) u is undefined because u = 0 divides by zero. By contrast, projection onto the zero subspace {0} is well-defined and equals 0.",
    };
  }
  const uv = weightedInner(u, v, w);
  const scalar = div(uv, uu);
  const projection = u.map((ui) => mul(scalar, ui));
  const residual = v.map((vi, i) => sub(vi, projection[i]));
  const innerWithDirection = weightedInner(u, residual, w);
  const vNormSquared = weightedNormSquared(v, w);
  const projNormSquared = weightedNormSquared(projection, w);
  const residualNormSquared = weightedNormSquared(residual, w);
  const pythagoreanHolds = add(projNormSquared, residualNormSquared) === vNormSquared;

  // P = (u u^T W) / (u^T W u)
  const projectionMatrix = grid(u.length, u.length, (i, j) =>
    div(mul(mul(u[i], u[j]), w[j]), uu)
  );

  return {
    defined: true,
    scalar,
    projection,
    residual,
    innerWithDirection,
    vNormSquared,
    projNormSquared,
    residualNormSquared,
    pythagoreanHolds,
    projectionMatrix,
    weights: w,
  };
}

export interface SubspaceProjectionResult {
  m: number;
  n: number;
  rank: number;
  fullColumnRank: boolean;
  caseKind: "zero" | "proper" | "full";
  basisCols: Grid; // m x rank independent columns
  coefficients: string[]; // coefficients in basisCols
  projection: string[];
  residual: string[];
  projectionMatrix: Grid; // m x m
  isIdempotent: boolean;
  isEuclideanSymmetric: boolean;
  isWeightedSelfAdjoint: boolean;
  normalResidualZero: boolean;
  weights: string[];
  explanation: string;
}

export function projectOntoSubspace(
  bRaw: string[],
  columnsRaw: Grid,
  weightsRaw?: string[]
): SubspaceProjectionResult {
  const b = checkVector(bRaw, 4, "b");
  const m = b.length;
  const w = validateWeights(weightsRaw, m);
  const W = diagMatrix(w);

  // Empty column list represents the zero subspace {0}.
  if (!columnsRaw.length) {
    return {
      m,
      n: 0,
      rank: 0,
      fullColumnRank: true,
      caseKind: "zero",
      basisCols: [],
      coefficients: [],
      projection: b.map(() => "0"),
      residual: b.slice(),
      projectionMatrix: grid(m, m, () => "0"),
      isIdempotent: true,
      isEuclideanSymmetric: true,
      isWeightedSelfAdjoint: true,
      normalResidualZero: true,
      weights: w,
      explanation: "The zero subspace {0} contains only 0. Its projection matrix is P = 0 and the residual is b itself.",
    };
  }

  const A = checkMatrix(columnsRaw, 4, 4, "A");
  if (A.length !== m) throw new RangeError(`Expected matrix A with ${m} rows to match b.`);
  const n = A[0].length;
  const study = fourSpaces(A);
  const r = study.rank;
  const fullColumnRank = r === n;

  if (r === 0) {
    return {
      m,
      n,
      rank: 0,
      fullColumnRank: false,
      caseKind: "zero",
      basisCols: [],
      coefficients: [],
      projection: b.map(() => "0"),
      residual: b.slice(),
      projectionMatrix: grid(m, m, () => "0"),
      isIdempotent: true,
      isEuclideanSymmetric: true,
      isWeightedSelfAdjoint: true,
      normalResidualZero: true,
      weights: w,
      explanation: "All columns are zero, so Col(A) = {0}. The projection onto the zero subspace is 0 and P = 0 (note that AᵀWA is singular so (AᵀWA)⁻¹ does not exist).",
    };
  }

  // Extract pivot columns to form a full-column-rank basis matrix B (m x r).
  const B: Grid = Array.from({ length: m }, (_, i) =>
    study.forward.pivotCols.map((j) => A[i][j])
  );
  const BT = transpose(B);
  const BTWB = multiply(multiply(BT, W), B);
  const inv = invertExact(BTWB);
  if (!inv) {
    throw new Error("Gram matrix BᵀWB is unexpectedly singular.");
  }
  const BTWb = multiply(multiply(BT, W), b.map((s) => [s]));
  const coeff = multiply(inv, BTWb).map((row) => row[0]);
  const projection = multiply(B, coeff.map((s) => [s])).map((row) => row[0]);
  const residual = b.map((bi, i) => sub(bi, projection[i]));
  const P = multiply(multiply(B, inv), multiply(BT, W));
  const P2 = multiply(P, P);
  const PT = transpose(P);
  const WP = multiply(W, P);
  const PTW = multiply(PT, W);
  const ATWr = multiply(multiply(transpose(A), W), residual.map((s) => [s])).map((row) => row[0]);

  const isIdempotent = same(P2, P);
  const isEuclideanSymmetric = same(PT, P);
  const isWeightedSelfAdjoint = same(WP, PTW);
  const normalResidualZero = isZeroVector(ATWr);
  const caseKind = r === m ? "full" : "proper";

  const scalarW = w.every((wi) => wi === w[0]);
  let explanation: string;
  if (caseKind === "full") {
    explanation = `The ${r} independent columns span all of ℝ${"⁰¹²³⁴"[m]}, so P = I, proj(b) = b, and the residual is 0.`;
  } else if (fullColumnRank) {
    explanation = scalarW
      ? "A has full column rank, so AᵀA is invertible and P = A(AᵀA)⁻¹Aᵀ satisfies P² = P and Pᵀ = P."
      : "A has full column rank under weighted inner product W = diag(" + w.join(", ") + "). P = A(AᵀWA)⁻¹AᵀW satisfies P² = P and WP = PᵀW (weighted self-adjoint), even when Pᵀ ≠ P.";
  } else {
    explanation = `A is rank-deficient (rank ${r} < ${n} columns), so AᵀWA is not invertible. Dropping redundant columns to a basis B yields the unique projection matrix P = B(BᵀWB)⁻¹BᵀW.`;
  }

  return {
    m,
    n,
    rank: r,
    fullColumnRank,
    caseKind,
    basisCols: B,
    coefficients: coeff,
    projection,
    residual,
    projectionMatrix: P,
    isIdempotent,
    isEuclideanSymmetric,
    isWeightedSelfAdjoint,
    normalResidualZero,
    weights: w,
    explanation,
  };
}

/** Build P = Q Q^T from an orthonormal matrix Q (verifying Q^T Q = I exactly). */
export function orthonormalProjector(QRaw: Grid): { isOrthonormal: boolean; P: Grid; QtQ: Grid } {
  const Q = checkMatrix(QRaw, 4, 4, "Q");
  const Qt = transpose(Q);
  const QtQ = multiply(Qt, Q);
  const I = grid(Q[0].length, Q[0].length, (i, j) => (i === j ? "1" : "0"));
  return { isOrthonormal: same(QtQ, I), P: multiply(Q, Qt), QtQ };
}

export type ProjectionMatrixKind =
  | "orthogonal-projection"
  | "weighted-orthogonal-projection"
  | "oblique-projection"
  | "non-projection";

export interface MatrixClassification {
  kind: ProjectionMatrixKind;
  label: string;
  P: Grid;
  P2: Grid;
  PT: Grid;
  idempotent: boolean;
  symmetric: boolean;
  weightedSelfAdjoint: boolean;
  rangeBasis: Grid;
  nullBasis: Grid;
  witnessNote: string;
  explanation: string;
}

export function classifyProjectionMatrix(PRaw: Grid, weightsRaw?: string[]): MatrixClassification {
  const P = checkMatrix(PRaw, 4, 4, "P");
  const m = P.length;
  if (m !== P[0].length) throw new RangeError("Projection matrix classification requires a square matrix.");
  const w = validateWeights(weightsRaw, m);
  const W = diagMatrix(w);
  const P2 = multiply(P, P);
  const PT = transpose(P);
  const idempotent = same(P2, P);
  const symmetric = same(PT, P);
  const weightedSelfAdjoint = same(multiply(W, P), multiply(PT, W));
  const study = fourSpaces(P);
  const scalarW = w.every((wi) => wi === w[0]);

  let kind: ProjectionMatrixKind;
  let label: string;
  let witnessNote = "";
  let explanation: string;

  if (!idempotent) {
    kind = "non-projection";
    label = "Not a projection (P² ≠ P)";
    outer: for (let i = 0; i < m; i++) {
      for (let j = 0; j < m; j++) {
        if (P2[i][j] !== P[i][j]) {
          witnessNote = `At entry (${i + 1}, ${j + 1}), (P²)ᵢⱼ = ${P2[i][j]} whereas Pᵢⱼ = ${P[i][j]}.`;
          break outer;
        }
      }
    }
    explanation =
      "Applying P twice does not match applying P once, so P cannot be a projection (for example, reflections satisfy P² = I, and scalings satisfy P² = k²P).";
  } else if (symmetric) {
    kind = "orthogonal-projection";
    label = "Euclidean orthogonal projection (P² = P and Pᵀ = P)";
    explanation =
      "P is both idempotent and symmetric. Every residual (I − P)v is perpendicular to every projected vector Pv in the standard Euclidean dot product.";
  } else if (!scalarW && weightedSelfAdjoint) {
    kind = "weighted-orthogonal-projection";
    label = "Weighted orthogonal projection (P² = P and WP = PᵀW)";
    explanation =
      "P is idempotent and self-adjoint in the weighted inner product W, even though Pᵀ ≠ P in ordinary coordinates. Its range and null space are W-orthogonal.";
  } else {
    kind = "oblique-projection";
    label = "Oblique projection (P² = P but Pᵀ ≠ P)";
    if (study.bases.image.length && study.bases.kernel.length) {
      const u = study.bases.image[0];
      const z = study.bases.kernel[0];
      const inner = weightedInner(u, z, w);
      witnessNote = `Range vector (${u.join(", ")}) and null vector (${z.join(", ")}) have inner product ${inner} ≠ 0.`;
    }
    explanation =
      "Idempotence (P² = P) alone only guarantees a projection along some direction onto Col(P). Because symmetry fails, the projection direction N(P) is not orthogonal to Col(P).";
  }

  return {
    kind,
    label,
    P,
    P2,
    PT,
    idempotent,
    symmetric,
    weightedSelfAdjoint,
    rangeBasis: study.bases.image,
    nullBasis: study.bases.kernel,
    witnessNote,
    explanation,
  };
}

/** Sensor reconstruction regression fixture specified in R16 acceptance checks. */
export const SENSOR_FIXTURE = {
  A: [
    ["1", "0"],
    ["0", "1"],
    ["1", "1"],
  ] as Grid,
  b: ["3", "5", "9"],
  x: ["1", "2"],
  expectedProjection: ["10/3", "16/3", "26/3"],
  expectedResidual: ["-1/3", "-1/3", "1/3"],
};

export interface FundamentalDecompositionResult {
  study: ReturnType<typeof fourSpaces>;
  domainProj: SubspaceProjectionResult; // x = xRow + xNull
  codomainProj: SubspaceProjectionResult; // b = bCol + bLeft
  Ax: string[];
  AxRow: string[];
  AxNull: string[];
  ATbLeft: string[];
}

export function fundamentalDecomposition(
  ARaw: Grid,
  xRaw: string[],
  bRaw: string[]
): FundamentalDecompositionResult {
  const A = checkMatrix(ARaw, 4, 4, "A");
  const m = A.length;
  const n = A[0].length;
  const x = checkVector(xRaw, 4, "x");
  const b = checkVector(bRaw, 4, "b");
  if (x.length !== n) throw new RangeError(`Expected x with length ${n}.`);
  if (b.length !== m) throw new RangeError(`Expected b with length ${m}.`);

  const study = fourSpaces(A);
  // Row(A) basis vectors turned into columns for subspace projection in R^n.
  const rowCols: Grid = study.bases.row.length
    ? Array.from({ length: n }, (_, i) => study.bases.row.map((r) => r[i]))
    : [];
  const domainProj = projectOntoSubspace(x, rowCols);
  const codomainProj = projectOntoSubspace(b, A);
  const Ax = multiply(A, x.map((s) => [s])).map((r) => r[0]);
  const AxRow = multiply(A, domainProj.projection.map((s) => [s])).map((r) => r[0]);
  const AxNull = multiply(A, domainProj.residual.map((s) => [s])).map((r) => r[0]);
  const ATbLeft = multiply(transpose(A), codomainProj.residual.map((s) => [s])).map((r) => r[0]);

  return { study, domainProj, codomainProj, Ax, AxRow, AxNull, ATbLeft };
}

/** Property-based checker for a vector in the orthogonal complement of a subspace. */
export function checkOrthogonalComplementVector(
  basisVectorsRaw: Grid,
  candidateRaw: string[],
  requireNonzero = true,
  weightsRaw?: string[]
): { ok: boolean; message: string } {
  try {
    const dim = basisVectorsRaw[0]?.length ?? candidateRaw.length;
    const candidate = checkVector(candidateRaw, 4, "candidate");
    if (candidate.length !== dim) {
      return { ok: false, message: `Enter ${dim} coordinates to match the ambient space ℝ${"⁰¹²³⁴"[dim]}.` };
    }
    const w = validateWeights(weightsRaw, dim);
    if (requireNonzero && isZeroVector(candidate)) {
      return {
        ok: false,
        message: "The zero vector is orthogonal to everything trivially. Provide a nonzero vector in the orthogonal complement.",
      };
    }
    for (let i = 0; i < basisVectorsRaw.length; i++) {
      const inner = weightedInner(basisVectorsRaw[i], candidate, w);
      if (inner !== "0") {
        return {
          ok: false,
          message: `⟨v${i + 1}, candidate⟩ = ${inner} ≠ 0. Your vector must be orthogonal to every spanning vector of W.`,
        };
      }
    }
    return {
      ok: true,
      message: "Valid! Every inner product with the spanning set vanishes, so your vector belongs to W⊥ (any nonzero scalar multiple or equivalent orthogonal direction is accepted).",
    };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

export function projectionQuestion(index: number) {
  const rng = createRng("r16-proj-" + index);
  const kind = index % 5;
  switch (kind) {
    case 0: {
      // Exact projection scalar c = (u.v)/(u.u)
      const u1 = rng.pick([1, 2, 3, -2]);
      const u2 = rng.pick([1, 2, -1]);
      const uu = u1 * u1 + u2 * u2;
      const v1 = rng.int(-4, 4);
      const v2 = rng.int(-4, 4);
      const uv = u1 * v1 + u2 * v2;
      const ans = div(String(uv), String(uu));
      return {
        prompt: `Find the projection scalar c in proj_u(v) = c·u for u = (${u1}, ${u2}) and v = (${v1}, ${v2}).`,
        answer: ans,
        hint: "Compute (uᵀv) / (uᵀu). Be careful not to divide by vᵀv.",
        reason: `uᵀv = ${uv} and uᵀu = ${uu}, so c = ${ans}.`,
        wrongDenom: v1 * v1 + v2 * v2 ? div(String(uv), String(v1 * v1 + v2 * v2)) : null,
      };
    }
    case 1: {
      // Missing entry for orthogonality
      const u1 = rng.pick([1, 2, 3, -1]);
      const u2 = rng.pick([1, 2, -2, 3]);
      const v1 = rng.pick([-3, -2, 1, 2, 4]);
      const ans = div(String(-u1 * v1), String(u2));
      return {
        prompt: `Find k so that u = (${u1}, ${u2}) and v = (${v1}, k) are orthogonal in the standard dot product.`,
        answer: ans,
        hint: "Set uᵀv = 0 and solve linearly for k.",
        reason: `(${u1})(${v1}) + (${u2})k = 0 gives k = ${ans}.`,
        opposite: `You flipped the sign. The product (${u1})(${v1}) = ${u1 * v1} must be cancelled by (${u2})k = ${-u1 * v1}.`,
      };
    }
    case 2: {
      // Weighted inner-product squared norm
      const w = rng.int(2, 4);
      const x = rng.int(-3, 3) || 2;
      const y = rng.int(-3, 3) || 1;
      const ans = String(x * x + w * y * y);
      return {
        prompt: `With weighted inner product ⟨a, b⟩ = a₁b₁ + ${w}a₂b₂, find ‖(${x}, ${y})‖².`,
        answer: ans,
        hint: `Compute x² + ${w}y². Remember the weight multiplies y², not the whole sum.`,
        reason: `${x}² + ${w}·${y}² = ${ans}.`,
      };
    }
    case 3: {
      // Entry (1,1) of projection matrix P = u u^T / (u^T u)
      const u1 = rng.pick([1, 2, 3]);
      const u2 = rng.pick([1, 2, -1, -2]);
      const uu = u1 * u1 + u2 * u2;
      const ans = div(String(u1 * u1), String(uu));
      return {
        prompt: `Find the top-left entry P₁₁ of the orthogonal projection matrix onto span{(${u1}, ${u2})}.`,
        answer: ans,
        hint: "Use P = (u uᵀ) / (uᵀu), so P₁₁ = u₁² / (u₁² + u₂²).",
        reason: `u₁² = ${u1 * u1} and uᵀu = ${uu}, so P₁₁ = ${ans}.`,
      };
    }
    default: {
      // Dimension of orthogonal complement
      const n = rng.int(3, 7);
      const k = rng.int(1, n - 1);
      return {
        prompt: `A subspace W of ℝ${n} has dimension ${k}. What is dim(W⊥)?`,
        answer: String(n - k),
        hint: "Every vector in ℝⁿ decomposes uniquely into a part in W and a part in W⊥.",
        reason: `dim(W) + dim(W⊥) = ${n}, so dim(W⊥) = ${n} − ${k} = ${n - k}.`,
      };
    }
  }
}

export const MATRIX_DETECTIVE_PRESETS: {
  id: string;
  name: string;
  matrix: Grid;
  weights: string[];
  expected: ProjectionMatrixKind;
  note: string;
}[] = [
  {
    id: "orth-diag",
    name: "Coordinate projector",
    matrix: [["1", "0"], ["0", "0"]],
    weights: ["1", "1"],
    expected: "orthogonal-projection",
    note: "Projects onto the x-axis. P² = P and Pᵀ = P.",
  },
  {
    id: "oblique",
    name: "Oblique projector",
    matrix: [["1", "1"], ["0", "0"]],
    weights: ["1", "1"],
    expected: "oblique-projection",
    note: "Idempotent (P² = P) because it fixes the x-axis, but Pᵀ ≠ P: it slides along (1, −1), not (0, 1).",
  },
  {
    id: "reflection",
    name: "Reflection (not a projector)",
    matrix: [["1", "0"], ["0", "-1"]],
    weights: ["1", "1"],
    expected: "non-projection",
    note: "Symmetric (Pᵀ = P) but P² = I ≠ P. Symmetry alone does not make a projection.",
  },
  {
    id: "orth-line",
    name: "Line y = x projector",
    matrix: [["1/2", "1/2"], ["1/2", "1/2"]],
    weights: ["1", "1"],
    expected: "orthogonal-projection",
    note: "P = q qᵀ with q = (1/√2, 1/√2)ᵀ. Symmetric and idempotent.",
  },
  {
    id: "weighted",
    name: "Weighted W = diag(1, 4)",
    matrix: [["1/5", "4/5"], ["1/5", "4/5"]],
    weights: ["1", "4"],
    expected: "weighted-orthogonal-projection",
    note: "Projects onto span{(1, 1)} under ⟨u,v⟩ = u₁v₁ + 4u₂v₂. Note Pᵀ ≠ P, yet WP = PᵀW!",
  },
  {
    id: "scaled",
    name: "Scaled projector 2P",
    matrix: [["2", "0"], ["0", "0"]],
    weights: ["1", "1"],
    expected: "non-projection",
    note: "Symmetric, but applying it twice multiplies by 4 instead of 2.",
  },
];

export interface ProjectionShareState {
  tab: number;
  v: [number, number];
  u: [number, number];
  w: number;
}

export function parseProjectionParams(params: URLSearchParams): ProjectionShareState {
  const clamp = (raw: string | null, lo: number, hi: number, fallback: number) => {
    const n = raw === null ? NaN : Number(raw);
    return Number.isFinite(n) && n >= lo && n <= hi ? n : fallback;
  };
  const tab = Math.floor(clamp(params.get("tab"), 0, 4, 0));
  const vRaw = params.get("v")?.split(",") ?? [];
  const uRaw = params.get("u")?.split(",") ?? [];
  const v: [number, number] = [clamp(vRaw[0] ?? null, -4, 4, 1), clamp(vRaw[1] ?? null, -4, 4, 3)];
  const u: [number, number] = [clamp(uRaw[0] ?? null, -4, 4, 2), clamp(uRaw[1] ?? null, -4, 4, 1)];
  const w = Math.round(clamp(params.get("w"), 1, 4, 1));
  return { tab, v, u, w };
}

export function buildProjectionQuery(state: ProjectionShareState): string {
  const q = new URLSearchParams({
    tab: String(state.tab),
    v: `${state.v[0]},${state.v[1]}`,
    u: `${state.u[0]},${state.u[1]}`,
    w: String(state.w),
  });
  return `${projectionsPath}?${q.toString()}`;
}
