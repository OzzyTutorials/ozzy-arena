/**
 * Pure numerical engine for 2D rotated quadratic loss optimization:
 *   f(w) = 0.5 * w^T H w,   H = R(θ) diag(λ₁, λ₂) R(θ)^T
 *
 * Domain assumptions:
 * - Eigenvalues λ₁, λ₂ are finite and non-negative (sorted internally as λ_max >= λ_min >= 0).
 * - Degenerate flat semi-definite valleys (λ_min === 0, λ_max > 0) and zero Hessians
 *   (λ_max === λ_min === 0) are handled cleanly without NaN or Infinity coordinates.
 * - Heavy-Ball momentum iterates:
 *     v_{t+1} = β v_t - η ∇f(w_t),   w_{t+1} = w_t + v_{t+1}
 *   Vanilla GD sets β = 0.
 * - Coordinates are radially clamped to MAX_TRACE_RADIUS = 1e4 whenever iterates grow
 *   beyond the safe radius or overflow floating-point arithmetic.
 */

export type Vec2 = [number, number];
export type Mat2 = [[number, number], [number, number]];

export const MAX_TRACE_RADIUS = 1e4;

export interface TrajectoryPoint {
  step: number;
  w: Vec2;
  loss: number;
  grad: Vec2;
  gradNorm: number;
  radius: number;
  clamped: boolean;
}

export interface MethodTrace {
  points: TrajectoryPoint[];
  diverged: boolean;
  clampedAtStep: number | null;
  spectralRadius: number;
  initialLoss: number;
  finalLoss: number;
}

export interface GradientDescentParams {
  lambda1: number;
  lambda2: number;
  angleDeg: number;
  w0: Vec2;
  lr: number;
  momentum: number;
  steps: number;
}

export interface GradientDescentResult {
  H: Mat2;
  lambdaMax: number;
  lambdaMin: number;
  angleDeg: number;
  lr: number;
  momentum: number;
  kappa: number;
  maxStableLr: number;
  momentumStableLr: number;
  optimalLr: number;
  optimalContraction: number;
  optimalMomentumLr: number;
  optimalMomentumBeta: number;
  vanilla: MethodTrace;
  momentumTrace: MethodTrace;
  diverged: boolean;
}

export type GdPresetId = "narrow-canyon" | "divergence-edge" | "isotropic-bowl";

export interface GdPreset {
  id: GdPresetId;
  label: string;
  shortLabel: string;
  tagline: string;
  lambda1: number;
  lambda2: number;
  angleDeg: number;
  lr: number;
  momentum: number;
  w0: Vec2;
  steps: number;
}

export const GD_PRESETS: Record<GdPresetId, GdPreset> = {
  "narrow-canyon": {
    id: "narrow-canyon",
    label: "Narrow Canyon (κ = 20)",
    shortLabel: "Narrow Canyon",
    tagline:
      "Vanilla GD zig-zags across the steep canyon walls while Heavy-Ball Momentum damps oscillation and speeds down the floor.",
    lambda1: 20,
    lambda2: 1,
    angleDeg: 25,
    lr: 0.09,
    momentum: 0.72,
    w0: [-2.6, 1.8],
    steps: 36,
  },
  "divergence-edge": {
    id: "divergence-edge",
    label: "Divergence Edge (η > 2/λ₁)",
    shortLabel: "Divergence Edge",
    tagline:
      "Step size η = 0.105 crosses the 2/20 = 0.10 stability cliff. Vanilla GD grows exponentially while Momentum (β = 0.72) stays damped below 2(1+β)/λ₁ = 0.172.",
    lambda1: 20,
    lambda2: 2,
    angleDeg: 20,
    lr: 0.105,
    momentum: 0.72,
    w0: [-1.8, 1.2],
    steps: 32,
  },
  "isotropic-bowl": {
    id: "isotropic-bowl",
    label: "Isotropic Bowl (κ = 1)",
    shortLabel: "Isotropic Bowl",
    tagline:
      "Circular contours make every gradient aim straight at the origin. At η = 1/λ = 0.25, Vanilla GD converges exactly in 1 step.",
    lambda1: 4,
    lambda2: 4,
    angleDeg: 0,
    lr: 0.25,
    momentum: 0,
    w0: [-2.8, 2.0],
    steps: 20,
  },
};

function assertFiniteNonNegative(value: number, name: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a finite non-negative number (received ${value}).`);
  }
}

function assertFiniteNumber(value: number, name: string): void {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${name} must be a finite number (received ${value}).`);
  }
}

/** Exact cos/sin at quadrant multiples of 90° to avoid tiny trig leakage. */
export function rotationCosSin(angleDeg: number): [number, number] {
  assertFiniteNumber(angleDeg, "angleDeg");
  const normalized = ((angleDeg % 360) + 360) % 360;
  if (normalized === 0) return [1, 0];
  if (normalized === 90) return [0, 1];
  if (normalized === 180) return [-1, 0];
  if (normalized === 270) return [0, -1];
  const rad = (normalized * Math.PI) / 180;
  return [Math.cos(rad), Math.sin(rad)];
}

/** Builds symmetric Hessian H = R(θ) diag(λ₁, λ₂) R(θ)^T. */
export function hessianMatrix(lambda1: number, lambda2: number, angleDeg: number): Mat2 {
  assertFiniteNonNegative(lambda1, "lambda1");
  assertFiniteNonNegative(lambda2, "lambda2");
  const [c, s] = rotationCosSin(angleDeg);
  const c2 = c * c;
  const s2 = s * s;
  const off = (lambda1 - lambda2) * c * s;
  return [
    [lambda1 * c2 + lambda2 * s2, off],
    [off, lambda1 * s2 + lambda2 * c2],
  ];
}

/** Quadratic loss f(w) = 0.5 * w^T H w. */
export function lossValue(H: Mat2, w: Vec2): number {
  assertFiniteNumber(w[0], "w[0]");
  assertFiniteNumber(w[1], "w[1]");
  const hw0 = H[0][0] * w[0] + H[0][1] * w[1];
  const hw1 = H[1][0] * w[0] + H[1][1] * w[1];
  return 0.5 * (w[0] * hw0 + w[1] * hw1);
}

/** Gradient ∇f(w) = H w (exact for symmetric H). */
export function lossGrad(H: Mat2, w: Vec2): Vec2 {
  assertFiniteNumber(w[0], "w[0]");
  assertFiniteNumber(w[1], "w[1]");
  return [
    H[0][0] * w[0] + H[0][1] * w[1],
    H[1][0] * w[0] + H[1][1] * w[1],
  ];
}

/**
 * Spectral condition number κ = λ_max / λ_min.
 * Returns Infinity for positive semi-definite valleys (λ_min === 0, λ_max > 0)
 * and for the completely flat zero Hessian (λ_max === λ_min === 0).
 */
export function conditionNumber(lambda1: number, lambda2: number): number {
  assertFiniteNonNegative(lambda1, "lambda1");
  assertFiniteNonNegative(lambda2, "lambda2");
  const lMax = Math.max(lambda1, lambda2);
  const lMin = Math.min(lambda1, lambda2);
  if (lMin === 0) return Infinity;
  return lMax / lMin;
}

/** Strict Vanilla GD stability cliff η_max = 2 / λ_max (Infinity when λ_max === 0). */
export function maxStableLr(lambda1: number): number {
  assertFiniteNonNegative(lambda1, "lambda1");
  if (lambda1 === 0) return Infinity;
  return 2 / lambda1;
}

/** Stability cliff for Heavy-Ball Momentum with 0 <= β < 1: 2(1 + β) / λ_max. */
export function maxStableMomentumLr(lambda1: number, momentum: number): number {
  assertFiniteNonNegative(lambda1, "lambda1");
  assertFiniteNumber(momentum, "momentum");
  if (lambda1 === 0) return Infinity;
  if (momentum < 0 || momentum >= 1) return 0;
  return (2 * (1 + momentum)) / lambda1;
}

/**
 * Optimal constant Vanilla GD learning rate η_opt = 2 / (λ₁ + λ₂).
 * Note: For a semi-definite valley λ₂ = 0, λ₁ > 0, this formula equals 2/λ₁
 * (the non-contracting oscillation boundary, ρ = 1); converging orthogonal to
 * the valley in 1 exact step uses η = 1/λ₁.
 */
export function optimalConstantLr(lambda1: number, lambda2: number): number {
  assertFiniteNonNegative(lambda1, "lambda1");
  assertFiniteNonNegative(lambda2, "lambda2");
  const sum = lambda1 + lambda2;
  if (sum === 0) return Infinity;
  return 2 / sum;
}

/**
 * Optimal per-step error contraction factor ρ = (κ - 1) / (κ + 1)
 * expressed cancellation-free as (λ_max - λ_min) / (λ_max + λ_min).
 * Returns 1 for semi-definite valleys (κ = ∞) and zero Hessians.
 */
export function optimalContractionFactor(lambda1: number, lambda2: number): number {
  assertFiniteNonNegative(lambda1, "lambda1");
  assertFiniteNonNegative(lambda2, "lambda2");
  const lMax = Math.max(lambda1, lambda2);
  const lMin = Math.min(lambda1, lambda2);
  if (lMin === 0 || lMax === 0) return 1;
  return (lMax - lMin) / (lMax + lMin);
}

/** Polyak Heavy-Ball optimal parameters (η_hb, β_hb) for strictly positive λ₁, λ₂. */
export function optimalHeavyBallParams(lambda1: number, lambda2: number): {
  lr: number;
  beta: number;
  contraction: number;
} {
  assertFiniteNonNegative(lambda1, "lambda1");
  assertFiniteNonNegative(lambda2, "lambda2");
  const lMax = Math.max(lambda1, lambda2);
  const lMin = Math.min(lambda1, lambda2);
  if (lMax === 0) return { lr: Infinity, beta: 0, contraction: 1 };
  if (lMin === 0) return { lr: 1 / lMax, beta: 0, contraction: 0 };
  const sMax = Math.sqrt(lMax);
  const sMin = Math.sqrt(lMin);
  const denom = sMax + sMin;
  const ratio = (sMax - sMin) / denom;
  return {
    lr: 4 / (denom * denom),
    beta: ratio * ratio,
    contraction: ratio,
  };
}

/** Spectral radius of the 1D Heavy-Ball iteration along eigenvalue λ. */
export function modeSpectralRadius(lambda: number, lr: number, beta: number): number {
  if (lambda === 0) return Math.abs(beta) > 1 ? Math.abs(beta) : 1;
  if (beta === 0) return Math.abs(1 - lr * lambda);
  const trace = 1 + beta - lr * lambda;
  const disc = trace * trace - 4 * beta;
  if (disc < 0) {
    return Math.sqrt(Math.max(0, beta));
  }
  const root = Math.sqrt(disc);
  return Math.max(Math.abs(trace + root) * 0.5, Math.abs(trace - root) * 0.5);
}

function clampPoint(raw: Vec2, fallbackDir: Vec2): { w: Vec2; radius: number; clamped: boolean } {
  const x = raw[0];
  const y = raw[1];
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    const fLen = Math.hypot(fallbackDir[0], fallbackDir[1]);
    const ux = fLen > 0 && Number.isFinite(fLen) ? fallbackDir[0] / fLen : 1;
    const uy = fLen > 0 && Number.isFinite(fLen) ? fallbackDir[1] / fLen : 0;
    return {
      w: [ux * MAX_TRACE_RADIUS, uy * MAX_TRACE_RADIUS],
      radius: MAX_TRACE_RADIUS,
      clamped: true,
    };
  }
  const r = Math.hypot(x, y);
  if (r > MAX_TRACE_RADIUS) {
    const scale = MAX_TRACE_RADIUS / r;
    return {
      w: [x * scale, y * scale],
      radius: MAX_TRACE_RADIUS,
      clamped: true,
    };
  }
  return { w: [x, y], radius: r, clamped: false };
}

function makeTrajectoryPoint(
  H: Mat2,
  step: number,
  w: Vec2,
  radius: number,
  clamped: boolean,
  spectral?: { lambda1: number; lambda2: number; c: number; s: number }
): TrajectoryPoint {
  const grad = lossGrad(H, w);
  const loss = spectral
    ? (() => {
        const p1 = spectral.c * w[0] + spectral.s * w[1];
        const p2 = -spectral.s * w[0] + spectral.c * w[1];
        return 0.5 * (spectral.lambda1 * p1 * p1 + spectral.lambda2 * p2 * p2);
      })()
    : lossValue(H, w);
  const safeLoss = Number.isFinite(loss) ? Math.max(0, loss) : 0;
  const g0 = Number.isFinite(grad[0]) ? grad[0] : 0;
  const g1 = Number.isFinite(grad[1]) ? grad[1] : 0;
  return {
    step,
    w: [w[0], w[1]],
    loss: safeLoss,
    grad: [g0, g1],
    gradNorm: Math.hypot(g0, g1),
    radius,
    clamped,
  };
}

function runSingleTrace(
  H: Mat2,
  lambda1: number,
  lambda2: number,
  angleDeg: number,
  w0: Vec2,
  lr: number,
  beta: number,
  steps: number
): MethodTrace {
  const [c, s] = rotationCosSin(angleDeg);
  const init = clampPoint(w0, [1, 0]);
  const r0 = Math.hypot(init.w[0], init.w[1]);

  // Project w0 onto eigenvectors v₁ = (c, s), v₂ = (-s, c) to determine active modes
  const proj1 = c * init.w[0] + s * init.w[1];
  const proj2 = -s * init.w[0] + c * init.w[1];
  const activeTol = 1e-12 * Math.max(1, r0);

  let spectralRadius = 0;
  let activeUnstable = false;
  if (lambda1 > 0 && Math.abs(proj1) > activeTol) {
    const rho1 = modeSpectralRadius(lambda1, lr, beta);
    spectralRadius = Math.max(spectralRadius, rho1);
    if (rho1 > 1 + 1e-12) activeUnstable = true;
  }
  if (lambda2 > 0 && Math.abs(proj2) > activeTol) {
    const rho2 = modeSpectralRadius(lambda2, lr, beta);
    spectralRadius = Math.max(spectralRadius, rho2);
    if (rho2 > 1 + 1e-12) activeUnstable = true;
  }
  // If w0 lies in the zero-space but caller passed an unstable step for β >= 1, leave activeUnstable false.
  if (Math.abs(beta) >= 1 && r0 > activeTol && (lambda1 > 0 || lambda2 > 0)) {
    const maxRho = Math.max(
      lambda1 > 0 ? modeSpectralRadius(lambda1, lr, beta) : 0,
      lambda2 > 0 ? modeSpectralRadius(lambda2, lr, beta) : 0
    );
    spectralRadius = Math.max(spectralRadius, maxRho);
  }

  const points: TrajectoryPoint[] = [];
  let current = init.w;
  let clampedAtStep: number | null = init.clamped ? 0 : null;
  let velocity: Vec2 = [0, 0];
  let pinned = init.clamped;

  const spectral = { lambda1, lambda2, c, s };
  points.push(makeTrajectoryPoint(H, 0, current, init.radius, init.clamped, spectral));

  for (let t = 1; t <= steps; t++) {
    if (pinned) {
      points.push(makeTrajectoryPoint(H, t, current, MAX_TRACE_RADIUS, true, spectral));
      continue;
    }

    const grad = lossGrad(H, current);
    const nextV: Vec2 = [
      beta * velocity[0] - lr * grad[0],
      beta * velocity[1] - lr * grad[1],
    ];
    const rawNextW: Vec2 = [current[0] + nextV[0], current[1] + nextV[1]];
    const fallbackDir: Vec2 =
      Number.isFinite(rawNextW[0]) && Number.isFinite(rawNextW[1]) && Math.hypot(rawNextW[0], rawNextW[1]) > 0
        ? rawNextW
        : Math.hypot(current[0], current[1]) > 0
          ? current
          : [1, 0];

    const clampedNext = clampPoint(rawNextW, fallbackDir);
    if (clampedNext.clamped) {
      pinned = true;
      clampedAtStep = t;
      velocity = [0, 0];
      current = clampedNext.w;
    } else {
      velocity = nextV;
      current = clampedNext.w;
    }
    points.push(makeTrajectoryPoint(H, t, current, clampedNext.radius, clampedNext.clamped, spectral));
  }

  const diverged = clampedAtStep !== null || activeUnstable;
  return {
    points,
    diverged,
    clampedAtStep,
    spectralRadius,
    initialLoss: points[0].loss,
    finalLoss: points[points.length - 1].loss,
  };
}

/** Runs synchronized Vanilla GD (β = 0) and Heavy-Ball Momentum trajectories. */
export function traceGradientDescent(params: GradientDescentParams): GradientDescentResult {
  const { lambda1, lambda2, angleDeg, w0, lr, momentum, steps } = params;
  assertFiniteNonNegative(lambda1, "lambda1");
  assertFiniteNonNegative(lambda2, "lambda2");
  assertFiniteNumber(angleDeg, "angleDeg");
  assertFiniteNumber(w0[0], "w0[0]");
  assertFiniteNumber(w0[1], "w0[1]");
  assertFiniteNumber(lr, "lr");
  assertFiniteNumber(momentum, "momentum");
  if (!Number.isInteger(steps) || steps < 0 || steps > 500) {
    throw new RangeError(`steps must be an integer between 0 and 500 (received ${steps}).`);
  }

  const H = hessianMatrix(lambda1, lambda2, angleDeg);
  const lambdaMax = Math.max(lambda1, lambda2);
  const lambdaMin = Math.min(lambda1, lambda2);
  const kappa = conditionNumber(lambda1, lambda2);
  const maxLr = maxStableLr(lambdaMax);
  const momStableLr = maxStableMomentumLr(lambdaMax, momentum);
  const optLr = optimalConstantLr(lambda1, lambda2);
  const optRho = optimalContractionFactor(lambda1, lambda2);
  const hbOpt = optimalHeavyBallParams(lambda1, lambda2);

  const vanilla = runSingleTrace(H, lambda1, lambda2, angleDeg, w0, lr, 0, steps);
  const momentumTrace = runSingleTrace(H, lambda1, lambda2, angleDeg, w0, lr, momentum, steps);

  return {
    H,
    lambdaMax,
    lambdaMin,
    angleDeg,
    lr,
    momentum,
    kappa,
    maxStableLr: maxLr,
    momentumStableLr: momStableLr,
    optimalLr: optLr,
    optimalContraction: optRho,
    optimalMomentumLr: hbOpt.lr,
    optimalMomentumBeta: hbOpt.beta,
    vanilla,
    momentumTrace,
    diverged: vanilla.diverged || momentumTrace.diverged,
  };
}

/** Formats finite numbers cleanly and represents Infinity as ∞ (never raw "Infinity" or "NaN"). */
export function formatMetric(value: number, digits = 3): string {
  if (!Number.isFinite(value)) {
    return value === Infinity ? "∞" : value === -Infinity ? "−∞" : "—";
  }
  if (Math.abs(value) === 0) return "0";
  if (Math.abs(value) >= 1e5 || (Math.abs(value) > 0 && Math.abs(value) < 1e-3)) {
    return value.toExponential(2);
  }
  return Number(value.toFixed(digits)).toString();
}
