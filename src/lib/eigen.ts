// Eigenvalues, Eigenvectors, Algebraic/Geometric Multiplicity, Diagonalization & Dynamics (R19).
import { canonical, exact, inspect, type Grid } from "@/lib/linear";
import { multiply } from "@/lib/matrices";
import {
  formatNum,
  frobeniusNorm,
  matMul,
  matSub,
  matVec,
  norm2,
  solveGaussianPP,
  type NumMatrix,
  type NumVector,
} from "@/lib/numeric";
import { createRng } from "@/lib/prng";

export const eigenPath = "/linear-algebra/eigenvalues";

const { rational, display, plus, difference, product, divide } = exact;

export function toNumMatrix(A: Grid): NumMatrix {
  return A.map((row) =>
    row.map((s) => {
      const q = rational(canonical(s));
      return Number(q.n) / Number(q.d);
    })
  );
}

export interface CharacteristicPoly {
  degree: 2 | 3;
  // Coefficients of det(λI - A) = λ^n + c_{n-1} λ^{n-1} + ... + c_0
  coeffsExact: string[];
  formatted: string;
  traceExact: string;
  detExact: string;
}

export function characteristicPolynomial(ARaw: Grid): CharacteristicPoly {
  const n = ARaw.length;
  if ((n !== 2 && n !== 3) || ARaw.some((r) => r.length !== n)) {
    throw new RangeError("Characteristic polynomial supports 2×2 and 3×3 matrices.");
  }
  const A = ARaw.map((row) => row.map((s) => rational(canonical(s))));
  if (n === 2) {
    const tr = plus(A[0][0], A[1][1]);
    const det = difference(product(A[0][0], A[1][1]), product(A[0][1], A[1][0]));
    const negTr = difference(rational("0"), tr);
    const coeffsExact = ["1", display(negTr), display(det)];
    const fmtTerm = (c: typeof tr, power: string) => {
      if (c.n === 0n) return "";
      const abs = display(c.n < 0n ? difference(rational("0"), c) : c);
      return `${c.n < 0n ? " − " : " + "}${power && abs === "1" ? "" : abs}${power}`;
    };
    return {
      degree: 2,
      coeffsExact,
      formatted: `λ²${fmtTerm(negTr, "λ")}${fmtTerm(det, "")}`,
      traceExact: display(tr),
      detExact: display(det),
    };
  }

  // 3x3: det(λI - A) = λ^3 - tr(A)λ^2 + (sum of 2x2 principal minors)λ - det(A)
  const tr = plus(plus(A[0][0], A[1][1]), A[2][2]);
  const m01 = difference(product(A[0][0], A[1][1]), product(A[0][1], A[1][0]));
  const m02 = difference(product(A[0][0], A[2][2]), product(A[0][2], A[2][0]));
  const m12 = difference(product(A[1][1], A[2][2]), product(A[1][2], A[2][1]));
  const s2 = plus(plus(m01, m02), m12);
  const det = plus(
    difference(
      product(A[0][0], difference(product(A[1][1], A[2][2]), product(A[1][2], A[2][1]))),
      product(A[0][1], difference(product(A[1][0], A[2][2]), product(A[1][2], A[2][0])))
    ),
    product(A[0][2], difference(product(A[1][0], A[2][1]), product(A[1][1], A[2][0])))
  );
  const c2 = difference(rational("0"), tr);
  const c0 = difference(rational("0"), det);
  const fmtTerm = (c: typeof tr, power: string) => {
    if (c.n === 0n) return "";
    const abs = display(c.n < 0n ? difference(rational("0"), c) : c);
    return `${c.n < 0n ? " − " : " + "}${power && abs === "1" ? "" : abs}${power}`;
  };
  return {
    degree: 3,
    coeffsExact: ["1", display(c2), display(s2), display(c0)],
    formatted: `λ³${fmtTerm(c2, "λ²")}${fmtTerm(s2, "λ")}${fmtTerm(c0, "")}`,
    traceExact: display(tr),
    detExact: display(det),
  };
}

export interface EigenvalueEntry {
  re: number;
  im: number;
  label: string;
  isReal: boolean;
  exactStr?: string;
  algebraicMultiplicity: number;
  geometricMultiplicity: number;
  basisExact?: Grid;
  basisNumeric: NumVector[];
}

export interface EigenAnalysis {
  n: 2 | 3;
  matrixExact: Grid;
  matrixNum: NumMatrix;
  charPoly: CharacteristicPoly;
  eigenvalues: EigenvalueEntry[];
  hasComplex: boolean;
  hasRepeated: boolean;
  nearRepeatedWarning: boolean;
  diagonalizableReal: boolean;
  diagonalizableComplex: boolean;
  defective: boolean;
  P?: NumMatrix;
  D?: NumMatrix;
  PInv?: NumMatrix;
  reconstructionError?: number;
  traceCheck: { computed: number; expected: number; matches: boolean };
  detCheck: { computed: number; expected: number; matches: boolean };
  explanation: string;
}

function exactNullspaceBasis(A: Grid, lambdaStr: string): Grid {
  const n = A.length;
  const lam = rational(canonical(lambdaStr));
  const aug: Grid = A.map((row, i) => [
    ...row.map((val, j) =>
      display(i === j ? difference(rational(val), lam) : rational(val))
    ),
    "0",
  ]);
  return inspect(aug).directions;
}

function invertNumMatrix(M: NumMatrix): NumMatrix {
  const n = M.length;
  const inv: NumMatrix = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let j = 0; j < n; j++) {
    const ej = new Array<number>(n).fill(0);
    ej[j] = 1;
    const col = solveGaussianPP(M, ej);
    for (let i = 0; i < n; i++) inv[i][j] = col[i];
  }
  return inv;
}

function real2x2Eigenvector(M: NumMatrix, lam: number): NumVector {
  const [a, b] = M[0];
  const [c, d] = M[1];
  const r0Norm = Math.hypot(a - lam, b);
  const r1Norm = Math.hypot(c, d - lam);
  const raw = r0Norm >= r1Norm ? [-b, a - lam] : [lam - d, c];
  const nrm = Math.hypot(raw[0], raw[1]);
  if (nrm === 0) return [1, 0];
  return [raw[0] / nrm, raw[1] / nrm];
}

/** Find integer rational roots for a monic cubic integer-scaled polynomial (exact rational root theorem). */
function exactRationalRootsCubic(c2Str: string, c1Str: string, c0Str: string): string[] {
  const c2 = rational(c2Str);
  const c1 = rational(c1Str);
  const c0 = rational(c0Str);
  // Clear denominators to integer polynomial a3 λ^3 + a2 λ^2 + a1 λ + a0
  const lcd = c2.d * c1.d * c0.d;
  const a3 = lcd;
  const a2 = (c2.n * lcd) / c2.d;
  const a1 = (c1.n * lcd) / c1.d;
  const a0 = (c0.n * lcd) / c0.d;

  const evalPoly = (r: { n: bigint; d: bigint }) => {
    const r2 = product(r, r);
    const r3 = product(r2, r);
    return plus(plus(product(rational(String(a3)), r3), product(rational(String(a2)), r2)), plus(product(rational(String(a1)), r), rational(String(a0))));
  };

  if (a0 === 0n) {
    return ["0"];
  }
  const absP = a0 < 0n ? -a0 : a0;
  const absQ = a3 < 0n ? -a3 : a3;
  // Cap factor search for classroom matrices.
  const divs = (val: bigint): bigint[] => {
    const out: bigint[] = [];
    const limit = val > 2000n ? 2000n : val;
    for (let d = 1n; d * d <= limit; d++) {
      if (val % d === 0n) {
        out.push(d);
        if (d * d !== val && val / d <= 2000n) out.push(val / d);
      }
    }
    return out;
  };
  const ps = divs(absP);
  const qs = divs(absQ);
  const found = new Set<string>();
  for (const p of ps) {
    for (const q of qs) {
      for (const sgn of [1n, -1n]) {
        const cand = divide(rational(String(sgn * p)), rational(String(q)));
        if (evalPoly(cand).n === 0n) found.add(display(cand));
      }
    }
  }
  return Array.from(found);
}

function solveQuadratic(b: number, c: number): [{ re: number; im: number }, { re: number; im: number }] {
  const disc = b * b - 4 * c;
  if (disc < 0) {
    const im = Math.sqrt(-disc) / 2;
    return [{ re: -b / 2, im }, { re: -b / 2, im: -im }];
  }
  const sq = Math.sqrt(disc);
  const r1 = (-b + (b <= 0 ? sq : -sq)) / 2;
  const r2 = r1 === 0 ? 0 : c / r1;
  const hi = Math.max(r1, r2);
  const lo = Math.min(r1, r2);
  return [{ re: hi, im: 0 }, { re: lo, im: 0 }];
}

export function analyzeEigen(ARaw: Grid): EigenAnalysis {
  const n = ARaw.length as 2 | 3;
  if ((n !== 2 && n !== 3) || ARaw.some((r) => r.length !== n)) {
    throw new RangeError("Eigenvalue analysis supports 2×2 and 3×3 real matrices.");
  }
  const matrixExact = ARaw.map((row) => row.map((s) => canonical(s)));
  const matrixNum = toNumMatrix(matrixExact);
  const charPoly = characteristicPolynomial(matrixExact);
  const scale = frobeniusNorm(matrixNum);
  const zeroTol = Math.max(1e-12, scale * 1e-12);
  const nearTol = Math.max(1e-6, scale * 1e-6);

  const traceExpected = Number(rational(charPoly.traceExact).n) / Number(rational(charPoly.traceExact).d);
  const detExpected = Number(rational(charPoly.detExact).n) / Number(rational(charPoly.detExact).d);

  const eigenvalues: EigenvalueEntry[] = [];

  if (n === 2) {
    const tr = traceExpected;
    const det = detExpected;
    const a = rational(matrixExact[0][0]);
    const b = rational(matrixExact[0][1]);
    const c = rational(matrixExact[1][0]);
    const d = rational(matrixExact[1][1]);
    const delta = difference(a, d);
    const discQ = difference(product(delta, delta), product(rational("-4"), product(b, c)));
    const disc = Number(discQ.n) / Number(discQ.d);

    if (disc < 0) {
      const im = Math.sqrt(-disc) / 2;
      const re = tr / 2;
      eigenvalues.push(
        { re, im, label: `${formatNum(re, 4)} + ${formatNum(im, 4)}i`, isReal: false, algebraicMultiplicity: 1, geometricMultiplicity: 1, basisNumeric: [] },
        { re, im: -im, label: `${formatNum(re, 4)} − ${formatNum(im, 4)}i`, isReal: false, algebraicMultiplicity: 1, geometricMultiplicity: 1, basisNumeric: [] }
      );
    } else if (disc === 0) {
      const lamExact = display(divide(rational(charPoly.traceExact), rational("2")));
      const lamNum = tr / 2;
      const basisExact = exactNullspaceBasis(matrixExact, lamExact);
      const basisNumeric = basisExact.map((vec) => vec.map((s) => {
        const q = rational(s);
        return Number(q.n) / Number(q.d);
      }));
      eigenvalues.push({
        re: lamNum,
        im: 0,
        label: lamExact,
        isReal: true,
        exactStr: lamExact,
        algebraicMultiplicity: 2,
        geometricMultiplicity: basisExact.length,
        basisExact,
        basisNumeric,
      });
    } else {
      const [r1, r2] = solveQuadratic(-tr, det);
      for (const r of [r1, r2]) {
        const rounded = Number(r.re.toPrecision(12));
        // Check if rational approximation is exact
        let exactStr: string | undefined;
        let basisExact: Grid | undefined;
        try {
          const cand = canonical(String(rounded));
          const q = rational(cand);
          const pVal = plus(difference(product(q, q), product(rational(charPoly.traceExact), q)), rational(charPoly.detExact));
          if (pVal.n === 0n) {
            exactStr = cand;
            basisExact = exactNullspaceBasis(matrixExact, cand);
          }
        } catch {
          exactStr = undefined;
        }
        const basisNumeric = basisExact
          ? basisExact.map((vec) => vec.map((s) => {
              const q = rational(s);
              return Number(q.n) / Number(q.d);
            }))
          : [real2x2Eigenvector(matrixNum, r.re)];
        eigenvalues.push({
          re: r.re,
          im: 0,
          label: exactStr ?? formatNum(r.re, 5),
          isReal: true,
          exactStr,
          algebraicMultiplicity: 1,
          geometricMultiplicity: 1,
          basisExact,
          basisNumeric,
        });
      }
    }
  } else {
    // 3x3 exact rational root extraction + deflation to quadratic.
    const c2Str = charPoly.coeffsExact[1];
    const c1Str = charPoly.coeffsExact[2];
    const c0Str = charPoly.coeffsExact[3];
    const ratRoots = exactRationalRootsCubic(c2Str, c1Str, c0Str);

    if (ratRoots.length > 0) {
      const r0Str = ratRoots[0];
      const r0 = rational(r0Str);
      // Synthetic division: (λ^3 + c2 λ^2 + c1 λ + c0) / (λ - r0) = λ^2 + q1 λ + q0
      const q1 = plus(rational(c2Str), r0);
      const q0 = plus(rational(c1Str), product(q1, r0));
      const [r1, r2] = solveQuadratic(Number(q1.n) / Number(q1.d), Number(q0.n) / Number(q0.d));
      const rawRoots: { re: number; im: number; exactStr?: string }[] = [
        { re: Number(r0.n) / Number(r0.d), im: 0, exactStr: r0Str },
      ];
      for (const rr of [r1, r2]) {
        const matchExact = ratRoots.find((rs) => {
          const rq = rational(rs);
          return rr.im === 0 && Math.abs(Number(rq.n) / Number(rq.d) - rr.re) < 1e-10;
        });
        rawRoots.push({ ...rr, exactStr: matchExact });
      }
      // Group roots by value within zeroTol
      for (const item of rawRoots) {
        const existing = eigenvalues.find(
          (e) => Math.abs(e.re - item.re) <= zeroTol && Math.abs(e.im - item.im) <= zeroTol
        );
        if (existing) {
          existing.algebraicMultiplicity++;
        } else {
          const isReal = Math.abs(item.im) <= zeroTol;
          let basisExact: Grid | undefined;
          let basisNumeric: NumVector[] = [];
          if (isReal && item.exactStr) {
            basisExact = exactNullspaceBasis(matrixExact, item.exactStr);
            basisNumeric = basisExact.map((vec) =>
              vec.map((s) => {
                const q = rational(s);
                return Number(q.n) / Number(q.d);
              })
            );
          }
          eigenvalues.push({
            re: item.re,
            im: isReal ? 0 : item.im,
            label: isReal
              ? item.exactStr ?? formatNum(item.re, 5)
              : `${formatNum(item.re, 4)} ${item.im >= 0 ? "+" : "−"} ${formatNum(Math.abs(item.im), 4)}i`,
            isReal,
            exactStr: item.exactStr,
            algebraicMultiplicity: 1,
            geometricMultiplicity: isReal ? Math.max(1, basisExact?.length ?? 1) : 1,
            basisExact,
            basisNumeric,
          });
        }
      }
    } else {
      // Fallback: trigonometric depressed-cubic / real root finder for irrational 3x3 matrices.
      const b = Number(rational(c2Str).n) / Number(rational(c2Str).d);
      const c = Number(rational(c1Str).n) / Number(rational(c1Str).d);
      const d = Number(rational(c0Str).n) / Number(rational(c0Str).d);
      const p = c - (b * b) / 3;
      const q = (2 * b * b * b) / 27 - (b * c) / 3 + d;
      const disc = (q * q) / 4 + (p * p * p) / 27;
      if (disc <= 0) {
        const rho = Math.sqrt(-Math.pow(p / 3, 3));
        const theta = Math.acos(Math.max(-1, Math.min(1, -q / (2 * rho))));
        const m = 2 * Math.pow(rho, 1 / 3);
        const roots = [0, 1, 2]
          .map((k) => m * Math.cos((theta + 2 * Math.PI * k) / 3) - b / 3)
          .sort((x, y) => y - x);
        for (const r of roots) {
          eigenvalues.push({
            re: r,
            im: 0,
            label: formatNum(r, 5),
            isReal: true,
            algebraicMultiplicity: 1,
            geometricMultiplicity: 1,
            basisNumeric: [],
          });
        }
      } else {
        const sq = Math.sqrt(disc);
        const u = Math.cbrt(-q / 2 + sq);
        const v = Math.cbrt(-q / 2 - sq);
        const rReal = u + v - b / 3;
        const reC = -(u + v) / 2 - b / 3;
        const imC = (Math.sqrt(3) / 2) * (u - v);
        eigenvalues.push(
          { re: rReal, im: 0, label: formatNum(rReal, 5), isReal: true, algebraicMultiplicity: 1, geometricMultiplicity: 1, basisNumeric: [] },
          { re: reC, im: imC, label: `${formatNum(reC, 4)} + ${formatNum(imC, 4)}i`, isReal: false, algebraicMultiplicity: 1, geometricMultiplicity: 1, basisNumeric: [] },
          { re: reC, im: -imC, label: `${formatNum(reC, 4)} − ${formatNum(imC, 4)}i`, isReal: false, algebraicMultiplicity: 1, geometricMultiplicity: 1, basisNumeric: [] }
        );
      }
    }
  }

  const hasComplex = eigenvalues.some((e) => !e.isReal);
  const hasRepeated = eigenvalues.some((e) => e.algebraicMultiplicity > 1);
  let nearRepeatedWarning = false;
  for (let i = 0; i < eigenvalues.length; i++) {
    for (let j = i + 1; j < eigenvalues.length; j++) {
      const dist = Math.hypot(eigenvalues[i].re - eigenvalues[j].re, eigenvalues[i].im - eigenvalues[j].im);
      if (dist > zeroTol && dist < nearTol) nearRepeatedWarning = true;
    }
  }

  const totalRealGM = eigenvalues
    .filter((e) => e.isReal)
    .reduce((acc, e) => acc + e.geometricMultiplicity, 0);
  const totalComplexGM = eigenvalues.reduce((acc, e) => acc + e.geometricMultiplicity, 0);
  const diagonalizableReal = !hasComplex && totalRealGM === n;
  const diagonalizableComplex = totalComplexGM === n;
  const defective = !diagonalizableComplex;

  // Trace and determinant identities accounting for algebraic multiplicity.
  const traceComputed = eigenvalues.reduce((acc, e) => acc + e.re * e.algebraicMultiplicity, 0);
  // Multiply complex pairs carefully: product of (re + im i)(re - im i) = re^2 + im^2
  let detRe = 1;
  let detIm = 0;
  for (const e of eigenvalues) {
    for (let k = 0; k < e.algebraicMultiplicity; k++) {
      const nr = detRe * e.re - detIm * e.im;
      const ni = detRe * e.im + detIm * e.re;
      detRe = nr;
      detIm = ni;
    }
  }
  const idTol = Math.max(1e-7, Math.abs(detExpected) * 1e-7 + 1e-7);

  let P: NumMatrix | undefined;
  let D: NumMatrix | undefined;
  let PInv: NumMatrix | undefined;
  let reconstructionError: number | undefined;

  if (diagonalizableReal) {
    const pCols: NumVector[] = [];
    const dDiag: number[] = [];
    for (const e of eigenvalues) {
      for (const vec of e.basisNumeric) {
        const len = norm2(vec);
        pCols.push(len > 0 ? vec.map((v) => v / len) : vec);
        dDiag.push(e.re);
      }
    }
    if (pCols.length === n) {
      P = Array.from({ length: n }, (_, i) => pCols.map((col) => col[i]));
      D = Array.from({ length: n }, (_, i) =>
        Array.from({ length: n }, (_, j) => (i === j ? dDiag[i] : 0))
      );
      try {
        PInv = invertNumMatrix(P);
        const recon = matMul(matMul(P, D), PInv);
        reconstructionError = frobeniusNorm(matSub(matrixNum, recon));
      } catch {
        P = undefined;
        D = undefined;
        PInv = undefined;
      }
    }
  }

  let explanation: string;
  if (hasComplex && diagonalizableComplex) {
    explanation =
      "This real matrix has complex conjugate eigenvalues. It is NOT diagonalizable over ℝ (no complete real eigenbasis), yet it IS diagonalizable over ℂ because its distinct complex eigenvalues supply n independent complex eigenvectors.";
  } else if (defective) {
    explanation =
      "At least one repeated eigenvalue has geometric multiplicity strictly smaller than its algebraic multiplicity (GM < AM). The matrix is defective and cannot be diagonalized over ℝ or ℂ.";
  } else if (hasRepeated) {
    explanation =
      "Even though an eigenvalue is repeated, GM = AM for every eigenvalue! A complete eigenbasis exists, so A = PDP⁻¹ is diagonalizable over ℝ.";
  } else {
    explanation =
      "All eigenvalues are real and distinct, guaranteeing n linearly independent eigenvectors and real diagonalization A = PDP⁻¹.";
  }

  return {
    n,
    matrixExact,
    matrixNum,
    charPoly,
    eigenvalues,
    hasComplex,
    hasRepeated,
    nearRepeatedWarning,
    diagonalizableReal,
    diagonalizableComplex,
    defective,
    P,
    D,
    PInv,
    reconstructionError,
    traceCheck: {
      computed: traceComputed,
      expected: traceExpected,
      matches: Math.abs(traceComputed - traceExpected) <= idTol,
    },
    detCheck: {
      computed: detRe,
      expected: detExpected,
      matches: Math.abs(detRe - detExpected) <= idTol && Math.abs(detIm) <= idTol,
    },
    explanation,
  };
}

export function checkEigenvectorCandidate(
  ARaw: Grid,
  vRaw: string[]
): { ok: boolean; isZero: boolean; lambda?: string; message: string } {
  try {
    const n = ARaw.length;
    if (vRaw.length !== n) {
      return { ok: false, isZero: false, message: `Enter ${n} entries for v.` };
    }
    const v = vRaw.map((s) => canonical(s));
    if (v.every((s) => rational(s).n === 0n)) {
      return {
        ok: false,
        isZero: true,
        message: "The zero vector satisfies A·0 = λ·0 for every scalar λ, so by definition 0 is NOT an eigenvector.",
      };
    }
    const Av = multiply(ARaw, v.map((s) => [s])).map((row) => row[0]);
    // Find first nonzero entry of v to define candidate lambda = (Av)_i / v_i
    const pivotIdx = v.findIndex((s) => rational(s).n !== 0n);
    const lam = display(divide(rational(Av[pivotIdx]), rational(v[pivotIdx])));
    for (let i = 0; i < n; i++) {
      const expected = display(product(rational(lam), rational(v[i])));
      if (Av[i] !== expected) {
        return {
          ok: false,
          isZero: false,
          message: `Not an eigenvector: Av = (${Av.join(", ")})ᵀ is not a scalar multiple of v = (${v.join(", ")})ᵀ.`,
        };
      }
    }
    const note =
      lam === "0"
        ? "Zero eigenvalue! A maps this nonzero eigenvector to 0 (it belongs to N(A))."
        : rational(lam).n < 0n
        ? `Negative eigenvalue λ = ${lam}: A reverses the direction of v.`
        : `Positive eigenvalue λ = ${lam}: A scales v along the same direction.`;
    return {
      ok: true,
      isZero: false,
      lambda: lam,
      message: `Valid eigenvector! Av = (${lam})v. ${note} (Any nonzero scalar multiple is also valid.)`,
    };
  } catch (e) {
    return { ok: false, isZero: false, message: (e as Error).message };
  }
}

export function matrixDynamics(A: NumMatrix, x0: NumVector, steps: number): NumVector[] {
  const states: NumVector[] = [x0.slice()];
  let cur = x0.slice();
  for (let k = 0; k < steps; k++) {
    cur = matVec(A, cur);
    if (cur.some((v) => !Number.isFinite(v) || Math.abs(v) > 1e6)) break;
    states.push(cur);
  }
  return states;
}

export const EIGEN_COUNTEREXAMPLES: {
  id: string;
  name: string;
  matrix: Grid;
  note: string;
}[] = [
  { id: "distinct", name: "Symmetric stretch", matrix: [["2", "1"], ["1", "2"]], note: "Distinct real eigenvalues λ = 3 and λ = 1 with orthogonal eigenvectors." },
  { id: "neg-reflect", name: "Reflection (λ = −1)", matrix: [["0", "1"], ["1", "0"]], note: "λ = −1 reverses (1, −1) while λ = 1 fixes (1, 1)." },
  { id: "proj-zero", name: "Projection (λ = 0)", matrix: [["1", "0"], ["0", "0"]], note: "Nonzero vector (0, 1) maps to 0: zero IS allowed as an eigenvalue!" },
  { id: "scalar", name: "Scalar 2I (repeated, diagonalizable)", matrix: [["2", "0"], ["0", "2"]], note: "Repeated λ = 2 with AM = GM = 2. Repeated eigenvalues do NOT imply defective!" },
  { id: "defective", name: "Defective shear", matrix: [["2", "1"], ["0", "2"]], note: "Repeated λ = 2 with AM = 2, GM = 1. Not diagonalizable over ℝ or ℂ." },
  { id: "rotation", name: "90° rotation (complex λ)", matrix: [["0", "-1"], ["1", "0"]], note: "λ = ±i. No real eigenvectors, yet diagonalizable over ℂ." },
  { id: "markov-alt", name: "Alternating Markov", matrix: [["0", "1"], ["1", "0"]], note: "Column-stochastic with λ = 1 and λ = −1. Unique stationary (1/2, 1/2), yet does NOT converge from (1, 0)!" },
  { id: "repeated3", name: "3×3 diag(2, 2, 5)", matrix: [["2", "0", "0"], ["0", "2", "0"], ["0", "0", "5"]], note: "Repeated λ = 2 has a 2D eigenspace, so AM = GM = 2 and it diagonalizes cleanly." },
];

export function eigenQuestion(index: number) {
  const rng = createRng("r19-eig-" + index);
  const kind = index % 4;
  switch (kind) {
    case 0: {
      const l1 = rng.int(-3, 5);
      const l2 = rng.int(-3, 5);
      return {
        prompt: `A 2×2 matrix has eigenvalues λ₁ = ${l1} and λ₂ = ${l2}. What is its trace?`,
        answer: String(l1 + l2),
        hint: "Trace equals the sum of eigenvalues counted with algebraic multiplicity.",
        reason: `tr(A) = ${l1} + (${l2}) = ${l1 + l2}.`,
      };
    }
    case 1: {
      const l1 = rng.int(-4, 4);
      const l2 = rng.int(-4, 4);
      return {
        prompt: `A 2×2 matrix has eigenvalues λ₁ = ${l1} and λ₂ = ${l2}. What is its determinant?`,
        answer: String(l1 * l2),
        hint: "Determinant equals the product of eigenvalues counted with algebraic multiplicity.",
        reason: `det(A) = (${l1})(${l2}) = ${l1 * l2}.`,
      };
    }
    case 2: {
      const lam = rng.pick([-3, -2, 0, 2, 3]);
      const k = rng.int(2, 4);
      return {
        prompt: `If Av = (${lam})v for a nonzero vector v, what eigenvalue corresponds to v for the matrix A^${k}?`,
        answer: String(Math.pow(lam, k)),
        hint: "Apply A repeatedly: A²v = A(λv) = λ²v.",
        reason: `A^${k}v = (${lam})^${k} v = ${Math.pow(lam, k)}v.`,
      };
    }
    default: {
      const c = rng.pick([2, 3, -2]);
      return {
        prompt: `For the 3×3 scalar matrix (${c})I, what is the geometric multiplicity of λ = ${c}?`,
        answer: "3",
        hint: "Every nonzero vector in ℝ³ satisfies (cI)v = cv, so N(A − cI) = ℝ³.",
        reason: `A − ${c}I = 0 has nullity 3, so GM = AM = 3 (diagonalizable!).`,
      };
    }
  }
}

export function parseEigenParams(params: URLSearchParams): { preset: string } {
  const id = params.get("preset") ?? "distinct";
  return { preset: EIGEN_COUNTEREXAMPLES.some((p) => p.id === id) ? id : "distinct" };
}
