"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { createRng, randomSeedTag } from "@/lib/prng";
import { useArenaProgress } from "@/lib/progressStore";

interface EdaQuestion {
  id: number;
  kind: "numeric" | "choice";
  prompt: string;
  tex: string;
  choices?: string[];
  correctAnswer: string;
  tolerance?: number;
  explanationTex: string;
  explanation: string;
}

function generateEdaQuestions(seed: string): EdaQuestion[] {
  const rng = createRng(`ds1-${seed}`);
  const out: EdaQuestion[] = [];

  for (let i = 0; i < 5; i++) {
    const type = i % 3;
    if (type === 0) {
      // Standard error / sample size scaling
      const sigma = rng.pick([12, 16, 20, 24, 30, 40]);
      const k = rng.pick([2, 3, 4, 5]);
      const n = k * k;
      const se = sigma / k;
      out.push({
        id: i + 1,
        kind: "numeric",
        prompt: `A skewed population has standard deviation σ = ${sigma}. You take an i.i.d. sample of size n = ${n}. What is the Standard Error of the sample mean X̄?`,
        tex: `\\sigma = ${sigma},\\quad n = ${n},\\quad \\text{SE}(\\bar{X}) = \\frac{\\sigma}{\\sqrt{n}}`,
        correctAnswer: String(se),
        tolerance: 0.05,
        explanationTex: `\\text{SE}(\\bar{X}) = \\frac{${sigma}}{\\sqrt{${n}}} = \\frac{${sigma}}{${k}} = ${se}`,
        explanation: `Standard error shrinks by √n. Even when the parent population is skewed, SE(X̄) = σ / √n = ${se}.`,
      });
    } else if (type === 1) {
      // Affine transformation Y = aX + b impact on SD
      const a = rng.pick([2, 3, 4, 5]);
      const b = rng.pick([10, 25, 50, 100]);
      const sdX = rng.pick([3, 4, 5, 6, 8]);
      const sdY = a * sdX;
      out.push({
        id: i + 1,
        kind: "numeric",
        prompt: `A feature X has standard deviation σ_X = ${sdX}. You rescale every value via Y = ${a}X + ${b}. What is the new standard deviation σ_Y?`,
        tex: `Y = ${a}X + ${b},\\quad \\sigma_X = ${sdX}`,
        correctAnswer: String(sdY),
        tolerance: 0.05,
        explanationTex: `\\sigma(aX + b) = |a|\\,\\sigma_X = ${a} \\times ${sdX} = ${sdY}`,
        explanation: `Adding a constant (+${b}) shifts the distribution without changing spread. Only multiplication by |${a}| scales the standard deviation.`,
      });
    } else {
      // Skewness & outlier intuition
      const right = rng.next() < 0.6;
      out.push({
        id: i + 1,
        kind: "choice",
        prompt: right
          ? "A startup salary dataset has 49 engineers earning $110k–$140k and 1 founder earning $4,500k. Which statement is guaranteed to be true?"
          : "A test score distribution is strongly LEFT-skewed (most students scored 90–100, with a few scores near 20). How do Mean and Median compare?",
        tex: right ? `\\text{Strongly Right-Skewed } (\\gamma_1 > 0)` : `\\text{Strongly Left-Skewed } (\\gamma_1 < 0)`,
        choices: [
          "Mean > Median",
          "Mean < Median",
          "Mean = Median",
          "IQR increases more than SD",
        ],
        correctAnswer: right ? "Mean > Median" : "Mean < Median",
        explanationTex: right ? `\\bar{x} > \\text{Median}` : `\\bar{x} < \\text{Median}`,
        explanation: right
          ? "Extreme high outliers pull the non-robust Mean strongly toward the right tail, while the Median stays anchored in the bulk of engineers."
          : "The long left tail pulls the Mean downward below the Median.",
      });
    }
  }
  return out;
}

function EdaDetectiveInner() {
  const searchParams = useSearchParams();
  const [seed, setSeed] = useState(searchParams.get("seed") || "eda1");
  const [idx, setIdx] = useState(0);
  const [inputVal, setInputVal] = useState("");
  const [submitted, setSubmitted] = useState<null | { correct: boolean; picked: string }>(null);
  const [score, setScore] = useState(0);
  const [stageMode, setStageMode] = useState(false);

  const { recordDrillAttempt, progress } = useArenaProgress();
  const questions = useMemo(() => generateEdaQuestions(seed), [seed]);
  const current = questions[idx];

  const submitAnswer = (ans: string) => {
    if (submitted) return;
    const isCorrect =
      current.kind === "choice"
        ? ans === current.correctAnswer
        : Math.abs(Number(ans) - Number(current.correctAnswer)) <= (current.tolerance ?? 0.05);
    setSubmitted({ correct: isCorrect, picked: ans });
    if (isCorrect) setScore((s) => s + 1);
    recordDrillAttempt("eda-detective", isCorrect);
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

  const newVariant = () => {
    setSeed(randomSeedTag());
    setIdx(0);
    setInputVal("");
    setSubmitted(null);
    setScore(0);
  };

  const rec = progress.drills["eda-detective"];

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-ozzy-green mb-1">
            <Link
              href="/lab/distribution-traps"
              className="text-ozzy-cyan hover:underline inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3 h-3" /> Back to DS-1 Lab
            </Link>
            <span className="text-ozzy-dim/50">|</span>
            <span>SEED: {seed}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            EDA &amp; Distribution Detective Drill
          </h1>
        </div>
        <ShareEmbedBar
          statePath={`/drill/eda-detective?seed=${encodeURIComponent(seed)}`}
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
        <p className={`text-white font-medium leading-relaxed ${stageMode ? "text-lg" : "text-base"}`}>
          {current.prompt}
        </p>
        <div className="rounded-xl bg-black/80 border border-white/10 p-4">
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
                className={`rounded-xl px-4 py-3 text-left font-mono text-sm border transition-colors ${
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
              type="number"
              step="any"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              disabled={submitted !== null}
              placeholder="Enter numeric value..."
              className="w-44 rounded-lg bg-black border border-ozzy-cyan/40 px-3 py-2 font-mono text-sm text-white focus:outline-none focus:border-ozzy-cyan tabular-nums"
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
                    <span className="text-ozzy-green">Spot On!</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-ozzy-coral" />
                    <span className="text-ozzy-coral">
                      Correct Answer: {current.correctAnswer}
                    </span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={nextQ}
                className="rounded-lg bg-ozzy-cyan px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-white transition-colors"
              >
                {idx < questions.length - 1 ? "Next Question →" : "Fresh 5-Set →"}
              </button>
            </div>
            <MathTex tex={current.explanationTex} display />
            <p className="text-xs sm:text-sm text-ozzy-dim">{current.explanation}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function EdaDetectivePage() {
  return (
    <Suspense
      fallback={
        <div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">
          Loading EDA Detective Drill...
        </div>
      }
    >
      <EdaDetectiveInner />
    </Suspense>
  );
}
