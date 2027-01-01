"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { labReturnPath, readDecimal } from "@/lib/classroom";
import {
  type MultipleTestingPresetId,
  benjaminiHochbergStepUp,
  bonferroniThreshold,
  familyWiseErrorRate,
  holmStepDown,
} from "@/lib/multipleTesting";
import { createRng, randomSeedTag } from "@/lib/prng";
import { useArenaProgress } from "@/lib/progressStore";

interface FDRQuestion {
  id: number;
  tag: string;
  preset: MultipleTestingPresetId;
  kind: "numeric" | "choice";
  prompt: string;
  tex: string;
  unit?: string;
  choices?: string[];
  correctAnswer: string;
  numericTarget?: number;
  numericTolerance?: number;
  explanationTex: string;
  explanation: string;
  diagnoseWrong: (picked: string) => string;
}

const BH_GAP_TEMPLATES: {
  q: number;
  sortedP: number[];
  note: string;
}[] = [
  {
    q: 0.05,
    sortedP: [0.018, 0.026, 0.028, 0.036, 0.12],
    note: "p_(1) = 0.018 > 0.010 stops step-down at 0, yet p_(3) ≤ 0.030 and p_(4) ≤ 0.040 trigger BH!",
  },
  {
    q: 0.05,
    sortedP: [0.014, 0.025, 0.029, 0.071, 0.18],
    note: "Even though p_(1) and p_(2) miss their thresholds, p_(3) = 0.029 ≤ 0.030 pulls ranks 1–3 into the BH rejection set.",
  },
  {
    q: 0.1,
    sortedP: [0.028, 0.045, 0.054, 0.11, 0.24],
    note: "p_(1) = 0.028 > 0.020 fails rank 1, but rank 3 satisfies 0.054 ≤ 0.060 so BH rejects 3.",
  },
  {
    q: 0.1,
    sortedP: [0.031, 0.052, 0.072, 0.079, 0.145],
    note: "Ranks 1–3 all exceed (i/5)·0.10, yet rank 4 clears 0.079 ≤ 0.080 so BH rejects 4.",
  },
  {
    q: 0.05,
    sortedP: [0.008, 0.024, 0.033, 0.039, 0.088],
    note: "Middle gap trap: rank 1 passes, ranks 2–3 fail, yet rank 4 clears 0.039 ≤ 0.040 so BH rejects 4!",
  },
  {
    q: 0.1,
    sortedP: [0.012, 0.046, 0.058, 0.13, 0.31],
    note: "Stopping after the first failure at rank 2 gives only 1 rejection; stepping back from rank 5 finds k* = 3.",
  },
  {
    q: 0.05,
    sortedP: [0.016, 0.028, 0.035, 0.044, 0.048],
    note: "p_(1) > 0.010 would make step-down reject 0, while p_(5) = 0.048 ≤ 0.050 makes BH reject all 5!",
  },
];

function generateFDRQuestions(seed: string): FDRQuestion[] {
  const rng = createRng(`ds7-${seed}`);

  // Q1: Exact FWER = 1 - (1 - alpha)^m (catches naive m * alpha addition trap)
  const q1Spec = rng.pick([
    { m: 20, alpha: 0.05 },
    { m: 10, alpha: 0.05 },
    { m: 15, alpha: 0.05 },
    { m: 25, alpha: 0.05 },
    { m: 10, alpha: 0.1 },
    { m: 30, alpha: 0.05 },
    { m: 20, alpha: 0.02 },
  ]);
  const fwerPct = familyWiseErrorRate(q1Spec.m, q1Spec.alpha) * 100;
  const naiveLinearPct = q1Spec.m * q1Spec.alpha * 100;
  const zeroFalsePct = Math.pow(1 - q1Spec.alpha, q1Spec.m) * 100;

  const q1: FDRQuestion = {
    id: 1,
    tag: "Family-Wise Error Rate",
    preset: "jellybean-20",
    kind: "numeric",
    prompt: `You run m = ${q1Spec.m} independent pure-null hypothesis tests, each at α = ${q1Spec.alpha}. What is the exact Family-Wise Error Rate — the percentage probability (0–100%) of observing at least one false positive? (Round to 1 decimal place.)`,
    tex: `\\text{FWER} = 1 - (1 - ${q1Spec.alpha})^{${q1Spec.m}}`,
    unit: "%",
    correctAnswer: fwerPct.toFixed(1),
    numericTarget: fwerPct,
    numericTolerance: 0.6,
    explanationTex: `\\text{FWER} = 1 - (${(1 - q1Spec.alpha).toFixed(2)})^{${q1Spec.m}} = ${fwerPct.toFixed(1)}\\%`,
    explanation: `Each independent test avoids a false positive with probability 1 − α = ${(1 - q1Spec.alpha).toFixed(2)}. Avoiding all ${q1Spec.m} happens with probability ${zeroFalsePct.toFixed(1)}%, leaving ${fwerPct.toFixed(1)}% chance of at least one false discovery.`,
    diagnoseWrong: (picked) => {
      const val = readDecimal(picked);
      if (val !== null && Math.abs(val - naiveLinearPct) < 2) {
        return `Linear-addition trap! Multiplying m × α = ${naiveLinearPct.toFixed(0)}% double-counts overlapping false positives (and can even exceed 100%). Use the complement rule: 1 − (1 − α)^m = ${fwerPct.toFixed(1)}%.`;
      }
      if (val !== null && Math.abs(val - zeroFalsePct) < 1.5) {
        return `That's (1 − α)^m = ${zeroFalsePct.toFixed(1)}%, the probability of ZERO false positives! Subtract from 100% to get at least one false positive (${fwerPct.toFixed(1)}%).`;
      }
      if (val !== null && Math.abs(val - q1Spec.alpha * 100) < 0.5) {
        return `α = ${(q1Spec.alpha * 100).toFixed(0)}% is the error rate for a single test, not across ${q1Spec.m} independent tests.`;
      }
      return `Compute 100 × [1 − (${(1 - q1Spec.alpha).toFixed(2)})^${q1Spec.m}] = ${fwerPct.toFixed(1)}%.`;
    },
  };

  // Q2: Bonferroni threshold alpha / m
  const q2Spec = rng.pick([
    { m: 20, alpha: 0.05 }, // 0.0025
    { m: 10, alpha: 0.05 }, // 0.005
    { m: 25, alpha: 0.05 }, // 0.002
    { m: 50, alpha: 0.05 }, // 0.001
    { m: 40, alpha: 0.1 }, // 0.0025
    { m: 20, alpha: 0.01 }, // 0.0005
  ]);
  const bonfAlpha = bonferroniThreshold(q2Spec.m, q2Spec.alpha);

  const q2: FDRQuestion = {
    id: 2,
    tag: "Bonferroni Threshold",
    preset: "jellybean-20",
    kind: "numeric",
    prompt: `To control the Family-Wise Error Rate at α = ${q2Spec.alpha} across m = ${q2Spec.m} tests using the Bonferroni correction, what per-test p-value cutoff must each test meet? (Enter as a decimal, e.g., 0.0025.)`,
    tex: `\\alpha_{\\text{Bonf}} = \\frac{\\alpha}{m} = \\frac{${q2Spec.alpha}}{${q2Spec.m}}`,
    correctAnswer: String(bonfAlpha),
    numericTarget: bonfAlpha,
    numericTolerance: Math.max(bonfAlpha * 0.01, 1e-6),
    explanationTex: `\\alpha_{\\text{Bonf}} = \\frac{${q2Spec.alpha}}{${q2Spec.m}} = ${bonfAlpha}`,
    explanation: `Bonferroni divides the family-wise budget α evenly among all m tests, requiring p ≤ ${bonfAlpha} for each individual test.`,
    diagnoseWrong: (picked) => {
      const val = readDecimal(picked);
      if (val !== null && Math.abs(val - bonfAlpha * 10) < bonfAlpha * 0.5) {
        return `Off by a factor of 10! Check the decimal zeros in ${q2Spec.alpha} ÷ ${q2Spec.m} = ${bonfAlpha}.`;
      }
      if (val !== null && Math.abs(val - q2Spec.alpha) < 1e-4) {
        return `That's the uncorrected single-test α = ${q2Spec.alpha}. Divide by m = ${q2Spec.m} to get ${bonfAlpha}.`;
      }
      if (val !== null && Math.abs(val - q2Spec.m * q2Spec.alpha) < 0.05) {
        return `Bonferroni divides α by m (making the threshold stricter), not multiplies α by m.`;
      }
      return `Compute ${q2Spec.alpha} / ${q2Spec.m} = ${bonfAlpha}.`;
    },
  };

  // Q3: Exact BH step-up largest-k count on a 5-p-value list (always includes gap / p_(1) > q/m trap!)
  const q3Template = rng.pick(BH_GAP_TEMPLATES);
  const shuffledP = rng.shuffle(q3Template.sortedP);
  const bhRes = benjaminiHochbergStepUp(shuffledP, q3Template.q);
  const holmRes = holmStepDown(shuffledP, q3Template.q);
  const kStar = bhRes.kStar;
  const holmCount = holmRes.rejectedIndices.length;

  // Compute naive left-to-right stopping count on BH line for accurate diagnosis
  let naiveLeftCount = 0;
  for (const s of bhRes.steps) {
    if (s.pValue <= s.criticalValue) naiveLeftCount += 1;
    else break;
  }

  const pListTex = shuffledP.map((p) => p.toFixed(3)).join(",\\; ");
  const bhStepsSummary = bhRes.steps
    .map(
      (s) =>
        `p_{(${s.rank})}=${s.pValue.toFixed(3)}\\;${s.pValue <= s.criticalValue ? "\\le" : ">"}\\;${s.criticalValue.toFixed(3)}`
    )
    .join(",\\quad ");

  const q3: FDRQuestion = {
    id: 3,
    tag: "BH Step-Up Largest k*",
    preset: "genomics-bh",
    kind: "numeric",
    prompt: `Apply the Benjamini–Hochberg (BH) step-up rule at target FDR q = ${q3Template.q.toFixed(2)} to these 5 unsorted p-values: [${shuffledP.map((p) => p.toFixed(3)).join(", ")}]. How many hypotheses are rejected (0 to 5)?`,
    tex: `p = \\{${pListTex}\\}, \\quad \\text{reject } 1 \\ldots k^* \\text{ where } k^* = \\max\\{i : p_{(i)} \\le \\tfrac{i}{5}\\cdot ${q3Template.q.toFixed(2)}\\}`,
    correctAnswer: String(kStar),
    numericTarget: kStar,
    numericTolerance: 0,
    explanationTex: `${bhStepsSummary} \\implies k^* = ${kStar}`,
    explanation: `Sort ascending first, then check from largest rank (i = 5) downward. ${q3Template.note}`,
    diagnoseWrong: (picked) => {
      const val = readDecimal(picked);
      if (val !== null && val === naiveLeftCount && naiveLeftCount < kStar) {
        return `Early-stop trap! You stopped scanning upward at the first failure (giving ${naiveLeftCount}). BH is a STEP-UP rule: check from rank 5 down to 1 and take the LARGEST k where p_(k) ≤ (k/5)q, which is k* = ${kStar}!`;
      }
      if (val !== null && val === holmCount && holmCount !== kStar) {
        return `That matches Holm step-down (${holmCount}), not BH step-up! Remember BH compares against (i/m)q and finds the largest passing rank k* = ${kStar}.`;
      }
      if (val !== null && val === bhRes.steps.filter((s) => s.pValue <= s.criticalValue).length && val < kStar) {
        return `You only counted the individual points lying below the line (${val}), forgetting that once rank k* = ${kStar} passes, BH rejects ALL ranks 1 through ${kStar}!`;
      }
      if (val !== null && val === bhRes.steps.filter((s) => s.pValue <= q3Template.q).length && val !== kStar) {
        return `Comparing every p-value directly to flat q = ${q3Template.q.toFixed(2)} skips the (i/5) scaling factor. Check each sorted p_(i) against (i/5)·q from i = 5 down to 1.`;
      }
      return `Sort ascending [${q3Template.sortedP.map((p) => p.toFixed(3)).join(", ")}] and find the largest i with p_(i) ≤ (i/5)·${q3Template.q.toFixed(2)}: k* = ${kStar}.`;
    },
  };

  // Q4: False Discovery Proportion V / max(R, 1) (detects dividing by total m)
  const q4Spec = rng.pick([
    { m: 40, tp: 8, fp: 2 }, // R=10, FDP=20%, naive V/m=5%
    { m: 50, tp: 6, fp: 4 }, // R=10, FDP=40%, naive V/m=8%
    { m: 100, tp: 15, fp: 5 }, // R=20, FDP=25%, naive V/m=5%
    { m: 40, tp: 4, fp: 4 }, // R=8, FDP=50%, naive V/m=10%
    { m: 80, tp: 9, fp: 1 }, // R=10, FDP=10%, naive V/m=1.25%
    { m: 50, tp: 0, fp: 0 }, // R=0, FDP=0%
  ]);
  const rTotal = q4Spec.tp + q4Spec.fp;
  const fdpPct = rTotal > 0 ? (q4Spec.fp / rTotal) * 100 : 0;
  const naiveByMPct = (q4Spec.fp / q4Spec.m) * 100;
  const precisionPct = rTotal > 0 ? (q4Spec.tp / rTotal) * 100 : 0;

  const q4: FDRQuestion = {
    id: 4,
    tag: "False Discovery Proportion",
    preset: "genomics-bh",
    kind: "numeric",
    prompt: `Across m = ${q4Spec.m} tests, a procedure rejects R = ${rTotal} hypotheses: ${q4Spec.tp} are genuine signals and V = ${q4Spec.fp} are true nulls (false discoveries). What is the False Discovery Proportion FDP as a percentage (0–100%)?`,
    tex: `\\text{FDP} = \\frac{V}{\\max(R, 1)} = \\frac{${q4Spec.fp}}{\\max(${rTotal}, 1)}`,
    unit: "%",
    correctAnswer: String(Math.round(fdpPct)),
    numericTarget: fdpPct,
    numericTolerance: 0.5,
    explanationTex: `\\text{FDP} = \\frac{${q4Spec.fp}}{${Math.max(rTotal, 1)}} = ${fdpPct.toFixed(0)}\\%`,
    explanation:
      rTotal === 0
        ? `When zero hypotheses are rejected (R = 0), max(R, 1) prevents 0/0 and FDP is defined as 0%.`
        : `FDP divides false discoveries V = ${q4Spec.fp} by total rejections R = ${rTotal} (NOT by all m = ${q4Spec.m} tests): ${q4Spec.fp}/${rTotal} = ${fdpPct.toFixed(0)}%.`,
    diagnoseWrong: (picked) => {
      const val = readDecimal(picked);
      if (q4Spec.fp > 0 && val !== null && Math.abs(val - naiveByMPct) < 0.8) {
        return `Denominator trap! Dividing V = ${q4Spec.fp} by all m = ${q4Spec.m} tests gives the overall false-positive rate (${naiveByMPct.toFixed(1)}%), NOT the FDP. Divide by the R = ${rTotal} rejected discoveries instead: ${fdpPct.toFixed(0)}%.`;
      }
      if (rTotal > 0 && val !== null && Math.abs(val - precisionPct) < 0.8 && fdpPct !== precisionPct) {
        return `That's Precision / True Discovery Proportion (${precisionPct.toFixed(0)}%) = TP/R. Subtract from 100% for FDP = V/R = ${fdpPct.toFixed(0)}%.`;
      }
      if (q4Spec.tp > 0 && q4Spec.fp > 0 && val !== null && Math.abs(val - (q4Spec.fp / q4Spec.tp) * 100) < 0.8) {
        return `Divide by total rejections R = TP + FP = ${rTotal}, not just true positives (${q4Spec.tp}).`;
      }
      return rTotal === 0
        ? `By definition, FDP = V / max(R, 1) = 0 / 1 = 0%.`
        : `Compute 100 × (${q4Spec.fp} / ${rTotal}) = ${fdpPct.toFixed(0)}%.`;
    },
  };

  // Q5: Conceptual tradeoff — FDR (BH) vs FWER (Bonferroni/Holm)
  const q5Exploratory = rng.next() < 0.5;
  const q5Correct = q5Exploratory
    ? "Use Benjamini–Hochberg (FDR control) to keep high discovery power while capping the expected share of false leads"
    : "Use Bonferroni or Holm (FWER control) so the probability of making even a single false efficacy claim stays at or below α";
  const q5WrongSwap = q5Exploratory
    ? "Use Bonferroni (α/m) so almost every real gene signal gets discarded to guarantee zero false leads"
    : "Skip correction completely because testing only 5 endpoints cannot inflate false positives above α";
  const q5WrongRaw =
    "Use uncorrected α = 0.05 on every test because p-values automatically adjust for the number of tests run";
  const q5WrongBHClaim = q5Exploratory
    ? "Use Benjamini–Hochberg because it guarantees strictly 0 false discoveries under any sample size"
    : "Use Benjamini–Hochberg at q = 0.10 because it guarantees P(at least one false claim) ≤ 0.05";

  const q5Choices = rng.shuffle([
    q5Correct,
    q5WrongSwap,
    q5WrongRaw,
    q5WrongBHClaim,
  ]);

  const q5: FDRQuestion = {
    id: 5,
    tag: "FDR vs. FWER Tradeoff",
    preset: q5Exploratory ? "genomics-bh" : "all-signals",
    kind: "choice",
    prompt: q5Exploratory
      ? "A bioinformatics team screens 2,000 candidate genes to shortlist promising hits for expensive follow-up wet-lab validation. Which strategy best fits this exploratory goal?"
      : "A pivotal Phase III regulatory trial evaluates 5 primary efficacy endpoints where publishing even ONE false positive could authorize an ineffective drug. Which correction strategy best fits this confirmatory goal?",
    tex: q5Exploratory
      ? "\\text{Exploratory screen } (m = 2000): \\quad \\mathbb{E}[\\text{FDP}] \\le q"
      : "\\text{Confirmatory trial } (m = 5): \\quad P(V \\ge 1) \\le \\alpha",
    choices: q5Choices,
    correctAnswer: q5Correct,
    explanationTex: q5Exploratory
      ? "\\text{FDR} = \\mathbb{E}\\!\\left[\\tfrac{V}{\\max(R, 1)}\\right] \\le q \\quad \\text{(BH preserves power)}"
      : "\\text{FWER} = P(V \\ge 1) \\le \\alpha \\quad \\text{(Holm dominates Bonferroni in power)}",
    explanation: q5Exploratory
      ? "In large exploratory screens where hits are validated downstream, tolerating a small controlled fraction of false leads (FDR ≤ q) preserves statistical power far better than Bonferroni."
      : "In confirmatory regulatory claims where any single false positive is unacceptable, strong FWER control (Bonferroni or uniformly more powerful Holm) directly bounds P(V ≥ 1) ≤ α.",
    diagnoseWrong: (picked) => {
      if (picked === q5WrongRaw) {
        return "Individual p-values do NOT know how many other tests you ran — running m tests without correction inflates FWER toward 1 − (1 − α)^m.";
      }
      if (picked === q5WrongBHClaim) {
        return "BH controls the EXPECTED proportion of false discoveries (FDR ≤ q), NOT the probability of zero false discoveries (FWER). When many real signals exist, 10% of 50 discoveries can still include ~5 false hits.";
      }
      return q5Exploratory
        ? "With m = 2,000, Bonferroni divides α by 2,000 (0.000025), crushing power and missing real biology that follow-up experiments could have confirmed."
        : "Even 5 independent tests at α = 0.05 raise FWER to 1 − 0.95⁵ = 22.6% — over four times the intended 5% error budget.";
    },
  };

  return [q1, q2, q3, q4, q5];
}

function FDRCorrectionArenaInner() {
  const searchParams = useSearchParams();
  const embed = searchParams.get("embed") === "1";

  const [seed, setSeed] = useState<string>(searchParams.get("seed") || "fdr1");
  const [idx, setIdx] = useState<number>(0);
  const [inputVal, setInputVal] = useState<string>("");
  const [submitted, setSubmitted] = useState<null | {
    correct: boolean;
    picked: string;
  }>(null);
  const [score, setScore] = useState<number>(0);
  const [stageMode, setStageMode] = useState<boolean>(
    searchParams.get("stage") === "1"
  );

  const { recordDrillAttempt, progress } = useArenaProgress();
  const questions = useMemo(() => generateFDRQuestions(seed), [seed]);
  const current = questions[idx];

  const submitAnswer = (rawAns: string) => {
    if (submitted) return;
    let isCorrect = false;
    if (current.kind === "choice") {
      isCorrect = rawAns === current.correctAnswer;
    } else {
      const parsed = readDecimal(rawAns);
      isCorrect =
        parsed !== null &&
        current.numericTarget !== undefined &&
        Math.abs(parsed - current.numericTarget) <=
          (current.numericTolerance ?? 0.05);
    }
    setSubmitted({ correct: isCorrect, picked: rawAns });
    if (isCorrect) setScore((s) => s + 1);
    recordDrillAttempt("fdr-correction-arena", isCorrect);
  };

  const newVariant = () => {
    setSeed(randomSeedTag());
    setIdx(0);
    setInputVal("");
    setSubmitted(null);
    setScore(0);
  };

  const nextQ = () => {
    if (idx < questions.length - 1) {
      setIdx((i) => i + 1);
      setInputVal("");
      setSubmitted(null);
    } else {
      newVariant();
    }
  };

  const rec = progress.drills["fdr-correction-arena"];
  const backHref = labReturnPath(
    "/lab/multiple-testing-fdr",
    `preset=${current.preset}`,
    stageMode,
    embed
  );

  return (
    <div
      data-stage={stageMode ? "true" : "false"}
      className="space-y-5 max-w-4xl mx-auto overflow-x-clip"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-ozzy-green mb-1">
            <Link
              href={backHref}
              className="text-ozzy-cyan hover:underline inline-flex items-center gap-1 min-h-[44px] sm:min-h-0"
            >
              <ArrowLeft className="w-3 h-3 shrink-0" /> Back to DS-7 Lab
            </Link>
            <span className="text-ozzy-dim/50" aria-hidden="true">|</span>
            <span>SEED: {seed}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white break-words">
            FDR &amp; Multiple Testing Arena
          </h1>
        </div>
        <ShareEmbedBar
          statePath={`/drill/fdr-correction-arena?seed=${encodeURIComponent(seed)}${stageMode ? "&stage=1" : ""}`}
          stageMode={stageMode}
          onToggleStageMode={() => setStageMode((v) => !v)}
          onReset={newVariant}
        />
      </div>

      <div className="ozzy-panel rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <span className="text-ozzy-dim tabular-nums">
          Question {idx + 1} / {questions.length} · {current.tag} · Set Score:{" "}
          {score}/{questions.length}
        </span>
        <div className="flex flex-wrap items-center gap-3">
          {rec && (
            <span className="text-ozzy-cyan tabular-nums">
              Streak: {rec.streak} · Lifetime: {rec.correct}/{rec.attempts}
            </span>
          )}
          <button
            type="button"
            onClick={newVariant}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-md border border-ozzy-cyan/35 bg-ozzy-cyan/10 px-3 py-1.5 text-ozzy-cyan hover:bg-ozzy-cyan hover:text-black transition-colors motion-reduce:transition-none"
          >
            <RefreshCw className="w-3.5 h-3.5" /> New Variant
          </button>
        </div>
      </div>

      <div className="ozzy-panel rounded-2xl p-4 sm:p-6 space-y-5">
        <p
          className={`text-white font-medium leading-relaxed ${
            stageMode ? "text-lg" : "text-base"
          }`}
        >
          {current.prompt}
        </p>

        <div className="rounded-xl bg-black/80 border border-white/10 p-3 sm:p-4 overflow-x-auto">
          <MathTex tex={current.tex} display />
        </div>

        {current.kind === "choice" && current.choices ? (
          <div className="grid grid-cols-1 gap-3">
            {current.choices.map((ch) => {
              const isPicked = submitted?.picked === ch;
              const isKey = submitted !== null && ch === current.correctAnswer;
              return (
                <button
                  key={ch}
                  type="button"
                  disabled={submitted !== null}
                  onClick={() => submitAnswer(ch)}
                  className={`min-h-[48px] rounded-xl px-4 py-3 text-left text-xs sm:text-sm font-mono border transition-colors motion-reduce:transition-none break-words ${
                    isPicked
                      ? submitted.correct
                        ? "bg-ozzy-green/20 border-ozzy-green text-ozzy-green"
                        : "bg-ozzy-coral/20 border-ozzy-coral text-ozzy-coral"
                      : isKey
                        ? "bg-ozzy-green/10 border-ozzy-green/60 text-ozzy-green"
                        : "bg-black border-ozzy-cyan/30 text-white hover:bg-ozzy-cyan/15"
                  }`}
                >
                  {ch}
                </button>
              );
            })}
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (inputVal.trim() !== "") submitAnswer(inputVal.trim());
            }}
            className="flex flex-wrap items-center gap-3"
          >
            <label className="inline-flex items-center gap-2 text-xs font-mono text-ozzy-dim">
              {current.unit && (
                <span className="text-white font-bold">{current.unit}</span>
              )}
              <input
                type="number"
                aria-label={`Answer for question ${current.id}`}
                step="any"
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                disabled={submitted !== null}
                placeholder="Enter numeric value..."
                className="w-44 min-h-[44px] rounded-lg bg-black border border-ozzy-cyan/40 px-3 py-2 font-mono text-sm text-white tabular-nums"
              />
            </label>
            {submitted === null && (
              <button
                type="submit"
                className="min-h-[44px] rounded-lg bg-ozzy-green px-4 py-2 text-xs sm:text-sm font-semibold text-black hover:bg-white transition-colors motion-reduce:transition-none"
              >
                Check Answer
              </button>
            )}
          </form>
        )}

        {submitted && (
          <div
            className={`rounded-xl p-4 space-y-2.5 ${
              submitted.correct ? "ozzy-panel-green" : "ozzy-panel-coral"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display font-semibold text-sm">
                {submitted.correct ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-ozzy-green shrink-0" />
                    <span className="text-ozzy-green">Exact Insight!</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-ozzy-coral shrink-0" />
                    <span className="text-ozzy-coral">
                      {current.kind === "numeric"
                        ? `Correct answer: ${current.correctAnswer}${current.unit === "%" ? "%" : ""}`
                        : "Misconception caught!"}
                    </span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={nextQ}
                className="min-h-[44px] rounded-lg bg-ozzy-cyan px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-white transition-colors motion-reduce:transition-none"
              >
                {idx < questions.length - 1
                  ? "Next Question →"
                  : "Fresh 5-Set →"}
              </button>
            </div>
            <div className="overflow-x-auto">
              <MathTex tex={current.explanationTex} display />
            </div>
            <p className="text-xs sm:text-sm text-white/90">
              {submitted.correct
                ? current.explanation
                : current.diagnoseWrong(submitted.picked)}
            </p>
            <div className="pt-1">
              <Link
                href={backHref}
                className="inline-flex items-center gap-1 text-xs font-mono text-ozzy-cyan hover:underline min-h-[44px] sm:min-h-0"
              >
                Explore this scenario in the visual lab →
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function FDRCorrectionArenaPage() {
  return (
    <Suspense
      fallback={
        <div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">
          Loading FDR Correction Arena...
        </div>
      }
    >
      <FDRCorrectionArenaInner />
    </Suspense>
  );
}
