/**
 * Pure mathematical engine for DS-6: Logistic Regression, Decision Thresholds,
 * and Gaussian Binormal ROC vs. Precision–Recall (PR) Curves.
 *
 * Conventions:
 * - Negative class score: S | Y = 0 ~ N(0, 1)
 * - Positive class score: S | Y = 1 ~ N(separationD, posSdRatio^2)
 * - Binary prediction rule: predict Y_hat = 1 iff S >= scoreThreshold.
 * - Calibrated Bayes risk-minimizing probability cutoff:
 *     optimalThreshold = C_FP / (C_FP + C_FN),
 *   predicting positive iff posterior P(Y = 1 | x) >= C_FP / (C_FP + C_FN).
 * - Threshold slider tau in [0, 1] maps to the latent score cutoff via:
 *     s(tau) = 0.5 * d' + logit(tau) / max(|d'|, 1),
 *   so when d' >= 1 and prevalence = 0.5 (with posSdRatio = 1), tau equals
 *   the exact logistic posterior probability sigma(d' * (s - d'/2)), and
 *   tau = 0.50 always sits at the balanced class midpoint s = d'/2.
 *   When prevalence drops (e.g. 1%), keeping the balanced cutoff tau = 0.50
 *   exposes the classic base-rate precision collapse while ROC-AUC stays invariant.
 */

export interface ConfusionMetrics {
  tpRate: number;
  fpRate: number;
  fnRate: number;
  tnRate: number;
  precision: number;
  recall: number;
  f1: number;
  specificity: number;
  accuracy: number;
  balancedAccuracy: number;
  expectedCost: number;
}

export interface RocPoint {
  fpr: number;
  tpr: number;
  threshold: number;
  score: number;
}

export interface PrPoint {
  recall: number;
  precision: number;
  threshold: number;
  score: number;
}

export interface DensityPoint {
  x: number;
  y: number;
}

export interface OptimalThresholdInput {
  prevalence: number;
  costFP: number;
  costFN: number;
}

export interface ConfusionFromRatesInput {
  tpr: number;
  fpr: number;
  prevalence: number;
  costFP?: number;
  costFN?: number;
}

export interface GaussianRocPrInput {
  separationD: number;
  posSdRatio?: number;
  prevalence: number;
  threshold: number;
  costFP?: number;
  costFN?: number;
  numCurvePoints?: number;
}

export interface GaussianRocPrResult {
  separationD: number;
  posSdRatio: number;
  prevalence: number;
  threshold: number;
  scoreThreshold: number;
  costFP: number;
  costFN: number;
  tpr: number;
  fpr: number;
  metrics: ConfusionMetrics;
  rocCurve: RocPoint[];
  prCurve: PrPoint[];
  rocAuc: number;
  rocAucTrap: number;
  prAuc: number;
  optimalThreshold: number;
  optimalScoreThreshold: number;
  optimalSliderThreshold: number;
  optimalExpectedCost: number;
  optimalMetrics: ConfusionMetrics;
  posDist: DensityPoint[];
  negDist: DensityPoint[];
  xMin: number;
  xMax: number;
  maxDensity: number;
}

const INV_SQRT_2PI = 1 / Math.sqrt(2 * Math.PI);
const MIN_PREVALENCE = 1e-6;
const MAX_PREVALENCE = 1 - 1e-6;

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    if (value > 0) return max;
    if (value < 0) return min;
    return min;
  }
  return Math.min(max, Math.max(min, value));
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

/**
 * Overflow-safe logistic sigmoid function: sigma(z) = 1 / (1 + exp(-z)).
 * Returns finite values in [0, 1] for all real z including +/-1000 and +/-Infinity.
 */
export function sigmoid(z: number): number {
  if (Number.isNaN(z)) return NaN;
  if (z >= 0) {
    if (!Number.isFinite(z)) return 1;
    const e = Math.exp(-z);
    return 1 / (1 + e);
  }
  if (!Number.isFinite(z)) return 0;
  const e = Math.exp(z);
  return e / (1 + e);
}

/**
 * Clamped log-odds function: logit(p) = ln(p / (1 - p)).
 * Clamps p into [eps, 1 - eps] to guarantee finite output even at p = 0 or p = 1.
 */
export function logit(p: number, eps = 1e-12): number {
  if (Number.isNaN(p)) return NaN;
  const safeEps = clamp(eps, 1e-15, 0.25);
  const q = clamp(p, safeEps, 1 - safeEps);
  return Math.log(q / (1 - q));
}

/** Normal probability density function N(mean, sd^2). */
export function normalPdf(x: number, mean = 0, sd = 1): number {
  const safeSd = Math.max(1e-9, finiteOr(sd, 1));
  const z = (x - mean) / safeSd;
  return (Math.exp(-0.5 * z * z) * INV_SQRT_2PI) / safeSd;
}

/**
 * Standard normal cumulative distribution function Phi(z).
 * Uses Abramowitz & Stegun 7.1.26 erf approximation (max error < 1.5e-7)
 * with exact handling at z = 0 and extreme tails.
 */
export function normalCdf(z: number): number {
  if (Number.isNaN(z)) return NaN;
  if (z === 0) return 0.5;
  if (z <= -38) return 0;
  if (z >= 38) return 1;
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t) *
      Math.exp(-x * x);
  return clamp(0.5 * (1 + sign * y), 0, 1);
}

/**
 * Exact Bayes risk-minimizing probability cutoff for a calibrated classifier:
 *   predict positive iff p = P(Y = 1 | x) >= C_FP / (C_FP + C_FN).
 *
 * Derivation:
 *   E[Cost | predict 1] = (1 - p) * C_FP
 *   E[Cost | predict 0] = p * C_FN
 *   (1 - p) * C_FP <= p * C_FN  <==>  p >= C_FP / (C_FP + C_FN).
 *
 * Note: For a calibrated posterior p = P(Y = 1 | x), the prevalence prior is
 * already incorporated into p, so the optimal probability cutoff depends solely
 * on the false-positive vs. false-negative cost ratio.
 * Returns 0.5 if both costs are 0.
 */
export function optimalThreshold({ prevalence, costFP, costFN }: OptimalThresholdInput): number {
  // Validate prevalence is finite and clamped into (0, 1) even though calibrated cutoff cancels it.
  const _pi = clamp(finiteOr(prevalence, 0.5), MIN_PREVALENCE, MAX_PREVALENCE);
  void _pi;
  const cfp = Math.max(0, finiteOr(costFP, 1));
  const cfn = Math.max(0, finiteOr(costFN, 1));
  const total = cfp + cfn;
  if (total === 0) return 0.5;
  return clamp(cfp / total, 0, 1);
}

/**
 * Computes normalized confusion-matrix rates (summing to 1), derived classification
 * metrics, and expected misclassification cost per instance.
 *
 * Extreme-rate guards:
 * - When TP + FP === 0 (e.g. tpr = 0 and fpr = 0), precision is guarded to 0 (no NaN).
 * - When precision + recall === 0, f1 is guarded to 0 (no NaN).
 */
export function confusionFromRates({
  tpr,
  fpr,
  prevalence,
  costFP = 1,
  costFN = 1,
}: ConfusionFromRatesInput): ConfusionMetrics {
  const safeTpr = clamp(tpr, 0, 1);
  const safeFpr = clamp(fpr, 0, 1);
  const pi = clamp(finiteOr(prevalence, 0.5), MIN_PREVALENCE, MAX_PREVALENCE);
  const negPrev = 1 - pi;
  const cfp = Math.max(0, finiteOr(costFP, 1));
  const cfn = Math.max(0, finiteOr(costFN, 1));

  const tpRate = pi * safeTpr;
  const fnRate = pi * (1 - safeTpr);
  const fpRate = negPrev * safeFpr;
  const tnRate = negPrev * (1 - safeFpr);

  const predictedPos = tpRate + fpRate;
  const precision = predictedPos > 0 ? clamp(tpRate / predictedPos, 0, 1) : 0;
  const recall = safeTpr;
  const f1 = precision + recall > 0 ? clamp((2 * precision * recall) / (precision + recall), 0, 1) : 0;
  const specificity = clamp(1 - safeFpr, 0, 1);
  const accuracy = clamp(tpRate + tnRate, 0, 1);
  const balancedAccuracy = clamp(0.5 * (recall + specificity), 0, 1);
  const expectedCost = Math.max(0, fpRate * cfp + fnRate * cfn);

  return {
    tpRate,
    fpRate,
    fnRate,
    tnRate,
    precision,
    recall,
    f1,
    specificity,
    accuracy,
    balancedAccuracy,
    expectedCost,
  };
}

/**
 * Maps slider probability threshold tau in [0, 1] to the Gaussian latent score cutoff s.
 * For |d'| >= 1, this matches the exact balanced-prior logistic regression cutoff
 * s = d'/2 + logit(tau) / d'. For |d'| < 1 (including d' = 0), slope is floored at 1
 * so the threshold remains well-defined and finite without division by zero.
 */
export function scoreFromThreshold(threshold: number, separationD: number): number {
  const tau = clamp(threshold, 0, 1);
  const d = clamp(finiteOr(separationD, 0), -6, 6);
  if (tau <= 0) return -Infinity;
  if (tau >= 1) return Infinity;
  const scale = Math.max(Math.abs(d), 1);
  return 0.5 * d + logit(tau, 1e-12) / scale;
}

/** Inverse of `scoreFromThreshold`, mapping latent score s back to tau in [0, 1]. */
export function thresholdFromScore(score: number, separationD: number): number {
  const d = clamp(finiteOr(separationD, 0), -6, 6);
  if (!Number.isFinite(score)) return score < 0 ? 0 : 1;
  const scale = Math.max(Math.abs(d), 1);
  return clamp(sigmoid((score - 0.5 * d) * scale), 0, 1);
}

/** Limiting precision as score threshold s -> +Infinity (recall -> 0+). */
function limitingPrecisionHighScore(separationD: number, posSdRatio: number, prevalence: number): number {
  if (posSdRatio > 1 + 1e-9) return 1;
  if (posSdRatio < 1 - 1e-9) return 0;
  if (separationD > 1e-9) return 1;
  if (separationD < -1e-9) return 0;
  return prevalence;
}

function ratesAtScore(score: number, separationD: number, posSdRatio: number): { tpr: number; fpr: number } {
  if (!Number.isFinite(score)) {
    return score < 0 ? { tpr: 1, fpr: 1 } : { tpr: 0, fpr: 0 };
  }
  const tpr = clamp(1 - normalCdf((score - separationD) / posSdRatio), 0, 1);
  const fpr = clamp(1 - normalCdf(score), 0, 1);
  return { tpr, fpr };
}

function trapezoidArea(points: readonly { x: number; y: number }[]): number {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  let area = 0;
  for (let i = 1; i < sorted.length; i++) {
    const dx = sorted[i].x - sorted[i - 1].x;
    if (dx > 0) {
      area += 0.5 * (sorted[i].y + sorted[i - 1].y) * dx;
    }
  }
  return clamp(area, 0, 1);
}

/**
 * Computes full Gaussian binormal ROC and Precision–Recall curves, exact binormal
 * ROC-AUC, trapezoidal PR-AUC, operating-point confusion metrics, Bayes cost-optimal
 * threshold/cost, and class-conditional density samples for visualization.
 */
export function computeGaussianRocPr(input: GaussianRocPrInput): GaussianRocPrResult {
  const separationD = clamp(finiteOr(input.separationD, 2.2), -6, 6);
  const posSdRatio = clamp(finiteOr(input.posSdRatio ?? 1, 1), 0.25, 4);
  const prevalence = clamp(finiteOr(input.prevalence, 0.01), MIN_PREVALENCE, MAX_PREVALENCE);
  const threshold = clamp(finiteOr(input.threshold, 0.5), 0, 1);
  const costFP = Math.max(0, finiteOr(input.costFP ?? 1, 1));
  const costFN = Math.max(0, finiteOr(input.costFN ?? 1, 1));
  const nCurve = Math.max(60, Math.min(500, Math.round(finiteOr(input.numCurvePoints ?? 220, 220))));

  const scoreThreshold = scoreFromThreshold(threshold, separationD);
  const { tpr, fpr } = ratesAtScore(scoreThreshold, separationD, posSdRatio);
  const metrics = confusionFromRates({ tpr, fpr, prevalence, costFP, costFN });

  // Plot range covers both N(0,1) and N(d', r^2) generously.
  const xMin = Math.min(-3.8, separationD - 3.8 * posSdRatio);
  const xMax = Math.max(3.8, separationD + 3.8 * posSdRatio);

  // Sweep range extends deeper into tails so ROC/PR curves cleanly span [0, 1].
  const sLow = Math.min(-7.5, separationD - 7.5 * posSdRatio);
  const sHigh = Math.max(7.5, separationD + 7.5 * posSdRatio);

  const rocCurve: RocPoint[] = [{ fpr: 1, tpr: 1, threshold: 0, score: -Infinity }];
  const prCurve: PrPoint[] = [{ recall: 1, precision: prevalence, threshold: 0, score: -Infinity }];

  const highLimitPrec = limitingPrecisionHighScore(separationD, posSdRatio, prevalence);

  // Track minimum expected cost across the full score space.
  let bestScore = -Infinity;
  let bestMetrics = confusionFromRates({ tpr: 1, fpr: 1, prevalence, costFP, costFN });

  const considerScore = (s: number, tVal: number, fVal: number) => {
    const m = confusionFromRates({ tpr: tVal, fpr: fVal, prevalence, costFP, costFN });
    if (m.expectedCost < bestMetrics.expectedCost - 1e-15) {
      bestScore = s;
      bestMetrics = m;
    }
  };

  considerScore(Infinity, 0, 0);

  for (let i = 0; i <= nCurve; i++) {
    const s = sLow + (i / nCurve) * (sHigh - sLow);
    const tau = thresholdFromScore(s, separationD);
    const r = ratesAtScore(s, separationD, posSdRatio);
    rocCurve.push({ fpr: r.fpr, tpr: r.tpr, threshold: tau, score: s });

    const predictedPos = prevalence * r.tpr + (1 - prevalence) * r.fpr;
    const prec = predictedPos > 0 ? clamp((prevalence * r.tpr) / predictedPos, 0, 1) : highLimitPrec;
    prCurve.push({ recall: r.tpr, precision: prec, threshold: tau, score: s });

    considerScore(s, r.tpr, r.fpr);
  }

  rocCurve.push({ fpr: 0, tpr: 0, threshold: 1, score: Infinity });
  prCurve.push({ recall: 0, precision: highLimitPrec, threshold: 1, score: Infinity });

  // Exact analytical optimal score for equal-variance Gaussian binormal model (d' > 0, r = 1):
  //   d' * (s* - d'/2) = ln(((1 - pi) / pi) * (C_FP / C_FN)).
  if (Math.abs(posSdRatio - 1) < 1e-9 && separationD > 1e-9 && costFP > 0 && costFN > 0) {
    const logPriorOdds = Math.log((1 - prevalence) / prevalence);
    const logCostOdds = Math.log(costFP / costFN);
    const exactScore = 0.5 * separationD + (logPriorOdds + logCostOdds) / separationD;
    const exactRates = ratesAtScore(exactScore, separationD, posSdRatio);
    considerScore(exactScore, exactRates.tpr, exactRates.fpr);
  }

  // Exact analytical binormal ROC-AUC: Phi(d' / sqrt(1 + r^2)).
  // Mathematically invariant to class prevalence!
  const rocAuc = clamp(normalCdf(separationD / Math.sqrt(1 + posSdRatio * posSdRatio)), 0, 1);
  const rocAucTrap = trapezoidArea(rocCurve.map((p) => ({ x: p.fpr, y: p.tpr })));
  const prAuc = trapezoidArea(prCurve.map((p) => ({ x: p.recall, y: p.precision })));

  const optCalThreshold = optimalThreshold({ prevalence, costFP, costFN });
  const optSliderThreshold = thresholdFromScore(bestScore, separationD);

  // Class-conditional density samples (normalized so rare positive curve remains legible).
  const nDensity = 160;
  const negDist: DensityPoint[] = [];
  const posDist: DensityPoint[] = [];
  let maxDensity = 0;
  for (let i = 0; i <= nDensity; i++) {
    const x = xMin + (i / nDensity) * (xMax - xMin);
    const yNeg = normalPdf(x, 0, 1);
    const yPos = normalPdf(x, separationD, posSdRatio);
    negDist.push({ x, y: yNeg });
    posDist.push({ x, y: yPos });
    if (yNeg > maxDensity) maxDensity = yNeg;
    if (yPos > maxDensity) maxDensity = yPos;
  }

  return {
    separationD,
    posSdRatio,
    prevalence,
    threshold,
    scoreThreshold,
    costFP,
    costFN,
    tpr,
    fpr,
    metrics,
    rocCurve,
    prCurve,
    rocAuc,
    rocAucTrap,
    prAuc,
    optimalThreshold: optCalThreshold,
    optimalScoreThreshold: bestScore,
    optimalSliderThreshold: optSliderThreshold,
    optimalExpectedCost: bestMetrics.expectedCost,
    optimalMetrics: bestMetrics,
    posDist,
    negDist,
    xMin,
    xMax,
    maxDensity: Math.max(maxDensity, 1e-6),
  };
}
