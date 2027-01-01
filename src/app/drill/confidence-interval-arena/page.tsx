"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { labReturnPath, readDecimal } from "@/lib/classroom";
import {
  type ConfidenceLabPreset,
  computeNormalCI,
  computeNormalCredibleInterval,
  normalCriticalZ,
  waldProportionCI,
  wilsonProportionCI,
} from "@/lib/confidenceIntervals";
import { createRng, randomSeedTag } from "@/lib/prng";
import { useArenaProgress } from "@/lib/progressStore";

interface CIQuestion {
  id: number;
  tag: string;
  preset: ConfidenceLabPreset;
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

function generateCIQuestions(seed: string): CIQuestion[] {
  const rng = createRng(`ds5-${seed}`);

  // Q1: 95% (or 90%/99%) Frequentist coverage misconception
  const q1Level = rng.pick([0.9, 0.95, 0.99] as const);
  const q1Pct = Math.round(q1Level * 100);
  const q1Mean = rng.pick([48, 52, 64, 71]);
  const q1Lo = q1Mean - rng.pick([3, 4, 5]);
  const q1Hi = q1Mean + (q1Mean - q1Lo);
  const q1Correct = `If we repeat sampling many times, about ${q1Pct}% of constructed intervals capture the fixed true μ`;
  const q1WrongProb = `There is a ${q1Pct}% probability that the fixed true μ lies inside [${q1Lo}, ${q1Hi}]`;
  const q1WrongData = `About ${q1Pct}% of individual observations in the population lie between ${q1Lo} and ${q1Hi}`;
  const q1WrongNext = `There is a ${q1Pct}% chance the next sample mean will fall inside [${q1Lo}, ${q1Hi}]`;
  const q1Choices = rng.shuffle([q1Correct, q1WrongProb, q1WrongData, q1WrongNext]);

  const q1: CIQuestion = {
    id: 1,
    tag: "Coverage Meaning",
    preset: "misconception-100",
    kind: "choice",
    prompt: `A researcher computes a ${q1Pct}% confidence interval [${q1Lo}, ${q1Hi}] for a fixed population mean μ. Which interpretation is strictly correct?`,
    tex: `[${q1Lo},\\; ${q1Hi}] \\quad (${q1Pct}\\%\\text{ frequentist CI})`,
    choices: q1Choices,
    correctAnswer: q1Correct,
    explanationTex: `P_{\\bar{X}\\sim \\text{sampling}}(\\mu \\in [L(\\bar{X}), U(\\bar{X})]) = ${q1Level.toFixed(2)}`,
    explanation: `In frequentist inference, μ is fixed and the interval is random. ${q1Pct}% measures the long-run capture rate of the procedure across repeated samples, not a probability distribution over μ once [${q1Lo}, ${q1Hi}] is observed.`,
    diagnoseWrong: (picked) => {
      if (picked === q1WrongProb) {
        return `Classic frequentist-vs-Bayesian trap! Once [${q1Lo}, ${q1Hi}] is realized, μ is either inside it or not — assigning probability to μ requires a Bayesian prior and credible interval.`;
      }
      if (picked === q1WrongData) {
        return `That confuses a confidence interval for the mean μ with a prediction/tolerance interval for raw individuals (which depends on σ, not σ/√n).`;
      }
      return `A ${q1Pct}% CI for μ does not mean a future sample mean lands inside [${q1Lo}, ${q1Hi}] ${q1Pct}% of the time — the new mean adds its own sampling variance.`;
    },
  };

  // Q2: 4x sample size halves margin of error (1/sqrt(n) scaling)
  const q2AskFactor = rng.next() < 0.5;
  const q2BaseN = rng.pick([100, 150, 200, 250, 400]);
  const q2Shrink = rng.pick([2, 3]);
  const q2BaseMoe = rng.pick([6, 12, 18, 24]);
  const q2: CIQuestion = q2AskFactor
    ? {
        id: 2,
        tag: "Sample Size Scaling",
        preset: "misconception-100",
        kind: "numeric",
        prompt: `A 95% confidence interval with n = ${q2BaseN} has margin of error ±${q2BaseMoe}. Keeping σ and confidence level fixed, what sample size n is required to make the margin of error ${q2Shrink}× smaller (±${q2BaseMoe / q2Shrink})?`,
        tex: `\\text{MoE} = z^* \\frac{\\sigma}{\\sqrt{n}} \\implies n_{\\text{new}} = ${q2Shrink}^2 \\cdot ${q2BaseN}`,
        correctAnswer: String(q2BaseN * q2Shrink * q2Shrink),
        numericTarget: q2BaseN * q2Shrink * q2Shrink,
        numericTolerance: 0.5,
        explanationTex: `n_{\\text{new}} = ${q2Shrink * q2Shrink} \\times ${q2BaseN} = ${q2BaseN * q2Shrink * q2Shrink}`,
        explanation: `Because margin of error shrinks with 1/√n, cutting the width by ${q2Shrink}× requires multiplying sample size by ${q2Shrink}² = ${q2Shrink * q2Shrink}×.`,
        diagnoseWrong: (picked) => {
          const val = readDecimal(picked);
          if (val !== null && Math.abs(val - q2BaseN * q2Shrink) < 1e-6) {
            return `Watch the square root! Multiplying n by ${q2Shrink}× only shrinks MoE by √${q2Shrink} ≈ ${Math.sqrt(q2Shrink).toFixed(2)}×. You need ${q2Shrink}² = ${q2Shrink * q2Shrink}× as many observations.`;
          }
          return `Use MoE ∝ 1/√n: to divide MoE by ${q2Shrink}, multiply n by ${q2Shrink}² = ${q2Shrink * q2Shrink}.`;
        },
      }
    : {
        id: 2,
        tag: "Sample Size Scaling",
        preset: "misconception-100",
        kind: "numeric",
        prompt: `A 95% confidence interval from n = ${q2BaseN} observations has margin of error ±${q2BaseMoe}. If you collect ${q2Shrink * q2Shrink}× more data (n = ${q2BaseN * q2Shrink * q2Shrink}) with the same σ and level, what is the new margin of error?`,
        tex: `\\text{MoE}_{\\text{new}} = \\frac{${q2BaseMoe}}{\\sqrt{${q2Shrink * q2Shrink}}}`,
        unit: "±",
        correctAnswer: String(q2BaseMoe / q2Shrink),
        numericTarget: q2BaseMoe / q2Shrink,
        numericTolerance: 0.05,
        explanationTex: `\\text{MoE}_{\\text{new}} = \\frac{${q2BaseMoe}}{${q2Shrink}} = ${q2BaseMoe / q2Shrink}`,
        explanation: `Quadrupling n halves the margin of error (and 9× n divides it by 3) because standard error scales with 1/√n.`,
        diagnoseWrong: (picked) => {
          const val = readDecimal(picked);
          if (val !== null && Math.abs(val - q2BaseMoe / (q2Shrink * q2Shrink)) < 1e-6) {
            return `You divided linearly by ${q2Shrink * q2Shrink} instead of √${q2Shrink * q2Shrink} = ${q2Shrink}. Margin of error shrinks with the square root of n.`;
          }
          return `Compute ${q2BaseMoe} / √${q2Shrink * q2Shrink} = ${q2BaseMoe} / ${q2Shrink} = ${q2BaseMoe / q2Shrink}.`;
        },
      };

  // Q3: Wald zero-count / all-count trap vs Wilson score
  const q3N = rng.pick([15, 20, 25, 40]);
  const q3Zero = rng.next() < 0.75;
  const q3K = q3Zero ? 0 : q3N;
  const wWald = waldProportionCI(q3K, q3N, 0.95);
  const wWilson = wilsonProportionCI(q3K, q3N, 0.95);
  const waldStr = `[${(wWald.lower * 100).toFixed(1)}%, ${(wWald.upper * 100).toFixed(1)}%]`;
  const wilsonStr = `[${(wWilson.lower * 100).toFixed(1)}%, ${(wWilson.upper * 100).toFixed(1)}%]`;
  const q3Correct = `Wald collapses to ${waldStr} because p̂(1−p̂) = 0; Wilson keeps a valid interval ${wilsonStr} inside [0, 1]`;
  const q3WrongZero = q3Zero
    ? `Observing 0/${q3N} proves the true event rate is strictly 0.0%, so Wald's upper bound of 0% is exact`
    : `Observing ${q3N}/${q3N} proves failure is impossible, so Wald's lower bound of 100% is exact`;
  const q3WrongOvershoot = q3Zero
    ? `Wilson produces a negative lower bound below 0% when k = 0`
    : `Wilson pushes the upper bound above 100% when k = n`;
  const q3WrongWider = `Wald gives a wider, more conservative interval than Wilson when all outcomes match`;
  const q3Choices = rng.shuffle([q3Correct, q3WrongZero, q3WrongOvershoot, q3WrongWider]);

  const q3: CIQuestion = {
    id: 3,
    tag: "Wald Zero-Count Trap",
    preset: "wald-zero-trap",
    kind: "choice",
    prompt: `A clinical pilot records ${q3K} events out of n = ${q3N} trials. How do the 95% Wald and Wilson score confidence intervals behave?`,
    tex: `k = ${q3K},\\; n = ${q3N},\\; \\hat{p} = ${(wWald.pHat * 100).toFixed(1)}\\%`,
    choices: q3Choices,
    correctAnswer: q3Correct,
    explanationTex: `\\text{Wald: } ${waldStr.replaceAll("%", "\\%")} \\quad \\text{vs.} \\quad \\text{Wilson: } ${wilsonStr.replaceAll("%", "\\%")}`,
    explanation: `Because Wald estimates variance using p̂(1−p̂)/n, it collapses completely to zero width at extreme counts 0/n and n/n. Wilson inverts the score equation, preserving non-zero uncertainty strictly inside [0, 1].`,
    diagnoseWrong: (picked) => {
      if (picked === q3WrongZero) {
        return `Absence of evidence in ${q3N} trials is not proof of zero risk! A rare event rate inside ${wilsonStr} easily produces ${q3K}/${q3N} by chance.`;
      }
      if (picked === q3WrongOvershoot) {
        return `Wilson is algebraically guaranteed to stay inside [0, 1]. It is Wald (at counts like 1/${q3N} or ${q3N - 1}/${q3N}) that overshoots outside [0%, 100%].`;
      }
      return `At ${q3K}/${q3N}, Wald's SE = √(p̂(1−p̂)/n) equals exactly 0, so Wald has zero width while Wilson stays properly wide.`;
    },
  };

  // Q4: Normal-Normal Bayesian shrinkage weight (exact integer %!)
  const q4Spec = rng.pick([
    { priorSd: 3, sigma: 12, n: 4, priorMean: 50, sampleMean: 60 }, // se=6, r=0.5 -> dataWeight=20%
    { priorSd: 6, sigma: 12, n: 16, priorMean: 40, sampleMean: 50 }, // se=3, r=2 -> dataWeight=80%
    { priorSd: 2, sigma: 12, n: 4, priorMean: 50, sampleMean: 70 }, // se=6, r=1/3 -> dataWeight=10%
    { priorSd: 6, sigma: 12, n: 36, priorMean: 50, sampleMean: 60 }, // se=2, r=3 -> dataWeight=90%
    { priorSd: 4, sigma: 16, n: 4, priorMean: 45, sampleMean: 65 }, // se=8, r=0.5 -> dataWeight=20%
  ]);
  const cred = computeNormalCredibleInterval(
    q4Spec.priorMean,
    q4Spec.priorSd,
    q4Spec.sampleMean,
    q4Spec.sigma,
    q4Spec.n,
    0.95
  );
  const dataSe = q4Spec.sigma / Math.sqrt(q4Spec.n);
  const exactDataWeightPct = Math.round(cred.dataWeight * 100);
  const naiveSdRatioPct = (q4Spec.priorSd / (q4Spec.priorSd + dataSe)) * 100;

  const q4: CIQuestion = {
    id: 4,
    tag: "Bayesian Shrinkage Weight",
    preset: "bayes-shrinkage",
    kind: "numeric",
    prompt: `In a Normal-Normal model, the prior is N(μ₀ = ${q4Spec.priorMean}, τ₀ = ${q4Spec.priorSd}) and n = ${q4Spec.n} observations have known σ = ${q4Spec.sigma} (so SE = ${dataSe}). What percentage weight (0–100%) does the posterior mean put on the observed sample mean x̄?`,
    tex: `w_{\\text{data}} = \\frac{n / \\sigma^2}{1 / \\tau_0^2 + n / \\sigma^2} = \\frac{\\tau_0^2}{\\tau_0^2 + \\text{SE}^2}`,
    unit: "%",
    correctAnswer: String(exactDataWeightPct),
    numericTarget: exactDataWeightPct,
    numericTolerance: 0.5,
    explanationTex: `w_{\\text{data}} = \\frac{${q4Spec.priorSd}^2}{${q4Spec.priorSd}^2 + ${dataSe}^2} = \\frac{${q4Spec.priorSd * q4Spec.priorSd}}{${q4Spec.priorSd * q4Spec.priorSd + dataSe * dataSe}} = ${exactDataWeightPct}\\%`,
    explanation: `Conjugate shrinkage weights combine by precision (inverse variance), not standard deviation. So the posterior pulls x̄ toward μ₀, giving ${exactDataWeightPct}% weight to the data and ${100 - exactDataWeightPct}% to the prior.`,
    diagnoseWrong: (picked) => {
      const val = readDecimal(picked);
      if (val !== null && Math.abs(val - naiveSdRatioPct) < 1.5) {
        return `Close! You used standard deviations instead of variances/precisions. Remember to square both τ₀ = ${q4Spec.priorSd} and SE = ${dataSe} before taking the ratio.`;
      }
      if (val !== null && Math.abs(val - (100 - exactDataWeightPct)) < 1) {
        return `That's the PRIOR weight (${100 - exactDataWeightPct}%), not the data weight! Higher data precision n/σ² gives more weight to x̄.`;
      }
      if (val !== null && Math.abs(val - 50) < 0.5) {
        return `A 50/50 split only happens when τ₀ = SE. Here τ₀ = ${q4Spec.priorSd} and SE = ${dataSe}, so their squared precisions are unequal.`;
      }
      return `Compute τ₀² / (τ₀² + SE²) = ${q4Spec.priorSd * q4Spec.priorSd} / (${q4Spec.priorSd * q4Spec.priorSd} + ${dataSe * dataSe}) = ${exactDataWeightPct}%.`;
    },
  };

  // Q5: Exact Normal CI margin of error using probit-backed critical z*
  const q5Spec = rng.pick([
    { sigma: 10, n: 25, level: 0.95 },
    { sigma: 12, n: 36, level: 0.95 },
    { sigma: 15, n: 25, level: 0.9 },
    { sigma: 16, n: 64, level: 0.9 },
    { sigma: 20, n: 16, level: 0.99 },
    { sigma: 18, n: 36, level: 0.99 },
  ]);
  const q5CI = computeNormalCI(0, q5Spec.sigma, q5Spec.n, q5Spec.level);
  const q5Z = normalCriticalZ(q5Spec.level);
  const q5ZWrong95 = normalCriticalZ(0.95) * q5CI.standardError;
  const q5NoSqrt = q5Z * (q5Spec.sigma / q5Spec.n);

  const q5: CIQuestion = {
    id: 5,
    tag: "Margin of Error",
    preset: "misconception-100",
    kind: "numeric",
    prompt: `Compute the margin of error (±) for a ${Math.round(q5Spec.level * 100)}% Normal z-interval when known σ = ${q5Spec.sigma} and sample size n = ${q5Spec.n}. (Round to 2 decimal places.)`,
    tex: `\\text{MoE} = z^* \\cdot \\frac{\\sigma}{\\sqrt{n}} \\quad (z^* \\approx ${q5Z.toFixed(4)})`,
    unit: "±",
    correctAnswer: q5CI.marginOfError.toFixed(2),
    numericTarget: q5CI.marginOfError,
    numericTolerance: 0.06,
    explanationTex: `\\text{MoE} = ${q5Z.toFixed(4)} \\times \\frac{${q5Spec.sigma}}{\\sqrt{${q5Spec.n}}} = ${q5Z.toFixed(4)} \\times ${q5CI.standardError.toFixed(2)} \\approx ${q5CI.marginOfError.toFixed(2)}`,
    explanation: `Multiply the exact critical value z* = ${q5Z.toFixed(4)} for ${Math.round(q5Spec.level * 100)}% confidence by the standard error σ/√n = ${q5CI.standardError.toFixed(2)}.`,
    diagnoseWrong: (picked) => {
      const val = readDecimal(picked);
      if (val !== null && q5Spec.level !== 0.95 && Math.abs(val - q5ZWrong95) < 0.15) {
        return `Check your confidence level! You used z* ≈ 1.96 (for 95%), but this question asks for ${Math.round(q5Spec.level * 100)}% confidence (z* ≈ ${q5Z.toFixed(4)}).`;
      }
      if (val !== null && Math.abs(val - q5NoSqrt) < 0.15) {
        return `Remember the square root on n! Divide σ by √${q5Spec.n} = ${Math.sqrt(q5Spec.n)}, not by ${q5Spec.n}.`;
      }
      return `Compute ${q5Z.toFixed(4)} × (${q5Spec.sigma} / √${q5Spec.n}) = ${q5CI.marginOfError.toFixed(2)}.`;
    },
  };

  return [q1, q2, q3, q4, q5];
}

function ConfidenceIntervalArenaInner() {
  const searchParams = useSearchParams();
  const embed = searchParams.get("embed") === "1";

  const [seed, setSeed] = useState<string>(searchParams.get("seed") || "ci1");
  const [idx, setIdx] = useState<number>(0);
  const [inputVal, setInputVal] = useState<string>("");
  const [submitted, setSubmitted] = useState<null | { correct: boolean; picked: string }>(null);
  const [score, setScore] = useState<number>(0);
  const [stageMode, setStageMode] = useState<boolean>(searchParams.get("stage") === "1");

  const { recordDrillAttempt, progress } = useArenaProgress();
  const questions = useMemo(() => generateCIQuestions(seed), [seed]);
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
        Math.abs(parsed - current.numericTarget) <= (current.numericTolerance ?? 0.05);
    }
    setSubmitted({ correct: isCorrect, picked: rawAns });
    if (isCorrect) setScore((s) => s + 1);
    recordDrillAttempt("confidence-interval-arena", isCorrect);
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

  const rec = progress.drills["confidence-interval-arena"];
  const backHref = labReturnPath(
    "/lab/confidence-intervals",
    `preset=${current.preset}`,
    stageMode,
    embed
  );

  return (
    <div data-stage={stageMode ? "true" : "false"} className="space-y-5 max-w-4xl mx-auto overflow-x-clip">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-ozzy-green mb-1">
            <Link
              href={backHref}
              className="text-ozzy-cyan hover:underline inline-flex items-center gap-1 min-h-[44px] sm:min-h-0"
            >
              <ArrowLeft className="w-3 h-3 shrink-0" /> Back to DS-5 Lab
            </Link>
            <span className="text-ozzy-dim/50" aria-hidden="true">|</span>
            <span>SEED: {seed}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white break-words">
            Confidence Intervals &amp; Bayesian Arena
          </h1>
        </div>
        <ShareEmbedBar
          statePath={`/drill/confidence-interval-arena?seed=${encodeURIComponent(seed)}${stageMode ? "&stage=1" : ""}`}
          stageMode={stageMode}
          onToggleStageMode={() => setStageMode((v) => !v)}
          onReset={newVariant}
        />
      </div>

      <div className="ozzy-panel rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <span className="text-ozzy-dim tabular-nums">
          Question {idx + 1} / {questions.length} · {current.tag} · Set Score: {score}/{questions.length}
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
        <p className={`text-white font-medium leading-relaxed ${stageMode ? "text-lg" : "text-base"}`}>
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
              {current.unit && <span className="text-white font-bold">{current.unit}</span>}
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
          <div className={`rounded-xl p-4 space-y-2.5 ${submitted.correct ? "ozzy-panel-green" : "ozzy-panel-coral"}`}>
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
                {idx < questions.length - 1 ? "Next Question →" : "Fresh 5-Set →"}
              </button>
            </div>
            <MathTex tex={current.explanationTex} display />
            <p className="text-xs sm:text-sm text-white/90">
              {submitted.correct ? current.explanation : current.diagnoseWrong(submitted.picked)}
            </p>
            <div className="pt-1">
              <Link
                href={backHref}
                className="inline-flex items-center gap-1 text-xs font-mono text-ozzy-cyan hover:underline"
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

export default function ConfidenceIntervalArenaPage() {
  return (
    <Suspense
      fallback={
        <div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">
          Loading Confidence Intervals Arena...
        </div>
      }
    >
      <ConfidenceIntervalArenaInner />
    </Suspense>
  );
}
