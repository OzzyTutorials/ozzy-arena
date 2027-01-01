"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { ArrowRight, BarChart3, RefreshCw, Scale, ShieldAlert } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { classroomPath } from "@/lib/classroom";
import {
  type ConfidenceLabPreset,
  computeNormalCI,
  computeNormalCredibleInterval,
  normalPdf,
  parseConfidencePreset,
  simulateCoverageExperiment,
  waldProportionCI,
  wilsonProportionCI,
} from "@/lib/confidenceIntervals";
import { randomSeedTag } from "@/lib/prng";
import { OZZY_COLORS } from "@/lib/theme";

const DEFAULT_SEED = "ci-100";

function parseClampedFloat(
  raw: string | null,
  min: number,
  max: number,
  fallback: number
): number {
  if (raw === null || raw.trim() === "") return fallback;
  const val = Number(raw);
  if (!Number.isFinite(val) || val < min || val > max) return fallback;
  return val;
}

function parseClampedInt(
  raw: string | null,
  min: number,
  max: number,
  fallback: number
): number {
  if (raw === null || raw.trim() === "") return fallback;
  const val = Number(raw);
  if (!Number.isInteger(val) || val < min || val > max) return fallback;
  return val;
}

function fmtPct(value: number, digits = 1): string {
  return `${(value * 100).toFixed(digits)}%`;
}

function fmtNum(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return value > 0 ? "∞" : value < 0 ? "−∞" : "0";
  return value.toFixed(digits);
}

const PRESET_TABS: { id: ConfidenceLabPreset; label: string; shortLabel: string }[] = [
  { id: "misconception-100", label: "100 Intervals (Coverage)", shortLabel: "100 Intervals" },
  { id: "wald-zero-trap", label: "Wald 0/20 Trap vs Wilson", shortLabel: "Wald vs Wilson" },
  { id: "bayes-shrinkage", label: "Bayesian Shrinkage", shortLabel: "Bayes Shrinkage" },
];

function ConfidenceIntervalsLabInner() {
  const searchParams = useSearchParams();
  const embed = searchParams.get("embed") === "1";

  const initialPreset = parseConfidencePreset(searchParams.get("preset"));
  const initialStage = searchParams.get("stage") === "1";
  const initialSeed = (searchParams.get("seed") || DEFAULT_SEED).slice(0, 24) || DEFAULT_SEED;

  const [preset, setPreset] = useState<ConfidenceLabPreset>(initialPreset);
  const [stageMode, setStageMode] = useState<boolean>(initialStage);

  // Shared confidence / credible level
  const [level, setLevel] = useState<number>(() =>
    parseClampedFloat(searchParams.get("level"), 0.55, 0.999, 0.95)
  );

  // Tab 1: Frequentist Coverage Experiment (100 intervals)
  const [seed, setSeed] = useState<string>(initialSeed);
  const [trueMean, setTrueMean] = useState<number>(() =>
    parseClampedFloat(searchParams.get("mean"), -100, 200, 50)
  );
  const [sigma, setSigma] = useState<number>(() =>
    parseClampedFloat(searchParams.get("sigma"), 0, 100, 10)
  );
  const [covN, setCovN] = useState<number>(() =>
    parseClampedInt(searchParams.get("n"), 1, 1000, 25)
  );

  // Tab 2: Wald vs Wilson proportion CI
  const [propN, setPropN] = useState<number>(() =>
    parseClampedInt(searchParams.get("pn"), 1, 500, 20)
  );
  const [successes, setSuccesses] = useState<number>(() =>
    Math.min(
      parseClampedInt(searchParams.get("pn"), 1, 500, 20),
      parseClampedInt(searchParams.get("k"), 0, 500, 0)
    )
  );

  // Tab 3: Conjugate Normal-Normal Bayesian Shrinkage
  const [priorMean, setPriorMean] = useState<number>(() =>
    parseClampedFloat(searchParams.get("pMean"), -100, 200, 50)
  );
  const [priorSd, setPriorSd] = useState<number>(() =>
    parseClampedFloat(searchParams.get("pSd"), 0.5, 50, 4)
  );
  const [flatPrior, setFlatPrior] = useState<boolean>(
    searchParams.get("flat") === "1"
  );
  const [bayesSampleMean, setBayesSampleMean] = useState<number>(() =>
    parseClampedFloat(searchParams.get("xbar"), -100, 200, 66)
  );
  const [bayesSigma, setBayesSigma] = useState<number>(() =>
    parseClampedFloat(searchParams.get("bSigma"), 0, 100, 12)
  );
  const [bayesN, setBayesN] = useState<number>(() =>
    parseClampedInt(searchParams.get("bn"), 1, 1000, 4)
  );

  const coverage = useMemo(
    () =>
      simulateCoverageExperiment(seed, {
        trueMean,
        sigma,
        n: covN,
        level,
        trials: 100,
      }),
    [seed, trueMean, sigma, covN, level]
  );

  const refCI = useMemo(
    () => computeNormalCI(trueMean, sigma, covN, level),
    [trueMean, sigma, covN, level]
  );

  const quadCI = useMemo(
    () => computeNormalCI(trueMean, sigma, covN * 4, level),
    [trueMean, sigma, covN, level]
  );

  const safeSuccesses = Math.max(0, Math.min(propN, successes));
  const wald = useMemo(
    () => waldProportionCI(safeSuccesses, propN, level),
    [safeSuccesses, propN, level]
  );
  const wilson = useMemo(
    () => wilsonProportionCI(safeSuccesses, propN, level),
    [safeSuccesses, propN, level]
  );

  const effectivePriorSd = flatPrior ? Infinity : priorSd;
  const bayesResult = useMemo(
    () =>
      computeNormalCredibleInterval(
        priorMean,
        effectivePriorSd,
        bayesSampleMean,
        bayesSigma,
        bayesN,
        level
      ),
    [priorMean, effectivePriorSd, bayesSampleMean, bayesSigma, bayesN, level]
  );

  const freqForBayes = useMemo(
    () => computeNormalCI(bayesSampleMean, bayesSigma, bayesN, level),
    [bayesSampleMean, bayesSigma, bayesN, level]
  );

  // SVG plot geometry for 100 simulated intervals
  const coveragePlot = useMemo(() => {
    const W = 640;
    const H = 430;
    const padL = 36;
    const padR = 24;
    const padT = 26;
    const padB = 34;
    const se = sigma === 0 ? 1 : sigma / Math.sqrt(covN);
    const halfSpan = Math.max(refCI.marginOfError * 2.2, se * 4.2, 2);
    let minX = trueMean - halfSpan;
    let maxX = trueMean + halfSpan;
    for (const iv of coverage.intervals) {
      if (iv.lower < minX) minX = iv.lower;
      if (iv.upper > maxX) maxX = iv.upper;
    }
    const span = Math.max(1e-6, maxX - minX);
    const mapX = (x: number) => padL + ((x - minX) / span) * (W - padL - padR);
    const rowStep = (H - padT - padB) / coverage.intervals.length;
    const mapY = (idx: number) => padT + (idx + 0.5) * rowStep;

    const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const val = minX + t * span;
      return { val, x: mapX(val) };
    });

    return { W, H, padL, padR, padT, padB, mapX, mapY, trueX: mapX(trueMean), ticks };
  }, [coverage.intervals, covN, refCI.marginOfError, sigma, trueMean]);

  // SVG geometry for Wald vs Wilson comparison
  const propPlot = useMemo(() => {
    const W = 640;
    const H = 196;
    const padL = 42;
    const padR = 28;
    const minP = wald.lower < 0 ? Math.min(-0.1, wald.lower - 0.03) : -0.06;
    const maxP = wald.upper > 1 ? Math.max(1.1, wald.upper + 0.03) : 1.06;
    const mapX = (p: number) => padL + ((p - minP) / (maxP - minP)) * (W - padL - padR);
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((p) => ({ p, x: mapX(p) }));
    return { W, H, mapX, ticks, zeroX: mapX(0), oneX: mapX(1) };
  }, [wald.lower, wald.upper]);

  // SVG density curves for Bayesian shrinkage
  const bayesPlot = useMemo(() => {
    const W = 640;
    const H = 268;
    const padL = 34;
    const padR = 24;
    const padT = 22;
    const axisY = 200;

    const dataSe = bayesSigma === 0 ? 0.25 : bayesSigma / Math.sqrt(bayesN);
    const postSd = bayesResult.posteriorSd === 0 ? 0.25 : bayesResult.posteriorSd;
    const spreads: number[] = [
      bayesSampleMean - 3.5 * dataSe,
      bayesSampleMean + 3.5 * dataSe,
      bayesResult.posteriorMean - 3.5 * postSd,
      bayesResult.posteriorMean + 3.5 * postSd,
    ];
    if (!flatPrior) {
      spreads.push(priorMean - 3 * priorSd, priorMean + 3 * priorSd);
    }
    const minX = Math.min(...spreads);
    const maxX = Math.max(...spreads);
    const span = Math.max(1e-3, maxX - minX);
    const mapX = (x: number) => padL + ((x - minX) / span) * (W - padL - padR);

    const steps = 140;
    let peak = 0;
    const samplePts: { x: number; prior: number; like: number; post: number }[] = [];
    for (let i = 0; i <= steps; i++) {
      const x = minX + (i / steps) * span;
      const pr = flatPrior ? 0 : normalPdf(x, priorMean, priorSd);
      const lk = bayesSigma === 0 ? 0 : normalPdf(x, bayesSampleMean, dataSe);
      const po = bayesResult.posteriorSd === 0 ? 0 : normalPdf(x, bayesResult.posteriorMean, postSd);
      if (pr > peak) peak = pr;
      if (lk > peak) peak = lk;
      if (po > peak) peak = po;
      samplePts.push({ x, prior: pr, like: lk, post: po });
    }
    if (peak === 0) peak = 1;
    const mapY = (y: number) => axisY - (y / (peak * 1.12)) * (axisY - padT);

    const buildPath = (fn: (pt: (typeof samplePts)[number]) => number) =>
      `M ${samplePts.map((pt) => `${mapX(pt.x).toFixed(1)},${mapY(fn(pt)).toFixed(1)}`).join(" L ")}`;

    const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const val = minX + t * span;
      return { val, x: mapX(val) };
    });

    return {
      W,
      H,
      padL,
      padR,
      axisY,
      mapX,
      mapY,
      ticks,
      priorPath: flatPrior
        ? `M ${padL},${(axisY - 22).toFixed(1)} L ${W - padR},${(axisY - 22).toFixed(1)}`
        : buildPath((pt) => pt.prior),
      likePath: bayesSigma === 0 ? "" : buildPath((pt) => pt.like),
      postPath: bayesResult.posteriorSd === 0 ? "" : buildPath((pt) => pt.post),
      priorZeroLine: mapX(priorMean),
      dataLine: mapX(bayesSampleMean),
      postLine: mapX(bayesResult.posteriorMean),
    };
  }, [bayesN, bayesResult.posteriorMean, bayesResult.posteriorSd, bayesSampleMean, bayesSigma, flatPrior, priorMean, priorSd]);

  const statePath = useMemo(() => {
    const params = new URLSearchParams({ preset });
    if (stageMode) params.set("stage", "1");
    if (level !== 0.95) params.set("level", level.toFixed(3));
    if (preset === "misconception-100") {
      params.set("seed", seed);
      params.set("mean", String(trueMean));
      params.set("sigma", String(sigma));
      params.set("n", String(covN));
    } else if (preset === "wald-zero-trap") {
      params.set("k", String(safeSuccesses));
      params.set("pn", String(propN));
    } else {
      params.set("pMean", String(priorMean));
      params.set("pSd", String(priorSd));
      if (flatPrior) params.set("flat", "1");
      params.set("xbar", String(bayesSampleMean));
      params.set("bSigma", String(bayesSigma));
      params.set("bn", String(bayesN));
    }
    return `/lab/confidence-intervals?${params.toString()}`;
  }, [
    preset,
    stageMode,
    level,
    seed,
    trueMean,
    sigma,
    covN,
    safeSuccesses,
    propN,
    priorMean,
    priorSd,
    flatPrior,
    bayesSampleMean,
    bayesSigma,
    bayesN,
  ]);

  const handleReset = () => {
    setLevel(0.95);
    if (preset === "misconception-100") {
      setSeed(DEFAULT_SEED);
      setTrueMean(50);
      setSigma(10);
      setCovN(25);
    } else if (preset === "wald-zero-trap") {
      setPropN(20);
      setSuccesses(0);
    } else {
      setPriorMean(50);
      setPriorSd(4);
      setFlatPrior(false);
      setBayesSampleMean(66);
      setBayesSigma(12);
      setBayesN(4);
    }
  };

  return (
    <div data-stage={stageMode ? "true" : "false"} className="space-y-5 max-w-full overflow-x-clip">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-ozzy-green mb-1">
            <span>DS-5 · INTERACTIVE VISUAL LAB</span>
            <span className="text-ozzy-dim/50" aria-hidden="true">|</span>
            <Link
              href={classroomPath("/drill/confidence-interval-arena", embed)}
              className="text-ozzy-cyan hover:underline inline-flex items-center gap-1 min-h-[44px] sm:min-h-0"
            >
              Switch to Confidence Interval Drill <ArrowRight className="w-3 h-3 shrink-0" />
            </Link>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white break-words">
            Confidence Intervals, Coverage &amp; Bayesian Traps
          </h1>
        </div>
        <ShareEmbedBar
          statePath={statePath}
          stageMode={stageMode}
          onToggleStageMode={() => setStageMode((v) => !v)}
          onReset={handleReset}
        />
      </div>

      {/* Preset tabs */}
      <div
        role="tablist"
        aria-label="Confidence interval lab scenarios"
        className="flex flex-wrap gap-2 rounded-xl bg-white/5 border border-white/10 p-1.5"
      >
        {PRESET_TABS.map((tab) => {
          const active = preset === tab.id;
          const Icon =
            tab.id === "misconception-100"
              ? BarChart3
              : tab.id === "wald-zero-trap"
                ? ShieldAlert
                : Scale;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setPreset(tab.id)}
              className={`inline-flex flex-auto sm:flex-initial whitespace-nowrap items-center justify-center gap-1.5 rounded-lg px-3 py-2 min-h-[44px] text-xs font-semibold transition-colors motion-reduce:transition-none ${
                active
                  ? tab.id === "wald-zero-trap"
                    ? "bg-ozzy-coral text-black"
                    : tab.id === "bayes-shrinkage"
                      ? "bg-ozzy-cyan text-black"
                      : "bg-ozzy-green text-black"
                  : "text-ozzy-dim hover:text-white hover:bg-white/5"
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{tab.label}</span>
              <span className="sm:hidden">{tab.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {preset === "misconception-100" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 min-w-0 ozzy-panel rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 text-ozzy-green">
                  <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#00FF88]" aria-hidden="true" />
                  Captures μ ({coverage.capturedCount})
                </span>
                <span className="inline-flex items-center gap-1.5 text-ozzy-coral">
                  <span className="inline-block w-2.5 h-2.5 rotate-45 bg-[#FF5C8A]" aria-hidden="true" />
                  Misses μ ({coverage.missedCount})
                </span>
                <span className="text-ozzy-cyan">┆ True μ = {fmtNum(trueMean, 1)}</span>
              </div>
              <span className="text-white font-bold tabular-nums">
                Seed: {seed}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
              <div className="rounded-xl bg-black/70 border border-ozzy-green/35 p-2.5 min-w-0">
                <div className="text-ozzy-dim/80">Captured</div>
                <div className="text-lg font-bold text-ozzy-green tabular-nums">
                  {coverage.capturedCount}/100
                </div>
              </div>
              <div className="rounded-xl bg-black/70 border border-ozzy-coral/35 p-2.5 min-w-0">
                <div className="text-ozzy-dim/80">Missed</div>
                <div className="text-lg font-bold text-ozzy-coral tabular-nums">
                  {coverage.missedCount}/100
                </div>
              </div>
              <div className="rounded-xl bg-black/70 border border-ozzy-cyan/35 p-2.5 min-w-0">
                <div className="text-ozzy-dim/80">Hit Rate</div>
                <div className="text-lg font-bold text-white tabular-nums">
                  {fmtPct(coverage.empiricalCoverage, 0)}
                </div>
              </div>
              <div className="rounded-xl bg-black/70 border border-white/15 p-2.5 min-w-0">
                <div className="text-ozzy-dim/80">Half-Width (±MoE)</div>
                <div className="text-lg font-bold text-ozzy-cyan tabular-nums">
                  ±{fmtNum(refCI.marginOfError, 2)}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-black border border-ozzy-cyan/20 p-2 sm:p-3 overflow-x-auto">
              <svg
                viewBox={`0 0 ${coveragePlot.W} ${coveragePlot.H}`}
                role="img"
                aria-label={`100 simulated ${fmtPct(level, 0)} confidence intervals: ${coverage.capturedCount} capture the true mean ${fmtNum(trueMean, 1)} and ${coverage.missedCount} miss it.`}
                className="w-full h-auto"
              >
                {/* Vertical grid ticks */}
                {coveragePlot.ticks.map((t, idx) => (
                  <g key={idx}>
                    <line
                      x1={t.x}
                      y1={coveragePlot.padT}
                      x2={t.x}
                      y2={coveragePlot.H - coveragePlot.padB}
                      stroke="rgba(173,190,217,0.12)"
                      strokeWidth={1}
                    />
                    <text
                      x={t.x}
                      y={coveragePlot.H - 12}
                      textAnchor="middle"
                      fill={OZZY_COLORS.dim}
                      fontSize="11"
                      fontFamily="var(--font-jetbrains-mono)"
                    >
                      {fmtNum(t.val, 1)}
                    </text>
                  </g>
                ))}

                {/* Simulated intervals */}
                {coverage.intervals.map((iv, idx) => {
                  const y = coveragePlot.mapY(idx);
                  const x1 = coveragePlot.mapX(iv.lower);
                  const x2 = coveragePlot.mapX(iv.upper);
                  const xm = coveragePlot.mapX(iv.mean);
                  const strokeColor = iv.captures ? OZZY_COLORS.green : OZZY_COLORS.coral;
                  return (
                    <g key={idx}>
                      <line
                        x1={x1}
                        y1={y}
                        x2={x2}
                        y2={y}
                        stroke={strokeColor}
                        strokeOpacity={iv.captures ? 0.68 : 1}
                        strokeWidth={iv.captures ? 1.6 : 2.8}
                      />
                      {iv.captures ? (
                        <circle cx={xm} cy={y} r={1.8} fill={strokeColor} />
                      ) : (
                        <>
                          <line x1={x1} y1={y - 2.6} x2={x1} y2={y + 2.6} stroke={strokeColor} strokeWidth={1.6} />
                          <line x1={x2} y1={y - 2.6} x2={x2} y2={y + 2.6} stroke={strokeColor} strokeWidth={1.6} />
                          <polygon
                            points={`${xm},${y - 3.1} ${xm + 3.1},${y} ${xm},${y + 3.1} ${xm - 3.1},${y}`}
                            fill={strokeColor}
                          />
                        </>
                      )}
                    </g>
                  );
                })}

                {/* Fixed true parameter line */}
                <line
                  x1={coveragePlot.trueX}
                  y1={coveragePlot.padT - 6}
                  x2={coveragePlot.trueX}
                  y2={coveragePlot.H - coveragePlot.padB + 2}
                  stroke={OZZY_COLORS.cyan}
                  strokeDasharray="6 4"
                  strokeWidth={2.2}
                />
                <text
                  x={coveragePlot.trueX}
                  y={16}
                  textAnchor="middle"
                  fill={OZZY_COLORS.cyan}
                  fontSize="12"
                  fontWeight="700"
                  fontFamily="var(--font-jetbrains-mono)"
                >
                  μ = {fmtNum(trueMean, 1)}
                </text>
              </svg>
            </div>

            <div className="ozzy-panel-coral rounded-xl p-3.5 text-xs sm:text-sm text-ozzy-dim leading-relaxed">
              <strong className="text-ozzy-coral">Frequentist trap:</strong> The vertical line{" "}
              <MathTex tex="\mu" /> never moves — each sample produces a new random interval.
              Saying <em>“there is a {fmtPct(level, 0)} chance μ sits inside this one fixed interval”</em>{" "}
              is wrong; {fmtPct(level, 0)} describes the <strong>long-run capture rate</strong> of
              the procedure across repeated samples.
            </div>
          </div>

          <div className="lg:col-span-4 min-w-0 space-y-4">
            <div className="ozzy-panel rounded-2xl p-4 space-y-4">
              <button
                type="button"
                onClick={() => setSeed(randomSeedTag())}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-ozzy-green px-4 py-2.5 text-sm font-semibold text-black hover:bg-white transition-colors motion-reduce:transition-none"
              >
                <RefreshCw className="w-4 h-4 shrink-0" />
                Re-simulate 100 Intervals
              </button>

              <div className="space-y-1.5">
                <span className="text-xs font-mono text-ozzy-cyan">Confidence Level</span>
                <div className="grid grid-cols-4 gap-1.5">
                  {[0.8, 0.9, 0.95, 0.99].map((lv) => (
                    <button
                      key={lv}
                      type="button"
                      onClick={() => setLevel(lv)}
                      className={`min-h-[44px] rounded-lg text-xs font-mono border tabular-nums transition-colors motion-reduce:transition-none ${
                        Math.abs(level - lv) < 1e-4
                          ? "bg-ozzy-cyan/20 border-ozzy-cyan text-ozzy-cyan font-bold"
                          : "bg-white/5 border-white/15 text-ozzy-dim hover:text-white"
                      }`}
                    >
                      {Math.round(lv * 100)}%
                    </button>
                  ))}
                </div>
                <div className="flex justify-between text-xs font-mono pt-1">
                  <span className="text-ozzy-dim">Custom level</span>
                  <span className="text-white tabular-nums">{fmtPct(level, 1)} (z* = {fmtNum(refCI.zCritical, 4)})</span>
                </div>
                <input
                  type="range"
                  aria-label="Confidence level"
                  min={0.55}
                  max={0.999}
                  step={0.005}
                  value={level}
                  onChange={(e) => setLevel(Number(e.target.value))}
                  className="ozzy-slider"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-mono">
                  <label htmlFor="ci-cov-n" className="text-ozzy-green">Sample size n</label>
                  <span className="text-white font-bold tabular-nums">{covN}</span>
                </div>
                <input
                  id="ci-cov-n"
                  type="range"
                  aria-label="Sample size n"
                  min={4}
                  max={400}
                  step={1}
                  value={covN}
                  onChange={(e) => setCovN(Number(e.target.value))}
                  className="ozzy-slider ozzy-slider-green"
                />
                <div className="rounded-lg bg-black/70 border border-white/10 p-2 text-xs font-mono text-ozzy-dim tabular-nums">
                  4× n ({covN * 4}) cuts width in half: {fmtNum(refCI.width, 2)} → {fmtNum(quadCI.width, 2)}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-mono block min-w-0">
                  <span className="text-ozzy-dim">True mean μ</span>
                  <input
                    type="number"
                    aria-label="True population mean"
                    step="any"
                    value={trueMean}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val) && val >= -100 && val <= 200) setTrueMean(val);
                    }}
                    className="w-full min-h-[44px] rounded-lg bg-black border border-ozzy-cyan/35 px-2.5 py-2 text-white tabular-nums"
                  />
                </label>
                <label className="space-y-1 text-xs font-mono block min-w-0">
                  <span className="text-ozzy-dim">Known SD σ</span>
                  <input
                    type="number"
                    aria-label="Known population standard deviation"
                    min={0}
                    max={100}
                    step="any"
                    value={sigma}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val) && val >= 0 && val <= 100) setSigma(val);
                    }}
                    className="w-full min-h-[44px] rounded-lg bg-black border border-ozzy-cyan/35 px-2.5 py-2 text-white tabular-nums"
                  />
                </label>
              </div>
            </div>

            <div className="ozzy-panel rounded-2xl p-4 space-y-2 text-xs text-ozzy-dim">
              <MathTex
                tex={`\\bar{x} \\pm z^* \\frac{\\sigma}{\\sqrt{n}} = \\bar{x} \\pm ${fmtNum(refCI.marginOfError, 2)}`}
                display
              />
              {sigma === 0 ? (
                <p className="text-ozzy-green">
                  Degenerate case <MathTex tex="\sigma = 0" />: zero sampling variance collapses every
                  interval to the exact point <MathTex tex="\mu" /> with 100% coverage.
                </p>
              ) : (
                <p>
                  Expected hits out of 100 trials: <strong className="text-white tabular-nums">{fmtNum(level * 100, 1)}</strong>.
                  Your seed <code className="text-ozzy-cyan">{seed}</code> hit{" "}
                  <strong className="text-ozzy-green tabular-nums">{coverage.capturedCount}</strong> and missed{" "}
                  <strong className="text-ozzy-coral tabular-nums">{coverage.missedCount}</strong>.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {preset === "wald-zero-trap" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 min-w-0 ozzy-panel rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <span className="text-white font-semibold">
                {safeSuccesses}/{propN} successes (p̂ = {fmtPct(wald.pHat, 1)}) at {fmtPct(level, 0)} confidence
              </span>
              {wald.collapsed ? (
                <span className="rounded-md bg-ozzy-coral/20 border border-ozzy-coral/60 px-2 py-0.5 text-ozzy-coral font-bold">
                  WALD COLLAPSED TO ZERO WIDTH
                </span>
              ) : wald.overshootsUnitInterval ? (
                <span className="rounded-md bg-ozzy-coral/20 border border-ozzy-coral/60 px-2 py-0.5 text-ozzy-coral font-bold">
                  WALD OVERSHOOTS [0%, 100%]
                </span>
              ) : (
                <span className="text-ozzy-green">Comparing Wald vs. Wilson score</span>
              )}
            </div>

            <div className="rounded-xl bg-black border border-ozzy-cyan/20 p-2 sm:p-3 overflow-x-auto">
              <svg
                viewBox={`0 0 ${propPlot.W} ${propPlot.H}`}
                role="img"
                aria-label={`Comparison for ${safeSuccesses} out of ${propN}: Wald interval ${fmtPct(wald.lower)} to ${fmtPct(wald.upper)}, Wilson score interval ${fmtPct(wilson.lower)} to ${fmtPct(wilson.upper)}.`}
                className="w-full h-auto"
              >
                {/* Valid [0, 1] shaded band */}
                <rect
                  x={propPlot.zeroX}
                  y={28}
                  width={propPlot.oneX - propPlot.zeroX}
                  height={128}
                  fill="rgba(0,217,255,0.06)"
                />
                {/* Vertical boundary markers */}
                <line x1={propPlot.zeroX} y1={24} x2={propPlot.zeroX} y2={160} stroke={OZZY_COLORS.cyan} strokeDasharray="4 4" strokeWidth={1.5} />
                <line x1={propPlot.oneX} y1={24} x2={propPlot.oneX} y2={160} stroke={OZZY_COLORS.cyan} strokeDasharray="4 4" strokeWidth={1.5} />

                {/* Ticks */}
                {propPlot.ticks.map((t) => (
                  <text
                    key={t.p}
                    x={t.x}
                    y={178}
                    textAnchor="middle"
                    fill={OZZY_COLORS.dim}
                    fontSize="11"
                    fontFamily="var(--font-jetbrains-mono)"
                  >
                    {Math.round(t.p * 100)}%
                  </text>
                ))}

                {/* Wald row */}
                <text x={44} y={54} fill={OZZY_COLORS.coral} fontSize="12" fontWeight="700" fontFamily="var(--font-jetbrains-mono)">
                  Wald [{fmtPct(wald.lower)}, {fmtPct(wald.upper)}]
                </text>
                <line
                  x1={propPlot.mapX(wald.lower)}
                  y1={72}
                  x2={propPlot.mapX(wald.upper)}
                  y2={72}
                  stroke={OZZY_COLORS.coral}
                  strokeWidth={6}
                  strokeLinecap="round"
                />
                <polygon
                  points={`${propPlot.mapX(wald.pHat)},63 ${propPlot.mapX(wald.pHat) + 9},72 ${propPlot.mapX(wald.pHat)},81 ${propPlot.mapX(wald.pHat) - 9},72`}
                  fill={OZZY_COLORS.coral}
                  stroke="#000000"
                  strokeWidth={1.5}
                />

                {/* Wilson row */}
                <text x={44} y={114} fill={OZZY_COLORS.green} fontSize="12" fontWeight="700" fontFamily="var(--font-jetbrains-mono)">
                  Wilson Score [{fmtPct(wilson.lower)}, {fmtPct(wilson.upper)}]
                </text>
                <line
                  x1={propPlot.mapX(wilson.lower)}
                  y1={132}
                  x2={propPlot.mapX(wilson.upper)}
                  y2={132}
                  stroke={OZZY_COLORS.green}
                  strokeWidth={6}
                  strokeLinecap="round"
                />
                <circle cx={propPlot.mapX(wilson.center)} cy={132} r={5.5} fill={OZZY_COLORS.green} stroke="#000000" strokeWidth={1.5} />
              </svg>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
              <div className="ozzy-panel-coral rounded-xl p-4 space-y-1.5 min-w-0">
                <div className="text-ozzy-coral font-bold">Classic Wald Interval</div>
                <div className="text-lg font-bold text-white tabular-nums">
                  [{fmtPct(wald.lower)}, {fmtPct(wald.upper)}]
                </div>
                <div className="text-ozzy-dim tabular-nums">Width: {fmtPct(wald.width)}</div>
                <MathTex tex={`\\hat{p} \\pm z^* \\sqrt{\\frac{\\hat{p}(1-\\hat{p})}{n}}`} display />
              </div>

              <div className="ozzy-panel-green rounded-xl p-4 space-y-1.5 min-w-0">
                <div className="text-ozzy-green font-bold">Wilson Score Interval</div>
                <div className="text-lg font-bold text-white tabular-nums">
                  [{fmtPct(wilson.lower)}, {fmtPct(wilson.upper)}]
                </div>
                <div className="text-ozzy-dim tabular-nums">
                  Center: {fmtPct(wilson.center)} · Width: {fmtPct(wilson.width)}
                </div>
                <MathTex tex={`\\frac{\\hat{p} + \\frac{z^2}{2n} \\pm z\\sqrt{\\frac{\\hat{p}(1-\\hat{p})}{n} + \\frac{z^2}{4n^2}}}{1 + \\frac{z^2}{n}}`} display />
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 min-w-0 space-y-4">
            <div className="ozzy-panel rounded-2xl p-4 space-y-4">
              <div className="space-y-1.5">
                <span className="text-xs font-mono text-ozzy-cyan">Quick Traps</span>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: "0/20 (Zero Trap)", k: 0, n: 20 },
                    { label: "20/20 (All Hit)", k: 20, n: 20 },
                    { label: "1/20 (Overshoot)", k: 1, n: 20 },
                    { label: "10/20 (Balanced)", k: 10, n: 20 },
                  ].map((sc) => (
                    <button
                      key={sc.label}
                      type="button"
                      onClick={() => {
                        setPropN(sc.n);
                        setSuccesses(sc.k);
                      }}
                      className="min-h-[44px] rounded-lg border border-white/15 bg-white/5 px-2.5 py-2 text-xs font-mono text-ozzy-dim hover:text-white hover:border-ozzy-cyan/50 transition-colors motion-reduce:transition-none"
                    >
                      {sc.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-mono">
                  <label htmlFor="wald-k" className="text-ozzy-green">Successes k</label>
                  <span className="text-white font-bold tabular-nums">{safeSuccesses}</span>
                </div>
                <input
                  id="wald-k"
                  type="range"
                  aria-label="Number of successes k"
                  min={0}
                  max={propN}
                  step={1}
                  value={safeSuccesses}
                  onChange={(e) => setSuccesses(Number(e.target.value))}
                  className="ozzy-slider ozzy-slider-green"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-mono block min-w-0">
                  <span className="text-ozzy-dim">Trials n</span>
                  <input
                    type="number"
                    aria-label="Number of Bernoulli trials n"
                    min={1}
                    max={500}
                    step={1}
                    value={propN}
                    onChange={(e) => {
                      const val = Math.round(Number(e.target.value));
                      if (Number.isInteger(val) && val >= 1 && val <= 500) {
                        setPropN(val);
                        setSuccesses((prev) => Math.min(prev, val));
                      }
                    }}
                    className="w-full min-h-[44px] rounded-lg bg-black border border-ozzy-cyan/35 px-2.5 py-2 text-white tabular-nums"
                  />
                </label>
                <label className="space-y-1 text-xs font-mono block min-w-0">
                  <span className="text-ozzy-dim">Count k</span>
                  <input
                    type="number"
                    aria-label="Success count k"
                    min={0}
                    max={propN}
                    step={1}
                    value={safeSuccesses}
                    onChange={(e) => {
                      const val = Math.round(Number(e.target.value));
                      if (Number.isInteger(val) && val >= 0 && val <= propN) setSuccesses(val);
                    }}
                    className="w-full min-h-[44px] rounded-lg bg-black border border-ozzy-cyan/35 px-2.5 py-2 text-white tabular-nums"
                  />
                </label>
              </div>
            </div>

            <div className="ozzy-panel rounded-2xl p-4 text-xs sm:text-sm text-ozzy-dim leading-relaxed space-y-2">
              <p>
                Seeing <strong>0 adverse events in 20 patients</strong> does <em>not</em> prove
                the true rate is 0%! Wald plugs in <MathTex tex="\hat{p} = 0" />, making its SE
                collapse to zero.
              </p>
              <p>
                Wilson inverts the score test using the hypothesized <MathTex tex="p" /> inside
                the variance, guaranteeing bounds inside <MathTex tex="[0, 1]" /> with far better
                small-sample coverage.
              </p>
            </div>
          </div>
        </div>
      )}

      {preset === "bayes-shrinkage" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 min-w-0 ozzy-panel rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-ozzy-dim">┄ Prior {flatPrior ? "(Flat τ₀ = ∞)" : `N(${fmtNum(priorMean, 1)}, ${fmtNum(priorSd, 1)}²)`}</span>
                <span className="text-ozzy-cyan">― Likelihood (x̄ = {fmtNum(bayesSampleMean, 1)}, n = {bayesN})</span>
                <span className="text-ozzy-green">― Posterior N({fmtNum(bayesResult.posteriorMean, 2)}, {fmtNum(bayesResult.posteriorSd, 2)}²)</span>
              </div>
            </div>

            <div className="rounded-xl bg-black border border-ozzy-cyan/20 p-2 sm:p-3 overflow-x-auto">
              <svg
                viewBox={`0 0 ${bayesPlot.W} ${bayesPlot.H}`}
                role="img"
                aria-label={`Normal-Normal conjugate update: prior mean ${fmtNum(priorMean, 1)}, sample mean ${fmtNum(bayesSampleMean, 1)}, posterior mean ${fmtNum(bayesResult.posteriorMean, 2)} with ${fmtPct(bayesResult.dataWeight, 1)} data weight.`}
                className="w-full h-auto"
              >
                <line x1={bayesPlot.padL} y1={bayesPlot.axisY} x2={bayesPlot.W - bayesPlot.padR} y2={bayesPlot.axisY} stroke={OZZY_COLORS.muted} strokeWidth={1.3} />

                {/* Prior curve */}
                <path
                  d={bayesPlot.priorPath}
                  fill="none"
                  stroke={OZZY_COLORS.dim}
                  strokeDasharray="6 4"
                  strokeWidth={2}
                />

                {/* Likelihood curve */}
                {bayesPlot.likePath && (
                  <path
                    d={bayesPlot.likePath}
                    fill="rgba(0,217,255,0.08)"
                    stroke={OZZY_COLORS.cyan}
                    strokeWidth={2.4}
                  />
                )}

                {/* Posterior curve */}
                {bayesPlot.postPath && (
                  <path
                    d={bayesPlot.postPath}
                    fill="rgba(0,255,136,0.16)"
                    stroke={OZZY_COLORS.green}
                    strokeWidth={2.8}
                  />
                )}

                {/* Frequentist CI bar */}
                <line
                  x1={bayesPlot.mapX(freqForBayes.lower)}
                  y1={222}
                  x2={bayesPlot.mapX(freqForBayes.upper)}
                  y2={222}
                  stroke={OZZY_COLORS.cyan}
                  strokeWidth={5}
                  strokeLinecap="round"
                />
                <text x={bayesPlot.padL} y={226} fill={OZZY_COLORS.cyan} fontSize="10" fontFamily="var(--font-jetbrains-mono)">
                  Freq CI
                </text>

                {/* Bayesian Credible Interval bar */}
                <line
                  x1={bayesPlot.mapX(bayesResult.lower)}
                  y1={242}
                  x2={bayesPlot.mapX(bayesResult.upper)}
                  y2={242}
                  stroke={OZZY_COLORS.green}
                  strokeWidth={5}
                  strokeLinecap="round"
                />
                <text x={bayesPlot.padL} y={246} fill={OZZY_COLORS.green} fontSize="10" fontFamily="var(--font-jetbrains-mono)">
                  Credible
                </text>

                {/* Axis labels */}
                {bayesPlot.ticks.map((t, idx) => (
                  <text
                    key={idx}
                    x={t.x}
                    y={bayesPlot.H - 4}
                    textAnchor="middle"
                    fill={OZZY_COLORS.dim}
                    fontSize="11"
                    fontFamily="var(--font-jetbrains-mono)"
                  >
                    {fmtNum(t.val, 1)}
                  </text>
                ))}
              </svg>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
              <div className="rounded-xl bg-black/75 border border-ozzy-cyan/35 p-3.5 space-y-1 min-w-0">
                <div className="text-ozzy-cyan font-bold">Frequentist {fmtPct(level, 0)} CI</div>
                <div className="text-lg font-bold text-white tabular-nums">
                  [{fmtNum(freqForBayes.lower, 2)}, {fmtNum(freqForBayes.upper, 2)}]
                </div>
                <div className="text-ozzy-dim tabular-nums">
                  Center: {fmtNum(freqForBayes.sampleMean, 2)} · SE: {fmtNum(freqForBayes.standardError, 2)}
                </div>
              </div>

              <div className="ozzy-panel-green rounded-xl p-3.5 space-y-1 min-w-0">
                <div className="text-ozzy-green font-bold">Bayesian {fmtPct(level, 0)} Credible Interval</div>
                <div className="text-lg font-bold text-white tabular-nums">
                  [{fmtNum(bayesResult.lower, 2)}, {fmtNum(bayesResult.upper, 2)}]
                </div>
                <div className="text-ozzy-dim tabular-nums">
                  Posterior μₙ: {fmtNum(bayesResult.posteriorMean, 2)} · SD: {fmtNum(bayesResult.posteriorSd, 2)}
                </div>
              </div>
            </div>

            {/* Shrinkage weight bar */}
            <div className="rounded-xl bg-black/70 border border-white/10 p-3.5 space-y-2 text-xs font-mono">
              <div className="flex flex-wrap justify-between gap-2 tabular-nums">
                <span className="text-ozzy-dim">Prior weight: {fmtPct(bayesResult.priorWeight, 1)}</span>
                <span className="text-ozzy-green">Data weight: {fmtPct(bayesResult.dataWeight, 1)}</span>
              </div>
              <div className="w-full h-3 rounded-full bg-white/10 overflow-hidden flex">
                <div
                  className="bg-ozzy-dim/80 transition-all motion-reduce:transition-none"
                  style={{ width: `${(bayesResult.priorWeight * 100).toFixed(2)}%` }}
                />
                <div
                  className="bg-ozzy-green transition-all motion-reduce:transition-none"
                  style={{ width: `${(bayesResult.dataWeight * 100).toFixed(2)}%` }}
                />
              </div>
              <MathTex
                tex={`\\mu_n = w_0 \\mu_0 + w_d \\bar{x} = ${fmtNum(bayesResult.priorWeight, 3)}(${fmtNum(priorMean, 1)}) + ${fmtNum(bayesResult.dataWeight, 3)}(${fmtNum(bayesSampleMean, 1)}) = ${fmtNum(bayesResult.posteriorMean, 2)}`}
                display
              />
            </div>
          </div>

          <div className="lg:col-span-4 min-w-0 space-y-4">
            <div className="ozzy-panel rounded-2xl p-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: "Small n = 4", n: 4, flat: false },
                  { label: "Medium n = 36", n: 36, flat: false },
                  { label: "Large n = 400", n: 400, flat: false },
                  { label: "Flat Prior (τ₀=∞)", n: bayesN, flat: true },
                ].map((sc) => (
                  <button
                    key={sc.label}
                    type="button"
                    onClick={() => {
                      setBayesN(sc.n);
                      setFlatPrior(sc.flat);
                    }}
                    className={`min-h-[44px] rounded-lg border px-2.5 py-2 text-xs font-mono transition-colors motion-reduce:transition-none ${
                      sc.flat && flatPrior
                        ? "bg-ozzy-cyan/20 border-ozzy-cyan text-ozzy-cyan font-bold"
                        : "bg-white/5 border-white/15 text-ozzy-dim hover:text-white hover:border-ozzy-green/50"
                    }`}
                  >
                    {sc.label}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-mono">
                  <label htmlFor="bayes-n" className="text-ozzy-cyan">Sample size n</label>
                  <span className="text-white font-bold tabular-nums">{bayesN}</span>
                </div>
                <input
                  id="bayes-n"
                  type="range"
                  aria-label="Bayesian sample size n"
                  min={1}
                  max={500}
                  step={1}
                  value={bayesN}
                  onChange={(e) => setBayesN(Number(e.target.value))}
                  className="ozzy-slider"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-mono">
                  <label htmlFor="bayes-prior-sd" className="text-ozzy-dim">Prior SD τ₀</label>
                  <span className="text-white font-bold tabular-nums">
                    {flatPrior ? "∞ (flat)" : fmtNum(priorSd, 1)}
                  </span>
                </div>
                <input
                  id="bayes-prior-sd"
                  type="range"
                  aria-label="Prior standard deviation tau zero"
                  min={0.5}
                  max={30}
                  step={0.5}
                  disabled={flatPrior}
                  value={priorSd}
                  onChange={(e) => setPriorSd(Number(e.target.value))}
                  className="ozzy-slider"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-mono block min-w-0">
                  <span className="text-ozzy-dim">Prior μ₀</span>
                  <input
                    type="number"
                    aria-label="Prior mean"
                    step="any"
                    value={priorMean}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val) && val >= -100 && val <= 200) setPriorMean(val);
                    }}
                    className="w-full min-h-[44px] rounded-lg bg-black border border-ozzy-cyan/35 px-2.5 py-2 text-white tabular-nums"
                  />
                </label>
                <label className="space-y-1 text-xs font-mono block min-w-0">
                  <span className="text-ozzy-dim">Sample x̄</span>
                  <input
                    type="number"
                    aria-label="Observed sample mean"
                    step="any"
                    value={bayesSampleMean}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val) && val >= -100 && val <= 200) setBayesSampleMean(val);
                    }}
                    className="w-full min-h-[44px] rounded-lg bg-black border border-ozzy-cyan/35 px-2.5 py-2 text-white tabular-nums"
                  />
                </label>
              </div>

              <label className="space-y-1 text-xs font-mono block">
                <span className="text-ozzy-dim">Known data SD σ</span>
                <input
                  type="number"
                  aria-label="Known data standard deviation sigma"
                  min={0}
                  max={100}
                  step="any"
                  value={bayesSigma}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (Number.isFinite(val) && val >= 0 && val <= 100) setBayesSigma(val);
                  }}
                  className="w-full min-h-[44px] rounded-lg bg-black border border-ozzy-cyan/35 px-2.5 py-2 text-white tabular-nums"
                />
              </label>

              <button
                type="button"
                aria-pressed={flatPrior}
                onClick={() => setFlatPrior((v) => !v)}
                className={`w-full min-h-[44px] rounded-lg border px-3 py-2 text-xs font-mono transition-colors motion-reduce:transition-none ${
                  flatPrior
                    ? "bg-ozzy-cyan/20 border-ozzy-cyan text-ozzy-cyan font-bold"
                    : "bg-white/5 border-white/15 text-ozzy-dim hover:text-white"
                }`}
              >
                {flatPrior ? "Flat Prior Active (Matches Freq CI)" : "Use Flat Prior (τ₀ → ∞)"}
              </button>
            </div>

            <div className="ozzy-panel rounded-2xl p-4 text-xs text-ozzy-dim leading-relaxed">
              {flatPrior ? (
                <p className="text-ozzy-green">
                  With an uninformative flat prior (<MathTex tex="\tau_0 = \infty" />), prior
                  precision is 0 so the Bayesian credible interval matches the frequentist CI
                  identically.
                </p>
              ) : (
                <p>
                  Weights are proportional to <strong>precisions</strong> (<MathTex tex="1/\tau_0^2" />{" "}
                  vs. <MathTex tex="n/\sigma^2" />), not SDs. Increase <MathTex tex="n" /> to watch
                  the green posterior overcome the prior and converge onto the cyan frequentist CI.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ConfidenceIntervalsLabPage() {
  return (
    <Suspense
      fallback={
        <div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">
          Loading Confidence Intervals Lab...
        </div>
      }
    >
      <ConfidenceIntervalsLabInner />
    </Suspense>
  );
}
