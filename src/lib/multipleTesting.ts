/**
 * Pure mathematical engine for DS-7: Multiple Testing, p-Hacking &
 * False Discovery Rate (Benjamini–Hochberg vs. Bonferroni & Holm).
 *
 * Domain assumptions & degenerate-case behavior:
 * - Zero React or browser dependencies. All functions validate finiteness and domains,
 *   throwing RangeError on invalid inputs.
 * - Two-sided z-test p-values use erfc(|z| / sqrt(2)) directly from confidenceIntervals.ts
 *   to avoid tail cancellation for large |z|.
 * - Simulation uses a two-sample standardized mean difference z-test with `sampleN`
 *   observations per group: Z = diff / sqrt(2 / sampleN), so null hypotheses follow
 *   N(0, 1) and true signals follow N(effectD * sqrt(sampleN / 2), 1).
 * - Benjamini–Hochberg (BH) implements the exact step-up largest-k rule:
 *   k* = max { i in 1..m : p_(i) <= (i / m) * q }, never stopping early when
 *   p_(1) > q/m. Adjusted q-values are monotone right-to-left cumulative minima
 *   capped at 1, guaranteeing `qValue <= q <=> rejected` consistently.
 * - Ties are handled monotonically: tied p-values always share the same adjusted
 *   BH q-value and rejection outcome.
 * - FDP is defined as V / max(R, 1) (0 when there are 0 rejections).
 * - Empirical power is defined as TP / m_1 (0 when trueEffectsCount === 0).
 */

import { erfc } from "@/lib/confidenceIntervals";
import { createRng } from "@/lib/prng";

export type MultipleTestingPresetId =
  | "jellybean-20"
  | "genomics-bh"
  | "all-signals";

export type MultipleTestingMethod =
  | "uncorrected"
  | "bonferroni"
  | "holm"
  | "bh";

export interface HolmStep {
  rank: number;
  originalIndex: number;
  pValue: number;
  criticalValue: number;
  adjustedPValue: number;
  rejected: boolean;
}

export interface HolmResult {
  rejectedIndices: number[];
  adjustedPValues: number[];
  steps: HolmStep[];
}

export interface BHStep {
  rank: number;
  originalIndex: number;
  pValue: number;
  criticalValue: number;
  qValue: number;
  rejected: boolean;
}

export interface BHResult {
  kStar: number;
  rejectedIndices: number[];
  qValues: number[];
  steps: BHStep[];
}

export interface MultipleTestingOptions {
  m: number;
  trueEffectsCount: number;
  effectD: number;
  sampleN: number;
  alpha: number;
  fdrQ: number;
}

export interface SimulatedHypothesis {
  rank: number;
  originalIndex: number;
  zStat: number;
  pValue: number;
  isNull: boolean;
  bhCrit: number;
  bonfCrit: number;
  holmCrit: number;
  qValue: number;
  holmAdjustedP: number;
  rejectUncorrected: boolean;
  rejectBonferroni: boolean;
  rejectHolm: boolean;
  rejectBH: boolean;
}

export interface MethodSummary {
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  rejections: number;
  fdp: number;
  empiricalPower: number;
}

export interface MultipleTestingSimulationResult {
  seed: string;
  options: MultipleTestingOptions;
  fwerUncorrected: number;
  bonferroniAlpha: number;
  bhKStar: number;
  hypotheses: SimulatedHypothesis[];
  summary: {
    uncorrected: MethodSummary;
    bonferroni: MethodSummary;
    holm: MethodSummary;
    bh: MethodSummary;
  };
}

export interface MultipleTestingPreset {
  id: MultipleTestingPresetId;
  label: string;
  shortLabel: string;
  description: string;
  defaultSeed: string;
  defaultMethod: MultipleTestingMethod;
  options: MultipleTestingOptions;
}

export const MULTIPLE_TESTING_PRESETS: Record<
  MultipleTestingPresetId,
  MultipleTestingPreset
> = {
  "jellybean-20": {
    id: "jellybean-20",
    label: "20 Jellybean Tests (All Null)",
    shortLabel: "20 Jellybeans",
    description:
      "Classic XKCD trap: 20 pure-noise tests at α = 0.05 yield a 64.2% chance of at least one glowing false discovery.",
    defaultSeed: "jb-07",
    defaultMethod: "uncorrected",
    options: {
      m: 20,
      trueEffectsCount: 0,
      effectD: 0.8,
      sampleN: 25,
      alpha: 0.05,
      fdrQ: 0.05,
    },
  },
  "genomics-bh": {
    id: "genomics-bh",
    label: "Genomics Screen (BH vs. Bonf)",
    shortLabel: "Genomics BH",
    description:
      "40 candidate genes with 8 real signals (d = 0.85, n = 28/group): BH (q = 0.10) recovers far more true hits than Bonferroni.",
    defaultSeed: "gene-4",
    defaultMethod: "bh",
    options: {
      m: 40,
      trueEffectsCount: 8,
      effectD: 0.85,
      sampleN: 28,
      alpha: 0.05,
      fdrQ: 0.1,
    },
  },
  "all-signals": {
    id: "all-signals",
    label: "All 20 Real Signals (Power)",
    shortLabel: "All Signals",
    description:
      "Every hypothesis is a real effect (d = 0.90, n = 25/group): false discoveries are impossible, exposing Bonferroni's power penalty.",
    defaultSeed: "sig-20",
    defaultMethod: "bh",
    options: {
      m: 20,
      trueEffectsCount: 20,
      effectD: 0.9,
      sampleN: 25,
      alpha: 0.05,
      fdrQ: 0.05,
    },
  },
};

function assertHypothesisCount(m: number, max = 5000): void {
  if (!Number.isInteger(m) || m < 1 || m > max) {
    throw new RangeError(`Hypothesis count m must be an integer in [1, ${max}].`);
  }
}

function assertProbabilityThreshold(value: number, name: string): void {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new RangeError(`${name} must be a finite number in [0, 1].`);
  }
}

function assertPValues(pValues: readonly number[]): void {
  if (!Array.isArray(pValues) || pValues.length < 1) {
    throw new RangeError("pValues must be a non-empty array.");
  }
  for (let i = 0; i < pValues.length; i++) {
    const p = pValues[i];
    if (typeof p !== "number" || !Number.isFinite(p) || p < 0 || p > 1) {
      throw new RangeError(`pValues[${i}] must be a finite number in [0, 1].`);
    }
  }
}

function sortedIndicesByP(pValues: readonly number[]): number[] {
  const indices = Array.from({ length: pValues.length }, (_, i) => i);
  indices.sort((a, b) => {
    const diff = pValues[a] - pValues[b];
    return diff !== 0 ? diff : a - b;
  });
  return indices;
}

/**
 * Exact two-sided standard normal p-value P(|Z| >= |z|) using erfc directly
 * to prevent cancellation in the tails.
 */
export function twoSidedZTestPValue(zStat: number): number {
  if (!Number.isFinite(zStat)) {
    if (zStat === Infinity || zStat === -Infinity) return 0;
    throw new RangeError("zStat must be a valid number.");
  }
  const p = erfc(Math.abs(zStat) / Math.SQRT2);
  if (p < 0) return 0;
  if (p > 1) return 1;
  return p;
}

/**
 * Family-Wise Error Rate under m independent null tests at level alpha:
 * FWER = 1 - (1 - alpha)^m.
 * Uses -expm1(m * log1p(-alpha)) to retain full precision for tiny alpha.
 */
export function familyWiseErrorRate(m: number, alpha: number): number {
  assertHypothesisCount(m, Number.MAX_SAFE_INTEGER);
  assertProbabilityThreshold(alpha, "alpha");
  if (alpha === 0) return 0;
  if (alpha === 1) return 1;
  const fwer = -Math.expm1(m * Math.log1p(-alpha));
  if (fwer < 0) return 0;
  if (fwer > 1) return 1;
  return fwer;
}

/**
 * Bonferroni per-test critical threshold: alpha / m.
 */
export function bonferroniThreshold(m: number, alpha: number): number {
  assertHypothesisCount(m, Number.MAX_SAFE_INTEGER);
  assertProbabilityThreshold(alpha, "alpha");
  return alpha / m;
}

/**
 * Holm–Bonferroni step-down procedure controlling FWER strongly under any dependence.
 * Steps from smallest p-value upward and stops at the first rank where p_(i) > alpha / (m - i + 1).
 * Monotone left-to-right adjusted p-values are capped at 1.
 */
export function holmStepDown(
  pValues: readonly number[],
  alpha: number
): HolmResult {
  assertPValues(pValues);
  assertProbabilityThreshold(alpha, "alpha");

  const m = pValues.length;
  const order = sortedIndicesByP(pValues);
  const adjustedPValues = new Array<number>(m);
  const steps: HolmStep[] = [];
  const rejectedIndices: number[] = [];

  let runningMax = 0;
  let stillRejecting = true;

  for (let r = 0; r < m; r++) {
    const rank = r + 1;
    const originalIndex = order[r];
    const pValue = pValues[originalIndex];
    const divisor = m - r;
    const criticalValue = alpha / divisor;
    const rawAdj = divisor * pValue;
    const capped = rawAdj < 1 ? rawAdj : 1;
    if (capped > runningMax) runningMax = capped;
    const adjustedPValue = runningMax;
    adjustedPValues[originalIndex] = adjustedPValue;

    if (stillRejecting && adjustedPValue <= alpha) {
      rejectedIndices.push(originalIndex);
    } else {
      stillRejecting = false;
    }

    steps.push({
      rank,
      originalIndex,
      pValue,
      criticalValue,
      adjustedPValue,
      rejected: stillRejecting,
    });
  }

  rejectedIndices.sort((a, b) => a - b);
  return { rejectedIndices, adjustedPValues, steps };
}

/**
 * Exact Benjamini–Hochberg (BH) step-up procedure controlling FDR at target level q
 * under independence or PRDS.
 *
 * Implements the largest-k rule: k* = max { i in 1..m : p_(i) <= (i / m) * q }.
 * Never stops early when p_(1) > q / m if a larger rank satisfies the step-up line.
 * Monotone right-to-left q-values are capped at 1, guaranteeing `qValue <= q <=> rejected`.
 */
export function benjaminiHochbergStepUp(
  pValues: readonly number[],
  q: number
): BHResult {
  assertPValues(pValues);
  assertProbabilityThreshold(q, "q");

  const m = pValues.length;
  const order = sortedIndicesByP(pValues);
  const qSorted = new Array<number>(m);
  const qValues = new Array<number>(m);

  let runningMin = 1;
  let kStar = 0;

  for (let r = m - 1; r >= 0; r--) {
    const rank = r + 1;
    const originalIndex = order[r];
    const pValue = pValues[originalIndex];
    const rawQ = (m * pValue) / rank;
    const capped = rawQ < 1 ? rawQ : 1;
    if (capped < runningMin) runningMin = capped;
    qSorted[r] = runningMin;
    qValues[originalIndex] = runningMin;

    if (kStar === 0 && runningMin <= q) {
      kStar = rank;
    }
  }

  const steps: BHStep[] = [];
  const rejectedIndices: number[] = [];

  for (let r = 0; r < m; r++) {
    const rank = r + 1;
    const originalIndex = order[r];
    const pValue = pValues[originalIndex];
    const criticalValue = (rank / m) * q;
    const rejected = rank <= kStar;
    if (rejected) rejectedIndices.push(originalIndex);
    steps.push({
      rank,
      originalIndex,
      pValue,
      criticalValue,
      qValue: qSorted[r],
      rejected,
    });
  }

  rejectedIndices.sort((a, b) => a - b);
  return { kStar, rejectedIndices, qValues, steps };
}

function summarizeMethod(
  hypotheses: readonly SimulatedHypothesis[],
  trueEffectsCount: number,
  isRejected: (h: SimulatedHypothesis) => boolean
): MethodSummary {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  let tn = 0;

  for (let i = 0; i < hypotheses.length; i++) {
    const h = hypotheses[i];
    const rej = isRejected(h);
    if (h.isNull) {
      if (rej) fp += 1;
      else tn += 1;
    } else {
      if (rej) tp += 1;
      else fn += 1;
    }
  }

  const rejections = tp + fp;
  return {
    tp,
    fp,
    fn,
    tn,
    rejections,
    fdp: rejections > 0 ? fp / rejections : 0,
    empiricalPower: trueEffectsCount > 0 ? tp / trueEffectsCount : 0,
  };
}

/**
 * Simulates m independent two-sided two-sample z-tests (`sampleN` per group)
 * with `trueEffectsCount` true signals of standardized mean difference `effectD`.
 */
export function simulateMultipleTesting(
  seed: string | number,
  options: MultipleTestingOptions
): MultipleTestingSimulationResult {
  const { m, trueEffectsCount, effectD, sampleN, alpha, fdrQ } = options;
  assertHypothesisCount(m, 2000);
  if (
    !Number.isInteger(trueEffectsCount) ||
    trueEffectsCount < 0 ||
    trueEffectsCount > m
  ) {
    throw new RangeError(
      `trueEffectsCount must be an integer in [0, ${m}].`
    );
  }
  if (!Number.isFinite(effectD)) {
    throw new RangeError("effectD must be a finite number.");
  }
  if (!Number.isInteger(sampleN) || sampleN < 1) {
    throw new RangeError("sampleN must be a positive integer.");
  }
  assertProbabilityThreshold(alpha, "alpha");
  assertProbabilityThreshold(fdrQ, "fdrQ");

  const rng = createRng(seed);
  const isSignal = new Array<boolean>(m).fill(false);
  const shuffledIndices = rng.shuffle(
    Array.from({ length: m }, (_, i) => i)
  );
  for (let i = 0; i < trueEffectsCount; i++) {
    isSignal[shuffledIndices[i]] = true;
  }

  const se = Math.sqrt(2 / sampleN);
  const zStats = new Array<number>(m);
  const pValues = new Array<number>(m);

  for (let i = 0; i < m; i++) {
    const diff = rng.normal(isSignal[i] ? effectD : 0, se);
    const z = diff / se;
    zStats[i] = z;
    pValues[i] = twoSidedZTestPValue(z);
  }

  const bonfCrit = bonferroniThreshold(m, alpha);
  const holm = holmStepDown(pValues, alpha);
  const bh = benjaminiHochbergStepUp(pValues, fdrQ);
  const holmStepByOrig = new Map(holm.steps.map((s) => [s.originalIndex, s]));

  const hypotheses: SimulatedHypothesis[] = bh.steps.map((step) => {
    const hStep = holmStepByOrig.get(step.originalIndex)!;
    const pValue = step.pValue;
    return {
      rank: step.rank,
      originalIndex: step.originalIndex,
      zStat: zStats[step.originalIndex],
      pValue,
      isNull: !isSignal[step.originalIndex],
      bhCrit: step.criticalValue,
      bonfCrit,
      holmCrit: hStep.criticalValue,
      qValue: step.qValue,
      holmAdjustedP: hStep.adjustedPValue,
      rejectUncorrected: pValue <= alpha,
      rejectBonferroni: pValue <= bonfCrit,
      rejectHolm: hStep.rejected,
      rejectBH: step.rejected,
    };
  });

  return {
    seed: String(seed),
    options: { ...options },
    fwerUncorrected: familyWiseErrorRate(m, alpha),
    bonferroniAlpha: bonfCrit,
    bhKStar: bh.kStar,
    hypotheses,
    summary: {
      uncorrected: summarizeMethod(
        hypotheses,
        trueEffectsCount,
        (h) => h.rejectUncorrected
      ),
      bonferroni: summarizeMethod(
        hypotheses,
        trueEffectsCount,
        (h) => h.rejectBonferroni
      ),
      holm: summarizeMethod(
        hypotheses,
        trueEffectsCount,
        (h) => h.rejectHolm
      ),
      bh: summarizeMethod(
        hypotheses,
        trueEffectsCount,
        (h) => h.rejectBH
      ),
    },
  };
}

/** Parses URL `?preset=` parameter into a valid DS-7 preset ID. */
export function parseMultipleTestingPreset(
  raw: string | null
): MultipleTestingPresetId {
  if (raw === "genomics-bh") return "genomics-bh";
  if (raw === "all-signals") return "all-signals";
  return "jellybean-20";
}

/** Parses URL `?method=` parameter into a valid correction method. */
export function parseMultipleTestingMethod(
  raw: string | null,
  fallback: MultipleTestingMethod
): MultipleTestingMethod {
  if (
    raw === "uncorrected" ||
    raw === "bonferroni" ||
    raw === "holm" ||
    raw === "bh"
  ) {
    return raw;
  }
  return fallback;
}
