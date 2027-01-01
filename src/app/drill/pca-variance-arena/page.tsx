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

interface PcaQuestion {
  id: number;
  prompt: string;
  tex: string;
  answerLabel: string;
  correctValue: number;
  explanationTex: string;
  explanation: string;
}

function generatePcaQuestions(seed: string): PcaQuestion[] {
  const rng = createRng(`br2-${seed}`);
  const out: PcaQuestion[] = [];

  for (let i = 0; i < 5; i++) {
    if (i % 2 === 0) {
      // Classic interview trap: given SINGULAR VALUES (not eigenvalues!), compute EVR (%)
      const pairs = [
        [3, 1], // 9 / 10 = 90%
        [4, 2], // 16 / 20 = 80%
        [3, 4], // wait keep s1 > s2 -> [4, 3]: 16 / 25 = 64%
        [6, 2], // 36 / 40 = 90%
        [4, 3], // 16 / 25 = 64%
      ];
      const [s1, s2] = rng.pick(pairs);
      const big = Math.max(s1, s2);
      const small = Math.min(s1, s2);
      const pct = ((big * big) / (big * big + small * small)) * 100;
      out.push({
        id: i + 1,
        prompt: `A centered data matrix X has singular values σ₁ = ${big} and σ₂ = ${small}. What percentage (%) of total variance is explained by PC1? (Watch out: singular values vs eigenvalues!)`,
        tex: `\\sigma_1 = ${big},\\quad \\sigma_2 = ${small}`,
        answerLabel: "PC1 Variance (%):",
        correctValue: pct,
        explanationTex: `\\text{EVR}_1 = \\frac{\\sigma_1^2}{\\sigma_1^2 + \\sigma_2^2} = \\frac{${
          big * big
        }}{${big * big} + ${small * small}} = ${pct.toFixed(0)}\\%`,
        explanation: "For centered X, covariance eigenvalues are σᵢ²/n using divisor n, or σᵢ²/(n − 1) with sample covariance when n > 1. Either common divisor cancels in the explained-variance ratio.",
      });
    } else {
      // Given covariance eigenvalues, find total variance = trace(Sigma)
      const l1 = rng.pick([8, 12, 15, 20]);
      const l2 = rng.pick([2, 3, 5, 4]);
      const l3 = rng.pick([0, 1, 2]);
      const total = l1 + l2 + l3;
      out.push({
        id: i + 1,
        prompt: `A 3D dataset has covariance matrix eigenvalues λ₁ = ${l1}, λ₂ = ${l2}, λ₃ = ${l3}. What is the total variance tr(Σ) across all 3 features?`,
        tex: `\\lambda_1 = ${l1},\\quad \\lambda_2 = ${l2},\\quad \\lambda_3 = ${l3}`,
        answerLabel: "tr(Σ) =",
        correctValue: total,
        explanationTex: `\\operatorname{tr}(\\Sigma) = \\lambda_1 + \\lambda_2 + \\lambda_3 = ${l1} + ${l2} + ${l3} = ${total}`,
        explanation: `Because PCA is an orthogonal rotation, total variance is invariant: sum of feature variances = trace(Σ) = sum of eigenvalues = ${total}.`,
      });
    }
  }
  return out;
}

function PcaVarianceArenaInner({ searchParams }: { searchParams: ParamsLike }) {
  const [seed, setSeed] = useState(searchParams.get("seed") || "pca1");
  const [idx, setIdx] = useState(0);
  const [inputVal, setInputVal] = useState("");
  const [submitted, setSubmitted] = useState<null | { correct: boolean }>(null);
  const [score, setScore] = useState(0);
  const [stageMode, setStageMode] = useState(false);

  const { recordDrillAttempt, progress } = useArenaProgress();
  const questions = useMemo(() => generatePcaQuestions(seed), [seed]);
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
    const isCorrect = Number.isFinite(numericGuess) && Math.abs(numericGuess - current.correctValue) <= 0.5;
    setSubmitted({ correct: isCorrect });
    if (isCorrect) setScore((s) => s + 1);
    recordDrillAttempt("pca-variance-arena", isCorrect);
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

  const rec = progress.drills["pca-variance-arena"];

  return (
    <div data-stage={stageMode} className="space-y-5 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-ozzy-coral mb-1">
            <Link href="/lab/svd-pca-studio" className="text-ozzy-cyan hover:underline inline-flex items-center gap-1">
              <ArrowLeft className="w-3 h-3" /> Back to BR-2 SVD &amp; PCA Studio
            </Link>
            <span className="text-ozzy-dim/50">|</span>
            <span>SEED: {seed}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            SVD &amp; PCA Explained-Variance Arena
          </h1>
          <div className="flex gap-3 text-xs">
            <Link href="/linear-algebra/svd" className="text-ozzy-cyan underline">Review SVD →</Link>
            <Link href="/linear-algebra/pca" className="text-ozzy-green underline">Review PCA →</Link>
          </div>
        </div>
        <ShareEmbedBar
          statePath={`/drill/pca-variance-arena?seed=${encodeURIComponent(seed)}`}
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
          <label className="font-mono text-sm text-ozzy-cyan" htmlFor="pca-answer">{current.answerLabel}</label>
          <input
            id="pca-answer"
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
                  <span className="text-ozzy-green">Exact!</span>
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

export default function PcaVarianceArenaPage() {
  return (
    <SearchParamsStage
      render={(searchParams) => (
        <PcaVarianceArenaInner key={searchParams.toString()} searchParams={searchParams} />
      )}
    />
  );
}
