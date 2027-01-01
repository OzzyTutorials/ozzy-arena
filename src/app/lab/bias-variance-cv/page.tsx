"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
  Sliders,
} from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import {
  BIAS_VARIANCE_PRESETS,
  BIAS_VARIANCE_PRESET_ORDER,
  compareCleanVsLeakyCV,
  simulateBiasVarianceEnsemble,
  type BiasVariancePresetId,
} from "@/lib/biasVariance";
import { classroomPath, readDecimal, readSlider } from "@/lib/classroom";
import { randomSeedTag } from "@/lib/prng";
import { OZZY_COLORS } from "@/lib/theme";

const SPAG_W = 460;
const SPAG_H = 310;
const SPAG_PAD_L = 44;
const SPAG_PAD_R = 18;
const SPAG_PAD_T = 20;
const SPAG_PAD_B = 34;
const SPAG_Y_LIM = 2.2;

const U_W = 460;
const U_H = 310;
const U_PAD_L = 48;
const U_PAD_R = 18;
const U_PAD_T = 20;
const U_PAD_B = 38;

const CV_W = 460;
const CV_H = 300;
const CV_PAD_L = 48;
const CV_PAD_R = 18;
const CV_PAD_T = 26;
const CV_PAD_B = 42;

const CORR_W = 460;
const CORR_H = 300;
const CORR_PAD_L = 48;
const CORR_PAD_R = 18;
const CORR_PAD_T = 24;
const CORR_PAD_B = 40;

type CvFocus = "both" | "leaky" | "clean";

function isPresetId(val: string | null): val is BiasVariancePresetId {
  return (
    val !== null &&
    Object.prototype.hasOwnProperty.call(BIAS_VARIANCE_PRESETS, val)
  );
}

function fmt(x: number, digits = 3): string {
  if (!Number.isFinite(x)) return "0";
  if (Math.abs(x) < 1e-12) return "0";
  if (Math.abs(x) >= 1000 || (Math.abs(x) > 0 && Math.abs(x) < 0.0005)) {
    return x.toExponential(2);
  }
  return x.toFixed(digits);
}

function fmtSigned(x: number, digits = 2): string {
  if (!Number.isFinite(x) || Math.abs(x) < 1e-12) return "0.00";
  return `${x > 0 ? "+" : ""}${x.toFixed(digits)}`;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function parseInitialState(query: URLSearchParams) {
  const rawPreset = query.get("preset");
  const presetId: BiasVariancePresetId = isPresetId(rawPreset)
    ? rawPreset
    : "overfit-wiggly";
  const base = BIAS_VARIANCE_PRESETS[presetId];

  const degree = Math.round(readSlider(query.get("deg"), 0, 11, 1, base.degree));
  const sampleN = Math.round(readSlider(query.get("n"), 6, 32, 1, base.sampleN));
  const noiseSd = readSlider(query.get("sigma"), 0, 0.8, 0.05, base.noiseSd);
  const rawLambda = readDecimal(query.get("lambda") ?? "");
  const ridgeLambda =
    rawLambda !== null && rawLambda >= 0 && rawLambda <= 5
      ? Number(rawLambda.toFixed(3))
      : base.ridgeLambda;

  const cvN = Math.round(readSlider(query.get("cvN"), 24, 56, 4, base.nSamples));
  const nNoiseFeatures = Math.round(
    readSlider(query.get("p"), 15, 120, 5, base.nNoiseFeatures)
  );
  const topK = Math.round(readSlider(query.get("topK"), 2, 12, 1, base.topK));
  const folds = Math.round(readSlider(query.get("folds"), 3, 8, 1, base.folds));

  const rawView = query.get("cvView");
  const cvFocus: CvFocus =
    rawView === "leaky" || rawView === "clean" || rawView === "both"
      ? rawView
      : "both";

  const rawSeed = query.get("seed");
  const seed =
    rawSeed && /^[a-z0-9_-]{1,20}$/i.test(rawSeed) ? rawSeed : "bv1";

  return {
    presetId,
    degree,
    sampleN,
    noiseSd,
    ridgeLambda,
    cvN,
    nNoiseFeatures,
    topK,
    folds,
    cvFocus,
    seed,
    stageMode: query.get("stage") === "1",
    embed: query.get("embed") === "1",
  };
}

function polyline(
  xs: readonly number[],
  ys: readonly number[],
  mapX: (x: number) => number,
  mapY: (y: number) => number
): string {
  return xs
    .map((x, i) => `${mapX(x).toFixed(1)},${mapY(ys[i]).toFixed(1)}`)
    .join(" ");
}

function BiasVarianceCvLabInner() {
  const query = useSearchParams();
  const initial = useMemo(() => parseInitialState(query), [query]);

  const [presetId, setPresetId] = useState<BiasVariancePresetId>(initial.presetId);
  const [seed, setSeed] = useState(initial.seed);
  const [degree, setDegree] = useState(initial.degree);
  const [sampleN, setSampleN] = useState(initial.sampleN);
  const [noiseSd, setNoiseSd] = useState(initial.noiseSd);
  const [ridgeLambda, setRidgeLambda] = useState(initial.ridgeLambda);
  const [cvN, setCvN] = useState(initial.cvN);
  const [nNoiseFeatures, setNNoiseFeatures] = useState(initial.nNoiseFeatures);
  const [topK, setTopK] = useState(initial.topK);
  const [folds, setFolds] = useState(initial.folds);
  const [cvFocus, setCvFocus] = useState<CvFocus>(initial.cvFocus);
  const [stageMode, setStageMode] = useState(initial.stageMode);

  const embed = initial.embed;
  const activePreset = BIAS_VARIANCE_PRESETS[presetId];
  const isCvMode = activePreset.mode === "cv";

  const applyPreset = (id: BiasVariancePresetId) => {
    const p = BIAS_VARIANCE_PRESETS[id];
    setPresetId(id);
    setDegree(p.degree);
    setSampleN(p.sampleN);
    setNoiseSd(p.noiseSd);
    setRidgeLambda(p.ridgeLambda);
    setCvN(p.nSamples);
    setNNoiseFeatures(p.nNoiseFeatures);
    setTopK(p.topK);
    setFolds(p.folds);
    if (p.mode === "cv") setCvFocus("both");
  };

  const resetAll = () => {
    setSeed("bv1");
    applyPreset(presetId);
  };

  // Pure math simulations (memoized, deterministic for a given seed)
  const polySim = useMemo(
    () =>
      isCvMode
        ? null
        : simulateBiasVarianceEnsemble(seed, {
            degree,
            sampleN,
            noiseSd,
            trials: 40,
            ridgeLambda,
            evalCount: 41,
            maxDegree: 11,
          }),
    [isCvMode, seed, degree, sampleN, noiseSd, ridgeLambda]
  );

  const cvSim = useMemo(
    () =>
      isCvMode
        ? compareCleanVsLeakyCV(seed, {
            nSamples: cvN,
            nNoiseFeatures,
            topK: Math.min(topK, nNoiseFeatures),
            folds,
          })
        : null,
    [isCvMode, seed, cvN, nNoiseFeatures, topK, folds]
  );

  // URL state serialization
  const stateParams = new URLSearchParams();
  stateParams.set("preset", presetId);
  stateParams.set("seed", seed);
  if (isCvMode) {
    stateParams.set("cvN", String(cvN));
    stateParams.set("p", String(nNoiseFeatures));
    stateParams.set("topK", String(topK));
    stateParams.set("folds", String(folds));
    if (cvFocus !== "both") stateParams.set("cvView", cvFocus);
  } else {
    stateParams.set("deg", String(degree));
    stateParams.set("n", String(sampleN));
    stateParams.set("sigma", String(noiseSd));
    stateParams.set("lambda", String(ridgeLambda));
  }
  if (stageMode) stateParams.set("stage", "1");

  const statePath = `/lab/bias-variance-cv?${stateParams.toString()}`;
  const drillHref = classroomPath(
    `/drill/generalization-arena?from=${encodeURIComponent(stateParams.toString())}`,
    embed
  );

  // Polynomial SVG coordinate mappers
  const spagInnerW = SPAG_W - SPAG_PAD_L - SPAG_PAD_R;
  const spagInnerH = SPAG_H - SPAG_PAD_T - SPAG_PAD_B;
  const mapSpagX = (x: number) => SPAG_PAD_L + ((x + 1) / 2) * spagInnerW;
  const mapSpagY = (y: number) =>
    SPAG_PAD_T +
    ((SPAG_Y_LIM - clamp(y, -SPAG_Y_LIM - 1.5, SPAG_Y_LIM + 1.5)) /
      (2 * SPAG_Y_LIM)) *
      spagInnerH;

  // U-curve SVG coordinate mappers
  const uInnerW = U_W - U_PAD_L - U_PAD_R;
  const uInnerH = U_H - U_PAD_T - U_PAD_B;
  const uStats = useMemo(() => {
    if (!polySim) return { yCap: 1, maxDeg: 10, clippedCount: 0, bestDeg: 0 };
    const maxDeg = polySim.mseByDegree[polySim.mseByDegree.length - 1]?.degree ?? 10;
    const sorted = polySim.mseByDegree
      .map((d) => d.expectedTestMse)
      .slice()
      .sort((a, b) => a - b);
    const p75 = sorted[Math.floor(sorted.length * 0.75)] ?? 1;
    const maxAll = sorted[sorted.length - 1] ?? 1;
    const rawCap = Math.max(polySim.noiseVar * 8, p75 * 1.85, 0.75);
    const yCap = maxAll <= rawCap * 1.15 ? Math.max(maxAll * 1.12, 0.5) : Math.min(rawCap, 5.5);
    const clippedCount = polySim.mseByDegree.filter((d) => d.expectedTestMse > yCap).length;
    let bestDeg = 0;
    let bestMse = Infinity;
    for (const pt of polySim.mseByDegree) {
      if (pt.expectedTestMse < bestMse) {
        bestMse = pt.expectedTestMse;
        bestDeg = pt.degree;
      }
    }
    return { yCap, maxDeg, clippedCount, bestDeg };
  }, [polySim]);

  const mapUX = (d: number) =>
    U_PAD_L + (d / Math.max(1, uStats.maxDeg)) * uInnerW;
  const mapUY = (mse: number) =>
    U_PAD_T +
    ((uStats.yCap - clamp(mse, 0, uStats.yCap)) / Math.max(uStats.yCap, 1e-6)) *
      uInnerH;

  // Stacked breakdown percentages
  const breakdown = useMemo(() => {
    if (!polySim) return { bPct: 0, vPct: 0, nPct: 0, total: 0, identityOk: true };
    const total = polySim.expectedTestMse;
    const safeTotal = total > 1e-12 ? total : 1;
    const bPct = total > 1e-12 ? (polySim.biasSq / safeTotal) * 100 : 0;
    const vPct = total > 1e-12 ? (polySim.variance / safeTotal) * 100 : 0;
    const nPct = total > 1e-12 ? (polySim.noiseVar / safeTotal) * 100 : 0;
    return {
      bPct,
      vPct,
      nPct,
      total,
      identityOk: polySim.identityResidual < 1e-10,
    };
  }, [polySim]);

  // CV SVG coordinate mappers
  const cvBounds = useMemo(() => {
    if (!cvSim) return { minY: -0.6, maxY: 0.8 };
    const all = [...cvSim.foldLeakyR2s, ...cvSim.foldCleanR2s, cvSim.leakyR2, cvSim.cleanR2];
    const lo = Math.min(-0.4, ...all);
    const hi = Math.max(0.6, ...all);
    return {
      minY: clamp(Math.floor((lo - 0.12) * 5) / 5, -2.2, -0.2),
      maxY: clamp(Math.ceil((hi + 0.12) * 5) / 5, 0.4, 1.05),
    };
  }, [cvSim]);

  const cvInnerW = CV_W - CV_PAD_L - CV_PAD_R;
  const cvInnerH = CV_H - CV_PAD_T - CV_PAD_B;
  const mapCvY = (r2: number) =>
    CV_PAD_T +
    ((cvBounds.maxY - clamp(r2, cvBounds.minY, cvBounds.maxY)) /
      Math.max(cvBounds.maxY - cvBounds.minY, 0.1)) *
      cvInnerH;

  const corrInnerW = CORR_W - CORR_PAD_L - CORR_PAD_R;
  const corrInnerH = CORR_H - CORR_PAD_T - CORR_PAD_B;
  const maxCorrVal = useMemo(() => {
    if (!cvSim || cvSim.sortedAbsCorrs.length === 0) return 0.6;
    return Math.max(0.5, Math.ceil((cvSim.sortedAbsCorrs[0] + 0.08) * 10) / 10);
  }, [cvSim]);

  return (
    <div
      data-stage={stageMode ? "true" : "false"}
      className="space-y-5 min-w-0 overflow-x-clip"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono text-ozzy-coral mb-1">
            <span>BR-5 · GENERALIZATION &amp; QR REGRESSION</span>
            <span className="text-ozzy-dim/50" aria-hidden="true">|</span>
            <Link
              href={drillHref}
              className="text-ozzy-green hover:underline inline-flex items-center gap-1 min-h-[28px]"
            >
              Switch to Generalization Drill <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </Link>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
            Bias–Variance Tradeoff, QR Polynomials &amp; CV Data Leakage
          </h1>
          <p className="text-xs sm:text-sm text-ozzy-dim mt-1 max-w-2xl">
            Watch Householder QR polynomials trade <strong className="text-ozzy-green">Bias²</strong> for{" "}
            <strong className="text-ozzy-coral">Variance</strong> above the{" "}
            <strong className="text-ozzy-cyan">σ² floor</strong> — then catch how pre-split feature screening fakes high R² on pure noise.
          </p>
        </div>
        <div className="shrink-0">
          <ShareEmbedBar
            statePath={statePath}
            stageMode={stageMode}
            onToggleStageMode={() => setStageMode((v) => !v)}
            onReset={resetAll}
          />
        </div>
      </div>

      {/* Preset Tabs & Live Regime Pill */}
      <div className="ozzy-panel rounded-2xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 min-w-0">
        <div
          className="flex flex-wrap items-center gap-2"
          role="tablist"
          aria-label="Bias-variance and cross-validation presets"
        >
          {BIAS_VARIANCE_PRESET_ORDER.map((id) => {
            const p = BIAS_VARIANCE_PRESETS[id];
            const active = presetId === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => applyPreset(id)}
                className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-mono font-semibold transition-colors motion-reduce:transition-none ${
                  active
                    ? id === "cv-leakage-trap"
                      ? "border-ozzy-coral bg-ozzy-coral/20 text-white"
                      : id === "sweet-spot"
                      ? "border-ozzy-green bg-ozzy-green/20 text-white"
                      : "border-ozzy-cyan bg-ozzy-cyan/20 text-white"
                    : "border-white/15 bg-black/60 text-ozzy-dim hover:text-white hover:border-ozzy-cyan/40"
                }`}
              >
                {p.shortLabel}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setSeed(randomSeedTag())}
          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-ozzy-cyan/35 bg-ozzy-cyan/10 px-3.5 py-2 text-xs font-mono font-semibold text-ozzy-cyan hover:bg-ozzy-cyan hover:text-black transition-colors motion-reduce:transition-none self-start md:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          New Seed ({seed})
        </button>
      </div>

      {/* Mode Banner */}
      <div className={`rounded-xl px-4 py-3 text-xs sm:text-sm ${isCvMode ? "ozzy-panel-coral" : "ozzy-panel"}`}>
        <p className="text-white font-medium">{activePreset.title}</p>
        <p className="text-ozzy-dim mt-0.5">{activePreset.description}</p>
      </div>

      {!isCvMode && polySim ? (
        <>
          {/* Dual Polynomial SVGs */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 min-w-0">
            {/* (a) Spaghetti Plot */}
            <section
              className="ozzy-panel rounded-2xl p-4 space-y-3 min-w-0"
              aria-label="Resampled QR polynomial spaghetti plot"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <span className="text-white font-semibold">
                  (a) Resampled QR Fits (d = {degree}, n = {sampleN}
                  {ridgeLambda > 0 ? `, λ = ${ridgeLambda}` : ""})
                </span>
                <span className="text-ozzy-dim">
                  {polySim.trials} trials · Householder QR
                </span>
              </div>

              <div className="rounded-xl bg-black border border-ozzy-cyan/20 overflow-hidden">
                <svg
                  role="img"
                  aria-label={`Spaghetti plot of ${polySim.curves.length} resampled degree-${degree} Householder QR polynomials around true signal sin(pi x) + 0.35x. Bias squared is ${fmt(polySim.biasSq)}, variance is ${fmt(polySim.variance)}, irreducible noise variance is ${fmt(polySim.noiseVar)}.`}
                  viewBox={`0 0 ${SPAG_W} ${SPAG_H}`}
                  className="w-full h-auto max-w-full block select-none"
                >
                  <defs>
                    <clipPath id="bv-spag-clip">
                      <rect
                        x={SPAG_PAD_L}
                        y={SPAG_PAD_T}
                        width={spagInnerW}
                        height={spagInnerH}
                      />
                    </clipPath>
                  </defs>

                  {/* Grid lines */}
                  {[-2, -1, 0, 1, 2].map((yv) => {
                    const sy = mapSpagY(yv);
                    return (
                      <g key={`y-${yv}`}>
                        <line
                          x1={SPAG_PAD_L}
                          y1={sy}
                          x2={SPAG_W - SPAG_PAD_R}
                          y2={sy}
                          stroke={yv === 0 ? "rgba(255,255,255,0.38)" : "rgba(0,217,255,0.10)"}
                          strokeWidth={yv === 0 ? 1.2 : 1}
                        />
                        <text
                          x={SPAG_PAD_L - 8}
                          y={sy + 3.5}
                          textAnchor="end"
                          fill={OZZY_COLORS.muted}
                          fontSize="10"
                          fontFamily="var(--font-jetbrains-mono)"
                        >
                          {yv}
                        </text>
                      </g>
                    );
                  })}

                  {[-1, -0.5, 0, 0.5, 1].map((xv) => {
                    const sx = mapSpagX(xv);
                    return (
                      <g key={`x-${xv}`}>
                        <line
                          x1={sx}
                          y1={SPAG_PAD_T}
                          x2={sx}
                          y2={SPAG_H - SPAG_PAD_B}
                          stroke={xv === 0 ? "rgba(255,255,255,0.32)" : "rgba(0,217,255,0.10)"}
                          strokeWidth={xv === 0 ? 1.2 : 1}
                        />
                        <text
                          x={sx}
                          y={SPAG_H - SPAG_PAD_B + 15}
                          textAnchor="middle"
                          fill={OZZY_COLORS.muted}
                          fontSize="10"
                          fontFamily="var(--font-jetbrains-mono)"
                        >
                          {xv}
                        </text>
                      </g>
                    );
                  })}

                  <text
                    x={SPAG_PAD_L + spagInnerW / 2}
                    y={SPAG_H - 6}
                    textAnchor="middle"
                    fill={OZZY_COLORS.dim}
                    fontSize="10"
                    fontFamily="var(--font-jetbrains-mono)"
                  >
                    x ∈ [−1, 1] (QR normalized u = (x − meanX) / halfRange)
                  </text>

                  <g clipPath="url(#bv-spag-clip)">
                    {/* Individual spaghetti trial curves */}
                    {polySim.curves.map((curve, idx) => (
                      <polyline
                        key={idx}
                        fill="none"
                        stroke={
                          polySim.variance > Math.max(polySim.noiseVar, 0.05)
                            ? OZZY_COLORS.coral
                            : OZZY_COLORS.cyan
                        }
                        strokeOpacity={idx === 0 ? 0.55 : 0.24}
                        strokeWidth={idx === 0 ? 1.8 : 1.15}
                        points={polyline(polySim.evalXs, curve, mapSpagX, mapSpagY)}
                      />
                    ))}

                    {/* Pointwise mean prediction E[f_hat(x)] */}
                    <polyline
                      fill="none"
                      stroke={OZZY_COLORS.green}
                      strokeWidth={2.6}
                      points={polyline(polySim.evalXs, polySim.meanPredYs, mapSpagX, mapSpagY)}
                    />

                    {/* Ground truth signal f(x) */}
                    <polyline
                      fill="none"
                      stroke={OZZY_COLORS.white}
                      strokeWidth={2.4}
                      strokeDasharray="6 4"
                      points={polyline(polySim.evalXs, polySim.trueYs, mapSpagX, mapSpagY)}
                    />

                    {/* First trial noisy sample points */}
                    {polySim.sampleXs.map((sx, i) => (
                      <circle
                        key={i}
                        cx={mapSpagX(sx)}
                        cy={mapSpagY(polySim.sampleYs[i])}
                        r={3.5}
                        fill={OZZY_COLORS.cyan}
                        stroke={OZZY_COLORS.bg}
                        strokeWidth={1.2}
                      />
                    ))}
                  </g>
                </svg>
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] font-mono text-ozzy-dim">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block w-4 border-t-2 border-dashed border-white" aria-hidden="true" />
                  True f(x)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block w-4 border-t-2 border-ozzy-green" aria-hidden="true" />
                  Mean E[f̂(x)] (gap = Bias)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className={`inline-block w-4 border-t-2 ${
                      polySim.variance > Math.max(polySim.noiseVar, 0.05)
                        ? "border-ozzy-coral"
                        : "border-ozzy-cyan"
                    }`}
                    aria-hidden="true"
                  />
                  Trial fits (spread = Var)
                </span>
              </div>
            </section>

            {/* (b) Degree vs MSE U-Curve */}
            <section
              className="ozzy-panel rounded-2xl p-4 space-y-3 min-w-0"
              aria-label="Degree versus mean squared error U-curve"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <span className="text-white font-semibold">
                  (b) Degree vs. MSE U-Curve
                </span>
                <span className="text-ozzy-green">
                  Best deg: d = {uStats.bestDeg}
                  {uStats.clippedCount > 0 ? ` · ↑ capped at ${fmt(uStats.yCap, 2)}` : ""}
                </span>
              </div>

              <div className="rounded-xl bg-black border border-ozzy-cyan/20 overflow-hidden">
                <svg
                  role="img"
                  aria-label={`U-curve plotting expected test MSE, mean training MSE, bias squared, and irreducible noise floor ${fmt(polySim.noiseVar)} across polynomial degrees 0 to ${uStats.maxDeg}. Lowest test MSE occurs at degree ${uStats.bestDeg}.`}
                  viewBox={`0 0 ${U_W} ${U_H}`}
                  className="w-full h-auto max-w-full block select-none"
                >
                  {/* Y grid */}
                  {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                    const val = frac * uStats.yCap;
                    const sy = mapUY(val);
                    return (
                      <g key={frac}>
                        <line
                          x1={U_PAD_L}
                          y1={sy}
                          x2={U_W - U_PAD_R}
                          y2={sy}
                          stroke={frac === 0 ? "rgba(255,255,255,0.4)" : "rgba(0,217,255,0.10)"}
                          strokeWidth={frac === 0 ? 1.2 : 1}
                        />
                        <text
                          x={U_PAD_L - 8}
                          y={sy + 3.5}
                          textAnchor="end"
                          fill={OZZY_COLORS.muted}
                          fontSize="10"
                          fontFamily="var(--font-jetbrains-mono)"
                        >
                          {fmt(val, 2)}
                        </text>
                      </g>
                    );
                  })}

                  {/* X degree ticks */}
                  {polySim.mseByDegree.map((pt) => {
                    const sx = mapUX(pt.degree);
                    const active = pt.degree === degree;
                    return (
                      <g key={pt.degree}>
                        {active && (
                          <line
                            x1={sx}
                            y1={U_PAD_T}
                            x2={sx}
                            y2={U_H - U_PAD_B}
                            stroke="rgba(255,255,255,0.35)"
                            strokeWidth={1.5}
                            strokeDasharray="3 3"
                          />
                        )}
                        <text
                          x={sx}
                          y={U_H - U_PAD_B + 15}
                          textAnchor="middle"
                          fill={active ? OZZY_COLORS.white : OZZY_COLORS.muted}
                          fontWeight={active ? "700" : "400"}
                          fontSize="10"
                          fontFamily="var(--font-jetbrains-mono)"
                        >
                          {pt.degree}
                        </text>
                      </g>
                    );
                  })}

                  <text
                    x={U_PAD_L + uInnerW / 2}
                    y={U_H - 6}
                    textAnchor="middle"
                    fill={OZZY_COLORS.dim}
                    fontSize="10"
                    fontFamily="var(--font-jetbrains-mono)"
                  >
                    Polynomial degree d (active: d = {degree})
                  </text>

                  {/* Irreducible noise floor sigma^2 */}
                  <line
                    x1={U_PAD_L}
                    y1={mapUY(polySim.noiseVar)}
                    x2={U_W - U_PAD_R}
                    y2={mapUY(polySim.noiseVar)}
                    stroke={OZZY_COLORS.cyan}
                    strokeOpacity={0.7}
                    strokeWidth={1.5}
                    strokeDasharray="5 4"
                  />
                  <text
                    x={U_W - U_PAD_R - 4}
                    y={Math.max(U_PAD_T + 11, mapUY(polySim.noiseVar) - 5)}
                    textAnchor="end"
                    fill={OZZY_COLORS.cyan}
                    fontSize="9.5"
                    fontFamily="var(--font-jetbrains-mono)"
                  >
                    σ² floor = {fmt(polySim.noiseVar, 3)}
                  </text>

                  {/* Bias^2 curve */}
                  <polyline
                    fill="none"
                    stroke={OZZY_COLORS.green}
                    strokeOpacity={0.8}
                    strokeWidth={1.8}
                    points={polySim.mseByDegree
                      .map((pt) => `${mapUX(pt.degree).toFixed(1)},${mapUY(pt.biasSq).toFixed(1)}`)
                      .join(" ")}
                  />

                  {/* Train MSE curve */}
                  <polyline
                    fill="none"
                    stroke={OZZY_COLORS.cyan}
                    strokeWidth={2}
                    strokeDasharray="4 3"
                    points={polySim.mseByDegree
                      .map((pt) => `${mapUX(pt.degree).toFixed(1)},${mapUY(pt.meanTrainMse).toFixed(1)}`)
                      .join(" ")}
                  />

                  {/* Expected Test MSE curve */}
                  <polyline
                    fill="none"
                    stroke={OZZY_COLORS.coral}
                    strokeWidth={2.7}
                    points={polySim.mseByDegree
                      .map((pt) => `${mapUX(pt.degree).toFixed(1)},${mapUY(pt.expectedTestMse).toFixed(1)}`)
                      .join(" ")}
                  />

                  {/* Active degree markers */}
                  {polySim.mseByDegree.map((pt) => {
                    const active = pt.degree === degree;
                    const clipped = pt.expectedTestMse > uStats.yCap;
                    return (
                      <g key={`dot-${pt.degree}`}>
                        <circle
                          cx={mapUX(pt.degree)}
                          cy={mapUY(pt.expectedTestMse)}
                          r={active ? 5.5 : 3}
                          fill={active ? OZZY_COLORS.white : OZZY_COLORS.coral}
                          stroke={active ? OZZY_COLORS.coral : OZZY_COLORS.bg}
                          strokeWidth={active ? 2 : 1}
                        />
                        {clipped && active && (
                          <text
                            x={mapUX(pt.degree)}
                            y={U_PAD_T + 12}
                            textAnchor={
                              pt.degree >= uStats.maxDeg - 1
                                ? "end"
                                : pt.degree <= 1
                                ? "start"
                                : "middle"
                            }
                            fill={OZZY_COLORS.coral}
                            fontSize="9.5"
                            fontWeight="700"
                            fontFamily="var(--font-jetbrains-mono)"
                          >
                            ↑ {fmt(pt.expectedTestMse, 2)}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] font-mono text-ozzy-dim">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block w-4 border-t-2 border-ozzy-coral" aria-hidden="true" />
                  Expected Test MSE
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block w-4 border-t-2 border-dashed border-ozzy-cyan" aria-hidden="true" />
                  Mean Train MSE
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block w-4 border-t-2 border-ozzy-green" aria-hidden="true" />
                  Bias²
                </span>
              </div>
            </section>
          </div>

          {/* Stacked Bias² + Variance + σ² Decomposition & Exact Identity Card */}
          <section className="ozzy-panel rounded-2xl p-4 sm:p-5 space-y-4 min-w-0" aria-label="Exact Bias-Variance-Noise decomposition">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-display text-base sm:text-lg font-bold text-white">
                  Exact Test MSE Decomposition
                </h2>
                <div className="overflow-x-auto">
                  <MathTex
                    tex={`\\mathbb{E}[(Y - \\hat{f}(X))^2] = \\operatorname{Bias}^2 + \\operatorname{Var} + \\sigma^2 = ${fmt(polySim.biasSq)} + ${fmt(polySim.variance)} + ${fmt(polySim.noiseVar)} = ${fmt(polySim.expectedTestMse)}`}
                    display
                  />
                </div>
              </div>
              <div
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1.5 rounded-xl border border-ozzy-green/55 bg-ozzy-green/15 px-3 py-1.5 text-xs font-mono font-bold text-ozzy-green shrink-0"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {breakdown.identityOk ? "VERIFIED" : "CHECK"} · Δ = {polySim.identityResidual.toExponential(1)}
                </span>
              </div>
            </div>

            {/* Horizontal Stacked Breakdown Bar */}
            <div className="space-y-2">
              <div
                className="h-7 w-full rounded-lg overflow-hidden bg-black border border-white/15 flex"
                role="img"
                aria-label={`Stacked error bar: Bias squared ${breakdown.bPct.toFixed(1)} percent, Variance ${breakdown.vPct.toFixed(1)} percent, Noise variance ${breakdown.nPct.toFixed(1)} percent.`}
              >
                {breakdown.bPct > 0.2 && (
                  <div
                    className="h-full bg-ozzy-green transition-all motion-reduce:transition-none"
                    style={{ width: `${breakdown.bPct}%` }}
                    title={`Bias²: ${fmt(polySim.biasSq)} (${breakdown.bPct.toFixed(1)}%)`}
                  />
                )}
                {breakdown.vPct > 0.2 && (
                  <div
                    className="h-full bg-ozzy-coral transition-all motion-reduce:transition-none"
                    style={{ width: `${breakdown.vPct}%` }}
                    title={`Variance: ${fmt(polySim.variance)} (${breakdown.vPct.toFixed(1)}%)`}
                  />
                )}
                {breakdown.nPct > 0.2 && (
                  <div
                    className="h-full bg-ozzy-cyan transition-all motion-reduce:transition-none"
                    style={{ width: `${breakdown.nPct}%` }}
                    title={`σ²: ${fmt(polySim.noiseVar)} (${breakdown.nPct.toFixed(1)}%)`}
                  />
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs font-mono tabular-nums">
                <div className="rounded-xl bg-black/70 border border-ozzy-green/35 p-2.5">
                  <div className="text-ozzy-green">Bias²</div>
                  <div className="text-white text-sm font-bold mt-0.5">{fmt(polySim.biasSq)}</div>
                  <div className="text-ozzy-dim text-[10px]">{breakdown.bPct.toFixed(1)}% of test</div>
                </div>
                <div className="rounded-xl bg-black/70 border border-ozzy-coral/35 p-2.5">
                  <div className="text-ozzy-coral">Variance</div>
                  <div className="text-white text-sm font-bold mt-0.5">{fmt(polySim.variance)}</div>
                  <div className="text-ozzy-dim text-[10px]">{breakdown.vPct.toFixed(1)}% of test</div>
                </div>
                <div className="rounded-xl bg-black/70 border border-ozzy-cyan/35 p-2.5">
                  <div className="text-ozzy-cyan">Irreducible σ²</div>
                  <div className="text-white text-sm font-bold mt-0.5">{fmt(polySim.noiseVar)}</div>
                  <div className="text-ozzy-dim text-[10px]">{breakdown.nPct.toFixed(1)}% floor</div>
                </div>
                <div className="rounded-xl bg-black/70 border border-white/20 p-2.5">
                  <div className="text-white/90">Expected Test</div>
                  <div className="text-white text-sm font-bold mt-0.5">{fmt(polySim.expectedTestMse)}</div>
                  <div className="text-ozzy-dim text-[10px]">exact sum</div>
                </div>
                <div className="rounded-xl bg-black/70 border border-white/15 p-2.5 col-span-2 sm:col-span-1">
                  <div className="text-ozzy-dim">Mean Train MSE</div>
                  <div className="text-white text-sm font-bold mt-0.5">{fmt(polySim.meanTrainMse)}</div>
                  <div className="text-ozzy-dim text-[10px]">
                    {degree + 1 >= sampleN ? "interpolating!" : "in-sample"}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Polynomial Controls */}
          <section className="ozzy-panel rounded-2xl p-4 sm:p-5 space-y-4 min-w-0" aria-label="Polynomial simulation controls">
            <div className="flex items-center gap-2 text-xs font-mono text-white font-semibold">
              <Sliders className="w-4 h-4 text-ozzy-cyan" aria-hidden="true" />
              <span>Simulation Controls</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <label className="space-y-2 block min-w-0">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-ozzy-dim">Degree d</span>
                  <span className="text-white font-bold tabular-nums">{degree}</span>
                </div>
                <div className="min-h-[44px] flex items-center">
                  <input
                    type="range"
                    min={0}
                    max={11}
                    step={1}
                    value={degree}
                    onChange={(e) => setDegree(Number(e.target.value))}
                    aria-label="Polynomial degree"
                    className="ozzy-slider ozzy-slider-coral"
                  />
                </div>
              </label>

              <label className="space-y-2 block min-w-0">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-ozzy-dim">Sample size n</span>
                  <span className="text-white font-bold tabular-nums">{sampleN}</span>
                </div>
                <div className="min-h-[44px] flex items-center">
                  <input
                    type="range"
                    min={6}
                    max={32}
                    step={1}
                    value={sampleN}
                    onChange={(e) => setSampleN(Number(e.target.value))}
                    aria-label="Training sample size n"
                    className="ozzy-slider"
                  />
                </div>
              </label>

              <label className="space-y-2 block min-w-0">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-ozzy-dim">Noise SD σ</span>
                  <span className="text-white font-bold tabular-nums">{noiseSd.toFixed(2)}</span>
                </div>
                <div className="min-h-[44px] flex items-center">
                  <input
                    type="range"
                    min={0}
                    max={0.8}
                    step={0.05}
                    value={noiseSd}
                    onChange={(e) => setNoiseSd(Number(e.target.value))}
                    aria-label="Noise standard deviation sigma"
                    className="ozzy-slider"
                  />
                </div>
              </label>

              <label className="space-y-2 block min-w-0">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-ozzy-dim">Ridge λ (augmented QR)</span>
                  <span className="text-ozzy-green font-bold tabular-nums">{ridgeLambda.toFixed(2)}</span>
                </div>
                <div className="min-h-[44px] flex items-center">
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={Math.min(ridgeLambda, 1)}
                    onChange={(e) => setRidgeLambda(Number(e.target.value))}
                    aria-label="Ridge regularization penalty lambda"
                    className="ozzy-slider ozzy-slider-green"
                  />
                </div>
              </label>
            </div>
          </section>
        </>
      ) : cvSim ? (
        <>
          {/* Leaky vs Clean Toggle Controls */}
          <div className="ozzy-panel rounded-2xl p-4 space-y-4 min-w-0">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="CV pipeline highlight mode">
              <button
                type="button"
                aria-pressed={cvFocus === "both"}
                onClick={() => setCvFocus("both")}
                className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-mono font-semibold transition-colors motion-reduce:transition-none ${
                  cvFocus === "both"
                    ? "border-ozzy-cyan bg-ozzy-cyan/20 text-white"
                    : "border-white/15 bg-black/60 text-ozzy-dim hover:text-white"
                }`}
              >
                Compare Both
              </button>
              <button
                type="button"
                aria-pressed={cvFocus === "leaky"}
                onClick={() => setCvFocus("leaky")}
                className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-mono font-semibold transition-colors motion-reduce:transition-none ${
                  cvFocus === "leaky"
                    ? "border-ozzy-coral bg-ozzy-coral/20 text-white"
                    : "border-white/15 bg-black/60 text-ozzy-dim hover:text-white"
                }`}
              >
                Screen BEFORE Split (LEAKY)
              </button>
              <button
                type="button"
                aria-pressed={cvFocus === "clean"}
                onClick={() => setCvFocus("clean")}
                className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-mono font-semibold transition-colors motion-reduce:transition-none ${
                  cvFocus === "clean"
                    ? "border-ozzy-green bg-ozzy-green/20 text-white"
                    : "border-white/15 bg-black/60 text-ozzy-dim hover:text-white"
                }`}
              >
                Screen INSIDE Each Train Fold (CLEAN)
              </button>
            </div>

            {/* Pipeline Comparison Strips */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
              <div
                className={`rounded-xl border p-3 transition-opacity motion-reduce:transition-none ${
                  cvFocus === "clean" ? "opacity-45 border-white/10 bg-black/40" : "border-ozzy-coral/50 bg-ozzy-coral/10"
                }`}
              >
                <div className="flex items-center gap-1.5 text-ozzy-coral font-bold mb-1">
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Screen BEFORE Split (LEAKY)</span>
                </div>
                <p className="text-white/90 leading-relaxed">
                  Full (X, Y) → Pick top-{cvSim.topK} |corr| → K-Fold Split → QR OLS
                </p>
                <p className="text-ozzy-dim mt-1">
                  Test labels Y already steered which noise columns survived!
                </p>
              </div>
              <div
                className={`rounded-xl border p-3 transition-opacity motion-reduce:transition-none ${
                  cvFocus === "leaky" ? "opacity-45 border-white/10 bg-black/40" : "border-ozzy-green/50 bg-ozzy-green/10"
                }`}
              >
                <div className="flex items-center gap-1.5 text-ozzy-green font-bold mb-1">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Screen INSIDE Each Train Fold (CLEAN)</span>
                </div>
                <p className="text-white/90 leading-relaxed">
                  K-Fold Split → Train Fold only: pick top-{cvSim.topK} |corr| &amp; QR OLS → Eval Test
                </p>
                <p className="text-ozzy-dim mt-1">
                  Held-out test Y stays strictly unseen until evaluation.
                </p>
              </div>
            </div>
          </div>

          {/* Readout Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono tabular-nums min-w-0">
            <div className="ozzy-panel-coral rounded-xl p-3.5">
              <div className="text-[11px] text-ozzy-coral font-semibold">Leaky CV R²</div>
              <div className="text-xl sm:text-2xl font-bold text-white mt-0.5">
                {fmtSigned(cvSim.leakyR2, 3)}
              </div>
              <div className="text-[11px] text-ozzy-dim mt-0.5">MSE = {fmt(cvSim.leakyMse)}</div>
            </div>
            <div className="ozzy-panel-green rounded-xl p-3.5">
              <div className="text-[11px] text-ozzy-green font-semibold">Clean CV R²</div>
              <div className="text-xl sm:text-2xl font-bold text-white mt-0.5">
                {fmtSigned(cvSim.cleanR2, 3)}
              </div>
              <div className="text-[11px] text-ozzy-dim mt-0.5">MSE = {fmt(cvSim.cleanMse)}</div>
            </div>
            <div className="ozzy-panel rounded-xl p-3.5 border border-ozzy-cyan/35">
              <div className="text-[11px] text-ozzy-cyan font-semibold">Fake Illusion Gap</div>
              <div className="text-xl sm:text-2xl font-bold text-white mt-0.5">
                {fmtSigned(cvSim.leakageGap, 3)}
              </div>
              <div className="text-[11px] text-ozzy-dim mt-0.5">Leaky R² − Clean R²</div>
            </div>
            <div className="ozzy-panel rounded-xl p-3.5">
              <div className="text-[11px] text-ozzy-dim font-semibold">True Signal R²</div>
              <div className="text-xl sm:text-2xl font-bold text-white mt-0.5">0.000</div>
              <div className="text-[11px] text-ozzy-dim mt-0.5">
                Y ⊥ X · Null MSE = {fmt(cvSim.nullMse)}
              </div>
            </div>
          </div>

          {/* Dual CV SVGs */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 min-w-0">
            {/* (a) Fold-by-Fold R^2 */}
            <section className="ozzy-panel rounded-2xl p-4 space-y-3 min-w-0" aria-label="Fold-by-fold R squared comparison">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <span className="text-white font-semibold">(a) Out-of-Sample R² by Fold</span>
                <span className="text-ozzy-dim">Dashed line = True R² = 0</span>
              </div>
              <div className="rounded-xl bg-black border border-ozzy-cyan/20 overflow-hidden">
                <svg
                  role="img"
                  aria-label={`Grouped bar chart comparing Leaky CV R-squared ${fmtSigned(cvSim.leakyR2, 2)} versus Clean CV R-squared ${fmtSigned(cvSim.cleanR2, 2)} across ${cvSim.folds} folds on pure independent noise where true R-squared is zero.`}
                  viewBox={`0 0 ${CV_W} ${CV_H}`}
                  className="w-full h-auto max-w-full block select-none"
                >
                  {(() => {
                    const yZero = mapCvY(0);
                    const ticks: number[] = [];
                    const span = cvBounds.maxY - cvBounds.minY;
                    const step = span > 1.8 ? 0.5 : 0.25;
                    for (
                      let t = Math.ceil(cvBounds.minY / step) * step;
                      t <= cvBounds.maxY + 1e-6;
                      t += step
                    ) {
                      ticks.push(Number(t.toFixed(2)));
                    }
                    const groups = cvSim.folds + 1;
                    const groupW = cvInnerW / groups;
                    const barW = Math.min(18, groupW * 0.34);

                    return (
                      <>
                        {ticks.map((tv) => {
                          const sy = mapCvY(tv);
                          return (
                            <g key={tv}>
                              <line
                                x1={CV_PAD_L}
                                y1={sy}
                                x2={CV_W - CV_PAD_R}
                                y2={sy}
                                stroke={tv === 0 ? "rgba(255,255,255,0.65)" : "rgba(0,217,255,0.10)"}
                                strokeWidth={tv === 0 ? 1.5 : 1}
                                strokeDasharray={tv === 0 ? "4 3" : undefined}
                              />
                              <text
                                x={CV_PAD_L - 8}
                                y={sy + 3.5}
                                textAnchor="end"
                                fill={tv === 0 ? OZZY_COLORS.white : OZZY_COLORS.muted}
                                fontSize="10"
                                fontFamily="var(--font-jetbrains-mono)"
                              >
                                {tv.toFixed(2)}
                              </text>
                            </g>
                          );
                        })}

                        {Array.from({ length: groups }, (_, g) => {
                          const isOverall = g === cvSim.folds;
                          const lVal = isOverall ? cvSim.leakyR2 : cvSim.foldLeakyR2s[g];
                          const cVal = isOverall ? cvSim.cleanR2 : cvSim.foldCleanR2s[g];
                          const cx = CV_PAD_L + groupW * (g + 0.5);
                          const lTop = Math.min(mapCvY(lVal), yZero);
                          const lH = Math.max(2, Math.abs(mapCvY(lVal) - yZero));
                          const cTop = Math.min(mapCvY(cVal), yZero);
                          const cH = Math.max(2, Math.abs(mapCvY(cVal) - yZero));

                          return (
                            <g key={g}>
                              {isOverall && (
                                <line
                                  x1={CV_PAD_L + groupW * g}
                                  y1={CV_PAD_T}
                                  x2={CV_PAD_L + groupW * g}
                                  y2={CV_H - CV_PAD_B}
                                  stroke="rgba(255,255,255,0.22)"
                                  strokeWidth={1}
                                />
                              )}
                              <rect
                                x={cx - barW - 1.5}
                                y={lTop}
                                width={barW}
                                height={lH}
                                rx={3}
                                fill={OZZY_COLORS.coral}
                                fillOpacity={cvFocus === "clean" ? 0.2 : isOverall ? 1 : 0.82}
                              />
                              <rect
                                x={cx + 1.5}
                                y={cTop}
                                width={barW}
                                height={cH}
                                rx={3}
                                fill={OZZY_COLORS.green}
                                fillOpacity={cvFocus === "leaky" ? 0.2 : isOverall ? 1 : 0.82}
                              />
                              <text
                                x={cx}
                                y={CV_H - CV_PAD_B + 16}
                                textAnchor="middle"
                                fill={isOverall ? OZZY_COLORS.white : OZZY_COLORS.dim}
                                fontWeight={isOverall ? "700" : "400"}
                                fontSize="10"
                                fontFamily="var(--font-jetbrains-mono)"
                              >
                                {isOverall ? "ALL" : `F${g + 1}`}
                              </text>
                            </g>
                          );
                        })}
                        <text
                          x={CV_PAD_L + cvInnerW / 2}
                          y={CV_H - 7}
                          textAnchor="middle"
                          fill={OZZY_COLORS.dim}
                          fontSize="10"
                          fontFamily="var(--font-jetbrains-mono)"
                        >
                          Folds (F1–F{cvSim.folds}) vs. Pooled Out-of-Fold R² (ALL)
                        </text>
                      </>
                    );
                  })()}
                </svg>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] font-mono text-ozzy-dim">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block w-3 h-3 rounded-sm bg-ozzy-coral" aria-hidden="true" />
                  Leaky (screen before split)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block w-3 h-3 rounded-sm bg-ozzy-green" aria-hidden="true" />
                  Clean (screen inside train fold)
                </span>
              </div>
            </section>

            {/* (b) Spurious Correlation Spectrum */}
            <section className="ozzy-panel rounded-2xl p-4 space-y-3 min-w-0" aria-label="Spurious correlation spectrum across noise features">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <span className="text-white font-semibold">
                  (b) Cherry-Picked Noise Correlations
                </span>
                <span className="text-ozzy-coral">
                  max |r| = {fmt(cvSim.sortedAbsCorrs[0] ?? 0, 3)}
                </span>
              </div>
              <div className="rounded-xl bg-black border border-ozzy-cyan/20 overflow-hidden">
                <svg
                  role="img"
                  aria-label={`Sorted absolute Pearson correlations between ${cvSim.nNoiseFeatures} pure-noise features and target Y. Top ${cvSim.topK} features highlighted in coral were cherry-picked by the leaky pre-split screening pipeline, reaching maximum correlation ${fmt(cvSim.sortedAbsCorrs[0] ?? 0, 2)} purely by chance.`}
                  viewBox={`0 0 ${CORR_W} ${CORR_H}`}
                  className="w-full h-auto max-w-full block select-none"
                >
                  {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                    const val = frac * maxCorrVal;
                    const sy = CORR_PAD_T + (1 - frac) * corrInnerH;
                    return (
                      <g key={frac}>
                        <line
                          x1={CORR_PAD_L}
                          y1={sy}
                          x2={CORR_W - CORR_PAD_R}
                          y2={sy}
                          stroke={frac === 0 ? "rgba(255,255,255,0.4)" : "rgba(0,217,255,0.10)"}
                          strokeWidth={frac === 0 ? 1.2 : 1}
                        />
                        <text
                          x={CORR_PAD_L - 8}
                          y={sy + 3.5}
                          textAnchor="end"
                          fill={OZZY_COLORS.muted}
                          fontSize="10"
                          fontFamily="var(--font-jetbrains-mono)"
                        >
                          {val.toFixed(2)}
                        </text>
                      </g>
                    );
                  })}

                  {cvSim.sortedAbsCorrs.map((val, idx) => {
                    const p = cvSim.sortedAbsCorrs.length;
                    const barSlot = corrInnerW / p;
                    const barW = Math.max(1.5, barSlot * 0.78);
                    const bx = CORR_PAD_L + idx * barSlot;
                    const bh = (val / maxCorrVal) * corrInnerH;
                    const by = CORR_PAD_T + corrInnerH - bh;
                    const picked = idx < cvSim.topK;
                    return (
                      <rect
                        key={idx}
                        x={bx}
                        y={by}
                        width={barW}
                        height={Math.max(1, bh)}
                        fill={picked ? OZZY_COLORS.coral : OZZY_COLORS.cyan}
                        fillOpacity={picked ? 0.92 : 0.34}
                      />
                    );
                  })}

                  {/* Cutoff marker */}
                  {(() => {
                    const cutoffX =
                      CORR_PAD_L + (cvSim.topK / cvSim.sortedAbsCorrs.length) * corrInnerW;
                    return (
                      <g>
                        <line
                          x1={cutoffX}
                          y1={CORR_PAD_T}
                          x2={cutoffX}
                          y2={CORR_H - CORR_PAD_B}
                          stroke={OZZY_COLORS.white}
                          strokeWidth={1.2}
                          strokeDasharray="3 3"
                        />
                        <text
                          x={Math.min(cutoffX + 5, CORR_W - CORR_PAD_R - 72)}
                          y={CORR_PAD_T + 14}
                          fill={OZZY_COLORS.white}
                          fontSize="9.5"
                          fontFamily="var(--font-jetbrains-mono)"
                        >
                          top-{cvSim.topK} leaked
                        </text>
                      </g>
                    );
                  })()}

                  <text
                    x={CORR_PAD_L + corrInnerW / 2}
                    y={CORR_H - 7}
                    textAnchor="middle"
                    fill={OZZY_COLORS.dim}
                    fontSize="10"
                    fontFamily="var(--font-jetbrains-mono)"
                  >
                    {cvSim.nNoiseFeatures} i.i.d. noise features sorted by full-data |corr(Xⱼ, Y)|
                  </text>
                </svg>
              </div>
              <p className="text-[11px] font-mono text-ozzy-dim">
                Zero signal exists (Y ⊥ X), yet multiple testing selects lucky extremes that fool leaked CV.
              </p>
            </section>
          </div>

          {/* CV Controls */}
          <section className="ozzy-panel rounded-2xl p-4 sm:p-5 space-y-4 min-w-0" aria-label="Cross-validation simulation controls">
            <div className="flex items-center gap-2 text-xs font-mono text-white font-semibold">
              <Sliders className="w-4 h-4 text-ozzy-coral" aria-hidden="true" />
              <span>Pure-Noise CV Parameters</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <label className="space-y-2 block min-w-0">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-ozzy-dim">Samples n</span>
                  <span className="text-white font-bold tabular-nums">{cvN}</span>
                </div>
                <div className="min-h-[44px] flex items-center">
                  <input
                    type="range"
                    min={24}
                    max={56}
                    step={4}
                    value={cvN}
                    onChange={(e) => setCvN(Number(e.target.value))}
                    aria-label="CV sample size n"
                    className="ozzy-slider"
                  />
                </div>
              </label>

              <label className="space-y-2 block min-w-0">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-ozzy-dim">Noise features p</span>
                  <span className="text-ozzy-coral font-bold tabular-nums">{nNoiseFeatures}</span>
                </div>
                <div className="min-h-[44px] flex items-center">
                  <input
                    type="range"
                    min={15}
                    max={120}
                    step={5}
                    value={nNoiseFeatures}
                    onChange={(e) => setNNoiseFeatures(Number(e.target.value))}
                    aria-label="Number of pure-noise features p"
                    className="ozzy-slider ozzy-slider-coral"
                  />
                </div>
              </label>

              <label className="space-y-2 block min-w-0">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-ozzy-dim">Selected top-K</span>
                  <span className="text-white font-bold tabular-nums">{topK}</span>
                </div>
                <div className="min-h-[44px] flex items-center">
                  <input
                    type="range"
                    min={2}
                    max={12}
                    step={1}
                    value={topK}
                    onChange={(e) => setTopK(Number(e.target.value))}
                    aria-label="Number of selected top features K"
                    className="ozzy-slider ozzy-slider-coral"
                  />
                </div>
              </label>

              <label className="space-y-2 block min-w-0">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-ozzy-dim">Folds K</span>
                  <span className="text-ozzy-green font-bold tabular-nums">{folds}</span>
                </div>
                <div className="min-h-[44px] flex items-center">
                  <input
                    type="range"
                    min={3}
                    max={8}
                    step={1}
                    value={folds}
                    onChange={(e) => setFolds(Number(e.target.value))}
                    aria-label="Number of cross-validation folds"
                    className="ozzy-slider ozzy-slider-green"
                  />
                </div>
              </label>
            </div>
          </section>
        </>
      ) : null}

      {/* Formula / Concept Summary */}
      <section className="ozzy-panel rounded-2xl p-4 sm:p-5 space-y-2 min-w-0">
        <div className="text-xs font-mono text-ozzy-cyan font-semibold">
          WHY HOUSEHOLDER QR? (NO NORMAL EQUATIONS)
        </div>
        <div className="overflow-x-auto">
          <MathTex
            tex={`\\begin{bmatrix}V\\\\\\sqrt{\\lambda}\\,I\\end{bmatrix} = QR \\implies R\\hat{c} = Q_1^\\top \\begin{bmatrix}y\\\\0\\end{bmatrix}, \\qquad u = \\frac{x - \\text{meanX}}{\\text{halfRange}} \\in [-1, 1]`}
            display
          />
        </div>
        <p className="text-xs sm:text-sm text-ozzy-dim leading-relaxed">
          Forming <code className="text-white">VᵀV</code> squares the Vandermonde condition number κ(V)², destroying precision for high-degree polynomials.
          Direct augmented Householder QR keeps conditioning at κ(V) while embedding Ridge regularization identically.
        </p>
      </section>
    </div>
  );
}

export default function BiasVarianceCvLabPage() {
  return (
    <Suspense
      fallback={
        <div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">
          Loading Bias–Variance &amp; CV Leakage Lab...
        </div>
      }
    >
      <BiasVarianceCvLabInner />
    </Suspense>
  );
}
