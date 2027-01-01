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

interface EigenQuestion {
  id: number;
  prompt: string;
  tex: string;
  answerLabel: string;
  correctValue: number;
  explanationTex: string;
  explanation: string;
}

function generateEigenQuestions(seed: string): EigenQuestion[] {
  const rng = createRng(`la3-${seed}`);
  const out: EigenQuestion[] = [];

  for (let i = 0; i < 5; i++) {
    const kind = i % 3;
    if (kind === 0) {
      // Trace & Determinant -> Larger eigenvalue
      const l1 = rng.pick([2, 3, 4, 5, 6]);
      const l2 = rng.pick([-2, -1, 0, 1, l1 - 1]);
      const hi = Math.max(l1, l2);
      const lo = Math.min(l1, l2);
      const tr = hi + lo;
      const det = hi * lo;
      out.push({
        id: i + 1,
        prompt:
          "A 2×2 matrix has the trace and determinant shown below. Find its LARGER eigenvalue λ₁.",
        tex: `\\operatorname{tr}(A) = ${tr},\\quad \\det(A) = ${det}`,
        answerLabel: "λ₁ =",
        correctValue: hi,
        explanationTex: `\\lambda^2 - (${tr})\\lambda + (${det}) = (\\lambda - ${hi})(\\lambda - ${lo}) = 0`,
        explanation: `The two eigenvalues sum to ${tr} and multiply to ${det}, giving λ = ${hi} and ${lo}.`,
      });
    } else if (kind === 1) {
      // Upper-triangular matrix eigenvalue sum or max
      const a = rng.pick([-2, 1, 2, 3, 4]);
      const d = rng.pick([-1, 0, 2, 5, 6]);
      const b = rng.pick([-4, -2, 3, 7]);
      const maxEig = Math.max(a, d);
      out.push({
        id: i + 1,
        prompt:
          "Find the largest eigenvalue of this upper-triangular matrix (no heavy algebra needed!).",
        tex: `A = \\begin{bmatrix} ${a} & ${b} \\\\ 0 & ${d} \\end{bmatrix}`,
        answerLabel: "λ_max =",
        correctValue: maxEig,
        explanationTex: `\\det(A - \\lambda I) = (${a} - \\lambda)(${d} - \\lambda) = 0 \\implies \\lambda \\in \\{${a}, ${d}\\}`,
        explanation:
          "The eigenvalues of any triangular matrix sit directly on its main diagonal, regardless of off-diagonal entries.",
      });
    } else {
      // Given eigenvector v, find lambda from Av = lambda v
      const lam = rng.pick([-3, -2, 2, 3, 4, 5]);
      const b = rng.pick([1, 2, -1]);
      const a = lam - b; // so A*[1,1]^T = [a+b, c+d]^T = [lam, lam]^T
      const c = rng.pick([1, -1, 2]);
      const d = lam - c;
      out.push({
        id: i + 1,
        prompt:
          "Vector v = [1, 1]ᵀ is an eigenvector of matrix A below. What is its corresponding eigenvalue λ?",
        tex: `A = \\begin{bmatrix} ${a} & ${b} \\\\ ${c} & ${d} \\end{bmatrix},\\quad \\mathbf{v} = \\begin{bmatrix} 1 \\\\ 1 \\end{bmatrix}`,
        answerLabel: "λ =",
        correctValue: lam,
        explanationTex: `A\\mathbf{v} = \\begin{bmatrix} ${a}+${b} \\\\ ${c}+${d} \\end{bmatrix} = \\begin{bmatrix} ${lam} \\\\ ${lam} \\end{bmatrix} = ${lam}\\mathbf{v}`,
        explanation: `Multiplying A by [1, 1]ᵀ simply sums each row, giving ${lam}·[1, 1]ᵀ, so λ = ${lam}.`,
      });
    }
  }
  return out;
}

function EigenIntuitionInner({ searchParams }: { searchParams: ParamsLike }) {
  const [seed, setSeed] = useState(searchParams.get("seed") || "eig1");
  const [idx, setIdx] = useState(0);
  const [inputVal, setInputVal] = useState("");
  const [submitted, setSubmitted] = useState<null | { correct: boolean }>(null);
  const [score, setScore] = useState(0);
  const [stageMode, setStageMode] = useState(false);

  const { recordDrillAttempt, progress } = useArenaProgress();
  const questions = useMemo(() => generateEigenQuestions(seed), [seed]);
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
    const isCorrect = Number.isFinite(numericGuess) && Math.abs(numericGuess - current.correctValue) < 1e-6;
    setSubmitted({ correct: isCorrect });
    if (isCorrect) setScore((s) => s + 1);
    recordDrillAttempt("eigen-intuition", isCorrect);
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

  const rec = progress.drills["eigen-intuition"];

  return (
    <div data-stage={stageMode} className="space-y-5 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-ozzy-green mb-1">
            <Link
              href="/lab/eigen-explorer"
              className="text-ozzy-cyan hover:underline inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3 h-3" /> Back to LA-3 Eigen Lab
            </Link>
            <span className="text-ozzy-dim/50">|</span>
            <span>SEED: {seed}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Eigenvalues &amp; Spectral Intuition Drill
          </h1>
          <Link href="/linear-algebra/eigenvalues" className="text-xs text-ozzy-cyan underline">
            Review Diagonalization &amp; Multiplicity workshop →
          </Link>
        </div>
        <ShareEmbedBar
          statePath={`/drill/eigen-intuition?seed=${encodeURIComponent(seed)}`}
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
        <p className={`text-white font-medium ${stageMode ? "text-lg" : "text-base"}`}>
          {current.prompt}
        </p>
        <div className="rounded-xl bg-black/80 border border-white/10 p-4">
          <MathTex tex={current.tex} display />
        </div>
        <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-3">
          <label className="font-mono text-sm text-ozzy-cyan" htmlFor="eig-answer">{current.answerLabel}</label>
          <input
            id="eig-answer"
            type="text"
            inputMode="decimal"
            aria-label={current.answerLabel}
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            disabled={submitted !== null}
            placeholder="Enter λ..."
            className="w-40 rounded-lg bg-black border border-ozzy-cyan/40 px-3 py-2 font-mono text-sm text-white tabular-nums"
          />
          {submitted === null ? (
            <button
              type="submit"
              className="rounded-lg bg-ozzy-green px-4 py-2 text-xs sm:text-sm font-semibold text-black hover:bg-white transition-colors"
            >
              Check Eigenvalue
            </button>
          ) : (
            <button
              type="button"
              onClick={nextQ}
              className="rounded-lg bg-ozzy-cyan px-4 py-2 text-xs sm:text-sm font-semibold text-black hover:bg-white transition-colors"
            >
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
                  <span className="text-ozzy-green">Exact Eigenvalue!</span>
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

export default function EigenIntuitionPage() {
  return (
    <SearchParamsStage
      render={(searchParams) => (
        <EigenIntuitionInner key={searchParams.toString()} searchParams={searchParams} />
      )}
    />
  );
}
