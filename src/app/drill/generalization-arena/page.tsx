"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import type { BiasVariancePresetId } from "@/lib/biasVariance";
import { labReturnPath, readDecimal } from "@/lib/classroom";
import { createRng, randomSeedTag } from "@/lib/prng";
import { useArenaProgress } from "@/lib/progressStore";

interface BaseQuestion {
  id: number;
  tag: string;
  prompt: string;
  tex: string;
  explanationTex: string;
  explanation: string;
  preset: BiasVariancePresetId;
}

interface NumericQuestion extends BaseQuestion {
  kind: "numeric";
  answerLabel: string;
  correctValue: number;
  correctDisplay: string;
  tolerance: number;
  diagnose: (guess: number) => string | null;
}

interface ChoiceQuestion extends BaseQuestion {
  kind: "choice";
  choices: { id: string; label: string; misconception?: string }[];
  correctChoiceId: string;
}

type GeneralizationQuestion = NumericQuestion | ChoiceQuestion;

function approx(a: number, b: number, tol = 0.02): boolean {
  return Math.abs(a - b) < tol;
}

function generateGeneralizationQuestions(seed: string): GeneralizationQuestion[] {
  const rng = createRng(`br5-drill-${seed}`);

  // Q1: Exact Test MSE = Bias^2 + Variance + sigma^2
  const bias = rng.pick([0.2, 0.3, 0.4, 0.5, 0.6]);
  const variance = rng.pick([0.1, 0.15, 0.2, 0.25, 0.35]);
  const sigma = rng.pick([0.2, 0.3, 0.4, 0.5]);
  const biasSq = Number((bias * bias).toFixed(4));
  const noiseVar = Number((sigma * sigma).toFixed(4));
  const q1Ans = Number((biasSq + variance + noiseVar).toFixed(4));
  const q1ForgotSigmaSq = Number((biasSq + variance).toFixed(4));
  const q1ForgotBiasSq = Number((bias + variance + noiseVar).toFixed(4));
  const q1UsedSigmaNotSq = Number((biasSq + variance + sigma).toFixed(4));
  const q1UsedNeitherSq = Number((bias + variance + sigma).toFixed(4));

  const q1: NumericQuestion = {
    id: 1,
    tag: "Exact Bias–Variance Sum",
    kind: "numeric",
    preset: "overfit-wiggly",
    prompt: `At a test point, a regressor has Bias = ${bias}, Variance = ${variance}, and irreducible noise standard deviation σ = ${sigma}. Compute the exact Expected Test MSE.`,
    tex: `\\operatorname{Bias} = ${bias}, \\quad \\operatorname{Var} = ${variance}, \\quad \\sigma = ${sigma}`,
    answerLabel: "Expected Test MSE =",
    correctValue: q1Ans,
    correctDisplay: String(q1Ans),
    tolerance: 0.006,
    explanationTex: `\\operatorname{MSE} = \\operatorname{Bias}^2 + \\operatorname{Var} + \\sigma^2 = ${bias}^2 + ${variance} + ${sigma}^2 = ${biasSq} + ${variance} + ${noiseVar} = ${q1Ans}`,
    explanation: `You must square both Bias and σ before summing: Bias² (${biasSq}) + Variance (${variance}) + σ² (${noiseVar}) = ${q1Ans}.`,
    diagnose: (guess) => {
      if (approx(guess, q1ForgotSigmaSq, 0.008)) {
        return `You added Bias² + Variance = ${q1ForgotSigmaSq} and forgot the irreducible noise variance σ² = ${noiseVar}!`;
      }
      if (approx(guess, q1ForgotBiasSq, 0.008)) {
        return `You forgot to square Bias! Bias is in units of y, whereas MSE is in squared units (Bias² = ${biasSq}).`;
      }
      if (approx(guess, q1UsedSigmaNotSq, 0.008)) {
        return `You added σ = ${sigma} instead of the noise variance σ² = ${noiseVar}.`;
      }
      if (approx(guess, q1UsedNeitherSq, 0.008)) {
        return `Both Bias and σ must be squared before adding to Variance: Bias² + Variance + σ².`;
      }
      return null;
    },
  };

  // Q2: Irreducible noise floor (infinite data + exact true model)
  const q2Sigma = rng.pick([0.3, 0.4, 0.5, 0.6, 0.7, 0.8]);
  const q2Ans = Number((q2Sigma * q2Sigma).toFixed(4));

  const q2: NumericQuestion = {
    id: 2,
    tag: "Irreducible Noise Floor",
    kind: "numeric",
    preset: "sweet-spot",
    prompt: `Data follow Y = f(X) + ε with independent noise ε ~ N(0, σ²) where σ = ${q2Sigma}. Even with an exact model class matching f and infinite training data (n → ∞), what is the minimum achievable Expected Test MSE?`,
    tex: `Y = f(X) + \\varepsilon, \\quad \\operatorname{SD}(\\varepsilon) = ${q2Sigma}, \\quad n \\to \\infty`,
    answerLabel: "Minimum Test MSE =",
    correctValue: q2Ans,
    correctDisplay: String(q2Ans),
    tolerance: 0.006,
    explanationTex: `\\lim_{n \\to \\infty} \\operatorname{MSE} = 0 + 0 + \\sigma^2 = ${q2Sigma}^2 = ${q2Ans}`,
    explanation: `With the exact model class and infinite data, both Bias² and Variance vanish to 0, leaving the irreducible noise variance floor σ² = ${q2Ans}.`,
    diagnose: (guess) => {
      if (Math.abs(guess) < 0.005) {
        return "Infinite data kills reducible Variance and an exact model kills Bias², but random noise ε cannot be predicted — the floor is σ², not 0.";
      }
      if (approx(guess, q2Sigma, 0.008)) {
        return `Careful: ${q2Sigma} is the standard deviation σ. MSE is measured in squared units, so the floor is σ² = ${q2Ans}.`;
      }
      return null;
    },
  };

  // Q3: Minimum polynomial degree to exactly interpolate n distinct points
  const nPts = rng.pick([6, 7, 8, 9, 10, 12, 15]);
  const q3Ans = nPts - 1;

  const q3: NumericQuestion = {
    id: 3,
    tag: "Exact Interpolation Degree",
    kind: "numeric",
    preset: "overfit-wiggly",
    prompt: `You are given n = ${nPts} points with pairwise distinct x-coordinates. What is the minimum polynomial degree d guaranteed to interpolate all ${nPts} points with zero training MSE?`,
    tex: `p(x) = c_0 + c_1 x + \\dots + c_d x^d, \\quad n = ${nPts} \\text{ distinct nodes}`,
    answerLabel: "Minimum degree d =",
    correctValue: q3Ans,
    correctDisplay: String(q3Ans),
    tolerance: 1e-6,
    explanationTex: `d + 1 = n \\implies d = ${nPts} - 1 = ${q3Ans}`,
    explanation: `A degree-d polynomial has d + 1 coefficients (including the constant intercept c₀). Solving the nonsingular n × n Vandermonde system gives a unique degree ${q3Ans} interpolant with zero training error.`,
    diagnose: (guess) => {
      if (approx(guess, nPts, 0.01)) {
        return `Don't forget the intercept term c₀! A degree-d polynomial has d + 1 parameters, so d = n − 1 = ${q3Ans}, not n.`;
      }
      if (approx(guess, nPts + 1, 0.01)) {
        return `A degree-${nPts + 1} polynomial has ${nPts + 2} parameters — more than needed. Exact interpolation needs d = n − 1 = ${q3Ans}.`;
      }
      if (approx(guess, nPts - 2, 0.01)) {
        return `A degree-${nPts - 2} polynomial only has ${nPts - 1} parameters, leaving one constraint unsatisfied for generic points.`;
      }
      return null;
    },
  };

  // Q4: Ridge regularization effect on Bias vs Variance
  const q4Choices = rng.shuffle([
    {
      id: "up-bias-down-var",
      label: "Bias² increases slightly while Variance drops — often lowering total Test MSE in high-variance fits.",
    },
    {
      id: "down-both",
      label: "Both Bias² and Variance decrease monotonically as λ grows toward ∞.",
      misconception:
        "Shrinking weights toward 0 pulls predictions away from the true signal, increasing Bias² (reaching maximum bias when all weights shrink to 0 as λ → ∞).",
    },
    {
      id: "down-bias-up-var",
      label: "Bias² decreases while Variance rises because the penalty amplifies slope magnitudes.",
      misconception:
        "Ridge adds λ‖c‖²₂, which damps extreme coefficients and suppresses sensitivity to training noise — reducing Variance while adding shrinkage Bias².",
    },
    {
      id: "up-both",
      label: "Both Bias² and Variance always increase, so Ridge can never beat OLS on test error.",
      misconception:
        "Although Ridge always has higher training MSE than OLS, its Variance drop frequently outweighs the Bias² increase, cutting out-of-sample Test MSE.",
    },
  ]);

  const q4: ChoiceQuestion = {
    id: 4,
    tag: "Ridge Effect on Bias vs. Variance",
    kind: "choice",
    preset: "overfit-wiggly",
    prompt:
      "When fitting a wiggly high-degree polynomial on a small noisy sample, what happens to Bias² and Variance as Ridge penalty λ increases modestly from 0?",
    tex: `\\min_{c} \\; \\|Vc - y\\|_2^2 + \\lambda\\,\\|c\\|_2^2 \\quad (\\lambda > 0)`,
    choices: q4Choices,
    correctChoiceId: "up-bias-down-var",
    explanationTex: `\\text{Small }\\lambda \\uparrow \\implies \\operatorname{Bias}^2 \\uparrow,\\; \\operatorname{Var} \\downarrow\\downarrow \\implies \\text{Test MSE } \\downarrow`,
    explanation:
      "Adding λI shrinks large oscillatory coefficients across QR directions. This introduces modest shrinkage Bias² while sharply cutting Variance, often pulling Test MSE dramatically closer to the σ² floor.",
  };

  // Q5: Diagnosing CV data leakage
  const leakP = rng.pick([50, 60, 100, 200]);
  const leakK = rng.pick([5, 8, 10]);
  const q5Choices = rng.shuffle([
    {
      id: "screen-inside",
      label: `Data leakage: screening on full (X, Y) lets test labels pick lucky noise columns. Move feature screening (and scaling/PCA) strictly inside each training fold.`,
    },
    {
      id: "more-folds",
      label: "Increase from 5-fold to 10-fold CV while keeping the pre-split screening step unchanged.",
      misconception:
        "More folds do NOT stop leakage: the held-out fold's Y values already influenced which noise features were chosen before splitting began.",
    },
    {
      id: "trust-r2",
      label: "A positive CV R² proves genuine predictive signal exists because OLS was fitted inside each fold.",
      misconception:
        "Even pure independent noise (Y ⊥ X) produces large fake positive R² when top-K screening peeks at the whole dataset before CV splitting.",
    },
    {
      id: "only-target-enc",
      label: "Only target encoding leaks across folds; correlation screening and global z-score scaling are always safe before splitting.",
      misconception:
        "Any preprocessing step that peeks at held-out rows — especially Y-dependent correlation screening, scaling, imputation, or PCA — leaks test information into CV.",
    },
  ]);

  const q5: ChoiceQuestion = {
    id: 5,
    tag: "K-Fold CV Data Leakage",
    kind: "choice",
    preset: "cv-leakage-trap",
    prompt: `A student has p = ${leakP} pure random noise features unrelated to Y (Y ⊥ X). They keep the top K = ${leakK} features with largest |corr(Xⱼ, Y)| on the full dataset, THEN run 5-fold CV with OLS and celebrate R² = +0.45. What went wrong, and what is the exact fix?`,
    tex: `\\text{LEAKY: } \\text{Screen}(X, Y) \\to \\text{Split}_K \\to \\text{QR OLS}`,
    choices: q5Choices,
    correctChoiceId: "screen-inside",
    explanationTex: `\\text{CLEAN: } \\text{Split}_K \\to \\Big[\\text{Screen}(X_{\\text{train}}, Y_{\\text{train}}) \\to \\text{QR OLS}\\Big] \\to \\text{Eval}(X_{\\text{test}}, Y_{\\text{test}})`,
    explanation:
      "By inspecting Y on the entire dataset before splitting, multiple testing cherry-picks noise features correlated by chance with the test fold too. Re-running feature selection strictly inside each training fold restores honest out-of-sample R² ≤ 0.",
  };

  return [q1, q2, q3, q4, q5];
}

function GeneralizationArenaInner() {
  const searchParams = useSearchParams();
  const [seed, setSeed] = useState(searchParams.get("seed") || "gen1");
  const [idx, setIdx] = useState(0);
  const [inputVal, setInputVal] = useState("");
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<null | {
    correct: boolean;
    feedback: string | null;
  }>(null);
  const [score, setScore] = useState(0);
  const [stageMode, setStageMode] = useState(searchParams.get("stage") === "1");
  const embed = searchParams.get("embed") === "1";
  const fromQuery = searchParams.get("from") ?? undefined;

  const { recordDrillAttempt, progress } = useArenaProgress();
  const questions = useMemo(() => generateGeneralizationQuestions(seed), [seed]);
  const current = questions[idx];

  const handleSubmitNumeric = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitted || current.kind !== "numeric" || inputVal.trim() === "") return;
    const numericGuess = readDecimal(inputVal);
    if (numericGuess === null) {
      setSubmitted({
        correct: false,
        feedback: "Enter a valid finite decimal or integer (e.g. 0.45 or 7).",
      });
      recordDrillAttempt("generalization-arena", false);
      return;
    }
    const isCorrect = Math.abs(numericGuess - current.correctValue) <= current.tolerance;
    const diag = !isCorrect ? current.diagnose(numericGuess) : null;
    setSubmitted({ correct: isCorrect, feedback: diag });
    if (isCorrect) setScore((s) => s + 1);
    recordDrillAttempt("generalization-arena", isCorrect);
  };

  const handleSubmitChoice = (choiceId: string) => {
    if (submitted || current.kind !== "choice") return;
    setSelectedChoice(choiceId);
    const isCorrect = choiceId === current.correctChoiceId;
    const picked = current.choices.find((c) => c.id === choiceId);
    setSubmitted({
      correct: isCorrect,
      feedback: isCorrect ? null : picked?.misconception ?? null,
    });
    if (isCorrect) setScore((s) => s + 1);
    recordDrillAttempt("generalization-arena", isCorrect);
  };

  const newVariant = () => {
    setSeed(randomSeedTag());
    setIdx(0);
    setInputVal("");
    setSelectedChoice(null);
    setSubmitted(null);
    setScore(0);
  };

  const nextQ = () => {
    if (idx < questions.length - 1) {
      setIdx((i) => i + 1);
      setInputVal("");
      setSelectedChoice(null);
      setSubmitted(null);
    } else {
      newVariant();
    }
  };

  const rec = progress.drills["generalization-arena"];
  const labBackHref = labReturnPath(
    "/lab/bias-variance-cv",
    fromQuery ?? `preset=${current.preset}`,
    stageMode,
    embed
  );
  const questionLabHref = labReturnPath(
    "/lab/bias-variance-cv",
    `preset=${current.preset}`,
    stageMode,
    embed
  );

  return (
    <div
      data-stage={stageMode ? "true" : "false"}
      className="space-y-5 max-w-4xl mx-auto min-w-0 overflow-x-clip"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono text-ozzy-coral mb-1">
            <Link
              href={labBackHref}
              className="text-ozzy-cyan hover:underline inline-flex items-center gap-1 min-h-[28px]"
            >
              <ArrowLeft className="w-3 h-3" aria-hidden="true" /> Back to BR-5 Bias–Variance &amp; CV Lab
            </Link>
            <span className="text-ozzy-dim/50" aria-hidden="true">|</span>
            <span>SEED: {seed}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
            Generalization &amp; CV Leakage Arena
          </h1>
        </div>
        <div className="shrink-0">
          <ShareEmbedBar
            statePath={`/drill/generalization-arena?seed=${encodeURIComponent(seed)}${stageMode ? "&stage=1" : ""}`}
            stageMode={stageMode}
            onToggleStageMode={() => setStageMode((v) => !v)}
            onReset={newVariant}
          />
        </div>
      </div>

      {/* Progress bar */}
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
            className="min-h-[44px] inline-flex items-center gap-1 rounded-md border border-ozzy-cyan/35 bg-ozzy-cyan/10 px-3 py-1.5 text-ozzy-cyan hover:bg-ozzy-cyan hover:text-black transition-colors motion-reduce:transition-none"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" /> New Variant
          </button>
        </div>
      </div>

      {/* Question Card */}
      <div className="ozzy-panel rounded-2xl p-4 sm:p-6 space-y-5 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-lg border border-ozzy-cyan/35 bg-ozzy-cyan/10 px-2.5 py-1 text-[11px] font-mono font-semibold text-ozzy-cyan">
            {current.tag}
          </span>
          <Link
            href={questionLabHref}
            className="text-xs font-mono text-ozzy-green hover:underline"
          >
            Inspect preset in lab →
          </Link>
        </div>

        <p
          className={`text-white font-medium leading-relaxed ${
            stageMode ? "text-lg" : "text-sm sm:text-base"
          }`}
        >
          {current.prompt}
        </p>

        <div className="rounded-xl bg-black/80 border border-white/10 p-3 sm:p-4 overflow-x-auto">
          <MathTex tex={current.tex} display />
        </div>

        {current.kind === "numeric" ? (
          <form onSubmit={handleSubmitNumeric} className="flex flex-wrap items-center gap-3">
            <label className="font-mono text-sm text-ozzy-cyan" htmlFor="gen-answer">
              {current.answerLabel}
            </label>
            <input
              id="gen-answer"
              type="text"
              inputMode="decimal"
              aria-label={current.answerLabel}
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              disabled={submitted !== null}
              placeholder="Enter value..."
              className="min-h-[44px] w-44 rounded-lg bg-black border border-ozzy-cyan/40 px-3 py-2 font-mono text-sm text-white tabular-nums"
            />
            {submitted === null ? (
              <button
                type="submit"
                className="min-h-[44px] rounded-lg bg-ozzy-green px-4 py-2 text-xs sm:text-sm font-semibold text-black hover:bg-white transition-colors motion-reduce:transition-none"
              >
                Check Answer
              </button>
            ) : (
              <button
                type="button"
                onClick={nextQ}
                className="min-h-[44px] rounded-lg bg-ozzy-cyan px-4 py-2 text-xs sm:text-sm font-semibold text-black hover:bg-white transition-colors motion-reduce:transition-none"
              >
                {idx < questions.length - 1 ? "Next Question →" : "Fresh 5-Set →"}
              </button>
            )}
          </form>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-2.5" role="group" aria-label="Answer choices">
              {current.choices.map((ch) => {
                const picked = selectedChoice === ch.id;
                const isCorrectOpt = ch.id === current.correctChoiceId;
                let cls =
                  "border-white/15 bg-black/70 text-ozzy-dim hover:text-white hover:border-ozzy-cyan/50";
                if (submitted !== null) {
                  if (isCorrectOpt) {
                    cls = "border-ozzy-green bg-ozzy-green/15 text-white";
                  } else if (picked) {
                    cls = "border-ozzy-coral bg-ozzy-coral/15 text-white";
                  } else {
                    cls = "border-white/10 bg-black/40 text-ozzy-dim/60";
                  }
                }
                return (
                  <button
                    key={ch.id}
                    type="button"
                    disabled={submitted !== null}
                    onClick={() => handleSubmitChoice(ch.id)}
                    className={`min-h-[44px] w-full text-left rounded-xl border px-4 py-3 text-xs sm:text-sm transition-colors motion-reduce:transition-none ${cls}`}
                  >
                    {ch.label}
                  </button>
                );
              })}
            </div>
            {submitted !== null && (
              <button
                type="button"
                onClick={nextQ}
                className="min-h-[44px] rounded-lg bg-ozzy-cyan px-4 py-2 text-xs sm:text-sm font-semibold text-black hover:bg-white transition-colors motion-reduce:transition-none"
              >
                {idx < questions.length - 1 ? "Next Question →" : "Fresh 5-Set →"}
              </button>
            )}
          </div>
        )}

        {submitted && (
          <div
            role="status"
            aria-live="polite"
            className={`rounded-xl p-4 space-y-2 ${
              submitted.correct ? "ozzy-panel-green" : "ozzy-panel-coral"
            }`}
          >
            <div className="flex items-center gap-2 font-display font-semibold text-sm">
              {submitted.correct ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-ozzy-green shrink-0" aria-hidden="true" />
                  <span className="text-ozzy-green">Exact Insight!</span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 text-ozzy-coral shrink-0" aria-hidden="true" />
                  <span className="text-ozzy-coral">
                    {current.kind === "numeric"
                      ? `Exact answer is ${current.correctDisplay}.`
                      : "Not quite — diagnose the generalization trap below."}
                  </span>
                </>
              )}
            </div>
            {submitted.feedback && (
              <p className="text-xs sm:text-sm text-white/95 font-medium">
                {submitted.feedback}
              </p>
            )}
            <div className="overflow-x-auto">
              <MathTex tex={current.explanationTex} display />
            </div>
            <p className="text-xs sm:text-sm text-ozzy-dim">{current.explanation}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function GeneralizationArenaPage() {
  return (
    <Suspense
      fallback={
        <div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">
          Loading Generalization &amp; CV Leakage Arena...
        </div>
      }
    >
      <GeneralizationArenaInner />
    </Suspense>
  );
}
