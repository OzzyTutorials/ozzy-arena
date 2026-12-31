// Principal Component Analysis via SVD and Covariance Eigendecomposition (R22).
// Synthetic datasets only; never uses real student records.
import {
  assertMatrix,
  columnNum,
  dotNum,
  frobeniusNorm,
  jacobiSVD,
  jacobiSymmetric,
  matMul,
  matrixTol,
  norm2,
  transposeNum,
  type NumMatrix,
  type NumVector,
} from "@/lib/numeric";
import { createRng } from "@/lib/prng";

export const pcaPath = "/linear-algebra/pca";

export type PcaDivisor = "n-1" | "n";

export interface PcaOptions {
  center: boolean;
  standardize: boolean;
  divisor: PcaDivisor;
  retainedK?: number;
}

export interface PcaResult {
  n: number;
  p: number;
  divisorValue: number;
  divisorMode: PcaDivisor;
  insufficientSamples: boolean;
  means: NumVector;
  sds: NumVector;
  constantFeatures: number[];
  centeredMeansCheck: NumVector;
  preprocessed: NumMatrix; // Y
  covariance: NumMatrix; // Y^T Y / d
  singularValues: NumVector; // length min(n, p)
  eigenvaluesSVD: NumVector; // length p (padded with 0 if n < p)
  eigenvaluesCov: NumVector; // length p from Jacobi on C
  svdCovMaxDiff: number;
  loadings: NumMatrix; // p x p columns are principal directions v_j
  scores: NumMatrix; // n x p = Y V
  totalVariance: number;
  evr: NumVector | null; // null when totalVariance === 0
  cumulativeEvr: NumVector | null;
  uniqueLeadingDirection: boolean;
  retainedK: number;
  reconstructed: NumMatrix; // back in original units
  reconstructionErrors: number[]; // MSE for k = 0..p (guaranteed nonincreasing!)
  warnings: string[];
  explanation: string;
}

export function analyzePCA(XRaw: readonly (readonly number[])[], opts: PcaOptions): PcaResult {
  const { m: n, n: p } = assertMatrix(XRaw, 64, 16, "X");
  const warnings: string[] = [];

  if (opts.divisor === "n-1" && n < 2) {
    return {
      n,
      p,
      divisorValue: 0,
      divisorMode: opts.divisor,
      insufficientSamples: true,
      means: XRaw[0].slice(),
      sds: new Array<number>(p).fill(0),
      constantFeatures: Array.from({ length: p }, (_, j) => j),
      centeredMeansCheck: new Array<number>(p).fill(0),
      preprocessed: XRaw.map((r) => r.slice()),
      covariance: Array.from({ length: p }, () => new Array<number>(p).fill(0)),
      singularValues: [],
      eigenvaluesSVD: new Array<number>(p).fill(0),
      eigenvaluesCov: new Array<number>(p).fill(0),
      svdCovMaxDiff: 0,
      loadings: Array.from({ length: p }, (_, i) => Array.from({ length: p }, (_, j) => (i === j ? 1 : 0))),
      scores: XRaw.map(() => new Array<number>(p).fill(0)),
      totalVariance: 0,
      evr: null,
      cumulativeEvr: null,
      uniqueLeadingDirection: false,
      retainedK: 0,
      reconstructed: XRaw.map((r) => r.slice()),
      reconstructionErrors: new Array<number>(p + 1).fill(0),
      warnings: ["Sample covariance (divisor n − 1) requires at least n = 2 observations. Switch to divisor n or add another observation."],
      explanation: "With only 1 observation, sample variance divides by n − 1 = 0 and is undefined.",
    };
  }

  const d = opts.divisor === "n-1" ? n - 1 : n;
  const means = Array.from({ length: p }, (_, j) =>
    XRaw.reduce((acc, row) => acc + row[j], 0) / n
  );

  // Center matrix
  const Xc: NumMatrix = XRaw.map((row) => row.map((v, j) => (opts.center || opts.standardize ? v - means[j] : v)));
  const centeredMeansCheck = Array.from({ length: p }, (_, j) =>
    Xc.reduce((acc, row) => acc + row[j], 0) / n
  );

  // Compute feature SDs (always from centered data for standardization safety)
  const sds = Array.from({ length: p }, (_, j) => {
    const ss = XRaw.reduce((acc, row) => acc + (row[j] - means[j]) ** 2, 0);
    return Math.sqrt(ss / d);
  });

  const colScale = Math.max(1, frobeniusNorm(XRaw));
  const constTol = matrixTol(n, p, colScale);
  const constantFeatures: number[] = [];
  for (let j = 0; j < p; j++) {
    if (sds[j] <= constTol) constantFeatures.push(j);
  }

  if (opts.standardize && constantFeatures.length) {
    warnings.push(
      `Constant feature(s) [${constantFeatures.map((j) => j + 1).join(", ")}] have zero variance and cannot be divided by SD = 0. Left at 0 after centering.`
    );
  }
  if (!opts.center && !opts.standardize) {
    warnings.push("Uncentered mode: PCA extracts directions of largest second moment about the origin, NOT centered variance.");
  }

  const Y: NumMatrix = Xc.map((row) =>
    row.map((val, j) => {
      if (!opts.standardize) return val;
      return constantFeatures.includes(j) ? 0 : val / sds[j];
    })
  );

  // Covariance (or uncentered second-moment) matrix C = Y^T Y / d
  const YtY = matMul(transposeNum(Y), Y);
  const covariance: NumMatrix = YtY.map((row) => row.map((v) => v / d));

  // SVD of Y and symmetric Jacobi eigendecomposition of C
  const svd = jacobiSVD(Y);
  const eig = jacobiSymmetric(covariance);
  const eigenvaluesSVD = Array.from({ length: p }, (_, j) =>
    j < svd.S.length ? (svd.S[j] * svd.S[j]) / d : 0
  );
  const eigenvaluesCov = eig.eigenvalues.map((v) => (v < 0 && Math.abs(v) < 1e-12 ? 0 : v));
  const svdCovMaxDiff = Math.max(
    ...eigenvaluesSVD.map((v, j) => Math.abs(v - eigenvaluesCov[j]))
  );

  const loadings = svd.V;
  const scores = matMul(Y, loadings);
  const totalVariance = eigenvaluesSVD.reduce((acc, v) => acc + v, 0);
  const zeroVarTol = matrixTol(p, p, Math.max(totalVariance, 0));

  let evr: NumVector | null = null;
  let cumulativeEvr: NumVector | null = null;
  if (totalVariance <= zeroVarTol || totalVariance === 0) {
    warnings.push("Total variance is zero: explained variance ratios are undefined (0/0) and no unique principal directions exist.");
  } else {
    evr = eigenvaluesSVD.map((v) => v / totalVariance);
    let running = 0;
    cumulativeEvr = evr.map((r) => {
      running += r;
      return running;
    });
  }

  const uniqueLeadingDirection =
    totalVariance > 0 &&
    (p === 1 ||
      eigenvaluesSVD[0] - eigenvaluesSVD[1] > Math.max(1e-8, totalVariance * 1e-6));
  if (!uniqueLeadingDirection && totalVariance > 0 && p > 1) {
    warnings.push(
      "Tied leading eigenvalues: any unit vector inside the leading eigenspace achieves the same maximum variance, so PC1 direction is not unique."
    );
  }

  const retainedK = Math.max(0, Math.min(p, Math.floor(opts.retainedK ?? Math.min(2, p))));

  // Compute MSE reconstruction error in preprocessed space for k = 0..p (guaranteed nonincreasing)
  const reconstructAt = (k: number): { mat: NumMatrix; mse: number } => {
    const matY: NumMatrix = Array.from({ length: n }, () => new Array<number>(p).fill(0));
    let sqErr = 0;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < p; j++) {
        let val = 0;
        for (let r = 0; r < k; r++) val += scores[i][r] * loadings[j][r];
        matY[i][j] = val;
        const diff = Y[i][j] - val;
        sqErr += diff * diff;
      }
    }
    const matOrig = matY.map((row) =>
      row.map((val, j) => {
        const unscaled = opts.standardize && !constantFeatures.includes(j) ? val * sds[j] : val;
        return opts.center || opts.standardize ? unscaled + means[j] : unscaled;
      })
    );
    return { mat: matOrig, mse: sqErr / (n * p) };
  };

  const reconstructionErrors = Array.from({ length: p + 1 }, (_, k) => reconstructAt(k).mse);
  const reconstructed = reconstructAt(retainedK).mat;

  const explanation =
    totalVariance === 0
      ? "All preprocessed values are constant (zero variance). No explained-variance percentages are defined."
      : opts.standardize
      ? `Standardized PCA analyzes the correlation matrix (equal weight per non-constant feature). Both SVD (σᵢ²/${d}) and covariance eigendecomposition agree to ${svdCovMaxDiff.toExponential(1)}.`
      : `Centered PCA preserves original feature units. Both SVD (σᵢ²/${d}) and covariance eigendecomposition agree to ${svdCovMaxDiff.toExponential(1)}.`;

  return {
    n,
    p,
    divisorValue: d,
    divisorMode: opts.divisor,
    insufficientSamples: false,
    means,
    sds,
    constantFeatures,
    centeredMeansCheck,
    preprocessed: Y,
    covariance,
    singularValues: svd.S,
    eigenvaluesSVD,
    eigenvaluesCov,
    svdCovMaxDiff,
    loadings,
    scores,
    totalVariance,
    evr,
    cumulativeEvr,
    uniqueLeadingDirection,
    retainedK,
    reconstructed,
    reconstructionErrors,
    warnings,
    explanation,
  };
}

export function candidateDirectionVariance(
  X: NumMatrix,
  angleDeg: number,
  divisor: PcaDivisor = "n-1"
): number {
  const n = X.length;
  if (divisor === "n-1" && n < 2) return 0;
  const d = divisor === "n-1" ? n - 1 : n;
  const mx = X.reduce((s, r) => s + r[0], 0) / n;
  const my = X.reduce((s, r) => s + r[1], 0) / n;
  const rad = (angleDeg * Math.PI) / 180;
  const u = [Math.cos(rad), Math.sin(rad)];
  return X.reduce((acc, r) => {
    const z = dotNum([r[0] - mx, r[1] - my], u);
    return acc + z * z;
  }, 0) / d;
}

/** Sign-invariant principal direction check (v and -v are equally valid). */
export function isSameDirection(u: NumVector, v: NumVector, tol = 1e-4): boolean {
  const nu = norm2(u);
  const nv = norm2(v);
  if (nu === 0 || nv === 0) return false;
  const cosine = Math.abs(dotNum(u, v) / (nu * nv));
  return Math.abs(1 - cosine) <= tol;
}

export const PCA_DATASETS: Record<string, { label: string; features: string[]; data: NumMatrix; note: string }> = {
  correlated2d: {
    label: "Correlated 2D cloud",
    features: ["x₁", "x₂"],
    data: [
      [-2.1, -1.6], [-1.5, -0.9], [-1.0, -0.8], [-0.4, -0.1],
      [0.1, 0.2], [0.6, 0.5], [1.1, 0.9], [1.5, 1.3], [1.7, 0.5],
    ],
    note: "Synthetic positively correlated observations ideal for discovering PC1 geometrically.",
  },
  mixedUnits: {
    label: "Mixed units (°C vs Pa)",
    features: ["Temp (°C)", "Pressure (Pa)"],
    data: [
      [18, 100200], [20, 100800], [22, 101100], [25, 100400],
      [27, 101900], [29, 101300], [31, 102200], [33, 101600],
    ],
    note: "Without standardization, Pressure (spread ~600 Pa) dominates Temperature (spread ~5 °C) solely due to measurement units!",
  },
  outlier: {
    label: "Outlier sensitivity",
    features: ["x₁", "x₂"],
    data: [
      [-1.4, -1.2], [-1.0, -0.8], [-0.6, -0.5], [0.0, 0.1],
      [0.5, 0.4], [1.1, 1.0], [1.4, 1.3], [-2.5, 3.2],
    ],
    note: "Because PCA maximizes squared deviations, a single outlier heavily pulls the principal axis toward itself.",
  },
  telemetry4d: {
    label: "4D synthetic telemetry",
    features: ["CPU", "Memory", "Temp", "Fan"],
    data: [
      [20, 32, 42, 1100], [35, 45, 50, 1400], [50, 60, 58, 1750],
      [65, 72, 66, 2050], [80, 86, 74, 2400], [40, 52, 53, 1520],
      [70, 78, 69, 2180], [28, 38, 46, 1260],
    ],
    note: "Highly correlated 4D telemetry where 1–2 standardized principal components retain nearly all variance.",
  },
  constantFeature: {
    label: "Constant feature edge case",
    features: ["Varying", "Constant"],
    data: [[-2, 5], [-1, 5], [0, 5], [1, 5], [2, 5]],
    note: "A constant column has SD = 0; standardization must avoid dividing by zero.",
  },
  zeroVariance: {
    label: "All zero variance",
    features: ["x₁", "x₂"],
    data: [[3, 4], [3, 4], [3, 4], [3, 4]],
    note: "All points coincide. Total centered variance is 0, so EVR percentages are undefined (0/0).",
  },
};

export function pcaQuestion(index: number) {
  const rng = createRng("r22-pca-" + index);
  const kind = index % 4;
  switch (kind) {
    case 0: {
      const pairs = [[3, 1], [4, 2], [6, 2], [4, 3]];
      const [s1, s2] = rng.pick(pairs);
      const pct = Math.round(((s1 * s1) / (s1 * s1 + s2 * s2)) * 1000) / 10;
      return {
        prompt: `A centered data matrix has singular values σ₁ = ${s1}, σ₂ = ${s2}. What percentage (%) of total variance does PC1 explain?`,
        answer: String(pct),
        hint: "Square the singular values first! Eigenvalues of covariance are proportional to σᵢ².",
        reason: `σ₁² = ${s1 * s1} and σ₂² = ${s2 * s2}, so EVR₁ = ${s1 * s1}/${s1 * s1 + s2 * s2} = ${pct}%.`,
      };
    }
    case 1: {
      const n = rng.int(10, 50);
      const s = rng.pick([4, 6, 8]);
      return {
        prompt: `If centered X has n = ${n} observations and leading singular value σ₁ = ${s}, what is the leading eigenvalue λ₁ under the population divisor n?`,
        answer: String((s * s) / n),
        hint: "Use λ₁ = σ₁² / n.",
        reason: `λ₁ = ${s}² / ${n} = ${s * s}/${n} = ${(s * s) / n}.`,
      };
    }
    case 2: {
      const l1 = rng.int(5, 10);
      const l2 = rng.int(2, 4);
      const l3 = rng.int(0, 2);
      return {
        prompt: `A covariance matrix has eigenvalues ${l1}, ${l2}, and ${l3}. What is the total variance (sum of feature variances)?`,
        answer: String(l1 + l2 + l3),
        hint: "Orthogonal rotation preserves the trace: tr(C) = Σ λᵢ.",
        reason: `tr(C) = ${l1} + ${l2} + ${l3} = ${l1 + l2 + l3}.`,
      };
    }
    default: {
      return {
        prompt: "If a 2D centered dataset has identical eigenvalues λ₁ = λ₂ = 4, enter 0 if PC1 is nonunique or 1 if PC1 is unique.",
        answer: "0",
        hint: "When both eigenvalues tie, every unit direction gives the exact same projected variance.",
        reason: "PC1 is nonunique (0): the entire plane achieves the maximum variance of 4.",
      };
    }
  }
}

export function parsePcaParams(params: URLSearchParams): { dataset: string; k: number } {
  const ds = params.get("dataset") ?? "correlated2d";
  const k = Number(params.get("k") ?? "2");
  return {
    dataset: Object.hasOwn(PCA_DATASETS, ds) ? ds : "correlated2d",
    k: Number.isInteger(k) && k >= 0 && k <= 4 ? k : 2,
  };
}
