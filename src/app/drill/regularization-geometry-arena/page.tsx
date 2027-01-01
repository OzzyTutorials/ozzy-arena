"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { labReturnPath, readDecimal } from "@/lib/classroom";
import { canonical, exact } from "@/lib/linear";
import { createRng, randomSeedTag } from "@/lib/prng";
import { useArenaProgress } from "@/lib/progressStore";
import {
  lassoZeroThreshold,
  softThreshold,
  solveRidge2D,
} from "@/lib/regularization";

interface BaseQuestion {
  id: number;
  tag: string;
  prompt: string;
  tex: string;
  explanationTex: string;
  explanation: string;
  preset: "diamond-corner" | "collinear-split" | "orthonormal-soft";
}

interface NumericQuestion extends BaseQuestion {
  kind: "numeric";
  answerLabel: string;
  correctValue: number;
  correctDisplay: string;
  diagnose: (guess: number) => string | null;
}

interface ChoiceQuestion extends BaseQuestion {
  kind: "choice";
  choices: { id: string; label: string; misconception?: string }[];
  correctChoiceId: string;
}

type RegQuestion = NumericQuestion | ChoiceQuestion;

function approx(a: number, b: number, tol = 0.03): boolean {
  return Math.abs(a - b) < tol;
}

function generateRegularizationQuestions(seed: string): RegQuestion[] {
  const rng = createRng(`br4-${seed}`);

  // Q1: Exact orthonormal soft-thresholding S_lambda(z)
  const q1BelowZero = rng.next() < 0.45;
  const q1Lam = rng.pick([1.5, 2, 2.5, 3]);
  const q1Sign = rng.pick([1, -1] as const);
  const q1Mag = q1BelowZero
    ? Number((q1Lam - rng.pick([0.5, 0.8, 1.0])).toFixed(1))
    : Number((q1Lam + rng.pick([1.0, 1.5, 2.0, 2.5])).toFixed(1));
  const q1Z = q1Sign * q1Mag;
  const q1Ans = softThreshold(q1Z, q1Lam);
  const q1RidgeTrap = q1Z / (1 + q1Lam);
  const q1NoClipTrap = q1Sign * (q1Mag - q1Lam);

  const q1: NumericQuestion = {
    id: 1,
    tag: "Orthonormal Soft-Threshold",
    kind: "numeric",
    preset: "orthonormal-soft",
    prompt: `With orthonormal design (Q = I), the unpenalized estimate is z = ${q1Z} and the Lasso penalty is λ = ${q1Lam}. What is the exact Lasso weight β̂_Lasso?`,
    tex: `\\min_{\\beta} \\; \\tfrac{1}{2}(\\beta - (${q1Z}))^2 + ${q1Lam}\\,|\\beta|`,
    answerLabel: "β̂_Lasso =",
    correctValue: q1Ans,
    correctDisplay: String(q1Ans),
    explanationTex: `S_{${q1Lam}}(${q1Z}) = \\operatorname{sign}(${q1Z})\\max(|${q1Z}| - ${q1Lam},\\,0) = ${q1Ans}`,
    explanation: q1BelowZero
      ? `Because |z| = ${q1Mag} ≤ λ = ${q1Lam}, the L₁ subgradient covers 0 and soft-thresholding snaps β̂ to exact 0 (never flipping sign).`
      : `Because |z| = ${q1Mag} > λ = ${q1Lam}, Lasso subtracts λ from the magnitude toward zero, yielding exact ${q1Ans}.`,
    diagnose: (guess) => {
      if (approx(guess, q1RidgeTrap, 0.05)) {
        return "You applied Ridge scaling z / (1 + λ) instead of Lasso soft-thresholding sign(z)·max(|z| − λ, 0).";
      }
      if (q1BelowZero && approx(guess, q1NoClipTrap, 0.05)) {
        return "Soft-thresholding stops at exact 0 when |z| ≤ λ — subtracting past zero flips the sign and increases loss.";
      }
      if (approx(guess, q1Z, 0.05)) {
        return "You left β̂ at the unpenalized OLS value z; Lasso must shrink toward 0 by λ.";
      }
      if (q1Sign < 0 && approx(guess, -q1Ans, 0.05) && q1Ans !== 0) {
        return "Check the sign: soft-thresholding shrinks toward 0 while preserving sign(z).";
      }
      return null;
    },
  };

  // Q2: Exact orthonormal Ridge shrinkage z / (1 + lambda)
  const q2Pairs: [number, number][] = [
    [6, 1], // 3
    [6, 2], // 2
    [8, 3], // 2
    [9, 2], // 3
    [10, 4], // 2
    [5, 1], // 2.5
    [3, 1], // 1.5
    [4, 3], // 1
  ];
  const [q2Mag, q2Lam] = rng.pick(q2Pairs);
  const q2Z = rng.pick([1, -1] as const) * q2Mag;
  const q2Ans = solveRidge2D([q2Z, 0], 1, 0, 1, q2Lam)[0];
  const q2LassoTrap = softThreshold(q2Z, q2Lam);
  const q2DivLamTrap = q2Z / q2Lam;

  const q2: NumericQuestion = {
    id: 2,
    tag: "Orthonormal Ridge Shrinkage",
    kind: "numeric",
    preset: "orthonormal-soft",
    prompt: `With orthonormal design (Q = I), z = ${q2Z} and Ridge penalty λ = ${q2Lam}. Compute the exact Ridge coefficient β̂_Ridge (decimal or fraction).`,
    tex: `\\min_{\\beta} \\; \\tfrac{1}{2}(\\beta - (${q2Z}))^2 + \\tfrac{${q2Lam}}{2}\\beta^2`,
    answerLabel: "β̂_Ridge =",
    correctValue: q2Ans,
    correctDisplay: String(q2Ans),
    explanationTex: `\\hat{\\beta}^{\\text{Ridge}} = \\frac{z}{1 + \\lambda} = \\frac{${q2Z}}{1 + ${q2Lam}} = ${q2Ans}`,
    explanation: `Setting the derivative (β − z) + λβ = 0 gives (1 + λ)β = z, so Ridge scales every orthonormal coordinate proportionally by 1/(1 + λ) without hitting exact 0.`,
    diagnose: (guess) => {
      if (approx(guess, q2LassoTrap, 0.05) && !approx(q2LassoTrap, q2Ans, 0.05)) {
        return "You subtracted λ (Lasso soft-thresholding) instead of dividing smoothly by 1 + λ (Ridge shrinkage).";
      }
      if (approx(guess, q2DivLamTrap, 0.05)) {
        return "Don't forget the +1 from the quadratic curvature I: solving (1 + λ)β = z divides by (1 + λ), not λ.";
      }
      return null;
    },
  };

  // Q3: All-zero Lasso threshold lambda_max = max(|g_1(0)|, |g_2(0)|)
  const q3Configs = [
    { ols: [2, 1] as [number, number], q11: 2, q12: 1, q22: 1 }, // c = [5, 3] => 5
    { ols: [3, -1] as [number, number], q11: 2, q12: 0, q22: 4 }, // c = [6, -4] => 6
    { ols: [1, 2] as [number, number], q11: 3, q12: 1, q22: 2 }, // c = [5, 5] wait pick asymmetric
    { ols: [2, -2] as [number, number], q11: 3, q12: 1, q22: 2 }, // c = [4, -2] => 4
    { ols: [1, 3] as [number, number], q11: 2, q12: 1, q22: 2 }, // c = [5, 7] => 7
  ];
  const cfg = rng.pick(q3Configs.filter((c) => !(c.ols[0] === 1 && c.ols[1] === 2)));
  const c1 = cfg.q11 * cfg.ols[0] + cfg.q12 * cfg.ols[1];
  const c2 = cfg.q12 * cfg.ols[0] + cfg.q22 * cfg.ols[1];
  const q3Ans = lassoZeroThreshold(cfg.ols, cfg.q11, cfg.q12, cfg.q22);
  const q3MinTrap = Math.min(Math.abs(c1), Math.abs(c2));
  const q3L2Trap = Math.hypot(c1, c2);
  const q3L1Trap = Math.abs(c1) + Math.abs(c2);
  const q3NoQTrap = Math.max(Math.abs(cfg.ols[0]), Math.abs(cfg.ols[1]));

  const q3: NumericQuestion = {
    id: 3,
    tag: "All-Zero Threshold λ_max",
    kind: "numeric",
    preset: "diamond-corner",
    prompt: `Find the smallest Lasso penalty λ_max that forces BOTH coordinates to exact zero: β̂_Lasso = (0, 0). Remember g(0) = −Q β_OLS.`,
    tex: `Q = \\begin{bmatrix}${cfg.q11} & ${cfg.q12}\\\\ ${cfg.q12} & ${cfg.q22}\\end{bmatrix}, \\quad \\hat{\\boldsymbol{\\beta}}_{\\text{OLS}} = \\begin{bmatrix}${cfg.ols[0]}\\\\ ${cfg.ols[1]}\\end{bmatrix}`,
    answerLabel: "λ_max =",
    correctValue: q3Ans,
    correctDisplay: String(q3Ans),
    explanationTex: `Q\\hat{\\boldsymbol{\\beta}}_{\\text{OLS}} = \\begin{bmatrix}${c1}\\\\ ${c2}\\end{bmatrix} \\implies \\lambda_{\\max} = \\max(|${c1}|,\\,|${c2}|) = ${q3Ans}`,
    explanation: `KKT optimality at β = (0, 0) requires |g_i(0)| ≤ λ for every coordinate i, so λ_max = ‖Q β_OLS‖_∞ = max(|${c1}|, |${c2}|) = ${q3Ans}.`,
    diagnose: (guess) => {
      if (approx(guess, q3MinTrap, 0.05)) {
        return "Taking min(|g₁(0)|, |g₂(0)|) only silences one coordinate; the stronger gradient pulls the other away from 0 until λ ≥ max.";
      }
      if (approx(guess, q3L2Trap, 0.1)) {
        return "You computed the Euclidean L₂ norm ‖g(0)‖₂. The L₁ subdifferential box [−λ, λ]² requires the L_∞ (maximum entry) norm.";
      }
      if (approx(guess, q3L1Trap, 0.05)) {
        return "Use the maximum coordinate magnitude ‖g(0)‖_∞ = max(|c₁|, |c₂|), not the sum |c₁| + |c₂|.";
      }
      if (approx(guess, q3NoQTrap, 0.05)) {
        return "Multiply β_OLS by Q first! The zero-penalty gradient is g(0) = −Q β_OLS, not −β_OLS.";
      }
      return null;
    },
  };

  // Q4: Geometry concept — L1 diamond corner vs L2 smooth circle
  const q4Choices = rng.shuffle([
    {
      id: "corners",
      label: "The L₁ diamond has sharp vertices lying directly on the coordinate axes, where expanding RSS ellipses typically make first contact.",
    },
    {
      id: "smooth-l2",
      label: "The L₂ circle has corners at β₁ = β₂, which pushes Ridge weights to exact zero before Lasso.",
      misconception:
        "A circle is smooth everywhere with zero corners — Ridge rotates/shrinks smoothly and leaves both coordinates nonzero for finite λ > 0.",
    },
    {
      id: "larger-pen",
      label: "Lasso always penalizes large weights more harshly than Ridge, forcing β₁² + β₂² to vanish immediately.",
      misconception:
        "For |β| > 1, Ridge's quadratic penalty β² grows faster than Lasso's |β|; Lasso produces sparsity because of its sharp nondifferentiable kink at 0, not penalty size at large β.",
    },
    {
      id: "same-shape",
      label: "Both L₁ and L₂ balls produce exact sparsity at the same λ whenever Q is positive definite.",
      misconception:
        "Only the L₁ diamond has axis-aligned vertices (nondifferentiable kink at β_i = 0). Ridge's strictly smooth disk lacks kinks and cannot lock a generic coordinate to exact 0.",
    },
  ]);

  const q4: ChoiceQuestion = {
    id: 4,
    tag: "Diamond Vertex vs. Smooth Disk",
    kind: "choice",
    preset: "diamond-corner",
    prompt:
      "Geometrically, why does Lasso (L₁) lock individual regression weights to exact zero while Ridge (L₂) almost always keeps both nonzero?",
    tex: `\\|\\boldsymbol{\\beta}\\|_1 \\le t \\;\\text{(diamond)} \\quad\\text{vs.}\\quad \\|\\boldsymbol{\\beta}\\|_2 \\le r \\;\\text{(disk)}`,
    choices: q4Choices,
    correctChoiceId: "corners",
    explanationTex: `\\partial |\\beta_i|\\big|_{\\beta_i=0} = [-1,\\,1] \\quad\\text{vs.}\\quad \\nabla\\!\\left(\\tfrac{1}{2}\\|\\boldsymbol{\\beta}\\|_2^2\\right)\\Big|_{\\beta_i=0} = 0`,
    explanation:
      "At β_i = 0, the L₁ ball exhibits sharp axis-aligned vertices (subgradient interval [−1, 1]), allowing tilted RSS ellipses to lock strictly onto a vertex. The L₂ disk is smoothly differentiable everywhere, so generic tangency occurs in the interior.",
  };

  // Q5: Perfectly collinear equal-weight Ridge split
  const q5Cases: { sum: number; lam: number; o1: number; o2: number }[] = [
    { sum: 6, lam: 1, o1: 5, o2: 1 }, // 6 / 3 = 2
    { sum: 8, lam: 2, o1: 7, o2: 1 }, // 8 / 4 = 2
    { sum: 9, lam: 1, o1: 8, o2: 1 }, // 9 / 3 = 3
    { sum: 10, lam: 3, o1: 8, o2: 2 }, // 10 / 5 = 2
    { sum: 6, lam: 2, o1: 6, o2: 0 }, // 6 / 4 = 1.5
    { sum: 12, lam: 2, o1: 10, o2: 2 }, // 12 / 4 = 3
  ];
  const qc = rng.pick(q5Cases);
  const q5Ans = solveRidge2D([qc.o1, qc.o2], 1, 1, 1, qc.lam)[0];
  const q5NoTwoTrap = qc.sum / (1 + qc.lam);

  const q5: NumericQuestion = {
    id: 5,
    tag: "Collinear Ridge Equal-Share",
    kind: "numeric",
    preset: "collinear-split",
    prompt: `Two identical collinear features produce singular Q = [[1,1],[1,1]] with unpenalized estimate β_OLS = (${qc.o1}, ${qc.o2}) and Ridge penalty λ = ${qc.lam} > 0. What equal weight β̂₁ = β̂₂ does Ridge assign to each feature?`,
    tex: `(Q + ${qc.lam} I)\\hat{\\boldsymbol{\\beta}} = Q\\hat{\\boldsymbol{\\beta}}_{\\text{OLS}} = \\begin{bmatrix}${qc.sum}\\\\ ${qc.sum}\\end{bmatrix}`,
    answerLabel: "β̂₁ = β̂₂ =",
    correctValue: q5Ans,
    correctDisplay: String(q5Ans),
    explanationTex: `\\hat{\\beta}_1 = \\hat{\\beta}_2 = \\frac{\\hat{\\beta}_{\\text{OLS},1} + \\hat{\\beta}_{\\text{OLS},2}}{2 + \\lambda} = \\frac{${qc.sum}}{2 + ${qc.lam}} = ${q5Ans}`,
    explanation: `Even though Q is singular (det Q = 0), adding λI makes Q + λI strictly invertible. By symmetry, Ridge splits the total signal equally across both collinear features: ${q5Ans} each.`,
    diagnose: (guess) => {
      if (approx(guess, qc.sum / 2, 0.05)) {
        return "That's the minimum-norm λ → 0⁺ limit (β₁+β₂)/2. Don't forget the +λ shrinkage term in the denominator (2 + λ)!";
      }
      if (approx(guess, q5NoTwoTrap, 0.05)) {
        return "Because both features add together along (1,1), the eigenvalue of Q is 2, not 1 — divide by (2 + λ).";
      }
      if (approx(guess, qc.o1, 0.05) || approx(guess, qc.o2, 0.05)) {
        return "Ridge refuses to put all weight on one duplicate feature; its L₂ norm is minimized by splitting equally (β₁ = β₂).";
      }
      return null;
    },
  };

  return [q1, q2, q3, q4, q5];
}

function parseGuess(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  const direct = readDecimal(trimmed);
  if (direct !== null) return direct;
  try {
    const q = exact.rational(canonical(trimmed));
    return Number(q.n) / Number(q.d);
  } catch {
    return Number.NaN;
  }
}

function RegularizationGeometryArenaInner() {
  const searchParams = useSearchParams();
  const [seed, setSeed] = useState(searchParams.get("seed") || "reg1");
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
  const questions = useMemo(() => generateRegularizationQuestions(seed), [seed]);
  const current = questions[idx];

  const handleSubmitNumeric = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitted || current.kind !== "numeric" || inputVal.trim() === "") return;
    const numericGuess = parseGuess(inputVal);
    const isCorrect =
      Number.isFinite(numericGuess) &&
      Math.abs(numericGuess - current.correctValue) < 0.02;
    const diag =
      !isCorrect && Number.isFinite(numericGuess)
        ? current.diagnose(numericGuess)
        : !Number.isFinite(numericGuess)
        ? "Enter a valid decimal or fraction (e.g. -1.5 or 3/2)."
        : null;
    setSubmitted({ correct: isCorrect, feedback: diag });
    if (isCorrect) setScore((s) => s + 1);
    recordDrillAttempt("regularization-geometry-arena", isCorrect);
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
    recordDrillAttempt("regularization-geometry-arena", isCorrect);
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

  const rec = progress.drills["regularization-geometry-arena"];
  const labBackHref = labReturnPath(
    "/lab/ridge-lasso-geometry",
    fromQuery ?? `preset=${current.preset}`,
    stageMode,
    embed
  );
  const questionLabHref = labReturnPath(
    "/lab/ridge-lasso-geometry",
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
              <ArrowLeft className="w-3 h-3" aria-hidden="true" /> Back to BR-4 Ridge vs. Lasso Lab
            </Link>
            <span className="text-ozzy-dim/50" aria-hidden="true">|</span>
            <span>SEED: {seed}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
            Regularization Geometry Arena
          </h1>
        </div>
        <div className="shrink-0">
          <ShareEmbedBar
            statePath={`/drill/regularization-geometry-arena?seed=${encodeURIComponent(seed)}${stageMode ? "&stage=1" : ""}`}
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

        <p className={`text-white font-medium leading-relaxed ${stageMode ? "text-lg" : "text-sm sm:text-base"}`}>
          {current.prompt}
        </p>

        <div className="rounded-xl bg-black/80 border border-white/10 p-3 sm:p-4 overflow-x-auto">
          <MathTex tex={current.tex} display />
        </div>

        {current.kind === "numeric" ? (
          <form onSubmit={handleSubmitNumeric} className="flex flex-wrap items-center gap-3">
            <label className="font-mono text-sm text-ozzy-cyan" htmlFor="reg-answer">
              {current.answerLabel}
            </label>
            <input
              id="reg-answer"
              type="text"
              inputMode="text"
              aria-label={current.answerLabel}
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              disabled={submitted !== null}
              placeholder="Decimal or fraction..."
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
            className={`rounded-xl p-4 space-y-2 ${submitted.correct ? "ozzy-panel-green" : "ozzy-panel-coral"}`}
          >
            <div className="flex items-center gap-2 font-display font-semibold text-sm">
              {submitted.correct ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-ozzy-green shrink-0" aria-hidden="true" />
                  <span className="text-ozzy-green">Exact Geometry!</span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 text-ozzy-coral shrink-0" aria-hidden="true" />
                  <span className="text-ozzy-coral">
                    {current.kind === "numeric"
                      ? `Exact answer is ${current.correctDisplay}.`
                      : "Not quite — inspect the constraint ball geometry."}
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

export default function RegularizationGeometryArenaPage() {
  return (
    <Suspense
      fallback={
        <div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">
          Loading Regularization Geometry Arena...
        </div>
      }
    >
      <RegularizationGeometryArenaInner />
    </Suspense>
  );
}
