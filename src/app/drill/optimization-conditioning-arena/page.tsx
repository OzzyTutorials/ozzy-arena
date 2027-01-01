"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { labReturnPath, readDecimal } from "@/lib/classroom";
import {
  conditionNumber,
  formatMetric,
  maxStableLr,
  optimalConstantLr,
  optimalContractionFactor,
} from "@/lib/gradientDescent";
import { createRng, randomSeedTag } from "@/lib/prng";
import { useArenaProgress } from "@/lib/progressStore";

type QuestionKind = "numeric" | "choice";

interface NumericQuestion {
  id: number;
  kind: "numeric";
  concept: string;
  prompt: string;
  tex: string;
  answerLabel: string;
  placeholder: string;
  correctValue: number;
  correctDisplay: string;
  tolerance: number;
  explanationTex: string;
  baseExplanation: string;
  diagnose: (guess: number) => string | null;
  presetHint: string;
}

interface ChoiceOption {
  id: string;
  label: string;
  reason: string;
}

interface ChoiceQuestion {
  id: number;
  kind: "choice";
  concept: string;
  prompt: string;
  tex: string;
  options: ChoiceOption[];
  correctId: string;
  explanationTex: string;
  baseExplanation: string;
  presetHint: string;
}

type ConditioningQuestion = NumericQuestion | ChoiceQuestion;

function parseNumericOrFraction(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.includes("/")) {
    const parts = trimmed.split("/");
    if (parts.length !== 2) return null;
    const num = readDecimal(parts[0]);
    const den = readDecimal(parts[1]);
    if (num === null || den === null || den === 0) return null;
    const val = num / den;
    return Number.isFinite(val) ? val : null;
  }
  return readDecimal(trimmed);
}

function generateQuestions(seed: string): ConditioningQuestion[] {
  const rng = createRng(`br3-${seed}`);

  // Q1: Condition number κ = λ_max / λ_min (sometimes listed in reversed order!)
  const kappaPairs: [number, number][] = [
    [20, 2],
    [24, 3],
    [30, 2],
    [18, 3],
    [40, 4],
    [25, 5],
    [36, 4],
    [12, 2],
    [28, 4],
  ];
  const [kMax, kMin] = rng.pick(kappaPairs);
  const swapOrder = rng.next() < 0.5;
  const shownA = swapOrder ? kMin : kMax;
  const shownB = swapOrder ? kMax : kMin;
  const exactKappa = conditionNumber(kMax, kMin);

  const q1: NumericQuestion = {
    id: 1,
    kind: "numeric",
    concept: "Condition Number κ",
    prompt: `A symmetric positive-definite Hessian H has eigenvalues ${shownA} and ${shownB}. Compute its spectral condition number κ.`,
    tex: `\\lambda_A = ${shownA},\\quad \\lambda_B = ${shownB}`,
    answerLabel: "κ =",
    placeholder: "Integer or fraction",
    correctValue: exactKappa,
    correctDisplay: String(exactKappa),
    tolerance: 1e-3,
    explanationTex: `\\kappa = \\frac{\\lambda_{\\max}}{\\lambda_{\\min}} = \\frac{${kMax}}{${kMin}} = ${exactKappa}`,
    baseExplanation:
      "Always divide the largest eigenvalue by the smallest eigenvalue so κ ≥ 1, regardless of which order eigenvalues are listed.",
    presetHint: "narrow-canyon",
    diagnose: (guess) => {
      if (Math.abs(guess - kMin / kMax) < 1e-3) {
        return `You inverted the ratio (${kMin}/${kMax}). Condition number is always κ = λ_max / λ_min ≥ 1.`;
      }
      if (Math.abs(guess - (kMax - kMin)) < 1e-3) {
        return `Condition number is a ratio, not a difference (${kMax} − ${kMin}). Divide λ_max by λ_min.`;
      }
      if (Math.abs(guess - Math.sqrt(exactKappa)) < 0.05) {
        return "√κ governs Heavy-Ball momentum contraction; the Hessian condition number itself is κ = λ_max / λ_min.";
      }
      return null;
    },
  };

  // Q2: Divergence cliff η_max = 2 / λ_max
  const cliffPairs: [number, number][] = [
    [20, 2],
    [10, 2],
    [25, 5],
    [8, 2],
    [40, 4],
    [16, 4],
    [50, 5],
    [4, 1],
  ];
  const [cMax, cMin] = rng.pick(cliffPairs);
  const cliff = maxStableLr(cMax);

  const q2: NumericQuestion = {
    id: 2,
    kind: "numeric",
    concept: "Stability Cliff 2/λ_max",
    prompt: `Vanilla gradient descent optimizes f(w) = ½ wᵀ H w where H has eigenvalues λ_max = ${cMax} and λ_min = ${cMin}. What is the strict upper stability limit η_max where oscillation diverges?`,
    tex: `\\lambda_{\\max} = ${cMax},\\quad \\lambda_{\\min} = ${cMin}`,
    answerLabel: "η_max =",
    placeholder: "Decimal or fraction",
    correctValue: cliff,
    correctDisplay: `${formatMetric(cliff, 4)} (2/${cMax})`,
    tolerance: 1e-4,
    explanationTex: `|1 - \\eta \\lambda_{\\max}| < 1 \\iff 0 < \\eta < \\frac{2}{\\lambda_{\\max}} = \\frac{2}{${cMax}} = ${formatMetric(cliff, 4)}`,
    baseExplanation:
      "Stability is dictated solely by the steepest curvature direction λ_max. Any step η > 2/λ_max amplifies the steep eigenmode exponentially.",
    presetHint: "divergence-edge",
    diagnose: (guess) => {
      if (Math.abs(guess - 1 / cMax) < 1e-4) {
        return `1/λ_max = ${formatMetric(1 / cMax, 4)} cancels the steep axis in 1 step, but stability holds all the way up to 2/λ_max = ${formatMetric(cliff, 4)}.`;
      }
      if (Math.abs(guess - 2 / cMin) < 1e-4) {
        return `Using λ_min (${cMin}) ignores the steep wall (${cMax})! Stepping at 2/${cMin} makes the steep mode explode.`;
      }
      if (Math.abs(guess - optimalConstantLr(cMax, cMin)) < 1e-4) {
        return `2/(λ_max + λ_min) is the optimal constant step size, strictly below the 2/λ_max = ${formatMetric(cliff, 4)} divergence cliff.`;
      }
      return null;
    },
  };

  // Q3: Optimal constant step size η_opt = 2 / (λ_max + λ_min)
  const optPairs: [number, number][] = [
    [8, 2],
    [16, 4],
    [18, 2],
    [15, 5],
    [12, 4],
    [6, 2],
    [20, 5],
    [30, 10],
    [22, 3],
    [35, 5],
  ];
  const [oMax, oMin] = rng.pick(optPairs);
  const optLr = optimalConstantLr(oMax, oMin);

  const q3: NumericQuestion = {
    id: 3,
    kind: "numeric",
    concept: "Optimal Step Size η_opt",
    prompt: `For a quadratic loss with Hessian eigenvalues λ_max = ${oMax} and λ_min = ${oMin}, find the exact optimal constant learning rate η_opt for Vanilla GD that minimizes the worst-case contraction factor.`,
    tex: `\\lambda_{\\max} = ${oMax},\\quad \\lambda_{\\min} = ${oMin}`,
    answerLabel: "η_opt =",
    placeholder: "Decimal or fraction",
    correctValue: optLr,
    correctDisplay: `${formatMetric(optLr, 4)} (2/${oMax + oMin})`,
    tolerance: 1e-4,
    explanationTex: `\\eta_{\\text{opt}} = \\frac{2}{\\lambda_{\\max}+\\lambda_{\\min}} = \\frac{2}{${oMax}+${oMin}} = ${formatMetric(optLr, 4)}`,
    baseExplanation:
      "Balancing the steep-mode overshoot (ηλ_max − 1) against the shallow-mode lag (1 − ηλ_min) sets η_opt = 2/(λ_max + λ_min).",
    presetHint: "narrow-canyon",
    diagnose: (guess) => {
      if (Math.abs(guess - 2 / oMax) < 1e-4) {
        return `2/${oMax} is the divergence cliff, not η_opt — at 2/λ_max the steep mode bounces with factor −1 forever.`;
      }
      if (Math.abs(guess - 1 / oMax) < 1e-4) {
        return `1/${oMax} zeros the steep direction in 1 step, leaving the shallow direction slower than balancing both at 2/(λ_max + λ_min).`;
      }
      if (Math.abs(guess - 1 / (oMax + oMin)) < 1e-4) {
        return "Don't drop the factor of 2 in the numerator! Solving 1 − ηλ_min = ηλ_max − 1 yields 2/(λ_max + λ_min).";
      }
      if (Math.abs(guess - 2 / oMin) < 1e-4) {
        return "2/λ_min far exceeds the steep-mode stability limit 2/λ_max and diverges immediately.";
      }
      return null;
    },
  };

  // Q4: Contraction factor ρ = (κ − 1)/(κ + 1)
  const rhoCases: { k: number; num: number; den: number; lMax: number; lMin: number }[] = [
    { k: 3, num: 1, den: 2, lMax: 6, lMin: 2 },
    { k: 4, num: 3, den: 5, lMax: 12, lMin: 3 },
    { k: 7, num: 3, den: 4, lMax: 14, lMin: 2 },
    { k: 9, num: 4, den: 5, lMax: 18, lMin: 2 },
    { k: 19, num: 9, den: 10, lMax: 38, lMin: 2 },
    { k: 39, num: 19, den: 20, lMax: 39, lMin: 1 },
  ];
  const rc = rng.pick(rhoCases);
  const exactRho = optimalContractionFactor(rc.lMax, rc.lMin);

  const q4: NumericQuestion = {
    id: 4,
    kind: "numeric",
    concept: "Contraction Rate (κ−1)/(κ+1)",
    prompt: `A quadratic bowl has condition number κ = ${rc.k}. At optimal constant learning rate η_opt, what is the worst-case per-step error contraction factor ρ for Vanilla GD?`,
    tex: `\\kappa = ${rc.k},\\quad \\rho = \\frac{\\kappa - 1}{\\kappa + 1}`,
    answerLabel: "ρ =",
    placeholder: "Decimal or fraction",
    correctValue: exactRho,
    correctDisplay: `${formatMetric(exactRho, 4)} (${rc.num}/${rc.den})`,
    tolerance: 1e-4,
    explanationTex: `\\rho = \\frac{${rc.k}-1}{${rc.k}+1} = \\frac{${rc.k - 1}}{${rc.k + 1}} = \\frac{${rc.num}}{${rc.den}} = ${formatMetric(exactRho, 4)}`,
    baseExplanation:
      "As κ grows large, (κ − 1)/(κ + 1) approaches 1 from below, causing Vanilla GD to crawl slowly down narrow valleys.",
    presetHint: "narrow-canyon",
    diagnose: (guess) => {
      const hbRho = (Math.sqrt(rc.k) - 1) / (Math.sqrt(rc.k) + 1);
      if (Math.abs(guess - hbRho) < 0.01) {
        return `That's the accelerated Heavy-Ball momentum rate (√κ − 1)/(√κ + 1) ≈ ${formatMetric(hbRho, 3)}. Vanilla GD achieves (κ − 1)/(κ + 1).`;
      }
      if (Math.abs(guess - (rc.k + 1) / (rc.k - 1)) < 1e-3) {
        return "You flipped the fraction! A contraction factor must be strictly less than 1 so error shrinks each step.";
      }
      if (Math.abs(guess - 1 / rc.k) < 1e-3) {
        return "Notice larger κ slows convergence (ρ → 1), whereas 1/κ shrinks toward 0. Exact optimal rate is (κ − 1)/(κ + 1).";
      }
      return null;
    },
  };

  // Q5: Gradient orthogonality to contours
  const orthoSpecs = [
    { l1: 8, l2: 2, w1: 1, w2: 1, g1: 8, g2: 2, t1: -1, t2: 4 },
    { l1: 10, l2: 2, w1: 1, w2: 2, g1: 10, g2: 4, t1: -2, t2: 5 },
    { l1: 12, l2: 3, w1: 1, w2: 1, g1: 12, g2: 3, t1: -1, t2: 4 },
    { l1: 9, l2: 1, w1: 1, w2: 3, g1: 9, g2: 3, t1: -1, t2: 3 },
  ];
  const os = rng.pick(orthoSpecs);

  const rawOptions: ChoiceOption[] = [
    {
      id: "perp",
      label: `∇f(w) is perpendicular to the contour tangent t (∇f(w)·t = 0), not aimed straight at (0, 0).`,
      reason: "Exact! Level curves have df = ∇f(w)·dw = 0, so the gradient is always normal to the ellipse — causing zig-zagging whenever κ > 1.",
    },
    {
      id: "origin",
      label: "−∇f(w) always points directly along the straight chord toward the minimum (0, 0).",
      reason: "That holds only for isotropic bowls (κ = 1) or points sitting directly on a principal eigenvector. Here w = (" + os.w1 + ", " + os.w2 + ") while −∇f = (−" + os.g1 + ", −" + os.g2 + ").",
    },
    {
      id: "tangent",
      label: "∇f(w) is tangent to the contour ellipse, tracing constant loss f(w) = c.",
      reason: "Moving along the contour tangent keeps f(w) unchanged to first order (df = 0). Steepest ascent/descent is orthogonal (90°) to the tangent.",
    },
    {
      id: "shallow",
      label: "∇f(w) points parallel to the shallow eigenvector v₂ regardless of location.",
      reason: "Opposite! In an elongated canyon (λ₁ ≫ λ₂), the steep eigenvalue λ₁ scales the gradient far more strongly, pushing ∇f nearly perpendicular to the valley floor.",
    },
  ];

  const q5: ChoiceQuestion = {
    id: 5,
    kind: "choice",
    concept: "Gradient–Contour Orthogonality",
    prompt: `For f(w) = ½(${os.l1}w₁² + ${os.l2}w₂²) at w = (${os.w1}, ${os.w2}), the gradient is ∇f(w) = (${os.g1}, ${os.g2}) and a contour tangent vector is t = (${os.t1}, ${os.t2}). Which statement is mathematically exact?`,
    tex: `\\nabla f(w) = \\begin{bmatrix} ${os.g1} \\\\ ${os.g2} \\end{bmatrix},\\quad t = \\begin{bmatrix} ${os.t1} \\\\ ${os.t2} \\end{bmatrix}`,
    options: rng.shuffle(rawOptions),
    correctId: "perp",
    explanationTex: `\\nabla f(w) \\cdot t = (${os.g1})(${os.t1}) + (${os.g2})(${os.t2}) = ${os.g1 * os.t1 + os.g2 * os.t2} = 0`,
    baseExplanation:
      "Because f(w) stays constant along any tangent displacement dw = t, directional derivative ∇f(w)·t = 0. Steepest descent hits level curves at 90°, which forces narrow-canyon zig-zagging.",
    presetHint: "isotropic-bowl",
  };

  return [q1, q2, q3, q4, q5];
}

function OptimizationConditioningArenaInner() {
  const searchParams = useSearchParams();
  const embed = searchParams.get("embed") === "1";
  const from = searchParams.get("from") ?? undefined;
  const [seed, setSeed] = useState<string>(() => searchParams.get("seed") || "gd1");
  const [idx, setIdx] = useState<number>(0);
  const [inputVal, setInputVal] = useState<string>("");
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<null | { correct: boolean; message: string }>(null);
  const [score, setScore] = useState<number>(0);
  const [stageMode, setStageMode] = useState<boolean>(() => searchParams.get("stage") === "1");

  const { recordDrillAttempt, progress } = useArenaProgress();
  const questions = useMemo(() => generateQuestions(seed), [seed]);
  const current = questions[idx];

  const backToLabHref = labReturnPath(
    "/lab/gradient-descent-conditioning",
    from ?? `preset=${current.presetHint}`,
    stageMode,
    embed
  );

  const handleNumericSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitted || current.kind !== "numeric") return;
    const guess = parseNumericOrFraction(inputVal);
    if (guess === null) {
      setSubmitted({
        correct: false,
        message: "Please enter a valid finite number or fraction (such as 0.1 or 2/25).",
      });
      return;
    }
    const isCorrect = Math.abs(guess - current.correctValue) <= current.tolerance;
    const diag = !isCorrect ? current.diagnose(guess) : null;
    setSubmitted({
      correct: isCorrect,
      message: isCorrect
        ? "Exact! " + current.baseExplanation
        : diag ?? `Expected ${current.correctDisplay}. ${current.baseExplanation}`,
    });
    if (isCorrect) setScore((s) => s + 1);
    recordDrillAttempt("optimization-conditioning-arena", isCorrect);
  };

  const handleChoiceSubmit = (optionId: string) => {
    if (submitted || current.kind !== "choice") return;
    const option = current.options.find((o) => o.id === optionId);
    if (!option) return;
    setSelectedChoice(optionId);
    const isCorrect = optionId === current.correctId;
    setSubmitted({
      correct: isCorrect,
      message: option.reason,
    });
    if (isCorrect) setScore((s) => s + 1);
    recordDrillAttempt("optimization-conditioning-arena", isCorrect);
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

  const rec = progress.drills["optimization-conditioning-arena"];

  return (
    <div data-stage={stageMode ? "true" : undefined} className="space-y-5 max-w-4xl mx-auto min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-ozzy-coral mb-1">
            <Link
              href={backToLabHref}
              className="text-ozzy-cyan hover:underline inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3 h-3" /> Back to BR-3 Gradient Descent Lab
            </Link>
            <span className="text-ozzy-dim/50">|</span>
            <span>SEED: {seed}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
            Optimization &amp; Hessian Conditioning Arena
          </h1>
        </div>
        <ShareEmbedBar
          statePath={`/drill/optimization-conditioning-arena?seed=${encodeURIComponent(seed)}${stageMode ? "&stage=1" : ""}`}
          stageMode={stageMode}
          onToggleStageMode={() => setStageMode((v) => !v)}
          onReset={newVariant}
        />
      </div>

      {/* Progress Strip */}
      <div className="ozzy-panel rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <span className="text-ozzy-dim tabular-nums">
          Question {idx + 1} / {questions.length} · {current.concept} · Set Score: {score}/{questions.length}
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
            className="min-h-[44px] inline-flex items-center gap-1 rounded-md border border-ozzy-cyan/35 bg-ozzy-cyan/10 px-3 py-1.5 text-ozzy-cyan hover:bg-ozzy-cyan hover:text-black transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" /> New Variant
          </button>
        </div>
      </div>

      {/* Active Question Card */}
      <div className="ozzy-panel rounded-2xl p-4 sm:p-6 space-y-5 min-w-0">
        <p className={`text-white font-medium ${stageMode ? "text-lg" : "text-base"}`}>
          {current.prompt}
        </p>

        <div className="rounded-xl bg-black/80 border border-white/10 p-3 sm:p-4 overflow-x-auto">
          <MathTex tex={current.tex} display />
        </div>

        {current.kind === "numeric" ? (
          <form onSubmit={handleNumericSubmit} className="flex flex-wrap items-center gap-3">
            <label className="font-mono text-sm text-ozzy-cyan" htmlFor="gd-drill-answer">
              {current.answerLabel}
            </label>
            <input
              id="gd-drill-answer"
              type="text"
              inputMode="decimal"
              aria-label={current.answerLabel}
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              disabled={submitted !== null}
              placeholder={current.placeholder}
              className="w-44 min-h-[44px] rounded-lg bg-black border border-ozzy-cyan/40 px-3 py-2 font-mono text-sm text-white tabular-nums"
            />
            {submitted === null ? (
              <button
                type="submit"
                className="min-h-[44px] rounded-lg bg-ozzy-green px-4 py-2 text-xs sm:text-sm font-semibold text-black hover:bg-white transition-colors"
              >
                Check Answer
              </button>
            ) : (
              <button
                type="button"
                onClick={nextQ}
                className="min-h-[44px] rounded-lg bg-ozzy-cyan px-4 py-2 text-xs sm:text-sm font-semibold text-black hover:bg-white transition-colors"
              >
                {idx < questions.length - 1 ? "Next Question →" : "Fresh 5-Set →"}
              </button>
            )}
          </form>
        ) : (
          <div className="space-y-2.5" role="group" aria-label="Select the mathematically exact statement">
            {current.options.map((opt) => {
              const isPicked = selectedChoice === opt.id;
              const isCorrectOpt = opt.id === current.correctId;
              const tone = submitted
                ? isCorrectOpt
                  ? "border-ozzy-green bg-ozzy-green/15 text-white"
                  : isPicked
                    ? "border-ozzy-coral bg-ozzy-coral/15 text-white"
                    : "border-white/10 bg-black/50 text-ozzy-dim"
                : "border-white/15 bg-black/60 text-white/90 hover:border-ozzy-cyan hover:bg-ozzy-cyan/10";
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={submitted !== null}
                  onClick={() => handleChoiceSubmit(opt.id)}
                  className={`w-full min-h-[44px] text-left rounded-xl border px-4 py-3 text-xs sm:text-sm transition-colors ${tone}`}
                >
                  {opt.label}
                </button>
              );
            })}
            {submitted && (
              <button
                type="button"
                onClick={nextQ}
                className="min-h-[44px] mt-2 rounded-lg bg-ozzy-cyan px-4 py-2 text-xs sm:text-sm font-semibold text-black hover:bg-white transition-colors"
              >
                {idx < questions.length - 1 ? "Next Question →" : "Fresh 5-Set →"}
              </button>
            )}
          </div>
        )}

        {submitted && (
          <div
            role="status"
            className={`rounded-xl p-4 space-y-2 ${submitted.correct ? "ozzy-panel-green" : "ozzy-panel-coral"}`}
          >
            <div className="flex items-center gap-2 font-display font-semibold text-sm">
              {submitted.correct ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-ozzy-green shrink-0" />
                  <span className="text-ozzy-green">Verified!</span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 text-ozzy-coral shrink-0" />
                  <span className="text-ozzy-coral">Not quite — check the diagnostic below.</span>
                </>
              )}
            </div>
            <MathTex tex={current.explanationTex} display />
            <p className="text-xs sm:text-sm text-ozzy-dim">{submitted.message}</p>
            <Link
              href={labReturnPath(
                "/lab/gradient-descent-conditioning",
                `preset=${current.presetHint}`,
                stageMode,
                embed
              )}
              className="inline-flex items-center gap-1 text-xs font-mono text-ozzy-cyan hover:underline pt-1"
            >
              Inspect in interactive contour lab →
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export default function OptimizationConditioningArenaPage() {
  return (
    <Suspense
      fallback={
        <div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">
          Loading Optimization &amp; Conditioning Arena...
        </div>
      }
    >
      <OptimizationConditioningArenaInner />
    </Suspense>
  );
}
