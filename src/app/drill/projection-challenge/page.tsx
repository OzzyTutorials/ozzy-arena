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

interface ProjQuestion {
  id: number;
  prompt: string;
  tex: string;
  answerLabel: string;
  correctValue: number;
  explanationTex: string;
  explanation: string;
}

function generateProjQuestions(seed: string): ProjQuestion[] {
  const rng = createRng(`la4-${seed}`);
  const out: ProjQuestion[] = [];

  for (let i = 0; i < 5; i++) {
    const kind = i % 3;
    if (kind === 0) {
      // Find k so u and v are orthogonal
      const u1 = rng.pick([1, 2, 3, -2]);
      const u2 = rng.pick([1, 2, -1, -2]);
      const v1 = rng.pick([2, 4, -2, -4]);
      // u1*v1 + u2*k = 0 -> choose u2 dividing u1*v1
      const mult = rng.pick([1, 2, 3]);
      const cleanU1 = u2 * mult;
      const k = -(cleanU1 * v1) / u2;
      out.push({
        id: i + 1,
        prompt: "Find the exact value of k so that vectors u and v are orthogonal (u ⊥ v).",
        tex: `\\mathbf{u} = \\begin{bmatrix} ${cleanU1} \\\\ ${u2} \\end{bmatrix},\\quad \\mathbf{v} = \\begin{bmatrix} ${v1} \\\\ k \\end{bmatrix}`,
        answerLabel: "k =",
        correctValue: k,
        explanationTex: `(${cleanU1})(${v1}) + (${u2})k = 0 \\implies k = ${k}`,
        explanation: `Orthogonality requires u·v = 0, giving k = ${k}.`,
      });
    } else if (kind === 1) {
      // Scalar projection multiplier (v.u)/(u.u)
      const u1 = rng.pick([1, 2]);
      const u2 = rng.pick([2, 1]);
      const uu = u1 * u1 + u2 * u2; // 5
      const c = rng.pick([-2, -1, 1, 2, 3]);
      // Pick v = c*u + perp
      const t = rng.pick([-1, 1, 2]);
      const v1 = c * u1 - t * u2;
      const v2 = c * u2 + t * u1;
      out.push({
        id: i + 1,
        prompt:
          "Compute the exact projection scalar c in proj_u(v) = c · u.",
        tex: `\\mathbf{u} = \\begin{bmatrix} ${u1} \\\\ ${u2} \\end{bmatrix},\\quad \\mathbf{v} = \\begin{bmatrix} ${v1} \\\\ ${v2} \\end{bmatrix}`,
        answerLabel: "c =",
        correctValue: c,
        explanationTex: `c = \\frac{\\mathbf{v}\\cdot\\mathbf{u}}{\\mathbf{u}\\cdot\\mathbf{u}} = \\frac{${
          v1 * u1 + v2 * u2
        }}{${uu}} = ${c}`,
        explanation: `The orthogonal component contributes 0 to v·u, leaving c = ${c}.`,
      });
    } else {
      // Pythagorean norm decomposition
      const a = rng.pick([3, 6, 5, 8]);
      const b = a === 3 ? 4 : a === 6 ? 8 : a === 5 ? 12 : 15;
      const hyp = Math.hypot(a, b);
      out.push({
        id: i + 1,
        prompt: `A vector v has length ‖v‖ = ${hyp}, and its orthogonal projection onto subspace W has length ‖proj_W(v)‖ = ${a}. What is the length of the orthogonal residual ‖e‖?`,
        tex: `\\|\\mathbf{v}\\|^2 = \\|\\operatorname{proj}_W(\\mathbf{v})\\|^2 + \\|\\mathbf{e}\\|^2`,
        answerLabel: "‖e‖ =",
        correctValue: b,
        explanationTex: `\\|\\mathbf{e}\\| = \\sqrt{${hyp}^2 - ${a}^2} = \\sqrt{${hyp * hyp - a * a}} = ${b}`,
        explanation: `Because e ⊥ proj_W(v), the Pythagorean theorem holds in any dimension: ‖e‖ = ${b}.`,
      });
    }
  }
  return out;
}

function ProjectionChallengeInner({ searchParams }: { searchParams: ParamsLike }) {
  const [seed, setSeed] = useState(searchParams.get("seed") || "proj1");
  const [idx, setIdx] = useState(0);
  const [inputVal, setInputVal] = useState("");
  const [submitted, setSubmitted] = useState<null | { correct: boolean }>(null);
  const [score, setScore] = useState(0);
  const [stageMode, setStageMode] = useState(false);

  const { recordDrillAttempt, progress } = useArenaProgress();
  const questions = useMemo(() => generateProjQuestions(seed), [seed]);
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
    recordDrillAttempt("projection-challenge", isCorrect);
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

  const rec = progress.drills["projection-challenge"];

  return (
    <div data-stage={stageMode} className="space-y-5 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-ozzy-green mb-1">
            <Link
              href="/lab/orthogonality-projections"
              className="text-ozzy-cyan hover:underline inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3 h-3" /> Back to LA-4 Orthogonality Lab
            </Link>
            <span className="text-ozzy-dim/50">|</span>
            <span>SEED: {seed}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Orthogonality &amp; Projection Challenge
          </h1>
          <Link href="/linear-algebra/orthogonality" className="text-xs text-ozzy-cyan underline">
            Review Orthogonality &amp; Projections workshop →
          </Link>
        </div>
        <ShareEmbedBar
          statePath={`/drill/projection-challenge?seed=${encodeURIComponent(seed)}`}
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
          <label className="font-mono text-sm text-ozzy-cyan" htmlFor="proj-answer">{current.answerLabel}</label>
          <input
            id="proj-answer"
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
            <button
              type="submit"
              className="rounded-lg bg-ozzy-green px-4 py-2 text-xs sm:text-sm font-semibold text-black hover:bg-white transition-colors"
            >
              Check Answer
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

export default function ProjectionChallengePage() {
  return (
    <SearchParamsStage
      render={(searchParams) => (
        <ProjectionChallengeInner key={searchParams.toString()} searchParams={searchParams} />
      )}
    />
  );
}
