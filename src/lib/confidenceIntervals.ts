/**
 * Pure mathematical engine for DS-5: Confidence Intervals, Coverage &
 * Frequentist vs. Bayesian Shrinkage.
 *
 * Domain assumptions & degenerate-case behavior:
 * - No React or browser dependencies. All functions validate finiteness and domains,
 *   throwing RangeError on invalid inputs.
 * - Normal quantile (probit) achieves < 1e-12 accuracy across p in (1e-12, 1 - 1e-12)
 *   using Beasley-Springer/A&S 26.2.23 initialization + Halley refinement against a
 *   full-precision erf/erfc normal CDF (series for |x| <= 1.5, Lentz continued fraction
 *   for |x| > 1.5).
 * - normalCriticalZ(level) supports arbitrary two-sided levels in (0, 1) (with the
 *   primary classroom range (0.5, 0.999) accurate to well under 1e-7).
 * - sigma === 0 produces exact zero-width intervals centered at the sample mean.
 * - Conjugate Normal-Normal priorSd === Infinity represents an improper flat prior
 *   and returns the frequentist Normal CI identically.
 * - Wald vs. Wilson proportion CIs expose exact 0/n and n/n collapse and overshoot
 *   for Wald while guaranteeing Wilson bounds remain in [0, 1].
 */

import { createRng } from "@/lib/prng";

export type ConfidenceLabPreset =
  | "misconception-100"
  | "wald-zero-trap"
  | "bayes-shrinkage";

export interface NormalCIResult {
  sampleMean: number;
  sigma: number;
  n: number;
  level: number;
  zCritical: number;
  standardError: number;
  marginOfError: number;
  lower: number;
  upper: number;
  width: number;
}

export interface CoverageIntervalTrial {
  mean: number;
  lower: number;
  upper: number;
  captures: boolean;
}

export interface CoverageExperimentOptions {
  trueMean: number;
  sigma: number;
  n: number;
  level: number;
  trials: number;
}

export interface CoverageExperimentResult {
  intervals: CoverageIntervalTrial[];
  capturedCount: number;
  missedCount: number;
  empiricalCoverage: number;
}

export interface NormalCredibleResult {
  priorMean: number;
  priorSd: number;
  sampleMean: number;
  sigma: number;
  n: number;
  level: number;
  zCritical: number;
  priorPrecision: number;
  dataPrecision: number;
  posteriorPrecision: number;
  priorWeight: number;
  dataWeight: number;
  posteriorMean: number;
  posteriorSd: number;
  marginOfError: number;
  lower: number;
  upper: number;
  width: number;
  isFlatPrior: boolean;
}

export interface ProportionCIResult {
  method: "wald" | "wilson";
  successes: number;
  n: number;
  pHat: number;
  level: number;
  zCritical: number;
  center: number;
  standardError: number;
  marginOfError: number;
  lower: number;
  upper: number;
  clampedLower: number;
  clampedUpper: number;
  width: number;
  collapsed: boolean;
  overshootsUnitInterval: boolean;
}

const INV_SQRT_2PI = 1 / Math.sqrt(2 * Math.PI);
const TWO_OVER_SQRT_PI = 2 / Math.sqrt(Math.PI);

function assertFinite(value: number, name: string): void {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${name} must be a finite number.`);
  }
}

function assertLevel(level: number): void {
  if (!Number.isFinite(level) || level <= 0 || level >= 1) {
    throw new RangeError("Confidence level must be strictly between 0 and 1.");
  }
}

function assertSampleSize(n: number, max = Number.MAX_SAFE_INTEGER): void {
  if (!Number.isInteger(n) || n < 1 || n > max) {
    throw new RangeError(`Sample size n must be an integer in [1, ${max}].`);
  }
}

function assertNonNegativeFinite(value: number, name: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a finite non-negative number.`);
  }
}

/**
 * Cancellation-free error function erf(x) for |x| <= 3.5.
 * Uses the strictly positive series: erf(x) = (2x / sqrt(pi)) * exp(-x^2) * sum_{k>=0} (2x^2)^k / (2k+1)!!.
 */
function erfSeries(x: number): number {
  const x2 = x * x;
  const twoX2 = 2 * x2;
  let term = 1;
  let sum = 1;
  for (let k = 1; k <= 120; k++) {
    term *= twoX2 / (2 * k + 1);
    sum += term;
    if (term <= sum * 1e-16) break;
  }
  return TWO_OVER_SQRT_PI * x * Math.exp(-x2) * sum;
}

/**
 * Complementary error function erfc(x) for x > 0 via Laplace's continued fraction
 * (modified Lentz algorithm), avoiding cancellation in the normal tails.
 */
function erfcContinuedFraction(x: number): number {
  const tiny = 1e-300;
  let b = x;
  let f = b;
  let c = f;
  let d = 0;

  for (let i = 1; i <= 120; i++) {
    const a = i * 0.5;
    d = b + a * d;
    if (Math.abs(d) < tiny) d = tiny;
    c = b + a / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const delta = c * d;
    f *= delta;
    if (Math.abs(delta - 1) <= 1e-15) break;
  }

  return Math.exp(-x * x) / (Math.sqrt(Math.PI) * f);
}

/**
 * Complementary error function erfc(x) = 1 - erf(x), accurate to ~1e-15 for all real x.
 */
export function erfc(x: number): number {
  if (!Number.isFinite(x)) {
    if (x === Infinity) return 0;
    if (x === -Infinity) return 2;
    return Number.NaN;
  }
  const ax = Math.abs(x);
  let tail: number;
  if (ax === 0) {
    return 1;
  } else if (ax <= 1.5) {
    tail = 1 - erfSeries(ax);
  } else {
    tail = erfcContinuedFraction(ax);
  }
  return x < 0 ? 2 - tail : tail;
}

/** Standard normal PDF phi(z). */
export function standardNormalPdf(z: number): number {
  assertFinite(z, "z");
  return INV_SQRT_2PI * Math.exp(-0.5 * z * z);
}

/** Standard normal CDF Phi(z), accurate to ~1e-15. */
export function standardNormalCdf(z: number): number {
  if (z === Infinity) return 1;
  if (z === -Infinity) return 0;
  assertFinite(z, "z");
  return 0.5 * erfc(-z / Math.SQRT2);
}

/** Upper tail survival probability Q(z) = 1 - Phi(z) without cancellation for z >= 0. */
function standardNormalSurvival(z: number): number {
  return 0.5 * erfc(z / Math.SQRT2);
}

/**
 * Inverse standard normal CDF Phi^{-1}(p) for p in (0, 1).
 * Uses A&S 26.2.23 rational approximation followed by Halley refinement on the tail
 * probability Q(z) = q so accuracy stays < 1e-12 even far in the tails.
 */
export function probit(p: number): number {
  if (!Number.isFinite(p) || p <= 0 || p >= 1) {
    throw new RangeError("Probability p must be strictly between 0 and 1.");
  }
  if (p === 0.5) return 0;

  const isLower = p < 0.5;
  const q = isLower ? p : 1 - p;
  const t = Math.sqrt(-2 * Math.log(q));

  // Initial approximation (max error < 4.5e-4 across (0, 0.5])
  let z =
    t -
    (2.515517 + 0.802853 * t + 0.010328 * t * t) /
      (1 + 1.432788 * t + 0.189269 * t * t + 0.001308 * t * t * t);
  if (z < 0) z = 0;

  // Halley refinement for f(z) = Q(z) - q, f'(z) = -phi(z), f''(z) = z * phi(z)
  for (let iter = 0; iter < 4; iter++) {
    const pdf = INV_SQRT_2PI * Math.exp(-0.5 * z * z);
    if (pdf === 0) break;
    const diff = standardNormalSurvival(z) - q;
    const u = -diff / pdf; // f / f'
    const denom = 1 + 0.5 * z * u;
    const step = denom > 0.1 ? u / denom : u;
    const nextZ = Math.max(0, z - step);
    if (Math.abs(nextZ - z) <= 1e-15 * (1 + Math.abs(nextZ))) {
      z = nextZ;
      break;
    }
    z = nextZ;
  }

  return isLower ? -z : z;
}

/**
 * Two-sided critical normal value z_{1 - alpha/2} for arbitrary level in (0, 1).
 * Uses alphaHalf = (1 - level) / 2 to avoid precision loss near level = 1.
 */
export function normalCriticalZ(level: number): number {
  assertLevel(level);
  const alphaHalf = (1 - level) / 2;
  return -probit(alphaHalf);
}

/**
 * Two-sided Normal z confidence interval for a population mean with known sigma.
 * Handles sigma === 0 cleanly as a degenerate zero-width interval at sampleMean.
 */
export function computeNormalCI(
  sampleMean: number,
  sigma: number,
  n: number,
  level = 0.95
): NormalCIResult {
  assertFinite(sampleMean, "sampleMean");
  assertNonNegativeFinite(sigma, "sigma");
  assertSampleSize(n);
  assertLevel(level);

  const zCritical = normalCriticalZ(level);
  const standardError = sigma === 0 ? 0 : sigma / Math.sqrt(n);
  const marginOfError = zCritical * standardError;
  const lower = sampleMean - marginOfError;
  const upper = sampleMean + marginOfError;

  return {
    sampleMean,
    sigma,
    n,
    level,
    zCritical,
    standardError,
    marginOfError,
    lower,
    upper,
    width: 2 * marginOfError,
  };
}

/**
 * Seeded repeated-sampling experiment demonstrating frequentist coverage.
 * Draws sample means directly from the exact sampling distribution N(trueMean, sigma^2 / n).
 */
export function simulateCoverageExperiment(
  seed: string | number,
  options: CoverageExperimentOptions
): CoverageExperimentResult {
  const { trueMean, sigma, n, level, trials } = options;
  assertFinite(trueMean, "trueMean");
  assertNonNegativeFinite(sigma, "sigma");
  assertSampleSize(n);
  assertLevel(level);
  if (!Number.isInteger(trials) || trials < 1 || trials > 5000) {
    throw new RangeError("trials must be an integer in [1, 5000].");
  }

  const rng = createRng(seed);
  const zCritical = normalCriticalZ(level);
  const standardError = sigma === 0 ? 0 : sigma / Math.sqrt(n);
  const marginOfError = zCritical * standardError;

  const intervals: CoverageIntervalTrial[] = [];
  let capturedCount = 0;

  for (let i = 0; i < trials; i++) {
    const mean = sigma === 0 ? trueMean : rng.normal(trueMean, standardError);
    const lower = mean - marginOfError;
    const upper = mean + marginOfError;
    const captures = lower <= trueMean && trueMean <= upper;
    if (captures) capturedCount += 1;
    intervals.push({ mean, lower, upper, captures });
  }

  const missedCount = trials - capturedCount;
  return {
    intervals,
    capturedCount,
    missedCount,
    empiricalCoverage: capturedCount / trials,
  };
}

/**
 * Conjugate Normal-Normal posterior credible interval.
 *
 * Prior:      theta ~ N(priorMean, priorSd^2)
 * Likelihood: Xbar | theta ~ N(theta, sigma^2 / n)
 *
 * Special cases:
 * - priorSd === Infinity (improper flat prior): returns the frequentist Normal CI identically.
 * - priorSd === 0 (point-mass prior) and sigma > 0: posterior stays at priorMean with SD 0.
 * - sigma === 0 and priorSd > 0: data precision dominates, posterior collapses to sampleMean.
 * - priorSd === 0 and sigma === 0: allowed only when priorMean === sampleMean.
 */
export function computeNormalCredibleInterval(
  priorMean: number,
  priorSd: number,
  sampleMean: number,
  sigma: number,
  n: number,
  level = 0.95
): NormalCredibleResult {
  assertFinite(priorMean, "priorMean");
  if (Number.isNaN(priorSd) || priorSd < 0) {
    throw new RangeError("priorSd must be non-negative or Infinity.");
  }
  assertFinite(sampleMean, "sampleMean");
  assertNonNegativeFinite(sigma, "sigma");
  assertSampleSize(n);
  assertLevel(level);

  const zCritical = normalCriticalZ(level);
  const isFlatPrior = priorSd === Infinity;

  if (priorSd === 0 && sigma === 0) {
    if (priorMean !== sampleMean) {
      throw new RangeError(
        "Conflicting point-mass prior (priorSd = 0) and zero-noise data (sigma = 0)."
      );
    }
    return {
      priorMean,
      priorSd,
      sampleMean,
      sigma,
      n,
      level,
      zCritical,
      priorPrecision: Infinity,
      dataPrecision: Infinity,
      posteriorPrecision: Infinity,
      priorWeight: 0.5,
      dataWeight: 0.5,
      posteriorMean: sampleMean,
      posteriorSd: 0,
      marginOfError: 0,
      lower: sampleMean,
      upper: sampleMean,
      width: 0,
      isFlatPrior: false,
    };
  }

  if (isFlatPrior) {
    const freq = computeNormalCI(sampleMean, sigma, n, level);
    const dataPrecision = sigma === 0 ? Infinity : n / (sigma * sigma);
    return {
      priorMean,
      priorSd,
      sampleMean,
      sigma,
      n,
      level,
      zCritical,
      priorPrecision: 0,
      dataPrecision,
      posteriorPrecision: dataPrecision,
      priorWeight: 0,
      dataWeight: 1,
      posteriorMean: freq.sampleMean,
      posteriorSd: freq.standardError,
      marginOfError: freq.marginOfError,
      lower: freq.lower,
      upper: freq.upper,
      width: freq.width,
      isFlatPrior: true,
    };
  }

  if (priorSd === 0) {
    const dataPrecision = n / (sigma * sigma);
    return {
      priorMean,
      priorSd,
      sampleMean,
      sigma,
      n,
      level,
      zCritical,
      priorPrecision: Infinity,
      dataPrecision,
      posteriorPrecision: Infinity,
      priorWeight: 1,
      dataWeight: 0,
      posteriorMean: priorMean,
      posteriorSd: 0,
      marginOfError: 0,
      lower: priorMean,
      upper: priorMean,
      width: 0,
      isFlatPrior: false,
    };
  }

  if (sigma === 0) {
    const priorPrecision = 1 / (priorSd * priorSd);
    return {
      priorMean,
      priorSd,
      sampleMean,
      sigma,
      n,
      level,
      zCritical,
      priorPrecision,
      dataPrecision: Infinity,
      posteriorPrecision: Infinity,
      priorWeight: 0,
      dataWeight: 1,
      posteriorMean: sampleMean,
      posteriorSd: 0,
      marginOfError: 0,
      lower: sampleMean,
      upper: sampleMean,
      width: 0,
      isFlatPrior: false,
    };
  }

  const se = sigma / Math.sqrt(n);
  const priorPrecision = 1 / (priorSd * priorSd);
  const dataPrecision = n / (sigma * sigma);
  const posteriorPrecision = priorPrecision + dataPrecision;

  // Scale-safe weight and posterior SD computation (avoids overflow for extreme SDs)
  let dataWeight: number;
  let posteriorSd: number;
  if (priorSd <= se) {
    const ratio = priorSd / se;
    const ratioSq = ratio * ratio;
    dataWeight = ratioSq / (1 + ratioSq);
    posteriorSd = priorSd / Math.sqrt(1 + ratioSq);
  } else {
    const ratio = se / priorSd;
    const ratioSq = ratio * ratio;
    dataWeight = 1 / (1 + ratioSq);
    posteriorSd = se / Math.sqrt(1 + ratioSq);
  }
  const priorWeight = 1 - dataWeight;
  const posteriorMean = priorWeight * priorMean + dataWeight * sampleMean;
  const marginOfError = zCritical * posteriorSd;
  const lower = posteriorMean - marginOfError;
  const upper = posteriorMean + marginOfError;

  return {
    priorMean,
    priorSd,
    sampleMean,
    sigma,
    n,
    level,
    zCritical,
    priorPrecision,
    dataPrecision,
    posteriorPrecision,
    priorWeight,
    dataWeight,
    posteriorMean,
    posteriorSd,
    marginOfError,
    lower,
    upper,
    width: 2 * marginOfError,
    isFlatPrior: false,
  };
}

function assertBinomialCounts(successes: number, n: number): void {
  assertSampleSize(n);
  if (!Number.isInteger(successes) || successes < 0 || successes > n) {
    throw new RangeError("successes must be an integer between 0 and n.");
  }
}

/**
 * Classic Wald proportion confidence interval: pHat +/- z * sqrt(pHat*(1-pHat)/n).
 * Intentionally preserves raw unclipped bounds in `lower` / `upper` so overshoot
 * below 0 or above 1 and complete collapse at 0/n or n/n are observable.
 */
export function waldProportionCI(
  successes: number,
  n: number,
  level = 0.95
): ProportionCIResult {
  assertBinomialCounts(successes, n);
  assertLevel(level);

  const zCritical = normalCriticalZ(level);
  const pHat = successes / n;
  const standardError = Math.sqrt((pHat * (1 - pHat)) / n);
  const marginOfError = zCritical * standardError;
  const lower = pHat - marginOfError;
  const upper = pHat + marginOfError;

  return {
    method: "wald",
    successes,
    n,
    pHat,
    level,
    zCritical,
    center: pHat,
    standardError,
    marginOfError,
    lower,
    upper,
    clampedLower: Math.max(0, lower),
    clampedUpper: Math.min(1, upper),
    width: upper - lower,
    collapsed: successes === 0 || successes === n,
    overshootsUnitInterval: lower < 0 || upper > 1,
  };
}

/**
 * Wilson score confidence interval (without continuity correction).
 * Guarantees valid bounds strictly within [0, 1], avoiding 0/n and n/n collapse.
 */
export function wilsonProportionCI(
  successes: number,
  n: number,
  level = 0.95
): ProportionCIResult {
  assertBinomialCounts(successes, n);
  assertLevel(level);

  const zCritical = normalCriticalZ(level);
  const z2 = zCritical * zCritical;
  const pHat = successes / n;
  const standardError = Math.sqrt((pHat * (1 - pHat)) / n);
  const denom = 1 + z2 / n;
  const center = (pHat + z2 / (2 * n)) / denom;
  const halfWidth =
    (zCritical * Math.sqrt((pHat * (1 - pHat)) / n + z2 / (4 * n * n))) / denom;

  const lower = successes === 0 ? 0 : Math.max(0, center - halfWidth);
  const upper = successes === n ? 1 : Math.min(1, center + halfWidth);

  return {
    method: "wilson",
    successes,
    n,
    pHat,
    level,
    zCritical,
    center,
    standardError,
    marginOfError: halfWidth,
    lower,
    upper,
    clampedLower: lower,
    clampedUpper: upper,
    width: upper - lower,
    collapsed: false,
    overshootsUnitInterval: false,
  };
}

/** Parses URL `?preset=` parameter into one of the three DS-5 lab scenarios. */
export function parseConfidencePreset(raw: string | null): ConfidenceLabPreset {
  if (raw === "wald-zero-trap") return "wald-zero-trap";
  if (raw === "bayes-shrinkage") return "bayes-shrinkage";
  return "misconception-100";
}

/** Normal PDF evaluated at x for mean mu and positive SD sd. */
export function normalPdf(x: number, mu: number, sd: number): number {
  assertFinite(x, "x");
  assertFinite(mu, "mu");
  if (!Number.isFinite(sd) || sd <= 0) {
    throw new RangeError("sd must be a finite positive number.");
  }
  const z = (x - mu) / sd;
  return (INV_SQRT_2PI / sd) * Math.exp(-0.5 * z * z);
}
