"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { ArrowRight, BarChart3, ExternalLink, Sparkles, Zap } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { createRng } from "@/lib/prng";
import { OZZY_COLORS } from "@/lib/theme";

type TrapPresetId = "symmetric" | "skewed" | "bimodal" | "outlier" | "same-mean-sd";
type CltParentId = "exponential" | "bimodal" | "uniform" | "dice";

function computeStats(values: number[]) {
  const n = values.length;
  if (n === 0) {
    return { mean: 0, median: 0, sd: 0, iqr: 0, q1: 0, q3: 0, skew: 0, min: 0, max: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mean = sorted.reduce((a, b) => a + b, 0) / n;
  const quantile = (p: number) => {
    const pos = p * (n - 1);
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  };
  const q1 = quantile(0.25);
  const median = quantile(0.5);
  const q3 = quantile(0.75);
  const variance = sorted.reduce((acc, x) => acc + (x - mean) ** 2, 0) / n;
  const sd = Math.sqrt(variance);
  const m3 = sorted.reduce((acc, x) => acc + (x - mean) ** 3, 0) / n;
  const skew = sd > 1e-9 ? m3 / sd ** 3 : 0;
  return {
    mean,
    median,
    sd,
    iqr: q3 - q1,
    q1,
    q3,
    skew,
    min: sorted[0],
    max: sorted[n - 1],
  };
}

function generateTrapDataset(preset: TrapPresetId, outlierVal: number): number[] {
  const rng = createRng(`trap-${preset}`);
  const pts: number[] = [];
  if (preset === "symmetric") {
    for (let i = 0; i < 60; i++) pts.push(Math.max(5, Math.min(95, rng.normal(50, 10))));
  } else if (preset === "skewed") {
    for (let i = 0; i < 60; i++) {
      const u = Math.max(0.01, rng.next());
      pts.push(Math.min(98, 12 + -Math.log(u) * 16));
    }
  } else if (preset === "bimodal") {
    for (let i = 0; i < 30; i++) pts.push(Math.max(5, Math.min(95, rng.normal(28, 6))));
    for (let i = 0; i < 30; i++) pts.push(Math.max(5, Math.min(95, rng.normal(72, 6))));
  } else if (preset === "outlier") {
    for (let i = 0; i < 29; i++) pts.push(Math.max(10, Math.min(55, rng.normal(32, 6))));
    pts.push(outlierVal);
  } else {
    // Two-spike U-shape with mean ~50, sd ~20
    for (let i = 0; i < 30; i++) pts.push(30 + (rng.next() - 0.5) * 4);
    for (let i = 0; i < 30; i++) pts.push(70 + (rng.next() - 0.5) * 4);
  }
  return pts;
}

const CLT_PARENTS: Record<
  CltParentId,
  { label: string; mu: number; sigma: number; sample: (rng: ReturnType<typeof createRng>) => number }
> = {
  exponential: {
    label: "Right-Skewed Exponential",
    mu: 2.0,
    sigma: 2.0,
    sample: (rng) => -Math.log(Math.max(1e-6, rng.next())) * 2.0,
  },
  bimodal: {
    label: "Bimodal Two-Peak",
    mu: 5.0,
    sigma: Math.sqrt(9 + 0.36),
    sample: (rng) => (rng.next() < 0.5 ? rng.normal(2, 0.6) : rng.normal(8, 0.6)),
  },
  uniform: {
    label: "Uniform [0, 10]",
    mu: 5.0,
    sigma: 10 / Math.sqrt(12),
    sample: (rng) => rng.next() * 10,
  },
  dice: {
    label: "Discrete Fair Die (1–6)",
    mu: 3.5,
    sigma: Math.sqrt(35 / 12),
    sample: (rng) => rng.int(1, 6),
  },
};

function DistributionTrapsLabInner() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "clt" ? "clt" : "traps";

  const [tab, setTab] = useState<"traps" | "clt">(initialTab);
  const [stageMode, setStageMode] = useState(false);

  // Tab 1 state
  const [preset, setPreset] = useState<TrapPresetId>("outlier");
  const [outlierVal, setOutlierVal] = useState(140);

  // Tab 2 (CLT) state
  const [parentId, setParentId] = useState<CltParentId>("exponential");
  const [sampleSize, setSampleSize] = useState(16);
  const [sampleMeans, setSampleMeans] = useState<number[]>(() => {
    const rng = createRng("clt-init");
    const parent = CLT_PARENTS.exponential;
    const arr: number[] = [];
    for (let i = 0; i < 400; i++) {
      let s = 0;
      for (let j = 0; j < 16; j++) s += parent.sample(rng);
      arr.push(s / 16);
    }
    return arr;
  });

  const trapData = useMemo(
    () => generateTrapDataset(preset, outlierVal),
    [preset, outlierVal]
  );
  const trapStats = useMemo(() => computeStats(trapData), [trapData]);

  // Histogram bins for Tab 1 (domain 0..160)
  const trapBins = useMemo(() => {
    const maxDomain = preset === "outlier" ? Math.max(100, outlierVal + 10) : 100;
    const binCount = 20;
    const width = maxDomain / binCount;
    const counts = new Array<number>(binCount).fill(0);
    for (const x of trapData) {
      const idx = Math.min(binCount - 1, Math.max(0, Math.floor(x / width)));
      counts[idx]++;
    }
    return { counts, maxDomain, maxCount: Math.max(1, ...counts) };
  }, [trapData, preset, outlierVal]);

  // Run CLT Monte Carlo
  const runCltDraw = (draws: number, reset = false) => {
    const rng = createRng(`clt-${parentId}-${sampleSize}-${Date.now()}-${Math.random()}`);
    const parent = CLT_PARENTS[parentId];
    const nextBatch: number[] = [];
    for (let i = 0; i < draws; i++) {
      let s = 0;
      for (let j = 0; j < sampleSize; j++) s += parent.sample(rng);
      nextBatch.push(s / sampleSize);
    }
    setSampleMeans((prev) => (reset ? nextBatch : [...prev, ...nextBatch].slice(-12000)));
  };

  const cltStats = useMemo(() => computeStats(sampleMeans), [sampleMeans]);
  const parentMeta = CLT_PARENTS[parentId];
  const theoreticalSE = parentMeta.sigma / Math.sqrt(sampleSize);

  const cltPlot = useMemo(() => {
    const lo = parentMeta.mu - 4 * theoreticalSE;
    const hi = parentMeta.mu + 4 * theoreticalSE;
    const binCount = 28;
    const bw = (hi - lo) / binCount;
    const counts = new Array<number>(binCount).fill(0);
    for (const x of sampleMeans) {
      const bi = Math.floor((x - lo) / bw);
      if (bi >= 0 && bi < binCount) counts[bi]++;
    }
    const n = Math.max(1, sampleMeans.length);
    const densities = counts.map((c) => c / (n * bw));
    const peakNormal = 1 / (theoreticalSE * Math.sqrt(2 * Math.PI));
    const maxY = Math.max(peakNormal * 1.15, ...densities, 0.01);
    return { lo, hi, bw, densities, maxY };
  }, [sampleMeans, parentMeta.mu, theoreticalSE]);

  const statePath = `/lab/distribution-traps?tab=${tab}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-ozzy-green mb-1">
            <span>DS-1 · INTERACTIVE VISUAL LAB</span>
            <span className="text-ozzy-dim/50">|</span>
            <Link
              href="/drill/eda-detective"
              className="text-ozzy-cyan hover:underline inline-flex items-center gap-1"
            >
              Switch to EDA Detective Drill <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            EDA, Distribution Traps &amp; Central Limit Theorem
          </h1>
          <div className="mt-2">
            <a
              href="https://www.youtube.com/watch?v=76TYaBFozDc"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-ozzy-coral/40 bg-ozzy-coral/10 px-3 py-1 text-xs font-medium text-ozzy-coral hover:bg-ozzy-coral/20 transition-colors"
            >
              Watch Levels of Measurement Video <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
        <ShareEmbedBar
          statePath={statePath}
          stageMode={stageMode}
          onToggleStageMode={() => setStageMode((v) => !v)}
          onReset={() => {
            setPreset("outlier");
            setOutlierVal(140);
            setSampleSize(16);
          }}
        />
      </div>

      {/* Tab Bar */}
      <div className="inline-flex rounded-xl bg-white/5 border border-white/10 p-1">
        <button
          type="button"
          onClick={() => setTab("traps")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            tab === "traps" ? "bg-ozzy-cyan text-black" : "text-ozzy-dim hover:text-white"
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5" /> Mean vs. Median &amp; Shape Traps
        </button>
        <button
          type="button"
          onClick={() => setTab("clt")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            tab === "clt" ? "bg-ozzy-green text-black" : "text-ozzy-dim hover:text-white"
          }`}
        >
          <Zap className="w-3.5 h-3.5" /> Central Limit Theorem (Live Monte Carlo)
        </button>
      </div>

      {tab === "traps" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Histogram + Boxplot Stage */}
          <div className="lg:col-span-8 ozzy-panel rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-4 font-mono">
                <span className="inline-flex items-center gap-1.5 text-ozzy-coral">
                  <span className="h-2.5 w-2.5 rounded-full bg-ozzy-coral" />
                  Mean x̄ = {trapStats.mean.toFixed(1)}
                </span>
                <span className="inline-flex items-center gap-1.5 text-ozzy-green">
                  <span className="h-2.5 w-2.5 rounded-full bg-ozzy-green" />
                  Median = {trapStats.median.toFixed(1)}
                </span>
              </div>
              <span className="text-ozzy-dim font-mono tabular-nums">
                Gap |x̄ − Med| = {Math.abs(trapStats.mean - trapStats.median).toFixed(1)}
              </span>
            </div>

            <div className="w-full rounded-xl bg-black border border-ozzy-cyan/20 p-3">
              <svg viewBox="0 0 640 310" className="w-full h-auto">
                {/* Horizontal grid */}
                {[0.25, 0.5, 0.75, 1].map((f) => (
                  <line
                    key={f}
                    x1={36}
                    y1={230 - f * 190}
                    x2={620}
                    y2={230 - f * 190}
                    stroke="rgba(0,217,255,0.08)"
                    strokeWidth={1}
                  />
                ))}

                {/* Bars */}
                {trapBins.counts.map((c, i) => {
                  const bw = (620 - 36) / trapBins.counts.length;
                  const h = (c / trapBins.maxCount) * 190;
                  const x = 36 + i * bw;
                  const isExtremeBin = preset === "outlier" && i === trapBins.counts.length - 1 && c > 0;
                  return (
                    <rect
                      key={i}
                      x={x + 2}
                      y={230 - h}
                      width={Math.max(2, bw - 4)}
                      height={h}
                      rx={3}
                      fill={isExtremeBin ? "rgba(255,92,138,0.45)" : "rgba(0,217,255,0.28)"}
                      stroke={isExtremeBin ? OZZY_COLORS.coral : OZZY_COLORS.cyan}
                      strokeWidth={1.2}
                    />
                  );
                })}

                {/* Axis */}
                <line x1={36} y1={230} x2={620} y2={230} stroke={OZZY_COLORS.muted} strokeWidth={1.5} />

                {/* Boxplot strip below axis */}
                {(() => {
                  const mapX = (v: number) => 36 + (v / trapBins.maxDomain) * (620 - 36);
                  const xQ1 = mapX(trapStats.q1);
                  const xQ3 = mapX(trapStats.q3);
                  const xMed = mapX(trapStats.median);
                  const xMean = mapX(trapStats.mean);
                  const xMin = mapX(trapStats.min);
                  const xMax = mapX(trapStats.max);
                  return (
                    <g>
                      {/* Mean glowing vertical line */}
                      <line
                        x1={xMean}
                        y1={24}
                        x2={xMean}
                        y2={230}
                        stroke={OZZY_COLORS.coral}
                        strokeOpacity={0.25}
                        strokeWidth={9}
                      />
                      <line
                        x1={xMean}
                        y1={24}
                        x2={xMean}
                        y2={230}
                        stroke={OZZY_COLORS.coral}
                        strokeWidth={2.4}
                      />
                      <text
                        x={xMean + 6}
                        y={36}
                        fill={OZZY_COLORS.coral}
                        fontSize="12"
                        fontWeight="700"
                        fontFamily="var(--font-jetbrains-mono)"
                      >
                        Mean
                      </text>

                      {/* Median glowing vertical line */}
                      <line
                        x1={xMed}
                        y1={24}
                        x2={xMed}
                        y2={230}
                        stroke={OZZY_COLORS.green}
                        strokeOpacity={0.25}
                        strokeWidth={9}
                      />
                      <line
                        x1={xMed}
                        y1={24}
                        x2={xMed}
                        y2={230}
                        stroke={OZZY_COLORS.green}
                        strokeWidth={2.4}
                      />
                      <text
                        x={xMean >= xMed ? xMed - 52 : xMed + 6}
                        y={36}
                        fill={OZZY_COLORS.green}
                        fontSize="12"
                        fontWeight="700"
                        fontFamily="var(--font-jetbrains-mono)"
                      >
                        Median
                      </text>

                      {/* Boxplot */}
                      <line x1={xMin} y1={272} x2={xMax} y2={272} stroke={OZZY_COLORS.dim} strokeWidth={1.5} />
                      <rect
                        x={xQ1}
                        y={258}
                        width={Math.max(4, xQ3 - xQ1)}
                        height={28}
                        rx={4}
                        fill="rgba(0,255,136,0.16)"
                        stroke={OZZY_COLORS.green}
                        strokeWidth={1.8}
                      />
                      <line x1={xMed} y1={258} x2={xMed} y2={286} stroke={OZZY_COLORS.green} strokeWidth={3} />
                      <circle cx={xMax} cy={272} r={4} fill={OZZY_COLORS.coral} />
                      <text x={36} y={302} fill={OZZY_COLORS.muted} fontSize="11" fontFamily="var(--font-jetbrains-mono)">
                        0
                      </text>
                      <text
                        x={590}
                        y={302}
                        fill={OZZY_COLORS.muted}
                        fontSize="11"
                        fontFamily="var(--font-jetbrains-mono)"
                      >
                        {Math.round(trapBins.maxDomain)}
                      </text>
                    </g>
                  );
                })()}
              </svg>
            </div>
          </div>

          {/* Controls & Stats */}
          <div className="lg:col-span-4 space-y-4">
            <div className="ozzy-panel rounded-2xl p-4 space-y-3">
              <h2 className="font-display text-xs uppercase tracking-wider text-ozzy-dim font-semibold">
                Distribution Shape Presets
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "outlier", label: "Outlier Hijack" },
                    { id: "skewed", label: "Right-Skewed Income" },
                    { id: "symmetric", label: "Symmetric Normal" },
                    { id: "bimodal", label: "Bimodal Two-Regime" },
                    { id: "same-mean-sd", label: "Two-Spike U-Trap" },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPreset(p.id)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium border transition-colors ${
                      preset === p.id
                        ? "bg-ozzy-cyan/20 border-ozzy-cyan text-ozzy-cyan"
                        : "bg-white/5 border-white/15 text-ozzy-dim hover:text-white"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {preset === "outlier" && (
                <div className="rounded-xl bg-black/75 border border-ozzy-coral/35 p-3 space-y-2 mt-2">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-ozzy-coral">Drag Single Outlier (1 of 30)</span>
                    <span className="text-white font-bold tabular-nums">{outlierVal}</span>
                  </div>
                  <input
                    type="range"
                    min={30}
                    max={300}
                    step={5}
                    value={outlierVal}
                    onChange={(e) => setOutlierVal(Number(e.target.value))}
                    className="ozzy-slider ozzy-slider-coral"
                  />
                  <p className="text-[11px] text-ozzy-dim/85">
                    Watch the <span className="text-ozzy-coral font-semibold">Mean</span> &amp; SD
                    explode while the <span className="text-ozzy-green font-semibold">Median</span>{" "}
                    &amp; IQR stay rock-solid!
                  </p>
                </div>
              )}
            </div>

            <div className="ozzy-panel rounded-2xl p-4 space-y-3">
              <h2 className="font-display text-xs uppercase tracking-wider text-ozzy-dim font-semibold">
                Live Summary Statistics
              </h2>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl bg-black/70 border border-ozzy-coral/30 p-2.5">
                  <div className="text-ozzy-dim/75">Mean (Non-Robust)</div>
                  <div className="font-mono text-lg font-bold text-ozzy-coral tabular-nums">
                    {trapStats.mean.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-xl bg-black/70 border border-ozzy-green/30 p-2.5">
                  <div className="text-ozzy-dim/75">Median (Robust)</div>
                  <div className="font-mono text-lg font-bold text-ozzy-green tabular-nums">
                    {trapStats.median.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-xl bg-black/70 border border-white/10 p-2.5">
                  <div className="text-ozzy-dim/75">Std Dev (σ)</div>
                  <div className="font-mono text-lg font-bold text-white tabular-nums">
                    {trapStats.sd.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-xl bg-black/70 border border-white/10 p-2.5">
                  <div className="text-ozzy-dim/75">IQR (Q3 − Q1)</div>
                  <div className="font-mono text-lg font-bold text-ozzy-cyan tabular-nums">
                    {trapStats.iqr.toFixed(2)}
                  </div>
                </div>
              </div>
              <div className="rounded-xl bg-black/70 border border-white/10 p-2.5 flex items-center justify-between text-xs font-mono">
                <span className="text-ozzy-dim">Skewness γ₁</span>
                <span className="text-white font-bold tabular-nums">
                  {trapStats.skew.toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* CLT Live Monte Carlo Tab */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 ozzy-panel rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <span className="text-ozzy-cyan">
                Sampling Distribution of X̄ₙ ({sampleMeans.length.toLocaleString()} simulated means)
              </span>
              <span className="text-ozzy-green">
                Overlay: N(μ = {parentMeta.mu.toFixed(2)}, SE = {theoreticalSE.toFixed(3)})
              </span>
            </div>

            <div className="w-full rounded-xl bg-black border border-ozzy-cyan/20 p-3">
              <svg viewBox="0 0 640 300" className="w-full h-auto">
                {/* Empirical bars */}
                {cltPlot.densities.map((d, i) => {
                  const bw = (620 - 36) / cltPlot.densities.length;
                  const h = (d / cltPlot.maxY) * 230;
                  return (
                    <rect
                      key={i}
                      x={36 + i * bw + 1}
                      y={260 - h}
                      width={Math.max(2, bw - 2)}
                      height={h}
                      rx={2}
                      fill="rgba(0,217,255,0.28)"
                      stroke={OZZY_COLORS.cyan}
                      strokeWidth={1}
                    />
                  );
                })}

                {/* Theoretical Normal Curve */}
                {(() => {
                  const pts: string[] = [];
                  for (let i = 0; i <= 100; i++) {
                    const xVal = cltPlot.lo + (i / 100) * (cltPlot.hi - cltPlot.lo);
                    const z = (xVal - parentMeta.mu) / theoreticalSE;
                    const pdf =
                      Math.exp(-0.5 * z * z) / (theoreticalSE * Math.sqrt(2 * Math.PI));
                    const sx = 36 + (i / 100) * (620 - 36);
                    const sy = 260 - (pdf / cltPlot.maxY) * 230;
                    pts.push(`${sx.toFixed(1)},${sy.toFixed(1)}`);
                  }
                  const dStr = `M ${pts.join(" L ")}`;
                  return (
                    <>
                      <path
                        d={dStr}
                        fill="none"
                        stroke={OZZY_COLORS.green}
                        strokeOpacity={0.22}
                        strokeWidth={10}
                      />
                      <path
                        d={dStr}
                        fill="none"
                        stroke={OZZY_COLORS.green}
                        strokeWidth={2.8}
                      />
                    </>
                  );
                })()}

                <line x1={36} y1={260} x2={620} y2={260} stroke={OZZY_COLORS.muted} strokeWidth={1.5} />
                <text x={36} y={282} fill={OZZY_COLORS.muted} fontSize="11" fontFamily="var(--font-jetbrains-mono)">
                  {cltPlot.lo.toFixed(2)}
                </text>
                <text x={315} y={282} fill={OZZY_COLORS.green} fontSize="11" fontFamily="var(--font-jetbrains-mono)">
                  μ = {parentMeta.mu.toFixed(2)}
                </text>
                <text x={580} y={282} fill={OZZY_COLORS.muted} fontSize="11" fontFamily="var(--font-jetbrains-mono)">
                  {cltPlot.hi.toFixed(2)}
                </text>
              </svg>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="ozzy-panel rounded-2xl p-4 space-y-3">
              <h2 className="font-display text-xs uppercase tracking-wider text-ozzy-dim font-semibold">
                Parent Population &amp; Sample Size
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(CLT_PARENTS) as CltParentId[]).map((pid) => (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => {
                      setParentId(pid);
                      const rng = createRng(`switch-${pid}-${sampleSize}`);
                      const parent = CLT_PARENTS[pid];
                      const arr: number[] = [];
                      for (let i = 0; i < 400; i++) {
                        let s = 0;
                        for (let j = 0; j < sampleSize; j++) s += parent.sample(rng);
                        arr.push(s / sampleSize);
                      }
                      setSampleMeans(arr);
                    }}
                    className={`rounded-lg px-2.5 py-1.5 text-xs border transition-colors ${
                      parentId === pid
                        ? "bg-ozzy-green/20 border-ozzy-green text-ozzy-green font-semibold"
                        : "bg-white/5 border-white/15 text-ozzy-dim hover:text-white"
                    }`}
                  >
                    {CLT_PARENTS[pid].label}
                  </button>
                ))}
              </div>

              <div className="rounded-xl bg-black/70 border border-white/10 p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-ozzy-cyan">Sample Size n</span>
                  <span className="text-white font-bold tabular-nums">{sampleSize}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={50}
                  step={1}
                  value={sampleSize}
                  onChange={(e) => {
                    const nVal = Number(e.target.value);
                    setSampleSize(nVal);
                    const rng = createRng(`n-${parentId}-${nVal}`);
                    const parent = CLT_PARENTS[parentId];
                    const arr: number[] = [];
                    for (let i = 0; i < 400; i++) {
                      let s = 0;
                      for (let j = 0; j < nVal; j++) s += parent.sample(rng);
                      arr.push(s / nVal);
                    }
                    setSampleMeans(arr);
                  }}
                  className="ozzy-slider ozzy-slider-green"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => runCltDraw(1)}
                  className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white hover:border-ozzy-cyan/50"
                >
                  +1 Sample
                </button>
                <button
                  type="button"
                  onClick={() => runCltDraw(100)}
                  className="rounded-lg border border-ozzy-cyan/40 bg-ozzy-cyan/10 px-3 py-1.5 text-xs text-ozzy-cyan hover:bg-ozzy-cyan hover:text-black font-semibold"
                >
                  +100 Means
                </button>
                <button
                  type="button"
                  onClick={() => runCltDraw(5000)}
                  className="inline-flex items-center gap-1 rounded-lg bg-ozzy-green px-3 py-1.5 text-xs font-semibold text-black hover:bg-white"
                >
                  <Sparkles className="w-3.5 h-3.5" /> +5,000 Monte Carlo
                </button>
              </div>
            </div>

            <div className="ozzy-panel-green rounded-2xl p-4 space-y-2.5 text-xs">
              <MathTex
                tex={`\\text{SE}(\\bar{X}_n) = \\frac{\\sigma}{\\sqrt{n}} = \\frac{${parentMeta.sigma.toFixed(
                  2
                )}}{\\sqrt{${sampleSize}}} = ${theoreticalSE.toFixed(3)}`}
                display
              />
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <div className="rounded-xl bg-black/70 border border-white/10 p-2.5">
                  <div className="text-ozzy-dim/75">Empirical SE</div>
                  <div className="font-mono text-base font-bold text-ozzy-cyan tabular-nums">
                    {cltStats.sd.toFixed(3)}
                  </div>
                </div>
                <div className="rounded-xl bg-black/70 border border-white/10 p-2.5">
                  <div className="text-ozzy-dim/75">Theoretical SE</div>
                  <div className="font-mono text-base font-bold text-ozzy-green tabular-nums">
                    {theoreticalSE.toFixed(3)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DistributionTrapsLabPage() {
  return (
    <Suspense
      fallback={
        <div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">
          Loading EDA &amp; Distribution Traps Lab...
        </div>
      }
    >
      <DistributionTrapsLabInner />
    </Suspense>
  );
}
