"use client";
import {pilots} from "@/lib/pilots";
import {QueryStage} from "@/components/pilot/Common";
import {BayesLab} from "@/components/pilot/Bayes";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { ArrowRight, ExternalLink, Repeat, Sparkles } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { createRng } from "@/lib/prng";

interface BayesParams {
  p: number; // Base rate P(A) in [0.001, 0.5]
  sens: number; // Sensitivity P(+|A) in [0.5, 0.999]
  fpr: number; // False positive rate P(+|A^c) in [0.001, 0.25]
}

const BAYES_PRESETS: { id: string; label: string; params: BayesParams; note: string }[] = [
  {
    id: "short91",
    label: "99% Accurate → 91% Wrong (Short)",
    params: { p: 0.001, sens: 0.99, fpr: 0.01 },
    note: "Exact @OzzyTutorials Short preset: 0.1% base rate + 99% accurate test → only 9.0% true positives (91% false alarms)!",
  },
  {
    id: "disease",
    label: "Rare Disease 1% Trap",
    params: { p: 0.01, sens: 0.99, fpr: 0.05 },
    note: "Classic Base-Rate Fallacy: 99% sensitive test, yet posterior is only ~16.7%!",
  },
  {
    id: "classic50",
    label: "99% Accurate on 1% Base Rate",
    params: { p: 0.01, sens: 0.99, fpr: 0.01 },
    note: "Equal sensitivity & specificity (99%) on 1% prevalence → Posterior = 50%!",
  },
  {
    id: "fraud",
    label: "Credit Fraud 0.2%",
    params: { p: 0.002, sens: 0.95, fpr: 0.02 },
    note: "Why high-recall fraud models still flood analysts with false alerts",
  },
  {
    id: "spam",
    label: "Spam Filter (30%)",
    params: { p: 0.3, sens: 0.94, fpr: 0.03 },
    note: "High base rate makes precision / PPV very high",
  },
];

function parseBayesParams(sp: URLSearchParams): BayesParams {
  const p = Number(sp.get("p"));
  const sens = Number(sp.get("sens"));
  const fpr = Number(sp.get("fpr"));
  return {
    p: Number.isFinite(p) && p >= 0.001 && p <= 0.5 ? p : 0.01,
    sens: Number.isFinite(sens) && sens >= 0.5 && sens <= 0.999 ? sens : 0.99,
    fpr: Number.isFinite(fpr) && fpr >= 0.001 && fpr <= 0.25 ? fpr : 0.05,
  };
}

function BayesBaseRateLabInner() {
  const searchParams = useSearchParams();
  const initial = useMemo(() => parseBayesParams(searchParams), [searchParams]);

  const [params, setParams] = useState<BayesParams>(initial);
  const [secondTest, setSecondTest] = useState(false);
  const [stageMode, setStageMode] = useState(false);
  const [mcResult, setMcResult] = useState<null | {
    trials: number;
    tp: number;
    fp: number;
    empiricalPosterior: number;
  }>(null);

  // Analytical 1st test
  const tpRate1 = params.p * params.sens;
  const fpRate1 = (1 - params.p) * params.fpr;
  const post1 = tpRate1 / (tpRate1 + fpRate1);

  // Sequential 2nd independent test uses post1 as the new prior!
  const effectivePrior = secondTest ? post1 : params.p;
  const tpRate = effectivePrior * params.sens;
  const fnRate = effectivePrior * (1 - params.sens);
  const fpRate = (1 - effectivePrior) * params.fpr;
  const posterior = tpRate / (tpRate + fpRate);

  // Exact counts out of 1,000 people for the 40x25 glowing population grid
  const TOTAL = 1000;
  const tpDots = Math.max(0, Math.round(tpRate * TOTAL));
  const fnDots = Math.max(0, Math.round(fnRate * TOTAL));
  const fpDots = Math.max(0, Math.round(fpRate * TOTAL));
  const tnDots = Math.max(0, TOTAL - tpDots - fnDots - fpDots);

  const dots = useMemo(() => {
    const arr: ("tp" | "fn" | "fp" | "tn")[] = [];
    for (let i = 0; i < tpDots; i++) arr.push("tp");
    for (let i = 0; i < fnDots; i++) arr.push("fn");
    for (let i = 0; i < fpDots; i++) arr.push("fp");
    while (arr.length < TOTAL) arr.push("tn");
    return arr.slice(0, TOTAL);
  }, [tpDots, fnDots, fpDots]);

  const runMonteCarlo = () => {
    const rng = createRng(`bayes-mc-${Date.now()}-${Math.random()}`);
    const trials = 10000;
    let tp = 0;
    let fp = 0;
    for (let i = 0; i < trials; i++) {
      const hasCondition = rng.next() < effectivePrior;
      if (hasCondition) {
        if (rng.next() < params.sens) tp++;
      } else {
        if (rng.next() < params.fpr) fp++;
      }
    }
    const empiricalPosterior = tp + fp > 0 ? tp / (tp + fp) : 0;
    setMcResult({ trials, tp, fp, empiricalPosterior });
  };

  const statePath = `/lab/bayes-base-rate?p=${params.p.toFixed(3)}&sens=${params.sens.toFixed(
    3
  )}&fpr=${params.fpr.toFixed(3)}`;

  const bayesTex = `P(A \\mid +) = \\frac{${params.sens.toFixed(3)} \\times ${effectivePrior.toFixed(
    3
  )}}{${params.sens.toFixed(3)} \\times ${effectivePrior.toFixed(3)} + ${params.fpr.toFixed(
    3
  )} \\times ${(1 - effectivePrior).toFixed(3)}} = ${(posterior * 100).toFixed(1)}\\%`;

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-ozzy-green mb-1">
            <span>DS-2 · INTERACTIVE VISUAL LAB</span>
            <span className="text-ozzy-dim/50">|</span>
            <Link
              href="/drill/bayes-arena"
              className="text-ozzy-cyan hover:underline inline-flex items-center gap-1"
            >
              Switch to Bayes Interview Drill <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Bayes&apos; Theorem &amp; The Base-Rate Fallacy
          </h1>
          <div className="mt-2">
            <a
              href="https://www.youtube.com/shorts/KK_bEibHUfs"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-ozzy-coral/40 bg-ozzy-coral/10 px-3 py-1 text-xs font-medium text-ozzy-coral hover:bg-ozzy-coral/20 transition-colors"
            >
              Watch the 60s Short <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
        <ShareEmbedBar
          statePath={statePath}
          stageMode={stageMode}
          onToggleStageMode={() => setStageMode((v) => !v)}
          onReset={() => {
            setParams(BAYES_PRESETS[0].params);
            setSecondTest(false);
            setMcResult(null);
          }}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 1,000-Dot Population Matrix */}
        <div
          className={`ozzy-panel rounded-2xl p-4 sm:p-5 space-y-4 ${
            stageMode ? "lg:col-span-8" : "lg:col-span-7"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-display font-semibold text-white">
              1,000-Person Natural Frequency Population Grid (40 × 25)
            </span>
            <span className="font-mono text-ozzy-dim tabular-nums">
              {secondTest ? "After 2nd Independent Positive Test" : "After 1st Positive Test"}
            </span>
          </div>

          <div className="rounded-xl bg-black border border-ozzy-cyan/20 p-3 sm:p-4">
            <svg viewBox="0 0 600 375" className="w-full h-auto">
              {dots.map((kind, i) => {
                const col = i % 40;
                const row = Math.floor(i / 40);
                const cx = 10 + col * 14.8;
                const cy = 10 + row * 14.8;
                if (kind === "tp") {
                  return (
                    <g key={i}>
                      <circle cx={cx} cy={cy} r={6.2} fill="rgba(0,255,136,0.22)" />
                      <circle cx={cx} cy={cy} r={4.2} fill="#00FF88" />
                    </g>
                  );
                }
                if (kind === "fp") {
                  return (
                    <g key={i}>
                      <circle cx={cx} cy={cy} r={6.2} fill="rgba(255,92,138,0.22)" />
                      <circle cx={cx} cy={cy} r={4.2} fill="#FF5C8A" />
                    </g>
                  );
                }
                if (kind === "fn") {
                  return (
                    <circle
                      key={i}
                      cx={cx}
                      cy={cy}
                      r={4}
                      fill="#000000"
                      stroke="#00D9FF"
                      strokeWidth={1.8}
                    />
                  );
                }
                return <circle key={i} cx={cx} cy={cy} r={2.8} fill="#1E293B" />;
              })}
            </svg>
          </div>

          {/* Semantic Legend + Exact Counts */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
            <div className="rounded-lg bg-black/70 border border-ozzy-green/35 p-2.5">
              <div className="text-ozzy-green">● True Positives</div>
              <div className="text-white text-base font-bold tabular-nums">{tpDots}</div>
            </div>
            <div className="rounded-lg bg-black/70 border border-ozzy-coral/35 p-2.5">
              <div className="text-ozzy-coral">● False Positives</div>
              <div className="text-white text-base font-bold tabular-nums">{fpDots}</div>
            </div>
            <div className="rounded-lg bg-black/70 border border-ozzy-cyan/35 p-2.5">
              <div className="text-ozzy-cyan">○ False Negatives</div>
              <div className="text-white text-base font-bold tabular-nums">{fnDots}</div>
            </div>
            <div className="rounded-lg bg-black/70 border border-white/10 p-2.5">
              <div className="text-ozzy-dim">● True Negatives</div>
              <div className="text-ozzy-dim text-base font-bold tabular-nums">{tnDots}</div>
            </div>
          </div>

          {/* Live Formula */}
          <div className="rounded-xl bg-black/80 border border-white/10 p-3">
            <MathTex tex={bayesTex} display className={stageMode ? "text-lg" : "text-sm sm:text-base"} />
          </div>
        </div>

        {/* Right Controls & Sequential Updating */}
        <div className={`space-y-4 ${stageMode ? "lg:col-span-4" : "lg:col-span-5"}`}>
          {/* Presets */}
          <div className="ozzy-panel rounded-2xl p-4 space-y-3">
            <h2 className="font-display text-xs uppercase tracking-wider text-ozzy-dim font-semibold">
              Classic Paradox Presets
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {BAYES_PRESETS.map((pr) => (
                <button
                  key={pr.id}
                  type="button"
                  onClick={() => {
                    setParams(pr.params);
                    setSecondTest(false);
                    setMcResult(null);
                  }}
                  title={pr.note}
                  className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-ozzy-dim hover:text-white hover:border-ozzy-cyan/50 transition-colors"
                >
                  {pr.label}
                </button>
              ))}
            </div>
          </div>

          {/* Sliders */}
          <div className="ozzy-panel rounded-2xl p-4 space-y-3.5">
            <h2 className="font-display text-xs uppercase tracking-wider text-ozzy-dim font-semibold">
              Parameters
            </h2>

            <div className="space-y-1">
              <div className="flex justify-between text-xs font-mono">
                <span className="text-ozzy-cyan">Base Rate / Prevalence P(A)</span>
                <span className="text-white font-bold tabular-nums">
                  {(params.p * 100).toFixed(1)}%
                </span>
              </div>
              <input
                type="range"
                min={0.001}
                max={0.5}
                step={0.001}
                value={params.p}
                onChange={(e) => {
                  setParams((prev) => ({ ...prev, p: Number(e.target.value) }));
                  setMcResult(null);
                }}
                className="ozzy-slider"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs font-mono">
                <span className="text-ozzy-green">Sensitivity / Recall P(+ | A)</span>
                <span className="text-white font-bold tabular-nums">
                  {(params.sens * 100).toFixed(1)}%
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={0.999}
                step={0.001}
                value={params.sens}
                onChange={(e) => {
                  setParams((prev) => ({ ...prev, sens: Number(e.target.value) }));
                  setMcResult(null);
                }}
                className="ozzy-slider ozzy-slider-green"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs font-mono">
                <span className="text-ozzy-coral">False-Positive Rate P(+ | Aᶜ)</span>
                <span className="text-white font-bold tabular-nums">
                  {(params.fpr * 100).toFixed(1)}%
                </span>
              </div>
              <input
                type="range"
                min={0.001}
                max={0.25}
                step={0.001}
                value={params.fpr}
                onChange={(e) => {
                  setParams((prev) => ({ ...prev, fpr: Number(e.target.value) }));
                  setMcResult(null);
                }}
                className="ozzy-slider ozzy-slider-coral"
              />
            </div>

            {/* Sequential 2nd Test Toggle */}
            <button
              type="button"
              onClick={() => {
                setSecondTest((v) => !v);
                setMcResult(null);
              }}
              className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold border transition-colors ${
                secondTest
                  ? "bg-ozzy-green/20 border-ozzy-green text-ozzy-green"
                  : "bg-white/5 border-ozzy-cyan/35 text-ozzy-cyan hover:bg-ozzy-cyan/15"
              }`}
            >
              <Repeat className="w-4 h-4" />
              {secondTest
                ? "2nd Independent Test Active (Prior = 1st Posterior)"
                : "Run 2nd Independent Positive Test (Sequential Update)"}
            </button>
          </div>

          {/* Posterior Verdict & Monte Carlo */}
          <div
            className={`rounded-2xl p-4 space-y-3 ${
              posterior < 0.5 ? "ozzy-panel-coral" : "ozzy-panel-green"
            }`}
          >
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-display uppercase tracking-wider text-ozzy-dim">
                True Posterior P(A | +)
              </span>
              <span
                className={`font-mono text-3xl font-bold tabular-nums ${
                  posterior < 0.5 ? "text-ozzy-coral" : "text-ozzy-green"
                }`}
              >
                {(posterior * 100).toFixed(1)}%
              </span>
            </div>
            <p className="text-xs text-ozzy-dim/90 leading-relaxed">
              Out of{" "}
              <strong className="text-white tabular-nums">{tpDots + fpDots}</strong> total
              positive alarms in 1,000 people,{" "}
              <strong className="text-ozzy-green tabular-nums">{tpDots}</strong> are true
              positives and{" "}
              <strong className="text-ozzy-coral tabular-nums">{fpDots}</strong> are false
              alarms.
            </p>

            <button
              type="button"
              onClick={runMonteCarlo}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-ozzy-cyan px-3.5 py-2 text-xs font-semibold text-black hover:bg-white transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" /> Simulate 10,000 Random Trials
            </button>

            {mcResult && (
              <div className="rounded-xl bg-black/75 border border-ozzy-cyan/30 p-3 text-xs font-mono space-y-1 tabular-nums">
                <div className="text-ozzy-cyan">
                  10,000-Trial Monte Carlo: {mcResult.tp} TP / {mcResult.tp + mcResult.fp} Positives
                </div>
                <div className="text-white">
                  Empirical P(A | +) ={" "}
                  <span className="text-ozzy-green font-bold">
                    {(mcResult.empiricalPosterior * 100).toFixed(2)}%
                  </span>{" "}
                  (Exact: {(posterior * 100).toFixed(2)}%)
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function BayesBaseRateLabPage() {
  if(pilots)return <QueryStage component={BayesLab}/>;
  return (
    <Suspense
      fallback={
        <div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">
          Loading Bayes &amp; Base-Rate Fallacy Lab...
        </div>
      }
    >
      <BayesBaseRateLabInner />
    </Suspense>
  );
}
