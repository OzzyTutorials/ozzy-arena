"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { confusionFromRates, optimalThreshold } from "@/lib/classificationMetrics";
import { labReturnPath } from "@/lib/classroom";
import { createRng, randomSeedTag } from "@/lib/prng";
import { useArenaProgress } from "@/lib/progressStore";

interface ClassificationQuestion {
  id: number;
  kind: "numeric" | "choice";
  topic: string;
  prompt: string;
  tex: string;
  choices?: string[];
  correctAnswer: string;
  numericValue?: number;
  tolerance?: number;
  explanationTex: string;
  explanation: string;
  diagnose?: (raw: string) => string;
}

function generateClassificationQuestions(seed: string): ClassificationQuestion[] {
  const rng = createRng(`ds6-${seed}`);

  // Q1: Rare base-rate Precision from integer confusion matrix
  const q1Cases = [
    { tp: 9, fn: 1, fp: 81, tn: 909, prevLabel: "1%" },
    { tp: 8, fn: 2, fp: 72, tn: 918, prevLabel: "1%" },
    { tp: 9, fn: 1, fp: 36, tn: 954, prevLabel: "1%" },
    { tp: 16, fn: 4, fp: 64, tn: 916, prevLabel: "2%" },
    { tp: 18, fn: 2, fp: 72, tn: 908, prevLabel: "2%" },
  ];
  const c1 = rng.pick(q1Cases);
  const prec1 = c1.tp / (c1.tp + c1.fp);
  const recall1 = c1.tp / (c1.tp + c1.fn);
  const spec1 = c1.tn / (c1.tn + c1.fp);
  const check1 = confusionFromRates({
    tpr: recall1,
    fpr: 1 - spec1,
    prevalence: (c1.tp + c1.fn) / 1000,
    costFP: 1,
    costFN: 1,
  });

  // Q2: ROC-AUC prevalence invariance (conceptual choice)
  const dropPrev = rng.pick(["0.5%", "1%", "2%"]);
  const q2Correct = "ROC-AUC stays unchanged; Precision & PR-AUC drop sharply";
  const q2Choices = rng.shuffle([
    q2Correct,
    "Both ROC-AUC and PR-AUC collapse toward 0",
    "Precision stays constant while ROC-AUC drops to 0.50",
    "Both ROC-AUC and Precision increase automatically",
  ]);

  // Q3: F1 harmonic mean vs arithmetic mean trap
  const f1Cases = [
    { p: 0.2, r: 0.8 },
    { p: 0.1, r: 0.9 },
    { p: 0.25, r: 0.75 },
    { p: 0.4, r: 0.6 },
    { p: 0.2, r: 0.3 },
  ];
  const f1Pair = rng.pick(f1Cases);
  const f1Exact = (2 * f1Pair.p * f1Pair.r) / (f1Pair.p + f1Pair.r);
  const f1Arith = (f1Pair.p + f1Pair.r) / 2;

  // Q4: Cost-optimal calibrated Bayes threshold C_FP / (C_FP + C_FN)
  const costCases = [
    { cfp: 1, cfn: 9 },
    { cfp: 1, cfn: 4 },
    { cfp: 2, cfn: 8 },
    { cfp: 1, cfn: 3 },
    { cfp: 3, cfn: 7 },
    { cfp: 1, cfn: 19 },
  ];
  const cc = rng.pick(costCases);
  const tauOpt = optimalThreshold({ prevalence: 0.5, costFP: cc.cfp, costFN: cc.cfn });
  const tauInverted = cc.cfn / (cc.cfp + cc.cfn);

  // Q5: Accuracy paradox under rare base rate
  const prev5Pct = rng.pick([1, 2, 5]);
  const prev5 = prev5Pct / 100;
  const trivialAcc = 1 - prev5;

  return [
    {
      id: 1,
      kind: "numeric",
      topic: "Rare Base-Rate Precision",
      prompt: `A classifier evaluated on 1,000 cases (${c1.prevLabel} positive prevalence) produces TP = ${c1.tp}, FN = ${c1.fn}, FP = ${c1.fp}, TN = ${c1.tn}. What is its Precision? Enter as a decimal (e.g., 0.20).`,
      tex: `\\text{Precision} = \\frac{\\text{TP}}{\\text{TP} + \\text{FP}} = \\frac{${c1.tp}}{${c1.tp} + ${c1.fp}}`,
      correctAnswer: check1.precision.toFixed(2),
      numericValue: check1.precision,
      tolerance: 0.005,
      explanationTex: `\\text{Precision} = \\frac{${c1.tp}}{${c1.tp + c1.fp}} = ${prec1.toFixed(2)} \\;\\;(\\text{vs. Recall } ${recall1.toFixed(2)})`,
      explanation: `Precision conditions on predicted positives (TP + FP = ${c1.tp + c1.fp}). Even with ${(recall1 * 100).toFixed(0)}% Recall and ${(spec1 * 100).toFixed(1)}% Specificity, ${c1.fp} false alarms drown the ${c1.tp} true positives.`,
      diagnose: (raw) => {
        const val = Number(raw);
        if (Math.abs(val - recall1) < 0.03) {
          return `Misconception spotted: ${val.toFixed(2)} is Recall (TP/(TP+FN)), not Precision. Divide TP by TP + FP (${c1.tp + c1.fp}), not TP + FN (${c1.tp + c1.fn}).`;
        }
        if (Math.abs(val - spec1) < 0.03) {
          return `Misconception spotted: ${val.toFixed(2)} is Specificity (TN/(TN+FP)), which ignores the rare base rate. Precision uses TP/(TP+FP).`;
        }
        return `Divide true positives (${c1.tp}) by total predicted positives (${c1.tp} + ${c1.fp} = ${c1.tp + c1.fp}) to get ${prec1.toFixed(2)}.`;
      },
    },
    {
      id: 2,
      kind: "choice",
      topic: "ROC-AUC Prevalence Invariance",
      prompt: `A fraud model keeps identical class-conditional score distributions f(s | Y=0) and f(s | Y=1), but deployment prevalence drops from 50% down to ${dropPrev}. What happens to ROC-AUC versus Precision–Recall (at a fixed balanced score cutoff)?`,
      tex: `\\pi: 50\\% \\longrightarrow ${dropPrev.replace("%", "\\%")} \\quad (f_0, f_1 \\text{ fixed})`,
      choices: q2Choices,
      correctAnswer: q2Correct,
      explanationTex: `\\text{TPR}=P(S\\ge s\\mid Y=1),\\; \\text{FPR}=P(S\\ge s\\mid Y=0) \\;\\text{independent of } \\pi`,
      explanation: `ROC curves plot TPR vs. FPR, both conditioned on the true class, so ROC-AUC is strictly invariant to prevalence π. Precision includes (1−π)·FPR in its denominator, so both Precision and PR-AUC fall sharply when positives become rare.`,
      diagnose: (raw) => {
        if (raw.includes("Both ROC-AUC and PR-AUC collapse")) {
          return `Misconception spotted: ROC-AUC does NOT drop when prevalence falls because TPR and FPR condition on Y = 1 and Y = 0 separately. Only Precision and PR-AUC depend on π.`;
        }
        if (raw.includes("Precision stays constant")) {
          return `Misconception spotted: That reverses the true invariance! ROC-AUC is prevalence-invariant; Precision collapses as false alarms (1 − π)·FPR dominate.`;
        }
        return `Making positives rarer multiplies false-alarm volume relative to true positives, driving Precision and PR-AUC down while ROC-AUC stays fixed.`;
      },
    },
    {
      id: 3,
      kind: "numeric",
      topic: "F1 Harmonic Mean Trap",
      prompt: `A model achieves Precision P = ${f1Pair.p.toFixed(2)} and Recall R = ${f1Pair.r.toFixed(2)}. Compute its F1 score. Enter as a decimal (e.g., ${f1Exact === 0.375 ? "0.375" : f1Exact.toFixed(2)}).`,
      tex: `F_1 = \\frac{2PR}{P + R} \\quad (P = ${f1Pair.p.toFixed(2)},\\; R = ${f1Pair.r.toFixed(2)})`,
      correctAnswer: String(f1Exact),
      numericValue: f1Exact,
      tolerance: 0.005,
      explanationTex: `F_1 = \\frac{2(${f1Pair.p.toFixed(2)})(${f1Pair.r.toFixed(2)})}{${f1Pair.p.toFixed(2)} + ${f1Pair.r.toFixed(2)}} = ${f1Exact} \\;<\\; \\frac{P+R}{2} = ${f1Arith.toFixed(2)}`,
      explanation: `F1 is the harmonic mean, not the arithmetic mean. It penalizes extreme imbalances between Precision and Recall, staying much closer to the weaker metric (${f1Pair.p.toFixed(2)}).`,
      diagnose: (raw) => {
        const val = Number(raw);
        if (Math.abs(val - f1Arith) < 0.02) {
          return `Classic trap! ${f1Arith.toFixed(2)} is the arithmetic mean (P + R) / 2. F1 is the harmonic mean 2PR / (P + R), which pulls harshly toward the low Precision (${f1Pair.p.toFixed(2)}).`;
        }
        return `Use the harmonic mean F1 = 2 · P · R / (P + R) = ${(2 * f1Pair.p * f1Pair.r).toFixed(3)} / ${(f1Pair.p + f1Pair.r).toFixed(2)} = ${f1Exact}.`;
      },
    },
    {
      id: 4,
      kind: "numeric",
      topic: "Cost-Optimal Bayes Threshold",
      prompt: `For a calibrated probabilistic classifier, a False Positive costs C_FP = ${cc.cfp} and a False Negative costs C_FN = ${cc.cfn}. What probability cutoff τ* minimizes expected cost? Enter as a decimal (e.g., 0.20).`,
      tex: `\\tau^* = \\frac{C_{\\text{FP}}}{C_{\\text{FP}} + C_{\\text{FN}}} = \\frac{${cc.cfp}}{${cc.cfp} + ${cc.cfn}}`,
      correctAnswer: tauOpt.toFixed(2),
      numericValue: tauOpt,
      tolerance: 0.005,
      explanationTex: `(1-p)\\,C_{\\text{FP}} \\le p\\,C_{\\text{FN}} \\iff p \\ge \\frac{${cc.cfp}}{${cc.cfp + cc.cfn}} = ${tauOpt.toFixed(2)}`,
      explanation: `Missing a positive costs ${cc.cfn / cc.cfp}× more than a false alarm, so you should lower the decision cutoff BELOW 0.50 to flag risky cases sooner.`,
      diagnose: (raw) => {
        const val = Number(raw);
        if (Math.abs(val - tauInverted) < 0.02) {
          return `Misconception spotted: ${tauInverted.toFixed(2)} is the inverted ratio C_FN / (C_FP + C_FN)! When false negatives are costly, you must LOWER τ* (flag positive more aggressively), not raise it.`;
        }
        if (Math.abs(val - 0.5) < 0.01) {
          return `τ = 0.50 is only optimal when C_FP = C_FN. With asymmetric costs, balance expected costs: τ* = C_FP / (C_FP + C_FN) = ${tauOpt.toFixed(2)}.`;
        }
        return `Predict positive when (1 − p)·${cc.cfp} ≤ p·${cc.cfn}, giving p ≥ ${cc.cfp} / ${cc.cfp + cc.cfn} = ${tauOpt.toFixed(2)}.`;
      },
    },
    {
      id: 5,
      kind: "numeric",
      topic: "Accuracy Paradox",
      prompt: `Only ${prev5Pct}% of transactions are fraudulent (π = ${prev5.toFixed(2)}). A useless dummy classifier predicts "Not Fraud" for EVERY transaction (TPR = 0, FPR = 0). What is its overall Accuracy? Enter as a decimal (e.g., 0.95).`,
      tex: `\\text{Accuracy} = \\text{TP} + \\text{TN} = 0 + (1 - \\pi)`,
      correctAnswer: trivialAcc.toFixed(2),
      numericValue: trivialAcc,
      tolerance: 0.005,
      explanationTex: `\\text{Accuracy} = ${trivialAcc.toFixed(2)}, \\quad \\text{Recall} = 0.00, \\quad \\text{Balanced Acc} = 0.50`,
      explanation: `Ignoring every single fraud still earns ${(trivialAcc * 100).toFixed(0)}% Accuracy! That is why Balanced Accuracy (0.50), Precision, Recall, and PR-AUC are essential on skewed classes.`,
      diagnose: (raw) => {
        const val = Number(raw);
        if (Math.abs(val - 0.5) < 0.02) {
          return `0.50 is Balanced Accuracy (average of Recall = 0 and Specificity = 1). Overall Accuracy counts every majority negative as correct: 1 − ${prev5.toFixed(2)} = ${trivialAcc.toFixed(2)}.`;
        }
        if (Math.abs(val) < 0.02) {
          return `0.00 is Recall (it catches zero fraud), not Accuracy. Accuracy rewards predicting all ${(trivialAcc * 100).toFixed(0)}% negatives correctly.`;
        }
        return `A dummy all-negative model gets all (1 − π) = ${trivialAcc.toFixed(2)} negatives right and misses all π = ${prev5.toFixed(2)} positives.`;
      },
    },
  ];
}

function ClassificationMetricsArenaInner() {
  const searchParams = useSearchParams();
  const embed = searchParams.get("embed") === "1";

  const [seed, setSeed] = useState(searchParams.get("seed") || "ds6a");
  const [idx, setIdx] = useState(0);
  const [inputVal, setInputVal] = useState("");
  const [submitted, setSubmitted] = useState<null | { correct: boolean; picked: string; feedback: string }>(null);
  const [score, setScore] = useState(0);
  const [stageMode, setStageMode] = useState(searchParams.get("stage") === "1");

  const { recordDrillAttempt, progress } = useArenaProgress();
  const questions = useMemo(() => generateClassificationQuestions(seed), [seed]);
  const current = questions[idx];

  const labHref = labReturnPath(
    "/lab/logistic-roc-pr",
    searchParams.get("from") ?? undefined,
    stageMode,
    embed
  );

  const submitAnswer = (rawAns: string) => {
    if (submitted) return;
    let isCorrect = false;
    if (current.kind === "choice") {
      isCorrect = rawAns === current.correctAnswer;
    } else {
      const parsed = Number(rawAns);
      isCorrect =
        Number.isFinite(parsed) &&
        current.numericValue !== undefined &&
        Math.abs(parsed - current.numericValue) <= (current.tolerance ?? 0.005);
    }
    const feedback = isCorrect
      ? current.explanation
      : current.diagnose
        ? current.diagnose(rawAns)
        : current.explanation;
    setSubmitted({ correct: isCorrect, picked: rawAns, feedback });
    if (isCorrect) setScore((s) => s + 1);
    recordDrillAttempt("classification-metrics-arena", isCorrect);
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

  const rec = progress.drills["classification-metrics-arena"];

  return (
    <div data-stage={stageMode ? "true" : "false"} className="space-y-5 max-w-4xl mx-auto min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono text-ozzy-green mb-1">
            <Link
              href={labHref}
              className="text-ozzy-cyan hover:underline inline-flex items-center gap-1 min-h-[28px]"
            >
              <ArrowLeft className="w-3 h-3 shrink-0" /> Back to DS-6 Logistic ROC vs. PR Lab
            </Link>
            <span className="text-ozzy-dim/50" aria-hidden="true">|</span>
            <span>SEED: {seed}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
            Classification Metrics &amp; Threshold Arena
          </h1>
        </div>
        <ShareEmbedBar
          statePath={`/drill/classification-metrics-arena?seed=${encodeURIComponent(seed)}`}
          stageMode={stageMode}
          onToggleStageMode={() => setStageMode((v) => !v)}
          onReset={newVariant}
        />
      </div>

      <div className="ozzy-panel rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <span className="text-ozzy-dim tabular-nums">
          Question {idx + 1} / {questions.length} · Set Score: {score}/{questions.length}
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
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border border-ozzy-cyan/35 bg-ozzy-cyan/10 px-3 py-1.5 text-ozzy-cyan hover:bg-ozzy-cyan hover:text-black transition-colors motion-reduce:transition-none"
          >
            <RefreshCw className="w-3.5 h-3.5" /> New Variant
          </button>
        </div>
      </div>

      <div className="ozzy-panel rounded-2xl p-4 sm:p-6 space-y-5 min-w-0">
        <div className="text-[11px] font-mono uppercase tracking-wider text-ozzy-cyan">
          Focus: {current.topic}
        </div>
        <p className={`text-white font-medium leading-relaxed ${stageMode ? "text-lg" : "text-base"}`}>
          {current.prompt}
        </p>
        <div className="rounded-xl bg-black/80 border border-white/10 p-3 sm:p-4">
          <MathTex tex={current.tex} display />
        </div>

        {current.kind === "choice" && current.choices ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {current.choices.map((ch) => (
              <button
                key={ch}
                type="button"
                disabled={submitted !== null}
                onClick={() => submitAnswer(ch)}
                className={`min-h-[48px] rounded-xl px-4 py-3 text-left text-xs sm:text-sm font-mono border transition-colors motion-reduce:transition-none ${
                  submitted?.picked === ch
                    ? submitted.correct
                      ? "bg-ozzy-green/20 border-ozzy-green text-ozzy-green"
                      : "bg-ozzy-coral/20 border-ozzy-coral text-ozzy-coral"
                    : "bg-black border-ozzy-cyan/30 text-white hover:bg-ozzy-cyan/15"
                }`}
              >
                {ch}
              </button>
            ))}
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (inputVal.trim() !== "") submitAnswer(inputVal.trim());
            }}
            className="flex flex-wrap items-center gap-3"
          >
            <input
              aria-label="Numeric answer"
              type="number"
              step="any"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              disabled={submitted !== null}
              placeholder="Enter decimal (e.g., 0.20)"
              className="w-48 min-h-[44px] rounded-lg bg-black border border-ozzy-cyan/40 px-3 py-2 font-mono text-sm text-white tabular-nums"
            />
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
                    <span className="text-ozzy-green">Exact Reasoning!</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-ozzy-coral shrink-0" />
                    <span className="text-ozzy-coral">Answer: {current.correctAnswer}</span>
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
            <p className="text-xs sm:text-sm text-ozzy-dim leading-relaxed">{submitted.feedback}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ClassificationMetricsArenaPage() {
  return (
    <Suspense
      fallback={
        <div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">
          Loading Classification Metrics Arena...
        </div>
      }
    >
      <ClassificationMetricsArenaInner />
    </Suspense>
  );
}
