"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { SearchParamsStage, type ParamsLike } from "@/components/pilot/Common";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { createRng, randomSeedTag } from "@/lib/prng";
import { useArenaProgress } from "@/lib/progressStore";
import { canonical, exact } from "@/lib/linear";

interface LsQuestion {
  id: number;
  prompt: string;
  tex: string;
  answerLabel: string;
  correctValue: number;
  explanationTex: string;
  explanation: string;
}

function generateLsQuestions(seed: string): LsQuestion[] {
  const rng = createRng(`br1-${seed}`);
  const out: LsQuestion[] = [];

  for (let i = 0; i < 5; i++) {
    if (i % 2 === 0) {
      // Through-origin least squares beta_hat = (x.y) / (x.x)
      const beta = rng.pick([-2, -1, 1, 2, 3]);
      // x = [1, 2, 2], x.x = 9; choose orthogonal noise e = [2, -1, 0] (x.e = 0!)
      const noiseScale = rng.pick([-1, 1, 2]);
      const y1 = beta * 1 + 2 * noiseScale;
      const y2 = beta * 2 - 1 * noiseScale;
      const y3 = beta * 2;
      out.push({
        id: i + 1,
        prompt:
          "Fit the through-origin regression model ŷ = βx by least squares (orthogonal projection onto span{x}). Find the exact optimal slope β̂.",
        tex: `\\mathbf{x} = \\begin{bmatrix} 1 \\\\ 2 \\\\ 2 \\end{bmatrix},\\quad \\mathbf{y} = \\begin{bmatrix} ${y1} \\\\ ${y2} \\\\ ${y3} \\end{bmatrix}`,
        answerLabel: "β̂ =",
        correctValue: beta,
        explanationTex: `\\hat{\\beta} = \\frac{\\mathbf{x}^T \\mathbf{y}}{\\mathbf{x}^T \\mathbf{x}} = \\frac{${
          y1 + 2 * y2 + 2 * y3
        }}{9} = ${beta}`,
        explanation: `Least squares projects y orthogonally onto x: β̂ = (x·y)/(x·x) = ${beta}.`,
      });
    } else {
      // R^2 = ||y_hat||^2 / ||y||^2 for centered data
      const yhSq = rng.pick([36, 48, 60, 75, 80]);
      const eSq = 100 - yhSq;
      out.push({
        id: i + 1,
        prompt: `For centered data, the orthogonal projection ŷ onto Col(X) has squared norm ‖ŷ‖² = ${yhSq} and the orthogonal residual has squared norm ‖e‖² = ${eSq}. What is R² (in %)?`,
        tex: `\\|\\mathbf{y}\\|^2 = \\|\\hat{\\mathbf{y}}\\|^2 + \\|\\mathbf{e}\\|^2 = ${yhSq} + ${eSq} = 100`,
        answerLabel: "R² (%) =",
        correctValue: yhSq,
        explanationTex: `R^2 = \\frac{\\|\\hat{\\mathbf{y}}\\|^2}{\\|\\mathbf{y}\\|^2} = \\frac{${yhSq}}{100} = ${yhSq}\\%`,
        explanation: `By Pythagoras in observation space (ŷ ⊥ e), R² is literally the fraction of squared length captured inside Col(X): ${yhSq}%.`,
      });
    }
  }
  return out;
}

function LeastSquaresArenaInner({ searchParams }: { searchParams: ParamsLike }) {
  const [seed, setSeed] = useState(searchParams.get("seed") || "ols1");
  const [idx, setIdx] = useState(0);
  const [inputVal, setInputVal] = useState("");
  const [submitted, setSubmitted] = useState<null | { correct: boolean }>(null);
  const [score, setScore] = useState(0);
  const [stageMode, setStageMode] = useState(false);

  const { recordDrillAttempt, progress } = useArenaProgress();
  const questions = useMemo(() => generateLsQuestions(seed), [seed]);
  const current = questions[idx];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitted || inputVal.trim() === "") return;
    let numericGuess = Number(inputVal);
    try {
      const q = exact.rational(canonical(inputVal));
      numericGuess = Number(q.n) / Number(q.d);
    } catch {
      numericGuess = Number(inputVal);
    }
    const isCorrect = Number.isFinite(numericGuess) && Math.abs(numericGuess - current.correctValue) < 0.05;
    setSubmitted({ correct: isCorrect });
    if (isCorrect) setScore((s) => s + 1);
    recordDrillAttempt("least-squares-arena", isCorrect);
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

  const rec = progress.drills["least-squares-arena"];

  return (
    <div data-stage={stageMode} className="space-y-5 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-ozzy-coral mb-1">
            <Link href="/lab/least-squares-geometry" className="text-ozzy-cyan hover:underline inline-flex items-center gap-1">
              <ArrowLeft className="w-3 h-3" /> Back to BR-1 Least Squares Lab
            </Link>
            <span className="text-ozzy-dim/50">|</span>
            <span>SEED: {seed}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Least Squares &amp; Normal Equations Arena
          </h1>
          <Link href="/linear-algebra/least-squares" className="text-xs text-ozzy-cyan underline">
            Review Least Squares &amp; QR Conditioning workshop →
          </Link>
        </div>
        <ShareEmbedBar
          statePath={`/drill/least-squares-arena?seed=${encodeURIComponent(seed)}`}
          stageMode={stageMode}
          onToggleStageMode={() => setStageMode((v) => !v)}
          onReset={newVariant}
        />
      </div>

      <div className="ozzy-panel rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <span className="text-ozzy-dim tabular-nums">
          Question {idx + 1} / {questions.length} · Set Score: {score}/{questions.length}
        </span>
        <div className="flex items-center gap-3">
          {rec && (
            <span className="text-ozzy-cyan tabular-nums">
              Streak: {rec.streak} · Lifetime: {rec.correct}/{rec.attempts}
            </span>
          )}
          <button
            type="button"
            onClick={newVariant}
            className="inline-flex items-center gap-1 rounded-md border border-ozzy-cyan/35 bg-ozzy-cyan/10 px-2.5 py-1 text-ozzy-cyan hover:bg-ozzy-cyan hover:text-black transition-colors"
          >
            <RefreshCw className="w-3 h-3" /> New Variant
          </button>
        </div>
      </div>

      <div className="ozzy-panel rounded-2xl p-6 space-y-5">
        <p className={`text-white font-medium ${stageMode ? "text-lg" : "text-base"}`}>{current.prompt}</p>
        <div className="rounded-xl bg-black/80 border border-white/10 p-4">
          <MathTex tex={current.tex} display />
        </div>
        <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-3">
          <label className="font-mono text-sm text-ozzy-cyan" htmlFor="ls-answer">{current.answerLabel}</label>
          <input
            id="ls-answer"
            type="text"
            inputMode="decimal"
            aria-label={current.answerLabel}
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            disabled={submitted !== null}
            placeholder="Number or fraction..."
            className="w-40 rounded-lg bg-black border border-ozzy-cyan/40 px-3 py-2 font-mono text-sm text-white tabular-nums"
          />
          {submitted === null ? (
            <button type="submit" className="rounded-lg bg-ozzy-green px-4 py-2 text-xs sm:text-sm font-semibold text-black hover:bg-white transition-colors">
              Check Answer
            </button>
          ) : (
            <button type="button" onClick={nextQ} className="rounded-lg bg-ozzy-cyan px-4 py-2 text-xs sm:text-sm font-semibold text-black hover:bg-white transition-colors">
              {idx < questions.length - 1 ? "Next Question →" : "Fresh 5-Set →"}
            </button>
          )}
        </form>

        {submitted && (
          <div className={`rounded-xl p-4 space-y-2 ${submitted.correct ? "ozzy-panel-green" : "ozzy-panel-coral"}`}>
            <div className="flex items-center gap-2 font-display font-semibold text-sm">
              {submitted.correct ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-ozzy-green" />
                  <span className="text-ozzy-green">Exact Projection!</span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 text-ozzy-coral" />
                  <span className="text-ozzy-coral">Exact answer is {current.correctValue}.</span>
                </>
              )}
            </div>
            <MathTex tex={current.explanationTex} display />
            <p className="text-xs sm:text-sm text-ozzy-dim">{current.explanation}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function LeastSquaresArenaPage() {
  return (
    <SearchParamsStage
      render={(searchParams) => (
        <LeastSquaresArenaInner key={searchParams.toString()} searchParams={searchParams} />
      )}
    />
  );
}
