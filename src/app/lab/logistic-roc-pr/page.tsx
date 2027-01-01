"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useMemo, useRef, useState } from "react";
import { ArrowRight, Scale, ShieldAlert, Target } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { classroomPath } from "@/lib/classroom";
import {
  computeGaussianRocPr,
  thresholdFromScore,
} from "@/lib/classificationMetrics";
import { OZZY_COLORS } from "@/lib/theme";

type PresetId = "imbalance-trap" | "coin-flip" | "asymmetric-cost";

interface LabPreset {
  id: PresetId;
  label: string;
  shortLabel: string;
  separationD: number;
  posSdRatio: number;
  prevalence: number;
  threshold: number;
  costFP: number;
  costFN: number;
  summary: string;
}

const LAB_PRESETS: Record<PresetId, LabPreset> = {
  "imbalance-trap": {
    id: "imbalance-trap",
    label: "Imbalance Trap (1% rare, d′ = 2.2)",
    shortLabel: "1% Imbalance Trap",
    separationD: 2.2,
    posSdRatio: 1,
    prevalence: 0.01,
    threshold: 0.5,
    costFP: 1,
    costFN: 1,
    summary:
      "At 1% positive prevalence and d′ = 2.2, ROC-AUC stays pinned at 0.940 — yet at τ = 0.50, false alarms swamp true positives and Precision collapses to ~6.0%.",
  },
  "coin-flip": {
    id: "coin-flip",
    label: "Coin-Flip Baseline (d′ = 0)",
    shortLabel: "Coin Flip (d′ = 0)",
    separationD: 0,
    posSdRatio: 1,
    prevalence: 0.25,
    threshold: 0.5,
    costFP: 1,
    costFN: 1,
    summary:
      "Identical class distributions give ROC-AUC = 0.500 (diagonal chance line) and a flat PR curve pinned at the base rate π = 25%.",
  },
  "asymmetric-cost": {
    id: "asymmetric-cost",
    label: "Asymmetric Cost (FN = 10× FP)",
    shortLabel: "Asymmetric Cost 10:1",
    separationD: 2.2,
    posSdRatio: 1,
    prevalence: 0.5,
    threshold: 0.5,
    costFP: 1,
    costFN: 10,
    summary:
      "When missing a positive costs 10× a false alarm (C_FN = 10, C_FP = 1), Bayes risk shifts the optimal cutoff left to τ* = 1/(1+10) ≈ 0.091.",
  },
};

const PRESET_ORDER: PresetId[] = ["imbalance-trap", "coin-flip", "asymmetric-cost"];
const PREVALENCE_STOPS = [0.001, 0.01, 0.05, 0.1, 0.25, 0.5, 0.9];

function clampFinite(value: number, min: number, max: number, fallback: number): number {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

function readOptionalParam(
  sp: URLSearchParams,
  key: string,
  min: number,
  max: number,
  fallback: number
): number {
  const raw = sp.get(key);
  if (raw === null || raw.trim() === "") return fallback;
  const parsed = Number(raw);
  return clampFinite(parsed, min, max, fallback);
}

function parseInitialState(sp: URLSearchParams): {
  presetId: PresetId;
  separationD: number;
  posSdRatio: number;
  prevalence: number;
  threshold: number;
  costFP: number;
  costFN: number;
} {
  const rawPreset = sp.get("preset");
  const presetId: PresetId =
    rawPreset === "coin-flip" || rawPreset === "asymmetric-cost" || rawPreset === "imbalance-trap"
      ? rawPreset
      : "imbalance-trap";
  const base = LAB_PRESETS[presetId];

  return {
    presetId,
    separationD: readOptionalParam(sp, "d", 0, 4.5, base.separationD),
    posSdRatio: readOptionalParam(sp, "r", 0.5, 2.5, base.posSdRatio),
    prevalence: readOptionalParam(sp, "prev", 0.001, 0.95, base.prevalence),
    threshold: readOptionalParam(sp, "t", 0, 1, base.threshold),
    costFP: readOptionalParam(sp, "cfp", 0.5, 20, base.costFP),
    costFN: readOptionalParam(sp, "cfn", 0.5, 20, base.costFN),
  };
}

function roundConfusionTo1000(
  tpRate: number,
  fpRate: number,
  fnRate: number,
  tnRate: number
): { tp: number; fp: number; fn: number; tn: number } {
  const scaled = [
    { key: "tp" as const, raw: Math.max(0, tpRate) * 1000 },
    { key: "fp" as const, raw: Math.max(0, fpRate) * 1000 },
    { key: "fn" as const, raw: Math.max(0, fnRate) * 1000 },
    { key: "tn" as const, raw: Math.max(0, tnRate) * 1000 },
  ];
  const floors = scaled.map((item) => ({
    key: item.key,
    val: Math.floor(item.raw),
    frac: item.raw - Math.floor(item.raw),
  }));
  let remainder = 1000 - floors.reduce((sum, item) => sum + item.val, 0);
  const byFrac = [...floors].sort((a, b) => b.frac - a.frac);
  for (let i = 0; i < byFrac.length && remainder > 0; i++) {
    byFrac[i].val += 1;
    remainder -= 1;
  }
  const out = { tp: 0, fp: 0, fn: 0, tn: 0 };
  for (const item of floors) {
    out[item.key] = item.val;
  }
  return out;
}

function fmtPct(value: number, digits = 1): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${(safe * 100).toFixed(digits)}%`;
}

function fmtPrevalence(p: number): string {
  if (p < 0.01) return `${(p * 100).toFixed(1)}%`;
  if (p < 0.1 && Math.abs(p * 100 - Math.round(p * 100)) > 0.05) {
    return `${(p * 100).toFixed(1)}%`;
  }
  return `${Math.round(p * 100)}%`;
}

function LogisticRocPrLabInner() {
  const searchParams = useSearchParams();
  const initial = useMemo(() => parseInitialState(searchParams), [searchParams]);
  const embed = searchParams.get("embed") === "1";

  const [presetId, setPresetId] = useState<PresetId>(initial.presetId);
  const [separationD, setSeparationD] = useState(initial.separationD);
  const [posSdRatio, setPosSdRatio] = useState(initial.posSdRatio);
  const [prevalence, setPrevalence] = useState(initial.prevalence);
  const [threshold, setThreshold] = useState(initial.threshold);
  const [costFP, setCostFP] = useState(initial.costFP);
  const [costFN, setCostFN] = useState(initial.costFN);
  const [stageMode, setStageMode] = useState(searchParams.get("stage") === "1");
  const [dragging, setDragging] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const distSvgRef = useRef<SVGSVGElement | null>(null);

  const result = useMemo(
    () =>
      computeGaussianRocPr({
        separationD,
        posSdRatio,
        prevalence,
        threshold,
        costFP,
        costFN,
        numCurvePoints: 220,
      }),
    [separationD, posSdRatio, prevalence, threshold, costFP, costFN]
  );

  const counts = useMemo(
    () =>
      roundConfusionTo1000(
        result.metrics.tpRate,
        result.metrics.fpRate,
        result.metrics.fnRate,
        result.metrics.tnRate
      ),
    [result.metrics]
  );

  const applyPreset = (id: PresetId) => {
    const p = LAB_PRESETS[id];
    setPresetId(id);
    setSeparationD(p.separationD);
    setPosSdRatio(p.posSdRatio);
    setPrevalence(p.prevalence);
    setThreshold(p.threshold);
    setCostFP(p.costFP);
    setCostFN(p.costFN);
  };

  // Distribution SVG geometry
  const DW = 640;
  const DH = 250;
  const dPadL = 40;
  const dPadR = 24;
  const dPadT = 26;
  const dPadB = 42;
  const dPlotW = DW - dPadL - dPadR;
  const dPlotH = DH - dPadT - dPadB;
  const dBaseY = DH - dPadB;

  const mapDistX = useCallback(
    (x: number) => {
      const clamped = clampFinite(x, result.xMin, result.xMax, result.xMin);
      const span = Math.max(1e-6, result.xMax - result.xMin);
      return dPadL + ((clamped - result.xMin) / span) * dPlotW;
    },
    [result.xMin, result.xMax, dPlotW]
  );

  const mapDistY = useCallback(
    (y: number) => {
      const maxD = result.maxDensity * 1.15;
      const clamped = clampFinite(y, 0, maxD, 0);
      return dBaseY - (clamped / maxD) * dPlotH;
    },
    [result.maxDensity, dBaseY, dPlotH]
  );

  const threshPlotX = mapDistX(result.scoreThreshold);
  const optPlotX = mapDistX(result.optimalScoreThreshold);

  const distPaths = useMemo(() => {
    const negLine = result.negDist
      .map((pt) => `${mapDistX(pt.x).toFixed(1)},${mapDistY(pt.y).toFixed(1)}`)
      .join(" L ");
    const posLine = result.posDist
      .map((pt) => `${mapDistX(pt.x).toFixed(1)},${mapDistY(pt.y).toFixed(1)}`)
      .join(" L ");

    // Shaded FP region (negative density where score >= threshold)
    const fpSamples = result.negDist.filter((pt) => pt.x >= result.scoreThreshold);
    let fpFill = "";
    if (fpSamples.length > 0) {
      const startX = Number.isFinite(result.scoreThreshold)
        ? mapDistX(result.scoreThreshold)
        : result.scoreThreshold < 0
          ? dPadL
          : dPadL + dPlotW;
      const endX = mapDistX(fpSamples[fpSamples.length - 1].x);
      const pts = fpSamples.map((pt) => `${mapDistX(pt.x).toFixed(1)},${mapDistY(pt.y).toFixed(1)}`);
      fpFill = `M ${startX.toFixed(1)},${dBaseY} L ${pts.join(" L ")} L ${endX.toFixed(1)},${dBaseY} Z`;
    }

    // Shaded TP region (positive density where score >= threshold)
    const tpSamples = result.posDist.filter((pt) => pt.x >= result.scoreThreshold);
    let tpFill = "";
    if (tpSamples.length > 0) {
      const startX = Number.isFinite(result.scoreThreshold)
        ? mapDistX(result.scoreThreshold)
        : result.scoreThreshold < 0
          ? dPadL
          : dPadL + dPlotW;
      const endX = mapDistX(tpSamples[tpSamples.length - 1].x);
      const pts = tpSamples.map((pt) => `${mapDistX(pt.x).toFixed(1)},${mapDistY(pt.y).toFixed(1)}`);
      tpFill = `M ${startX.toFixed(1)},${dBaseY} L ${pts.join(" L ")} L ${endX.toFixed(1)},${dBaseY} Z`;
    }

    return {
      negPath: `M ${negLine}`,
      posPath: `M ${posLine}`,
      fpFill,
      tpFill,
    };
  }, [result.negDist, result.posDist, result.scoreThreshold, mapDistX, mapDistY, dBaseY, dPlotW]);

  const updateThresholdFromClientX = useCallback(
    (clientX: number) => {
      const svg = distSvgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0) return;
      const svgX = ((clientX - rect.left) / rect.width) * DW;
      const ratio = clampFinite((svgX - dPadL) / dPlotW, 0, 1, 0.5);
      const score = result.xMin + ratio * (result.xMax - result.xMin);
      const nextTau = clampFinite(thresholdFromScore(score, separationD), 0, 1, 0.5);
      setThreshold(Number(nextTau.toFixed(3)));
    },
    [dPlotW, result.xMin, result.xMax, separationD]
  );

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    updateThresholdFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging && !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    updateThresholdFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragging(false);
  };

  const handleSliderKeyDown = (e: React.KeyboardEvent<SVGGElement>) => {
    const step = e.shiftKey ? 0.05 : 0.01;
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      setThreshold((t) => Number(clampFinite(t - step, 0, 1, t).toFixed(3)));
    } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      setThreshold((t) => Number(clampFinite(t + step, 0, 1, t).toFixed(3)));
    } else if (e.key === "Home") {
      e.preventDefault();
      setThreshold(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setThreshold(1);
    }
  };

  // ROC & PR curve SVGs geometry (shared square plotting frame)
  const CW = 340;
  const CH = 290;
  const cPadL = 48;
  const cPadR = 18;
  const cPadT = 22;
  const cPadB = 46;
  const cW = CW - cPadL - cPadR;
  const cH = CH - cPadT - cPadB;
  const mapCurveX = (x: number) => cPadL + clampFinite(x, 0, 1, 0) * cW;
  const mapCurveY = (y: number) => cPadT + (1 - clampFinite(y, 0, 1, 0)) * cH;

  const rocVisual = useMemo(() => {
    const sorted = [...result.rocCurve].sort((a, b) => a.fpr - b.fpr || a.tpr - b.tpr);
    const line = sorted.map((p) => `${mapCurveX(p.fpr).toFixed(1)},${mapCurveY(p.tpr).toFixed(1)}`).join(" L ");
    const fill = `M ${mapCurveX(0).toFixed(1)},${mapCurveY(0).toFixed(1)} L ${line} L ${mapCurveX(1).toFixed(1)},${mapCurveY(0).toFixed(1)} Z`;
    return {
      path: `M ${line}`,
      fill,
      dotX: mapCurveX(result.fpr),
      dotY: mapCurveY(result.tpr),
      optX: mapCurveX(1 - result.optimalMetrics.specificity),
      optY: mapCurveY(result.optimalMetrics.recall),
    };
  }, [result.rocCurve, result.fpr, result.tpr, result.optimalMetrics]);

  const prVisual = useMemo(() => {
    const sorted = [...result.prCurve].sort((a, b) => a.recall - b.recall || b.precision - a.precision);
    const line = sorted
      .map((p) => `${mapCurveX(p.recall).toFixed(1)},${mapCurveY(p.precision).toFixed(1)}`)
      .join(" L ");
    const fill = `M ${mapCurveX(0).toFixed(1)},${mapCurveY(0).toFixed(1)} L ${line} L ${mapCurveX(1).toFixed(1)},${mapCurveY(0).toFixed(1)} Z`;
    return {
      path: `M ${line}`,
      fill,
      baselineY: mapCurveY(result.prevalence),
      dotX: mapCurveX(result.metrics.recall),
      dotY: mapCurveY(result.metrics.precision),
      optX: mapCurveX(result.optimalMetrics.recall),
      optY: mapCurveY(result.optimalMetrics.precision),
    };
  }, [result.prCurve, result.prevalence, result.metrics, result.optimalMetrics]);

  const scoreLabel = Number.isFinite(result.scoreThreshold)
    ? result.scoreThreshold.toFixed(2)
    : result.scoreThreshold < 0
      ? "−∞"
      : "+∞";

  const optCostGap = Math.max(0, result.metrics.expectedCost - result.optimalExpectedCost);
  const precisionUndefined = result.metrics.tpRate + result.metrics.fpRate === 0;
  const activePreset = LAB_PRESETS[presetId];
  const matchesPreset =
    Math.abs(separationD - activePreset.separationD) < 0.02 &&
    Math.abs(posSdRatio - activePreset.posSdRatio) < 0.02 &&
    Math.abs(prevalence - activePreset.prevalence) < 0.002 &&
    Math.abs(costFP - activePreset.costFP) < 0.1 &&
    Math.abs(costFN - activePreset.costFN) < 0.1;

  const drillHref = classroomPath("/drill/classification-metrics-arena", embed);
  const statePath = `/lab/logistic-roc-pr?preset=${presetId}&d=${separationD.toFixed(2)}&prev=${prevalence.toFixed(3)}&t=${threshold.toFixed(2)}&cfp=${costFP.toFixed(1)}&cfn=${costFN.toFixed(1)}&r=${posSdRatio.toFixed(2)}`;

  const insightTone =
    separationD < 0.05
      ? "ozzy-panel"
      : result.rocAuc >= 0.85 && result.metrics.precision < 0.25
        ? "ozzy-panel-coral"
        : optCostGap > 0.05
          ? "ozzy-panel"
          : "ozzy-panel-green";

  const xTicks = useMemo(() => {
    const start = Math.ceil(result.xMin);
    const end = Math.floor(result.xMax);
    const ticks: number[] = [];
    for (let v = start; v <= end; v += 1) {
      if (ticks.length < 11) ticks.push(v);
    }
    return ticks;
  }, [result.xMin, result.xMax]);

  return (
    <div data-stage={stageMode ? "true" : "false"} className="space-y-5 min-w-0">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 min-w-0">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono text-ozzy-cyan mb-1">
            <span>DS-6 · INTERACTIVE VISUAL LAB</span>
            <span className="text-ozzy-dim/50" aria-hidden="true">|</span>
            <Link
              href={drillHref}
              className="text-ozzy-green hover:underline inline-flex items-center gap-1 min-h-[28px]"
            >
              Switch to Classification Metrics Drill <ArrowRight className="w-3 h-3 shrink-0" />
            </Link>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
            Logistic Regression, Thresholds &amp; ROC vs. PR
          </h1>
        </div>
        <ShareEmbedBar
          statePath={statePath}
          stageMode={stageMode}
          onToggleStageMode={() => setStageMode((v) => !v)}
          onReset={() => applyPreset("imbalance-trap")}
        />
      </div>

      {/* Presets */}
      <div className="flex flex-wrap items-center gap-2">
        {PRESET_ORDER.map((id) => {
          const p = LAB_PRESETS[id];
          const active = presetId === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => applyPreset(id)}
              aria-pressed={active}
              className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-mono border transition-colors motion-reduce:transition-none ${
                active
                  ? id === "imbalance-trap"
                    ? "bg-ozzy-coral/20 border-ozzy-coral text-white font-bold"
                    : id === "asymmetric-cost"
                      ? "bg-ozzy-green/20 border-ozzy-green text-ozzy-green font-bold"
                      : "bg-ozzy-cyan/20 border-ozzy-cyan text-ozzy-cyan font-bold"
                  : "bg-white/5 border-white/15 text-ozzy-dim hover:text-white hover:border-white/30"
              }`}
            >
              {p.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Primary diagnostic banner */}
      <div className={`${insightTone} rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
        <div className="flex items-start gap-2.5 min-w-0">
          {result.rocAuc >= 0.85 && result.metrics.precision < 0.25 ? (
            <ShieldAlert className="w-5 h-5 text-ozzy-coral shrink-0 mt-0.5" aria-hidden="true" />
          ) : optCostGap > 0.05 ? (
            <Scale className="w-5 h-5 text-ozzy-cyan shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <Target className="w-5 h-5 text-ozzy-green shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <div className="space-y-1 min-w-0 text-xs sm:text-sm">
            <div className="font-semibold text-white">
              {result.rocAuc >= 0.85 && result.metrics.precision < 0.25
                ? `Base-Rate Precision Trap: ROC-AUC is ${result.rocAuc.toFixed(3)}, yet Precision is only ${fmtPct(result.metrics.precision)}!`
                : separationD < 0.05
                  ? `Zero Signal: ROC-AUC = 0.500 and Precision stays flat at the base rate (${fmtPrevalence(prevalence)}).`
                  : optCostGap > 0.05
                    ? `Cost Gap: Moving τ from ${threshold.toFixed(2)} toward ${result.optimalSliderThreshold.toFixed(2)} cuts expected cost by ${optCostGap.toFixed(3)} per case.`
                    : `Near Cost-Optimal Operating Point (expected cost ${result.metrics.expectedCost.toFixed(3)} per case).`}
            </div>
            <p className="text-ozzy-dim leading-relaxed">
              {matchesPreset
                ? activePreset.summary
                : `Live state: d′ = ${separationD.toFixed(2)}, π = ${fmtPrevalence(prevalence)}, ROC-AUC = ${result.rocAuc.toFixed(3)}, PR-AUC = ${result.prAuc.toFixed(3)}, costs (${costFP.toFixed(1)} FP : ${costFN.toFixed(1)} FN). Calibrated Bayes cutoff τ* = ${result.optimalThreshold.toFixed(3)}.`}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setThreshold(Number(result.optimalSliderThreshold.toFixed(3)))}
          className="min-h-[44px] shrink-0 rounded-xl bg-ozzy-green px-3.5 py-2 text-xs font-semibold text-black hover:bg-white transition-colors motion-reduce:transition-none"
        >
          Snap to Optimal τ ({result.optimalSliderThreshold.toFixed(2)})
        </button>
      </div>

      {/* Top Row: Draggable Score Distributions + Confusion Matrix & Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-w-0">
        {/* (a) Score Distribution SVG + 1,000-case Confusion Matrix */}
        <div className="lg:col-span-8 ozzy-panel rounded-2xl p-4 sm:p-5 space-y-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              <span className="text-ozzy-coral">― Negatives f(s | Y=0)</span>
              <span className="text-ozzy-green">― Positives f(s | Y=1)</span>
              <span className="text-ozzy-cyan">┃ Drag Cutoff τ = {threshold.toFixed(2)}</span>
              <span className="text-ozzy-green/80">┆ Opt Cost s*</span>
            </div>
            <span className="text-ozzy-dim tabular-nums">s(τ) = {scoreLabel}</span>
          </div>

          <div className="rounded-xl bg-black border border-ozzy-cyan/20 p-2 sm:p-3">
            <svg
              ref={distSvgRef}
              viewBox={`0 0 ${DW} ${DH}`}
              className="w-full h-auto block select-none cursor-ew-resize touch-none"
              style={{ touchAction: "none" }}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              aria-label="Overlapping class score distributions with draggable decision threshold"
            >
              <defs>
                <filter id="ds6-glow-cyan" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="3.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Shaded TP and FP tails (predict positive: s >= threshold) */}
              {distPaths.tpFill && <path d={distPaths.tpFill} fill="rgba(0,255,136,0.22)" />}
              {distPaths.fpFill && <path d={distPaths.fpFill} fill="rgba(255,92,138,0.34)" />}

              {/* Class-conditional density curves */}
              <path d={distPaths.negPath} fill="none" stroke={OZZY_COLORS.coral} strokeWidth={2.5} />
              <path d={distPaths.posPath} fill="none" stroke={OZZY_COLORS.green} strokeWidth={2.5} />

              {/* Optimal cost dashed reference line */}
              <line
                x1={optPlotX}
                y1={dPadT}
                x2={optPlotX}
                y2={dBaseY}
                stroke={OZZY_COLORS.green}
                strokeWidth={1.75}
                strokeDasharray="5 4"
                opacity={0.75}
              />
              <text
                x={Math.min(DW - 72, Math.max(dPadL + 4, optPlotX + 5))}
                y={dPadT + 11}
                fill={OZZY_COLORS.green}
                fontSize="10"
                fontFamily="var(--font-jetbrains-mono)"
              >
                opt s*
              </text>

              {/* Axis & ticks */}
              <line x1={dPadL} y1={dBaseY} x2={DW - dPadR} y2={dBaseY} stroke={OZZY_COLORS.muted} strokeWidth={1.5} />
              {xTicks.map((tick) => {
                const tx = mapDistX(tick);
                return (
                  <g key={tick}>
                    <line x1={tx} y1={dBaseY} x2={tx} y2={dBaseY + 5} stroke={OZZY_COLORS.muted} strokeWidth={1.2} />
                    <text
                      x={tx}
                      y={dBaseY + 18}
                      textAnchor="middle"
                      fill={OZZY_COLORS.dim}
                      fontSize="11"
                      fontFamily="var(--font-jetbrains-mono)"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}
              <text
                x={dPadL + dPlotW / 2}
                y={DH - 6}
                textAnchor="middle"
                fill={OZZY_COLORS.dim}
                fontSize="11"
                fontFamily="var(--font-jetbrains-mono)"
              >
                Latent Score s  (Predict Positive → s ≥ s(τ))
              </text>

              {/* Region annotations */}
              <text
                x={Math.max(dPadL + 6, threshPlotX - 8)}
                y={dPadT + 26}
                textAnchor="end"
                fill={OZZY_COLORS.dim}
                fontSize="10"
                fontFamily="var(--font-jetbrains-mono)"
                opacity={threshPlotX - dPadL > 80 ? 0.9 : 0}
              >
                ← Predict 0
              </text>
              <text
                x={Math.min(DW - dPadR - 6, threshPlotX + 8)}
                y={dPadT + 26}
                textAnchor="start"
                fill={OZZY_COLORS.cyan}
                fontSize="10"
                fontFamily="var(--font-jetbrains-mono)"
                opacity={DW - dPadR - threshPlotX > 80 ? 0.95 : 0}
              >
                Predict 1 →
              </text>

              {/* Draggable Threshold Line with generous >= 44px invisible touch hit area */}
              <g
                role="slider"
                tabIndex={0}
                aria-label="Decision threshold on score distribution"
                aria-valuemin={0}
                aria-valuemax={1}
                aria-valuenow={Number(threshold.toFixed(2))}
                aria-valuetext={`tau ${threshold.toFixed(2)}, score ${scoreLabel}`}
                onKeyDown={handleSliderKeyDown}
                className="outline-none cursor-ew-resize"
              >
                <rect
                  x={threshPlotX - 46}
                  y={dPadT - 10}
                  width={92}
                  height={dPlotH + 20}
                  fill="transparent"
                />
                <circle cx={threshPlotX} cy={dPadT + 4} r={46} fill="transparent" />
                <line
                  x1={threshPlotX}
                  y1={dPadT - 4}
                  x2={threshPlotX}
                  y2={dBaseY}
                  stroke={OZZY_COLORS.cyan}
                  strokeWidth={3}
                  filter="url(#ds6-glow-cyan)"
                />
                <circle
                  cx={threshPlotX}
                  cy={dPadT + 2}
                  r={8}
                  fill={OZZY_COLORS.bg}
                  stroke={OZZY_COLORS.cyan}
                  strokeWidth={2.5}
                  filter="url(#ds6-glow-cyan)"
                />
              </g>
            </svg>
          </div>

          {/* Live 1,000-Case Confusion Matrix */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <span className="text-white font-semibold">Live 1,000-Case Confusion Matrix</span>
              <span className="text-ozzy-dim tabular-nums">
                {Math.round(prevalence * 1000)} actual + / {1000 - Math.round(prevalence * 1000)} actual −
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div className="rounded-xl bg-black/80 border border-ozzy-green/40 p-3 min-w-0">
                <div className="text-ozzy-green font-semibold">TP · True Positive</div>
                <div className="text-xl sm:text-2xl font-bold text-white tabular-nums">{counts.tp}</div>
                <div className="text-ozzy-dim/85 tabular-nums">
                  {fmtPct(result.metrics.tpRate)} of all · Recall {fmtPct(result.metrics.recall)}
                </div>
              </div>
              <div className="rounded-xl bg-black/80 border border-ozzy-coral/45 p-3 min-w-0">
                <div className="text-ozzy-coral font-semibold">FP · False Alarm</div>
                <div className="text-xl sm:text-2xl font-bold text-white tabular-nums">{counts.fp}</div>
                <div className="text-ozzy-dim/85 tabular-nums">
                  {fmtPct(result.metrics.fpRate)} of all · FPR {fmtPct(result.fpr)}
                </div>
              </div>
              <div className="rounded-xl bg-black/80 border border-white/20 p-3 min-w-0">
                <div className="text-ozzy-dim font-semibold">FN · Missed Positive</div>
                <div className="text-xl sm:text-2xl font-bold text-white tabular-nums">{counts.fn}</div>
                <div className="text-ozzy-dim/85 tabular-nums">
                  {fmtPct(result.metrics.fnRate)} of all · FNR {fmtPct(1 - result.metrics.recall)}
                </div>
              </div>
              <div className="rounded-xl bg-black/80 border border-ozzy-cyan/35 p-3 min-w-0">
                <div className="text-ozzy-cyan font-semibold">TN · True Negative</div>
                <div className="text-xl sm:text-2xl font-bold text-white tabular-nums">{counts.tn}</div>
                <div className="text-ozzy-dim/85 tabular-nums">
                  {fmtPct(result.metrics.tnRate)} of all · Spec {fmtPct(result.metrics.specificity)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Keyboard/Numeric Controls */}
        <div className="lg:col-span-4 space-y-4 min-w-0">
          <div className="ozzy-panel rounded-2xl p-4 space-y-4">
            {/* Threshold slider + numeric input */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs font-mono">
                <label htmlFor="ds6-threshold-num" className="text-ozzy-cyan font-semibold">
                  Decision Threshold τ
                </label>
                <input
                  id="ds6-threshold-num"
                  aria-label="Decision threshold value"
                  type="number"
                  min={0}
                  max={1}
                  step={0.01}
                  value={Number(threshold.toFixed(3))}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (Number.isFinite(val)) setThreshold(clampFinite(val, 0, 1, threshold));
                  }}
                  className="w-24 min-h-[36px] rounded-lg bg-black border border-ozzy-cyan/40 px-2 py-1 text-right text-white font-mono text-xs tabular-nums"
                />
              </div>
              <input
                aria-label="Decision threshold slider"
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value))}
                className="ozzy-slider min-h-[32px]"
              />
            </div>

            {/* Separation d' */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-mono">
                <label htmlFor="ds6-sep" className="text-ozzy-green font-semibold">
                  Separation d′ (Signal)
                </label>
                <span className="text-white font-bold tabular-nums">{separationD.toFixed(2)}</span>
              </div>
              <input
                id="ds6-sep"
                aria-label="Class separation d prime"
                type="range"
                min={0}
                max={4}
                step={0.1}
                value={separationD}
                onChange={(e) => setSeparationD(Number(e.target.value))}
                className="ozzy-slider ozzy-slider-green min-h-[32px]"
              />
            </div>

            {/* Prevalence pi */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <label htmlFor="ds6-prev" className="text-ozzy-coral font-semibold">
                  Prevalence π (Base Rate)
                </label>
                <span className="text-white font-bold tabular-nums">{fmtPrevalence(prevalence)}</span>
              </div>
              <input
                id="ds6-prev"
                aria-label="Positive class prevalence"
                type="range"
                min={0.001}
                max={0.95}
                step={0.001}
                value={prevalence}
                onChange={(e) => setPrevalence(Number(e.target.value))}
                className="ozzy-slider ozzy-slider-coral min-h-[32px]"
              />
              <div className="flex flex-wrap gap-1.5">
                {PREVALENCE_STOPS.map((stop) => (
                  <button
                    key={stop}
                    type="button"
                    onClick={() => setPrevalence(stop)}
                    className={`min-h-[34px] rounded-md px-2 py-1 text-[11px] font-mono border transition-colors motion-reduce:transition-none ${
                      Math.abs(prevalence - stop) < 0.0005
                        ? "bg-ozzy-coral/25 border-ozzy-coral text-white font-bold"
                        : "bg-white/5 border-white/15 text-ozzy-dim hover:text-white"
                    }`}
                  >
                    {fmtPrevalence(stop)}
                  </button>
                ))}
              </div>
            </div>

            {/* Toggle Cost & Variance Controls */}
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              aria-expanded={showAdvanced}
              className="w-full min-h-[44px] rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-mono text-ozzy-dim hover:text-white hover:border-white/30 transition-colors motion-reduce:transition-none"
            >
              {showAdvanced ? "Hide Cost & Spread Controls" : "Show Cost Ratio (C_FP, C_FN) & σ₊/σ₋"}
            </button>

            {showAdvanced && (
              <div className="space-y-3 pt-1 border-t border-white/10">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-mono">
                    <label htmlFor="ds6-cfp" className="text-ozzy-coral">False Positive Cost C_FP</label>
                    <span className="text-white tabular-nums">{costFP.toFixed(1)}</span>
                  </div>
                  <input
                    id="ds6-cfp"
                    aria-label="False positive cost"
                    type="range"
                    min={0.5}
                    max={15}
                    step={0.5}
                    value={costFP}
                    onChange={(e) => setCostFP(Number(e.target.value))}
                    className="ozzy-slider ozzy-slider-coral min-h-[32px]"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-mono">
                    <label htmlFor="ds6-cfn" className="text-ozzy-green">False Negative Cost C_FN</label>
                    <span className="text-white tabular-nums">{costFN.toFixed(1)}</span>
                  </div>
                  <input
                    id="ds6-cfn"
                    aria-label="False negative cost"
                    type="range"
                    min={0.5}
                    max={20}
                    step={0.5}
                    value={costFN}
                    onChange={(e) => setCostFN(Number(e.target.value))}
                    className="ozzy-slider ozzy-slider-green min-h-[32px]"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-mono">
                    <label htmlFor="ds6-ratio" className="text-ozzy-cyan">Positive SD Ratio (σ₊ / σ₋)</label>
                    <span className="text-white tabular-nums">{posSdRatio.toFixed(2)}</span>
                  </div>
                  <input
                    id="ds6-ratio"
                    aria-label="Positive class standard deviation ratio"
                    type="range"
                    min={0.5}
                    max={2.5}
                    step={0.05}
                    value={posSdRatio}
                    onChange={(e) => setPosSdRatio(Number(e.target.value))}
                    className="ozzy-slider min-h-[32px]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Core KPI Summary */}
          <div className="ozzy-panel rounded-2xl p-4 grid grid-cols-2 gap-2.5 text-xs font-mono">
            <div className="rounded-xl bg-black/75 border border-ozzy-coral/30 p-2.5 min-w-0">
              <div className="text-ozzy-dim/80">Precision</div>
              <div className={`text-lg font-bold tabular-nums ${result.metrics.precision < 0.25 ? "text-ozzy-coral" : "text-white"}`}>
                {precisionUndefined ? "0.0%" : fmtPct(result.metrics.precision)}
              </div>
              {precisionUndefined && <div className="text-[10px] text-ozzy-dim/75">no + predictions</div>}
            </div>
            <div className="rounded-xl bg-black/75 border border-ozzy-green/30 p-2.5 min-w-0">
              <div className="text-ozzy-dim/80">Recall (TPR)</div>
              <div className="text-lg font-bold text-ozzy-green tabular-nums">{fmtPct(result.metrics.recall)}</div>
            </div>
            <div className="rounded-xl bg-black/75 border border-white/10 p-2.5 min-w-0">
              <div className="text-ozzy-dim/80">F1 Score</div>
              <div className="text-lg font-bold text-white tabular-nums">{result.metrics.f1.toFixed(3)}</div>
            </div>
            <div className="rounded-xl bg-black/75 border border-white/10 p-2.5 min-w-0">
              <div className="text-ozzy-dim/80">Accuracy</div>
              <div className="text-lg font-bold text-white tabular-nums">{fmtPct(result.metrics.accuracy)}</div>
            </div>
            <div className="rounded-xl bg-black/75 border border-white/10 p-2.5 min-w-0">
              <div className="text-ozzy-dim/80">Balanced Acc</div>
              <div className="text-base font-bold text-ozzy-cyan tabular-nums">{fmtPct(result.metrics.balancedAccuracy)}</div>
            </div>
            <div className="rounded-xl bg-black/75 border border-white/10 p-2.5 min-w-0">
              <div className="text-ozzy-dim/80">Exp. Cost / Opt</div>
              <div className="text-sm font-bold text-white tabular-nums">
                {result.metrics.expectedCost.toFixed(3)}{" "}
                <span className="text-ozzy-green">/ {result.optimalExpectedCost.toFixed(3)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Side-by-Side ROC Curve & Precision-Recall Curve */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 min-w-0">
        {/* ROC Curve */}
        <div className="ozzy-panel rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <span className="text-ozzy-cyan font-bold">ROC Curve (Prevalence-Invariant)</span>
            <span className="rounded-md bg-ozzy-cyan/15 border border-ozzy-cyan/40 px-2 py-0.5 text-ozzy-cyan font-bold tabular-nums">
              ROC-AUC = {result.rocAuc.toFixed(3)}
            </span>
          </div>
          <div className="rounded-xl bg-black border border-ozzy-cyan/20 p-2">
            <svg
              viewBox={`0 0 ${CW} ${CH}`}
              className="w-full h-auto block"
              aria-label={`ROC curve with AUC ${result.rocAuc.toFixed(3)}, current FPR ${result.fpr.toFixed(2)} and TPR ${result.tpr.toFixed(2)}`}
            >
              <defs>
                <filter id="ds6-dot-cyan" x="-60%" y="-60%" width="220%" height="220%">
                  <feGaussianBlur stdDeviation="4" result="b" />
                  <feMerge>
                    <feMergeNode in="b" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              {/* Grid lines */}
              {[0.25, 0.5, 0.75, 1].map((g) => (
                <g key={g} opacity={0.22}>
                  <line x1={mapCurveX(g)} y1={cPadT} x2={mapCurveX(g)} y2={cPadT + cH} stroke={OZZY_COLORS.cyan} strokeWidth={1} />
                  <line x1={cPadL} y1={mapCurveY(g)} x2={cPadL + cW} y2={mapCurveY(g)} stroke={OZZY_COLORS.cyan} strokeWidth={1} />
                </g>
              ))}
              {/* Axes */}
              <line x1={cPadL} y1={cPadT} x2={cPadL} y2={cPadT + cH} stroke={OZZY_COLORS.muted} strokeWidth={1.5} />
              <line x1={cPadL} y1={cPadT + cH} x2={cPadL + cW} y2={cPadT + cH} stroke={OZZY_COLORS.muted} strokeWidth={1.5} />
              {/* Diagonal random baseline */}
              <line
                x1={mapCurveX(0)}
                y1={mapCurveY(0)}
                x2={mapCurveX(1)}
                y2={mapCurveY(1)}
                stroke={OZZY_COLORS.muted}
                strokeDasharray="5 4"
                strokeWidth={1.5}
              />
              {/* ROC area & curve */}
              <path d={rocVisual.fill} fill="rgba(0,217,255,0.14)" />
              <path d={rocVisual.path} fill="none" stroke={OZZY_COLORS.cyan} strokeWidth={2.75} />
              {/* Optimal cost marker (diamond) */}
              <polygon
                points={`${rocVisual.optX},${rocVisual.optY - 6} ${rocVisual.optX + 6},${rocVisual.optY} ${rocVisual.optX},${rocVisual.optY + 6} ${rocVisual.optX - 6},${rocVisual.optY}`}
                fill={OZZY_COLORS.bg}
                stroke={OZZY_COLORS.green}
                strokeWidth={2}
              />
              {/* Current operating dot */}
              <circle cx={rocVisual.dotX} cy={rocVisual.dotY} r={10} fill="rgba(0,217,255,0.22)" />
              <circle
                cx={rocVisual.dotX}
                cy={rocVisual.dotY}
                r={5.5}
                fill={OZZY_COLORS.cyan}
                stroke={OZZY_COLORS.bg}
                strokeWidth={1.5}
                filter="url(#ds6-dot-cyan)"
              />
              {/* Tick labels */}
              {[0, 0.5, 1].map((t) => (
                <g key={t}>
                  <text x={mapCurveX(t)} y={cPadT + cH + 16} textAnchor="middle" fill={OZZY_COLORS.dim} fontSize="10" fontFamily="var(--font-jetbrains-mono)">
                    {t.toFixed(1)}
                  </text>
                  <text x={cPadL - 8} y={mapCurveY(t) + 3.5} textAnchor="end" fill={OZZY_COLORS.dim} fontSize="10" fontFamily="var(--font-jetbrains-mono)">
                    {t.toFixed(1)}
                  </text>
                </g>
              ))}
              <text x={cPadL + cW / 2} y={CH - 8} textAnchor="middle" fill={OZZY_COLORS.dim} fontSize="11" fontFamily="var(--font-jetbrains-mono)">
                False Positive Rate (FPR = 1 − Spec)
              </text>
              <text
                x={14}
                y={cPadT + cH / 2}
                textAnchor="middle"
                fill={OZZY_COLORS.dim}
                fontSize="11"
                fontFamily="var(--font-jetbrains-mono)"
                transform={`rotate(-90 14 ${cPadT + cH / 2})`}
              >
                True Positive Rate (Recall)
              </text>
            </svg>
          </div>
          <p className="text-xs text-ozzy-dim font-mono tabular-nums">
            Dot: FPR = {fmtPct(result.fpr)} · TPR = {fmtPct(result.tpr)} · Same curve at 0.1% or 90% prevalence!
          </p>
        </div>

        {/* Precision-Recall Curve */}
        <div className="ozzy-panel-coral rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <span className="text-ozzy-coral font-bold">Precision–Recall Curve (Base-Rate Sensitive)</span>
            <span className="rounded-md bg-ozzy-coral/15 border border-ozzy-coral/40 px-2 py-0.5 text-ozzy-coral font-bold tabular-nums">
              PR-AUC = {result.prAuc.toFixed(3)}
            </span>
          </div>
          <div className="rounded-xl bg-black border border-ozzy-coral/25 p-2">
            <svg
              viewBox={`0 0 ${CW} ${CH}`}
              className="w-full h-auto block"
              aria-label={`Precision-Recall curve with AUC ${result.prAuc.toFixed(3)}, baseline ${fmtPrevalence(prevalence)}, current recall ${result.metrics.recall.toFixed(2)} and precision ${result.metrics.precision.toFixed(2)}`}
            >
              <defs>
                <filter id="ds6-dot-coral" x="-60%" y="-60%" width="220%" height="220%">
                  <feGaussianBlur stdDeviation="4" result="b" />
                  <feMerge>
                    <feMergeNode in="b" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              {/* Grid lines */}
              {[0.25, 0.5, 0.75, 1].map((g) => (
                <g key={g} opacity={0.2}>
                  <line x1={mapCurveX(g)} y1={cPadT} x2={mapCurveX(g)} y2={cPadT + cH} stroke={OZZY_COLORS.coral} strokeWidth={1} />
                  <line x1={cPadL} y1={mapCurveY(g)} x2={cPadL + cW} y2={mapCurveY(g)} stroke={OZZY_COLORS.coral} strokeWidth={1} />
                </g>
              ))}
              {/* Axes */}
              <line x1={cPadL} y1={cPadT} x2={cPadL} y2={cPadT + cH} stroke={OZZY_COLORS.muted} strokeWidth={1.5} />
              <line x1={cPadL} y1={cPadT + cH} x2={cPadL + cW} y2={cPadT + cH} stroke={OZZY_COLORS.muted} strokeWidth={1.5} />
              {/* Prevalence baseline */}
              <line
                x1={mapCurveX(0)}
                y1={prVisual.baselineY}
                x2={mapCurveX(1)}
                y2={prVisual.baselineY}
                stroke={OZZY_COLORS.muted}
                strokeDasharray="5 4"
                strokeWidth={1.5}
              />
              <text
                x={cPadL + cW - 4}
                y={Math.max(cPadT + 12, prVisual.baselineY - 5)}
                textAnchor="end"
                fill={OZZY_COLORS.dim}
                fontSize="9.5"
                fontFamily="var(--font-jetbrains-mono)"
              >
                π = {fmtPrevalence(prevalence)}
              </text>
              {/* PR area & curve */}
              <path d={prVisual.fill} fill="rgba(255,92,138,0.16)" />
              <path d={prVisual.path} fill="none" stroke={OZZY_COLORS.coral} strokeWidth={2.75} />
              {/* Optimal cost marker (diamond) */}
              <polygon
                points={`${prVisual.optX},${prVisual.optY - 6} ${prVisual.optX + 6},${prVisual.optY} ${prVisual.optX},${prVisual.optY + 6} ${prVisual.optX - 6},${prVisual.optY}`}
                fill={OZZY_COLORS.bg}
                stroke={OZZY_COLORS.green}
                strokeWidth={2}
              />
              {/* Current operating dot */}
              <circle cx={prVisual.dotX} cy={prVisual.dotY} r={10} fill="rgba(255,92,138,0.24)" />
              <circle
                cx={prVisual.dotX}
                cy={prVisual.dotY}
                r={5.5}
                fill={OZZY_COLORS.coral}
                stroke={OZZY_COLORS.bg}
                strokeWidth={1.5}
                filter="url(#ds6-dot-coral)"
              />
              {/* Tick labels */}
              {[0, 0.5, 1].map((t) => (
                <g key={t}>
                  <text x={mapCurveX(t)} y={cPadT + cH + 16} textAnchor="middle" fill={OZZY_COLORS.dim} fontSize="10" fontFamily="var(--font-jetbrains-mono)">
                    {t.toFixed(1)}
                  </text>
                  <text x={cPadL - 8} y={mapCurveY(t) + 3.5} textAnchor="end" fill={OZZY_COLORS.dim} fontSize="10" fontFamily="var(--font-jetbrains-mono)">
                    {t.toFixed(1)}
                  </text>
                </g>
              ))}
              <text x={cPadL + cW / 2} y={CH - 8} textAnchor="middle" fill={OZZY_COLORS.dim} fontSize="11" fontFamily="var(--font-jetbrains-mono)">
                Recall (TPR)
              </text>
              <text
                x={14}
                y={cPadT + cH / 2}
                textAnchor="middle"
                fill={OZZY_COLORS.dim}
                fontSize="11"
                fontFamily="var(--font-jetbrains-mono)"
                transform={`rotate(-90 14 ${cPadT + cH / 2})`}
              >
                Precision (PPV)
              </text>
            </svg>
          </div>
          <p className="text-xs text-ozzy-dim font-mono tabular-nums">
            Dot: Recall = {fmtPct(result.metrics.recall)} · Precision = {fmtPct(result.metrics.precision)} · Baseline = {fmtPrevalence(prevalence)}
          </p>
        </div>
      </div>

      {/* Formula strip */}
      <div className="ozzy-panel rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
          <div className="rounded-xl bg-black/80 border border-white/10 p-3 min-w-0">
            <div className="text-[11px] font-mono text-ozzy-cyan mb-1">Logistic Link &amp; Balanced Score Map</div>
            <MathTex
              tex={`\\sigma(z) = \\frac{1}{1 + e^{-z}}, \\quad s(\\tau) = \\frac{d'}{2} + \\frac{\\operatorname{logit}(\\tau)}{\\max(|d'|, 1)}`}
              display
            />
          </div>
          <div className="rounded-xl bg-black/80 border border-white/10 p-3 min-w-0">
            <div className="text-[11px] font-mono text-ozzy-green mb-1">Calibrated Bayes Optimal Cutoff</div>
            <MathTex
              tex={`\\tau^*_{\\text{cal}} = \\frac{C_{\\text{FP}}}{C_{\\text{FP}} + C_{\\text{FN}}} = \\frac{${costFP.toFixed(1)}}{${(costFP + costFN).toFixed(1)}} = ${result.optimalThreshold.toFixed(3)}`}
              display
            />
          </div>
        </div>
        <p className="text-xs text-ozzy-dim leading-relaxed">
          For a <strong className="text-white">calibrated posterior</strong> <MathTex tex="p = P(Y=1 \mid x)" />,
          prevalence is already baked into <MathTex tex="p" />, so optimal cutoff depends only on cost ratio{" "}
          <MathTex tex="C_{\text{FP}} / (C_{\text{FP}} + C_{\text{FN}})" />. Keeping an uncalibrated balanced-prior
          cutoff <MathTex tex="\tau = 0.50" /> on a rare-event stream shifts false alarms into the denominator of
          Precision while leaving ROC-AUC unchanged.
        </p>
      </div>
    </div>
  );
}

export default function LogisticRocPrLabPage() {
  return (
    <Suspense
      fallback={
        <div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">
          Loading Logistic ROC vs. PR Lab...
        </div>
      }
    >
      <LogisticRocPrLabInner />
    </Suspense>
  );
}
