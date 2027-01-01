"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { SearchParamsStage, type ParamsLike } from "@/components/pilot/Common";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { createRng, randomSeedTag } from "@/lib/prng";
import { useArenaProgress } from "@/lib/progressStore";

interface HypQuestion {
  id: number;
  kind: "numeric" | "choice";
  prompt: string;
  tex: string;
  choices?: string[];
  correctAnswer: string;
  explanationTex: string;
  explanation: string;
}

function generateHypQuestions(seed: string): HypQuestion[] {
  const rng = createRng(`ds4-${seed}`);
  const out: HypQuestion[] = [];

  for (let i = 0; i < 5; i++) {
    const type = i % 3;
    if (type === 0) {
      // Sample size scaling when MDE is cut by factor k -> n scales by k^2
      const baseN = rng.pick([200, 500, 1000, 2000]);
      const factor = rng.pick([2, 3]);
      const newN = baseN * factor * factor;
      out.push({
        id: i + 1,
        kind: "numeric",
        prompt: `An A/B test requires n = ${baseN} users per variant to detect a Minimum Detectable Effect (MDE) of Δ at 80% power. If you want to detect an effect ${factor}× smaller (Δ/${factor}) at the same power and α, how many users per variant are required?`,
        tex: `n \\propto \\frac{1}{\\text{MDE}^2}`,
        correctAnswer: String(newN),
        explanationTex: `n_{\\text{new}} = ${factor}^2 \\times ${baseN} = ${newN}`,
        explanation: `Required sample size scales inversely with the SQUARE of the MDE. Detecting a ${factor}× smaller lift costs ${factor * factor}× as much traffic.`,
      });
    } else if (type === 1) {
      // Z-statistic calculation
      const diff = rng.pick([4, 6, 8, 10]);
      const se = rng.pick([2, 2.5, 4]);
      const z = diff / se;
      out.push({
        id: i + 1,
        kind: "numeric",
        prompt: `In a large-sample A/B test, the observed lift is Δ̂ = ${diff} with Standard Error SE = ${se}. What is the z-statistic?`,
        tex: `z = \\frac{\\hat{\\Delta} - 0}{\\text{SE}} = \\frac{${diff}}{${se}}`,
        correctAnswer: String(z),
        explanationTex: `z = \\frac{${diff}}{${se}} = ${z}`,
        explanation:
          Math.abs(z) >= 1.96
            ? `|z| = ${z} ≥ 1.96, so this result is statistically significant at the two-sided α = 0.05 level.`
            : `|z| = ${z} < 1.96, so we fail to reject H₀ at α = 0.05.`,
      });
    } else {
      // Peeking / Power conceptual trap
      const trap = rng.next() < 0.5;
      out.push({
        id: i + 1,
        kind: "choice",
        prompt: trap
          ? "A product manager checks a fixed-horizon A/B test (α = 0.05) every morning for 14 days and ships the feature the first morning p < 0.05. What happens to the true Type I (false positive) error rate?"
          : "Holding sample size n and effect size fixed, if you tighten your significance threshold from α = 0.05 to α = 0.01, what happens to Statistical Power (1 − β)?",
        tex: trap ? `\\text{Repeated Peeking under } H_0` : `\\alpha: 0.05 \\to 0.01`,
        choices: trap
          ? [
              "It inflates well above 5% (often 20%–30%+)",
              "It stays exactly 5%",
              "It shrinks below 5%",
              "Only Type II error changes",
            ]
          : [
              "Power decreases (harder to detect true effects)",
              "Power increases",
              "Power stays unchanged",
              "Effect size doubles",
            ],
        correctAnswer: trap
          ? "It inflates well above 5% (often 20%–30%+)"
          : "Power decreases (harder to detect true effects)",
        explanationTex: trap ? `P(\\text{any peek } p < 0.05 \\mid H_0) \\gg 0.05` : `\\alpha \\downarrow \\implies \\beta \\uparrow \\implies (1-\\beta)\\downarrow`,
        explanation: trap
          ? "Continuous peeking without sequential alpha-spending boundaries gives random noise multiple chances to cross p < 0.05."
          : "Requiring stronger evidence to reject H₀ reduces false positives (α) at the direct cost of missing more real effects (higher β, lower power).",
      });
    }
  }
  return out;
}

function HypothesisDecisionArenaInner({ searchParams }: { searchParams: ParamsLike }) {
  const [seed, setSeed] = useState(searchParams.get("seed") || "ab1");
  const [idx, setIdx] = useState(0);
  const [inputVal, setInputVal] = useState("");
  const [submitted, setSubmitted] = useState<null | { correct: boolean; picked: string }>(null);
  const [score, setScore] = useState(0);
  const [stageMode, setStageMode] = useState(false);

  const { recordDrillAttempt, progress } = useArenaProgress();
  const questions = useMemo(() => generateHypQuestions(seed), [seed]);
  const current = questions[idx];

  const submitAnswer = (ans: string) => {
    if (submitted) return;
    const isCorrect =
      current.kind === "choice"
        ? ans === current.correctAnswer
        : Math.abs(Number(ans) - Number(current.correctAnswer)) < 0.05;
    setSubmitted({ correct: isCorrect, picked: ans });
    if (isCorrect) setScore((s) => s + 1);
    recordDrillAttempt("hypothesis-decision-arena", isCorrect);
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

  const rec = progress.drills["hypothesis-decision-arena"];

  return (
    <div data-stage={stageMode} className="space-y-5 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-ozzy-green mb-1">
            <Link href="/lab/ab-testing-power" className="text-ozzy-cyan hover:underline inline-flex items-center gap-1">
              <ArrowLeft className="w-3 h-3" /> Back to DS-4 Power &amp; A/B Lab
            </Link>
            <span className="text-ozzy-dim/50">|</span>
            <span>SEED: {seed}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Hypothesis Testing &amp; A/B Decision Arena
          </h1>
        </div>
        <ShareEmbedBar
          statePath={`/drill/hypothesis-decision-arena?seed=${encodeURIComponent(seed)}`}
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
                className={`rounded-xl px-4 py-3 text-left text-xs sm:text-sm font-mono border transition-colors ${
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
              className="w-44 rounded-lg bg-black border border-ozzy-cyan/40 px-3 py-2 font-mono text-sm text-white tabular-nums"
            />
            {submitted === null && (
              <button type="submit" className="rounded-lg bg-ozzy-green px-4 py-2 text-xs sm:text-sm font-semibold text-black hover:bg-white transition-colors">
                Check Answer
              </button>
            )}
          </form>
        )}

        {submitted && (
          <div className={`rounded-xl p-4 space-y-2.5 ${submitted.correct ? "ozzy-panel-green" : "ozzy-panel-coral"}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display font-semibold text-sm">
                {submitted.correct ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-ozzy-green" />
                    <span className="text-ozzy-green">Correct Decision!</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-ozzy-coral" />
                    <span className="text-ozzy-coral">Answer: {current.correctAnswer}</span>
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

export default function HypothesisDecisionArenaPage() {
  return (
    <SearchParamsStage
      render={(searchParams) => (
        <HypothesisDecisionArenaInner key={searchParams.toString()} searchParams={searchParams} />
      )}
    />
  );
}
