"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { createRng, randomSeedTag } from "@/lib/prng";
import { useArenaProgress } from "@/lib/progressStore";

interface RankDrillQuestion {
  id: number;
  kind: "classify" | "critical-k";
  prompt: string;
  tex: string;
  options?: ("0" | "1" | "∞")[];
  correctAnswer: string;
  rank: number;
  nullity: number;
  rrefTex: string;
  explanation: string;
}

function generateRankQuestions(seed: string): RankDrillQuestion[] {
  const rng = createRng(`la2-${seed}`);
  const out: RankDrillQuestion[] = [];

  for (let i = 0; i < 5; i++) {
    if (i % 2 === 0) {
      // Classify 0 / 1 / ∞ solutions
      const mode = rng.pick(["0", "1", "∞"] as const);
      const a = rng.pick([1, 2, 3]);
      const b = rng.pick([-2, -1, 1, 2]);
      const mult = rng.pick([2, 3]);

      if (mode === "1") {
        const c = a * mult;
        const d = b * mult + rng.pick([-2, 1, 2]);
        const b1 = rng.int(-4, 4);
        const b2 = rng.int(-4, 4);
        out.push({
          id: i + 1,
          kind: "classify",
          prompt: "How many solutions does this linear system Ax = b have?",
          tex: `\\left[\\begin{array}{cc|c} ${a} & ${b} & ${b1} \\\\ ${c} & ${d} & ${b2} \\end{array}\\right]`,
          options: ["0", "1", "∞"],
          correctAnswer: "1",
          rank: 2,
          nullity: 0,
          rrefTex: `\\text{rank}(A) = 2,\\quad \\text{nullity}(A) = 0,\\quad \\det(A) = ${
            a * d - b * c
          } \\neq 0`,
          explanation:
            "Both columns are linearly independent (full rank 2), so the two lines intersect at exactly one point.",
        });
      } else if (mode === "0") {
        const c = a * mult;
        const d = b * mult;
        const b1 = rng.pick([1, 2, 3]);
        const b2 = b1 * mult + rng.pick([-2, 1, 3]);
        out.push({
          id: i + 1,
          kind: "classify",
          prompt: "How many solutions does this linear system Ax = b have?",
          tex: `\\left[\\begin{array}{cc|c} ${a} & ${b} & ${b1} \\\\ ${c} & ${d} & ${b2} \\end{array}\\right]`,
          options: ["0", "1", "∞"],
          correctAnswer: "0",
          rank: 1,
          nullity: 1,
          rrefTex: `R_2 - ${mult}R_1 \\implies \\begin{bmatrix} 0 & 0 & \\big| & ${
            b2 - mult * b1
          } \\end{bmatrix} \\text{ (Contradiction)}`,
          explanation: `Row 2 of A is ${mult}× Row 1, but ${b2} ≠ ${mult}×${b1}. The lines are parallel and never meet (b ∉ Col(A)).`,
        });
      } else {
        const c = a * mult;
        const d = b * mult;
        const b1 = rng.pick([-2, 1, 2, 3]);
        const b2 = b1 * mult;
        out.push({
          id: i + 1,
          kind: "classify",
          prompt: "How many solutions does this linear system Ax = b have?",
          tex: `\\left[\\begin{array}{cc|c} ${a} & ${b} & ${b1} \\\\ ${c} & ${d} & ${b2} \\end{array}\\right]`,
          options: ["0", "1", "∞"],
          correctAnswer: "∞",
          rank: 1,
          nullity: 1,
          rrefTex: `R_2 - ${mult}R_1 \\implies \\begin{bmatrix} 0 & 0 & \\big| & 0 \\end{bmatrix},\\quad \\text{rank}(A)=1,\\; \\text{nullity}(A)=1`,
          explanation: `Equation 2 is an exact ${mult}× multiple of Equation 1. The system has 1 free variable, giving infinitely many solutions along a line.`,
        });
      }
    } else {
      // Find critical k for infinite solutions
      const a = rng.pick([1, 2, 3]);
      const b = rng.pick([-3, -1, 2, 4]);
      const mult = rng.pick([2, 3, -2]);
      const b1 = rng.pick([1, 2, 3, -2]);
      const k = b1 * mult;
      out.push({
        id: i + 1,
        kind: "critical-k",
        prompt:
          "Find the exact value of k so that this rank-deficient system has INFINITELY MANY solutions (rather than 0 solutions).",
        tex: `\\left[\\begin{array}{cc|c} ${a} & ${b} & ${b1} \\\\ ${a * mult} & ${
          b * mult
        } & k \\end{array}\\right]`,
        correctAnswer: String(k),
        rank: 1,
        nullity: 1,
        rrefTex: `R_2 = ${mult}R_1 \\implies k = (${mult})(${b1}) = ${k}`,
        explanation: `Because row 2 of A equals ${mult}× row 1, consistency requires k = ${mult} × ${b1} = ${k}. Any other k yields 0 solutions.`,
      });
    }
  }
  return out;
}

function RankNullityArenaInner() {
  const searchParams = useSearchParams();
  const [seed, setSeed] = useState(searchParams.get("seed") || "week2");
  const [idx, setIdx] = useState(0);
  const [inputVal, setInputVal] = useState("");
  const [submitted, setSubmitted] = useState<null | { correct: boolean; picked: string }>(null);
  const [score, setScore] = useState(0);
  const [stageMode, setStageMode] = useState(false);

  const { recordDrillAttempt, progress } = useArenaProgress();
  const questions = useMemo(() => generateRankQuestions(seed), [seed]);
  const current = questions[idx];

  const checkAnswer = (ans: string) => {
    if (submitted) return;
    const isCorrect =
      current.kind === "classify"
        ? ans === current.correctAnswer
        : Math.abs(Number(ans) - Number(current.correctAnswer)) < 1e-6;
    setSubmitted({ correct: isCorrect, picked: ans });
    if (isCorrect) setScore((s) => s + 1);
    recordDrillAttempt("rank-nullity-arena", isCorrect);
  };

  const nextQuestion = () => {
    if (idx < questions.length - 1) {
      setIdx((i) => i + 1);
      setInputVal("");
      setSubmitted(null);
    } else {
      newVariant();
    }
  };

  const newVariant = () => {
    setSeed(randomSeedTag());
    setIdx(0);
    setInputVal("");
    setSubmitted(null);
    setScore(0);
  };

  const rec = progress.drills["rank-nullity-arena"];

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-ozzy-green mb-1">
            <Link
              href="/lab/rank-and-systems"
              className="text-ozzy-cyan hover:underline inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3 h-3" /> Back to LA-2 Lab
            </Link>
            <span className="text-ozzy-dim/50">|</span>
            <span>SEED: {seed}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Rank &amp; Nullity Arena
          </h1>
        </div>
        <ShareEmbedBar
          statePath={`/drill/rank-nullity-arena?seed=${encodeURIComponent(seed)}`}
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

        <div className={`rounded-xl bg-black/80 border border-white/10 p-5 ${stageMode ? "text-xl" : "text-lg"}`}>
          <MathTex tex={current.tex} display />
        </div>

        {current.kind === "classify" && current.options ? (
          <div className="flex flex-wrap gap-3">
            {current.options.map((opt) => (
              <button
                key={opt}
                type="button"
                disabled={submitted !== null}
                onClick={() => checkAnswer(opt)}
                className={`rounded-xl px-5 py-3 font-mono text-sm font-semibold border transition-colors ${
                  submitted?.picked === opt
                    ? submitted.correct
                      ? "bg-ozzy-green/20 border-ozzy-green text-ozzy-green"
                      : "bg-ozzy-coral/20 border-ozzy-coral text-ozzy-coral"
                    : "bg-black border-ozzy-cyan/35 text-white hover:bg-ozzy-cyan/15"
                }`}
              >
                {opt === "0"
                  ? "0 Solutions (Inconsistent)"
                  : opt === "1"
                  ? "1 Unique Solution"
                  : "∞ Solutions (Free Variable)"}
              </button>
            ))}
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (inputVal.trim() !== "") checkAnswer(inputVal.trim());
            }}
            className="flex flex-wrap items-center gap-3"
          >
            <label className="font-mono text-sm text-ozzy-cyan">k =</label>
            <input
              type="number"
              step="any"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              disabled={submitted !== null}
              placeholder="Enter k..."
              className="w-36 rounded-lg bg-black border border-ozzy-cyan/40 px-3 py-2 font-mono text-sm text-white focus:outline-none focus:border-ozzy-cyan tabular-nums"
            />
            {submitted === null && (
              <button
                type="submit"
                className="rounded-lg bg-ozzy-green px-4 py-2 text-xs sm:text-sm font-semibold text-black hover:bg-white transition-colors"
              >
                Check Answer
              </button>
            )}
          </form>
        )}

        {submitted && (
          <div
            className={`rounded-xl p-4 space-y-3 ${
              submitted.correct ? "ozzy-panel-green" : "ozzy-panel-coral"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display font-semibold text-sm">
                {submitted.correct ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-ozzy-green" />
                    <span className="text-ozzy-green">Correct!</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-ozzy-coral" />
                    <span className="text-ozzy-coral">
                      Answer: {current.correctAnswer}
                    </span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={nextQuestion}
                className="rounded-lg bg-ozzy-cyan px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-white transition-colors"
              >
                {idx < questions.length - 1 ? "Next Question →" : "Fresh 5-Set →"}
              </button>
            </div>
            <MathTex tex={current.rrefTex} display />
            <p className="text-xs sm:text-sm text-ozzy-dim">{current.explanation}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function RankNullityArenaPage() {
  return (
    <Suspense
      fallback={
        <div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">
          Loading Rank &amp; Nullity Arena...
        </div>
      }
    >
      <RankNullityArenaInner />
    </Suspense>
  );
}
