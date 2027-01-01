"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { SearchParamsStage, type ParamsLike } from "@/components/pilot/Common";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { createRng, randomSeedTag } from "@/lib/prng";
import { useArenaProgress } from "@/lib/progressStore";

interface BayesDrillQuestion {
  id: number;
  title: string;
  prompt: string;
  p: number;
  sens: number;
  fpr: number;
  exactPct: number;
  formulaTex: string;
  explanation: string;
}

function generateBayesQuestions(seed: string): BayesDrillQuestion[] {
  const rng = createRng(`ds2-${seed}`);
  const templates = [
    {
      title: "Medical Screening Precision",
      make: () => {
        const p = rng.pick([0.01, 0.02, 0.05, 0.1]);
        const sens = rng.pick([0.9, 0.95, 0.99]);
        const fpr = rng.pick([0.01, 0.02, 0.05, 0.1]);
        const post = (p * sens) / (p * sens + (1 - p) * fpr);
        return {
          prompt: `A condition affects ${(p * 100).toFixed(
            0
          )}% of the population. A diagnostic test has ${(sens * 100).toFixed(
            0
          )}% sensitivity and a ${(fpr * 100).toFixed(
            0
          )}% false-positive rate. If a random person tests positive, what is P(Condition | +) in %?`,
          p,
          sens,
          fpr,
          exactPct: post * 100,
        };
      },
    },
    {
      title: "ML Fraud Classifier (PPV)",
      make: () => {
        const p = rng.pick([0.005, 0.01, 0.02]);
        const sens = rng.pick([0.8, 0.9, 0.95]);
        const fpr = rng.pick([0.01, 0.02, 0.04]);
        const post = (p * sens) / (p * sens + (1 - p) * fpr);
        return {
          prompt: `Only ${(p * 100).toFixed(
            1
          )}% of transactions are fraudulent. Your ML model catches ${(sens * 100).toFixed(
            0
          )}% of fraud (recall) while falsely flagging ${(fpr * 100).toFixed(
            0
          )}% of legitimate transactions. What is the model's precision P(Fraud | Flagged) in %?`,
          p,
          sens,
          fpr,
          exactPct: post * 100,
        };
      },
    },
    {
      title: "Quant Coin Urn Interview Classic",
      make: () => {
        const totalCoins = rng.pick([5, 10, 20]);
        const flips = rng.pick([2, 3]);
        const p = 1 / totalCoins;
        const sens = 1.0; // Double-headed coin always flips heads
        const fpr = Math.pow(0.5, flips); // Fair coin flipping `flips` heads in a row
        const post = (p * sens) / (p * sens + (1 - p) * fpr);
        return {
          prompt: `A bag holds ${totalCoins} coins: 1 is double-headed and ${
            totalCoins - 1
          } are fair. You draw a random coin and flip ${flips} consecutive Heads. What is the probability (%) you drew the double-headed coin?`,
          p,
          sens,
          fpr,
          exactPct: post * 100,
        };
      },
    },
  ];

  const out: BayesDrillQuestion[] = [];
  for (let i = 0; i < 5; i++) {
    const t = templates[i % templates.length];
    const data = t.make();
    const tp = data.p * data.sens;
    const fp = (1 - data.p) * data.fpr;
    out.push({
      id: i + 1,
      title: t.title,
      ...data,
      formulaTex: `P(A \\mid +) = \\frac{${data.sens.toFixed(3)} \\cdot ${data.p.toFixed(
        3
      )}}{${data.sens.toFixed(3)} \\cdot ${data.p.toFixed(3)} + ${data.fpr.toFixed(3)} \\cdot ${(
        1 - data.p
      ).toFixed(3)}} = ${data.exactPct.toFixed(1)}\\%`,
      explanation: `Per 1,000 cases, expect ~${Math.round(tp * 1000)} True Positives (green) vs ~${Math.round(
        fp * 1000
      )} False Positives (coral), yielding ${data.exactPct.toFixed(1)}%.`,
    });
  }
  return out;
}

function MiniDotReveal({ p, sens, fpr }: { p: number; sens: number; fpr: number }) {
  const tp = Math.round(p * sens * 200);
  const fp = Math.round((1 - p) * fpr * 200);
  const dots: ("tp" | "fp" | "other")[] = [];
  for (let i = 0; i < tp; i++) dots.push("tp");
  for (let i = 0; i < fp; i++) dots.push("fp");
  while (dots.length < 200) dots.push("other");

  return (
    <div className="frame p-2 max-w-[340px] w-full">
      <svg viewBox="0 0 320 160" className="w-full" role="img" aria-label="Expected outcomes out of 200. Green true positives, coral false positives.">
        {dots.slice(0, 200).map((d, i) => {
          const col = i % 20;
          const row = Math.floor(i / 20);
          return (
            <circle
              key={i}
              cx={12 + col * 15.5}
              cy={12 + row * 14.8}
              r={d === "other" ? 2.6 : 4.2}
              fill={d === "tp" ? "var(--lasso)" : d === "fp" ? "var(--ols)" : "#293243"}
            />
          );
        })}
      </svg>
    </div>
  );
}

function BayesArenaInner({ searchParams }: { searchParams: ParamsLike }) {
  const [seed, setSeed] = useState(searchParams.get("seed") || "bayes1");
  const [idx, setIdx] = useState(0);
  const [inputPct, setInputPct] = useState("");
  const [submitted, setSubmitted] = useState<null | { correct: boolean; diff: number }>(null);
  const [score, setScore] = useState(0);
  const [stageMode, setStageMode] = useState(false);

  const { recordDrillAttempt, progress } = useArenaProgress();
  const questions = useMemo(() => generateBayesQuestions(seed), [seed]);
  const current = questions[idx];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitted || inputPct.trim() === "") return;
    const val = Number(inputPct);
    const diff = Math.abs(val - current.exactPct);
    const isCorrect = Number.isFinite(val) && diff <= 1.0; // ±1.0% tolerance
    setSubmitted({ correct: isCorrect, diff });
    if (isCorrect) setScore((s) => s + 1);
    recordDrillAttempt("bayes-arena", isCorrect);
  };

  const handleNext = () => {
    if (idx < questions.length - 1) {
      setIdx((i) => i + 1);
      setInputPct("");
      setSubmitted(null);
    } else {
      newVariant();
    }
  };

  const newVariant = () => {
    setSeed(randomSeedTag());
    setIdx(0);
    setInputPct("");
    setSubmitted(null);
    setScore(0);
  };

  const rec = progress.drills["bayes-arena"];

  return (
    <div data-stage={stageMode} className="space-y-5 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-ozzy-green mb-1">
            <Link
              href="/lab/bayes-base-rate"
              className="text-ozzy-cyan hover:underline inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3 h-3" /> Back to DS-2 Bayes Lab
            </Link>
            <span className="text-ozzy-dim/50">|</span>
            <span>SEED: {seed}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Bayes &amp; Conditional Odds Arena
          </h1>
        </div>
        <ShareEmbedBar
          statePath={`/drill/bayes-arena?seed=${encodeURIComponent(seed)}`}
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
        <div className="text-xs font-mono text-ozzy-cyan uppercase tracking-wider">
          {current.title}
        </div>
        <p className={`text-white font-medium leading-relaxed ${stageMode ? "text-lg" : "text-base"}`}>
          {current.prompt}
        </p>

        <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-3">
          <label className="font-mono text-sm text-ozzy-green">Posterior (%):</label>
          <input
            type="number"
            step="0.1"
            min={0}
            max={100}
            value={inputPct}
            onChange={(e) => setInputPct(e.target.value)}
            disabled={submitted !== null}
            placeholder="e.g. 16.7"
            className="w-36 rounded-lg bg-black border border-ozzy-cyan/40 px-3 py-2 font-mono text-sm text-white focus:outline-none focus:border-ozzy-cyan tabular-nums"
          />
          <span className="text-xs text-ozzy-dim">(±1.0% tolerance accepted)</span>
          {submitted === null ? (
            <button
              type="submit"
              className="rounded-lg bg-ozzy-green px-4 py-2 text-xs sm:text-sm font-semibold text-black hover:bg-white transition-colors"
            >
              Check Posterior
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNext}
              className="rounded-lg bg-ozzy-cyan px-4 py-2 text-xs sm:text-sm font-semibold text-black hover:bg-white transition-colors"
            >
              {idx < questions.length - 1 ? "Next Problem →" : "Fresh 5-Set →"}
            </button>
          )}
        </form>

        {submitted && (
          <div
            className={`rounded-xl p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center ${
              submitted.correct ? "ozzy-panel-green" : "ozzy-panel-coral"
            }`}
          >
            <div className="md:col-span-7 space-y-2">
              <div className="flex items-center gap-2 font-display font-semibold text-sm">
                {submitted.correct ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-ozzy-green" />
                    <span className="text-ozzy-green">
                      Calibrated! Exact answer: {current.exactPct.toFixed(1)}%
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-ozzy-coral" />
                    <span className="text-ozzy-coral">
                      Exact answer is {current.exactPct.toFixed(1)}% (off by {submitted.diff.toFixed(1)}%)
                    </span>
                  </>
                )}
              </div>
              <MathTex tex={current.formulaTex} display />
              <p className="text-xs sm:text-sm text-ozzy-dim">{current.explanation}</p>
            </div>
            <div className="md:col-span-5 flex flex-col items-center gap-1">
              <MiniDotReveal p={current.p} sens={current.sens} fpr={current.fpr} />
              <span className="text-[11px] font-mono text-ozzy-dim">
                Green = True Positive · Coral = False Positive
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function BayesArenaPage() {
  return (
    <SearchParamsStage
      render={(searchParams) => (
        <BayesArenaInner key={searchParams.toString()} searchParams={searchParams} />
      )}
    />
  );
}
