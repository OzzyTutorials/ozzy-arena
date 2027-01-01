"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Eye,
  FlaskConical,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { classroomPath } from "@/lib/classroom";
import {
  MULTIPLE_TESTING_PRESETS,
  type MultipleTestingMethod,
  type MultipleTestingPresetId,
  parseMultipleTestingMethod,
  parseMultipleTestingPreset,
  simulateMultipleTesting,
} from "@/lib/multipleTesting";
import { randomSeedTag } from "@/lib/prng";
import { OZZY_COLORS } from "@/lib/theme";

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

function fmtP(value: number): string {
  if (!Number.isFinite(value)) return "—";
  if (value === 0) return "0";
  if (value < 0.0001) return value.toExponential(2);
  if (value < 0.01) return value.toFixed(4);
  return value.toFixed(3);
}

const PRESET_ORDER: MultipleTestingPresetId[] = [
  "jellybean-20",
  "genomics-bh",
  "all-signals",
];

const METHOD_OPTIONS: {
  id: MultipleTestingMethod;
  label: string;
  shortLabel: string;
}[] = [
  { id: "uncorrected", label: "Uncorrected (α)", shortLabel: "Raw α" },
  { id: "bonferroni", label: "Bonferroni (α/m)", shortLabel: "Bonferroni" },
  { id: "holm", label: "Holm Step-Down", shortLabel: "Holm" },
  { id: "bh", label: "BH FDR (q)", shortLabel: "BH (FDR)" },
];

function isRejectedByMethod(
  h: {
    rejectUncorrected: boolean;
    rejectBonferroni: boolean;
    rejectHolm: boolean;
    rejectBH: boolean;
  },
  method: MultipleTestingMethod
): boolean {
  if (method === "uncorrected") return h.rejectUncorrected;
  if (method === "bonferroni") return h.rejectBonferroni;
  if (method === "holm") return h.rejectHolm;
  return h.rejectBH;
}

function MultipleTestingLabInner() {
  const searchParams = useSearchParams();
  const embed = searchParams.get("embed") === "1";

  const initialPresetId = parseMultipleTestingPreset(searchParams.get("preset"));
  const initialPreset = MULTIPLE_TESTING_PRESETS[initialPresetId];
  const initialM = parseClampedInt(
    searchParams.get("m"),
    1,
    100,
    initialPreset.options.m
  );

  const [preset, setPreset] = useState<MultipleTestingPresetId>(initialPresetId);
  const [stageMode, setStageMode] = useState<boolean>(
    searchParams.get("stage") === "1"
  );
  const [seed, setSeed] = useState<string>(
    (searchParams.get("seed") || initialPreset.defaultSeed).slice(0, 24) ||
      initialPreset.defaultSeed
  );
  const [activeMethod, setActiveMethod] = useState<MultipleTestingMethod>(
    parseMultipleTestingMethod(
      searchParams.get("method"),
      initialPreset.defaultMethod
    )
  );

  const [m, setM] = useState<number>(initialM);
  const [trueEffectsCount, setTrueEffectsCount] = useState<number>(() =>
    Math.min(
      initialM,
      parseClampedInt(
        searchParams.get("signals"),
        0,
        100,
        initialPreset.options.trueEffectsCount
      )
    )
  );
  const [effectD, setEffectD] = useState<number>(() =>
    parseClampedFloat(
      searchParams.get("d"),
      0,
      2,
      initialPreset.options.effectD
    )
  );
  const [sampleN, setSampleN] = useState<number>(() =>
    parseClampedInt(
      searchParams.get("n"),
      5,
      200,
      initialPreset.options.sampleN
    )
  );
  const [alpha, setAlpha] = useState<number>(() =>
    parseClampedFloat(
      searchParams.get("alpha"),
      0.005,
      0.2,
      initialPreset.options.alpha
    )
  );
  const [fdrQ, setFdrQ] = useState<number>(() =>
    parseClampedFloat(
      searchParams.get("q"),
      0.01,
      0.3,
      initialPreset.options.fdrQ
    )
  );

  const [zoomLowP, setZoomLowP] = useState<boolean>(true);
  const [showHolmCurve, setShowHolmCurve] = useState<boolean>(false);
  const [selectedRank, setSelectedRank] = useState<number>(1);
  const [showTable, setShowTable] = useState<boolean>(false);

  const safeSignals = Math.max(0, Math.min(m, trueEffectsCount));
  const sim = useMemo(
    () =>
      simulateMultipleTesting(seed, {
        m,
        trueEffectsCount: safeSignals,
        effectD,
        sampleN,
        alpha,
        fdrQ,
      }),
    [seed, m, safeSignals, effectD, sampleN, alpha, fdrQ]
  );

  const clampedRank = Math.max(1, Math.min(sim.hypotheses.length, selectedRank));
  const inspected = sim.hypotheses[clampedRank - 1];
  const activeSummary = sim.summary[activeMethod];

  const applyPreset = (id: MultipleTestingPresetId) => {
    const cfg = MULTIPLE_TESTING_PRESETS[id];
    setPreset(id);
    setSeed(cfg.defaultSeed);
    setActiveMethod(cfg.defaultMethod);
    setM(cfg.options.m);
    setTrueEffectsCount(cfg.options.trueEffectsCount);
    setEffectD(cfg.options.effectD);
    setSampleN(cfg.options.sampleN);
    setAlpha(cfg.options.alpha);
    setFdrQ(cfg.options.fdrQ);
    setSelectedRank(1);
    setZoomLowP(true);
  };

  const handleReset = () => applyPreset(preset);

  // SVG Rank-Order Plot Geometry
  const plot = useMemo(() => {
    const W = 640;
    const H = 360;
    const padL = 56;
    const padR = 26;
    const padT = 26;
    const padB = 46;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;

    const yMax = zoomLowP
      ? Math.min(1, Math.max(alpha * 2.4, fdrQ * 1.5, 0.14))
      : 1;

    const mapX = (rank: number) =>
      m === 1 ? padL + innerW / 2 : padL + ((rank - 1) / (m - 1)) * innerW;
    const mapY = (p: number) =>
      padT + innerH - (Math.min(yMax, Math.max(0, p)) / yMax) * innerH;

    // X-axis ticks (up to ~6 clean ticks)
    const xTickSet = new Set<number>([1, m]);
    if (m > 2) {
      const step = Math.max(1, Math.ceil(m / 5));
      for (let r = step; r < m; r += step) xTickSet.add(r);
    }
    const xTicks = Array.from(xTickSet).sort((a, b) => a - b);

    // Y-axis ticks
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * yMax);

    // BH step-up line endpoints (anchored at (0, 0) up to (m, q) in rank space)
    const bhStartRank = 1;
    const bhStartP = (1 / m) * fdrQ;
    const bhEndP = fdrQ;
    const bhPathPoints: string[] = [];
    for (let r = 1; r <= m; r++) {
      const pVal = (r / m) * fdrQ;
      if (pVal <= yMax) {
        bhPathPoints.push(`${mapX(r).toFixed(1)},${mapY(pVal).toFixed(1)}`);
      }
    }
    // Interpolate where BH line crosses yMax if zoomed tightly
    if (bhEndP > yMax && bhStartP <= yMax) {
      const crossRank = (yMax / fdrQ) * m;
      bhPathPoints.push(`${mapX(crossRank).toFixed(1)},${mapY(yMax).toFixed(1)}`);
    } else if (bhEndP <= yMax && m === 1) {
      bhPathPoints.push(
        `${(padL + 12).toFixed(1)},${mapY(bhEndP).toFixed(1)}`,
        `${(W - padR - 12).toFixed(1)},${mapY(bhEndP).toFixed(1)}`
      );
    }

    const holmPoints = sim.hypotheses.map(
      (h) => `${mapX(h.rank).toFixed(1)},${mapY(h.holmCrit).toFixed(1)}`
    );

    // Label Y positions carefully to avoid collisions
    const yAlpha = mapY(alpha);
    const yBonf = mapY(sim.bonferroniAlpha);
    const bonfLabelY =
      Math.abs(yAlpha - yBonf) < 16 ? Math.min(padT + innerH - 4, yBonf + 13) : Math.max(padT + 12, yBonf - 5);
    const alphaLabelY = Math.max(padT + 12, yAlpha - 6);

    const bhLabelRank = m === 1 ? 1 : Math.max(1, Math.round(m * 0.68));
    const bhLabelP = Math.min(yMax * 0.94, (bhLabelRank / m) * fdrQ);
    const bhLabelX = Math.min(W - padR - 66, Math.max(padL + 6, mapX(bhLabelRank)));
    const bhLabelY = Math.max(padT + 12, mapY(bhLabelP) - 8);

    const clippedCount = sim.hypotheses.filter((h) => h.pValue > yMax).length;

    return {
      W,
      H,
      padL,
      padR,
      padT,
      padB,
      innerW,
      innerH,
      yMax,
      mapX,
      mapY,
      xTicks,
      yTicks,
      bhLine: bhPathPoints.length >= 2 ? `M ${bhPathPoints.join(" L ")}` : "",
      bhStartRank,
      holmLine: holmPoints.length >= 2 ? `M ${holmPoints.join(" L ")}` : "",
      yAlpha,
      yBonf,
      alphaLabelY,
      bonfLabelY,
      bhLabelX,
      bhLabelY,
      clippedCount,
    };
  }, [m, alpha, fdrQ, zoomLowP, sim.hypotheses, sim.bonferroniAlpha]);

  const statePath = useMemo(() => {
    const params = new URLSearchParams({ preset, seed, method: activeMethod });
    if (stageMode) params.set("stage", "1");
    const base = MULTIPLE_TESTING_PRESETS[preset].options;
    if (m !== base.m) params.set("m", String(m));
    if (safeSignals !== base.trueEffectsCount) params.set("signals", String(safeSignals));
    if (effectD !== base.effectD) params.set("d", String(effectD));
    if (sampleN !== base.sampleN) params.set("n", String(sampleN));
    if (alpha !== base.alpha) params.set("alpha", String(alpha));
    if (fdrQ !== base.fdrQ) params.set("q", String(fdrQ));
    return `/lab/multiple-testing-fdr?${params.toString()}`;
  }, [preset, seed, activeMethod, stageMode, m, safeSignals, effectD, sampleN, alpha, fdrQ]);

  const activeLabel =
    METHOD_OPTIONS.find((opt) => opt.id === activeMethod)?.label ?? "BH FDR";

  return (
    <div
      data-stage={stageMode ? "true" : "false"}
      className="space-y-5 max-w-full overflow-x-clip"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-ozzy-green mb-1">
            <span>DS-7 · INTERACTIVE VISUAL LAB</span>
            <span className="text-ozzy-dim/50" aria-hidden="true">|</span>
            <Link
              href={classroomPath("/drill/fdr-correction-arena", embed)}
              className="text-ozzy-cyan hover:underline inline-flex items-center gap-1 min-h-[44px] sm:min-h-0"
            >
              Switch to FDR Correction Drill{" "}
              <ArrowRight className="w-3 h-3 shrink-0" />
            </Link>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white break-words">
            Multiple Testing, p-Hacking &amp; FDR (BH vs. Bonferroni)
          </h1>
        </div>
        <ShareEmbedBar
          statePath={statePath}
          stageMode={stageMode}
          onToggleStageMode={() => setStageMode((v) => !v)}
          onReset={handleReset}
        />
      </div>

      {/* Preset Tabs */}
      <div
        role="tablist"
        aria-label="Multiple testing lab presets"
        className="flex flex-wrap gap-2 rounded-xl bg-white/5 border border-white/10 p-1.5"
      >
        {PRESET_ORDER.map((id) => {
          const cfg = MULTIPLE_TESTING_PRESETS[id];
          const active = preset === id;
          const Icon =
            id === "jellybean-20"
              ? FlaskConical
              : id === "genomics-bh"
                ? ShieldCheck
                : Sparkles;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => applyPreset(id)}
              className={`inline-flex flex-auto sm:flex-initial whitespace-nowrap items-center justify-center gap-1.5 rounded-lg px-3 py-2 min-h-[44px] text-xs font-semibold transition-colors motion-reduce:transition-none ${
                active
                  ? id === "jellybean-20"
                    ? "bg-ozzy-coral text-black"
                    : id === "genomics-bh"
                      ? "bg-ozzy-green text-black"
                      : "bg-ozzy-cyan text-black"
                  : "text-ozzy-dim hover:text-white hover:bg-white/5"
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{cfg.label}</span>
              <span className="sm:hidden">{cfg.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Top KPI Banner */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs font-mono">
        <div className="rounded-xl bg-black/70 border border-ozzy-coral/40 p-3 min-w-0">
          <div className="text-ozzy-dim/80">Uncorrected FWER</div>
          <div className="text-lg sm:text-xl font-bold text-ozzy-coral tabular-nums">
            {fmtPct(sim.fwerUncorrected, 1)}
          </div>
          <div className="text-[11px] text-ozzy-dim/70 tabular-nums">
            1 − (1 − {alpha.toFixed(3)})^{m}
          </div>
        </div>
        <div className="rounded-xl bg-black/70 border border-ozzy-cyan/40 p-3 min-w-0">
          <div className="text-ozzy-dim/80">Bonferroni α / m</div>
          <div className="text-lg sm:text-xl font-bold text-ozzy-cyan tabular-nums">
            {fmtP(sim.bonferroniAlpha)}
          </div>
          <div className="text-[11px] text-ozzy-dim/70 tabular-nums">
            {sim.summary.bonferroni.rejections} rejected ({sim.summary.bonferroni.fp} false)
          </div>
        </div>
        <div className="rounded-xl bg-black/70 border border-ozzy-green/40 p-3 min-w-0">
          <div className="text-ozzy-dim/80">BH Cutoff (q = {fdrQ.toFixed(2)})</div>
          <div className="text-lg sm:text-xl font-bold text-ozzy-green tabular-nums">
            k* = {sim.bhKStar} / {m}
          </div>
          <div className="text-[11px] text-ozzy-dim/70 tabular-nums">
            {sim.summary.bh.tp} true · {sim.summary.bh.fp} false
          </div>
        </div>
        <div className="rounded-xl bg-black/70 border border-white/15 p-3 min-w-0">
          <div className="text-ozzy-dim/80 leading-tight">{activeLabel}</div>
          <div className="text-lg sm:text-xl font-bold text-white tabular-nums">
            FDP {fmtPct(activeSummary.fdp, 0)}
          </div>
          <div className="text-[11px] text-ozzy-dim/70 tabular-nums">
            {safeSignals > 0
              ? `Power ${fmtPct(activeSummary.empiricalPower, 0)}`
              : "All tests null (no signal)"}
          </div>
        </div>
      </div>

      {/* Main Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Rank Plot + Method Table */}
        <div className="lg:col-span-8 min-w-0 space-y-4">
          <div className="ozzy-panel rounded-2xl p-4 sm:p-5 space-y-3.5">
            {/* Active decision rule toggle */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div
                role="group"
                aria-label="Highlight rejections by correction rule"
                className="flex flex-wrap gap-1.5"
              >
                {METHOD_OPTIONS.map((opt) => {
                  const selected = activeMethod === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setActiveMethod(opt.id)}
                      className={`min-h-[44px] sm:min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-mono border transition-colors motion-reduce:transition-none ${
                        selected
                          ? "bg-ozzy-cyan/20 border-ozzy-cyan text-white font-bold"
                          : "bg-white/5 border-white/15 text-ozzy-dim hover:text-white"
                      }`}
                    >
                      <span className="hidden sm:inline">{opt.label}</span>
                      <span className="sm:hidden">{opt.shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-pressed={zoomLowP}
                  onClick={() => setZoomLowP((z) => !z)}
                  className={`min-h-[44px] sm:min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-mono transition-colors motion-reduce:transition-none ${
                    zoomLowP
                      ? "bg-white/15 border-white/35 text-white"
                      : "bg-black/60 border-white/15 text-ozzy-dim hover:text-white"
                  }`}
                >
                  <Eye className="w-3.5 h-3.5 shrink-0" />
                  {zoomLowP ? `Zoom p ≤ ${plot.yMax.toFixed(2)}` : "Full [0, 1]"}
                </button>
                <button
                  type="button"
                  aria-pressed={showHolmCurve}
                  onClick={() => setShowHolmCurve((v) => !v)}
                  className={`min-h-[44px] sm:min-h-[38px] rounded-lg border px-2.5 py-1.5 text-xs font-mono transition-colors motion-reduce:transition-none ${
                    showHolmCurve
                      ? "bg-ozzy-cyan/15 border-ozzy-cyan/60 text-ozzy-cyan"
                      : "bg-black/60 border-white/15 text-ozzy-dim hover:text-white"
                  }`}
                >
                  Holm line
                </button>
              </div>
            </div>

            {/* Non-color Shape & Color Legend */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] sm:text-xs font-mono text-ozzy-dim">
              <span className="inline-flex items-center gap-1.5">
                <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                  <circle cx="6" cy="6" r="4.5" fill={OZZY_COLORS.coral} stroke="#FFFFFF" strokeWidth="1" />
                </svg>
                <span className="text-ozzy-coral">Circle = Null (Coral: False Hit)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                  <polygon points="6,1 11,6 6,11 1,6" fill={OZZY_COLORS.green} stroke="#FFFFFF" strokeWidth="1" />
                </svg>
                <span className="text-ozzy-green">Diamond = Signal (Green: True Hit)</span>
              </span>
              <span className="text-ozzy-dim/80 tabular-nums">Seed: {seed}</span>
            </div>

            {/* SVG Ordered p-Value Rank Plot */}
            <div className="rounded-xl bg-black border border-ozzy-cyan/25 p-2 sm:p-3 overflow-x-auto">
              <svg
                viewBox={`0 0 ${plot.W} ${plot.H}`}
                role="img"
                aria-label={`Sorted p-value rank plot for ${m} hypotheses (${safeSignals} true signals, seed ${seed}). Shows flat uncorrected alpha at ${alpha.toFixed(3)}, flat Bonferroni threshold at ${fmtP(sim.bonferroniAlpha)}, and sloped Benjamini-Hochberg step-up line at q equals ${fdrQ.toFixed(2)}. Active method ${activeLabel} rejects ${activeSummary.rejections} tests (${activeSummary.tp} true discoveries, ${activeSummary.fp} false discoveries).`}
                className="w-full h-auto select-none"
              >
                {/* Horizontal gridlines & Y ticks */}
                {plot.yTicks.map((val, idx) => {
                  const y = plot.mapY(val);
                  return (
                    <g key={`y-${idx}`}>
                      <line
                        x1={plot.padL}
                        y1={y}
                        x2={plot.W - plot.padR}
                        y2={y}
                        stroke="rgba(173,190,217,0.12)"
                        strokeWidth={1}
                      />
                      <text
                        x={plot.padL - 8}
                        y={y + 4}
                        textAnchor="end"
                        fill={OZZY_COLORS.dim}
                        fontSize="11"
                        fontFamily="var(--font-jetbrains-mono)"
                      >
                        {val === 0 ? "0" : val < 0.01 ? val.toFixed(3) : val.toFixed(2)}
                      </text>
                    </g>
                  );
                })}

                {/* Vertical gridlines & X ticks */}
                {plot.xTicks.map((rank) => {
                  const x = plot.mapX(rank);
                  return (
                    <g key={`x-${rank}`}>
                      <line
                        x1={x}
                        y1={plot.padT}
                        x2={x}
                        y2={plot.H - plot.padB}
                        stroke="rgba(173,190,217,0.08)"
                        strokeWidth={1}
                      />
                      <text
                        x={x}
                        y={plot.H - plot.padB + 17}
                        textAnchor="middle"
                        fill={OZZY_COLORS.dim}
                        fontSize="11"
                        fontFamily="var(--font-jetbrains-mono)"
                      >
                        {rank}
                      </text>
                    </g>
                  );
                })}

                {/* Axes */}
                <line
                  x1={plot.padL}
                  y1={plot.padT}
                  x2={plot.padL}
                  y2={plot.H - plot.padB}
                  stroke="rgba(173,190,217,0.45)"
                  strokeWidth={1.2}
                />
                <line
                  x1={plot.padL}
                  y1={plot.H - plot.padB}
                  x2={plot.W - plot.padR}
                  y2={plot.H - plot.padB}
                  stroke="rgba(173,190,217,0.45)"
                  strokeWidth={1.2}
                />

                {/* Axis Titles */}
                <text
                  x={plot.padL + plot.innerW / 2}
                  y={plot.H - 10}
                  textAnchor="middle"
                  fill={OZZY_COLORS.dim}
                  fontSize="11"
                  fontFamily="var(--font-jetbrains-mono)"
                >
                  Sorted Rank i (1 to {m})
                </text>
                <text
                  x={15}
                  y={plot.padT + plot.innerH / 2}
                  textAnchor="middle"
                  fill={OZZY_COLORS.dim}
                  fontSize="11"
                  fontFamily="var(--font-jetbrains-mono)"
                  transform={`rotate(-90, 15, ${plot.padT + plot.innerH / 2})`}
                >
                  p-value p_(i)
                </text>

                {/* Highlighted BH k* cutoff vertical guide */}
                {sim.bhKStar > 0 && (
                  <line
                    x1={plot.mapX(sim.bhKStar)}
                    y1={plot.padT}
                    x2={plot.mapX(sim.bhKStar)}
                    y2={plot.H - plot.padB}
                    stroke={OZZY_COLORS.green}
                    strokeOpacity={0.28}
                    strokeDasharray="3 4"
                    strokeWidth={1.5}
                  />
                )}

                {/* 1. Flat Uncorrected alpha line */}
                <line
                  x1={plot.padL}
                  y1={plot.yAlpha}
                  x2={plot.W - plot.padR}
                  y2={plot.yAlpha}
                  stroke={OZZY_COLORS.coral}
                  strokeOpacity={0.78}
                  strokeDasharray="7 5"
                  strokeWidth={2}
                />
                <text
                  x={plot.padL + 6}
                  y={plot.alphaLabelY}
                  fill={OZZY_COLORS.coral}
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="var(--font-jetbrains-mono)"
                >
                  α = {alpha.toFixed(3)}
                </text>

                {/* 2. Flat Bonferroni alpha/m line */}
                <line
                  x1={plot.padL}
                  y1={plot.yBonf}
                  x2={plot.W - plot.padR}
                  y2={plot.yBonf}
                  stroke={OZZY_COLORS.cyan}
                  strokeDasharray="4 3"
                  strokeWidth={2}
                />
                <text
                  x={plot.W - plot.padR - 4}
                  y={plot.bonfLabelY}
                  textAnchor="end"
                  fill={OZZY_COLORS.cyan}
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="var(--font-jetbrains-mono)"
                >
                  Bonf α/m = {fmtP(sim.bonferroniAlpha)}
                </text>

                {/* Optional Holm step-down curve */}
                {showHolmCurve && plot.holmLine && (
                  <path
                    d={plot.holmLine}
                    fill="none"
                    stroke="#A78BFA"
                    strokeWidth={1.75}
                    strokeDasharray="2 3"
                  />
                )}

                {/* 3. Sloped Benjamini-Hochberg (i/m)q line */}
                {plot.bhLine && (
                  <>
                    <path
                      d={plot.bhLine}
                      fill="none"
                      stroke={OZZY_COLORS.green}
                      strokeWidth={2.5}
                    />
                    <text
                      x={plot.bhLabelX}
                      y={plot.bhLabelY}
                      fill={OZZY_COLORS.green}
                      fontSize="11"
                      fontWeight="700"
                      fontFamily="var(--font-jetbrains-mono)"
                    >
                      BH (i/m)q
                    </text>
                  </>
                )}

                {/* Hypothesis Points (shape = ground truth, color = decision outcome) */}
                {sim.hypotheses.map((h) => {
                  const cx = plot.mapX(h.rank);
                  const isClipped = h.pValue > plot.yMax;
                  const cy = isClipped ? plot.padT + 4 : plot.mapY(h.pValue);
                  const rejected = isRejectedByMethod(h, activeMethod);
                  const isSelected = h.rank === clampedRank;

                  // True Null = Circle, Real Signal = Diamond
                  const fillColor = rejected
                    ? h.isNull
                      ? OZZY_COLORS.coral
                      : OZZY_COLORS.green
                    : "#0A101A";
                  const strokeColor = rejected
                    ? "#FFFFFF"
                    : h.isNull
                      ? "#6C7D96"
                      : OZZY_COLORS.green;
                  const r = isSelected ? 6.5 : m > 60 ? 3.8 : 4.8;

                  return (
                    <g
                      key={h.originalIndex}
                      style={{ cursor: "pointer" }}
                      onClick={() => setSelectedRank(h.rank)}
                    >
                      {/* Larger invisible tap halo */}
                      <circle cx={cx} cy={cy} r={12} fill="transparent" />
                      {isSelected && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={r + 4.5}
                          fill="none"
                          stroke={OZZY_COLORS.cyan}
                          strokeWidth={1.6}
                          strokeOpacity={0.85}
                        />
                      )}
                      {h.isNull ? (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={r}
                          fill={fillColor}
                          fillOpacity={isClipped ? 0.55 : rejected ? 1 : 0.78}
                          stroke={strokeColor}
                          strokeWidth={rejected ? 1.5 : 1.4}
                        />
                      ) : (
                        <polygon
                          points={`${cx},${cy - (r + 1.1)} ${cx + (r + 1.1)},${cy} ${cx},${cy + (r + 1.1)} ${cx - (r + 1.1)},${cy}`}
                          fill={fillColor}
                          fillOpacity={isClipped ? 0.55 : rejected ? 1 : 0.85}
                          stroke={strokeColor}
                          strokeWidth={rejected ? 1.5 : 1.6}
                        />
                      )}
                    </g>
                  );
                })}

                {plot.clippedCount > 0 && (
                  <text
                    x={plot.W - plot.padR - 4}
                    y={plot.padT - 8}
                    textAnchor="end"
                    fill={OZZY_COLORS.dim}
                    fontSize="10.5"
                    fontFamily="var(--font-jetbrains-mono)"
                  >
                    ↑ {plot.clippedCount} points pinned at top (p &gt; {plot.yMax.toFixed(2)})
                  </text>
                )}
              </svg>
            </div>

            {/* Accessible Selected-Rank Inspector (Keyboard & Mobile Alternative) */}
            {inspected && (
              <div className="rounded-xl bg-black/75 border border-white/15 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs font-mono">
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    aria-label="Inspect previous sorted hypothesis"
                    disabled={clampedRank <= 1}
                    onClick={() => setSelectedRank((r) => Math.max(1, r - 1))}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white hover:bg-white/15 disabled:opacity-35 transition-colors motion-reduce:transition-none"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Inspect next sorted hypothesis"
                    disabled={clampedRank >= sim.hypotheses.length}
                    onClick={() =>
                      setSelectedRank((r) =>
                        Math.min(sim.hypotheses.length, r + 1)
                      )
                    }
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white hover:bg-white/15 disabled:opacity-35 transition-colors motion-reduce:transition-none"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 min-w-0 grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-1 tabular-nums">
                  <div>
                    <span className="text-ozzy-dim/70">Rank</span>{" "}
                    <span className="text-white font-bold">
                      #{inspected.rank}
                    </span>{" "}
                    <span
                      className={
                        inspected.isNull ? "text-ozzy-coral" : "text-ozzy-green"
                      }
                    >
                      ({inspected.isNull ? "Null ●" : "Signal ◆"})
                    </span>
                  </div>
                  <div>
                    <span className="text-ozzy-dim/70">p:</span>{" "}
                    <span className="text-white font-bold">
                      {fmtP(inspected.pValue)}
                    </span>
                  </div>
                  <div>
                    <span className="text-ozzy-dim/70">BH crit:</span>{" "}
                    <span className="text-ozzy-green">
                      {fmtP(inspected.bhCrit)}
                    </span>
                  </div>
                  <div>
                    <span className="text-ozzy-dim/70">q-val:</span>{" "}
                    <span className="text-ozzy-cyan">
                      {fmtP(inspected.qValue)}
                    </span>
                  </div>
                  <div className="col-span-2 sm:col-span-4 text-[11px] text-ozzy-dim">
                    Decisions:{" "}
                    <span className={inspected.rejectUncorrected ? "text-white font-bold" : ""}>
                      Raw={inspected.rejectUncorrected ? "REJ" : "ret"}
                    </span>
                    {" · "}
                    <span className={inspected.rejectBonferroni ? "text-ozzy-cyan font-bold" : ""}>
                      Bonf={inspected.rejectBonferroni ? "REJ" : "ret"}
                    </span>
                    {" · "}
                    <span className={inspected.rejectHolm ? "text-white font-bold" : ""}>
                      Holm={inspected.rejectHolm ? "REJ" : "ret"}
                    </span>
                    {" · "}
                    <span className={inspected.rejectBH ? "text-ozzy-green font-bold" : ""}>
                      BH={inspected.rejectBH ? "REJ" : "ret"}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Comparison Summary Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
              {METHOD_OPTIONS.map((opt) => {
                const s = sim.summary[opt.id];
                const isActive = activeMethod === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setActiveMethod(opt.id)}
                    className={`rounded-xl p-2.5 text-left border transition-colors motion-reduce:transition-none min-w-0 tabular-nums ${
                      isActive
                        ? "bg-ozzy-cyan/10 border-ozzy-cyan"
                        : "bg-black/60 border-white/10 hover:border-white/30"
                    }`}
                  >
                    <div className="text-white font-bold truncate">
                      {opt.shortLabel}
                    </div>
                    <div className="text-[11px] text-ozzy-dim mt-1">
                      TP <span className="text-ozzy-green font-bold">{s.tp}</span> · FP{" "}
                      <span className="text-ozzy-coral font-bold">{s.fp}</span>
                    </div>
                    <div className="text-[11px] text-ozzy-dim">
                      FDP {fmtPct(s.fdp, 0)} · Pwr{" "}
                      {safeSignals > 0 ? fmtPct(s.empiricalPower, 0) : "—"}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Optional Expandable Data Table */}
            <div>
              <button
                type="button"
                aria-expanded={showTable}
                onClick={() => setShowTable((v) => !v)}
                className="min-h-[44px] w-full sm:w-auto rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-mono text-ozzy-dim hover:text-white transition-colors motion-reduce:transition-none"
              >
                {showTable
                  ? "Hide sorted hypothesis table"
                  : `Show sorted hypothesis table (${m} rows)`}
              </button>

              {showTable && (
                <div className="mt-3 overflow-x-auto rounded-xl border border-white/10 bg-black/75">
                  <table className="w-full text-left text-[11px] font-mono tabular-nums">
                    <thead className="border-b border-white/10 text-ozzy-dim">
                      <tr>
                        <th className="px-2.5 py-2">i</th>
                        <th className="px-2.5 py-2">Type</th>
                        <th className="px-2.5 py-2">p_(i)</th>
                        <th className="px-2.5 py-2">(i/m)q</th>
                        <th className="px-2.5 py-2">q-val</th>
                        <th className="px-2.5 py-2">Bonf</th>
                        <th className="px-2.5 py-2">Holm</th>
                        <th className="px-2.5 py-2">BH</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sim.hypotheses.map((h) => (
                        <tr
                          key={h.originalIndex}
                          onClick={() => setSelectedRank(h.rank)}
                          className={`border-b border-white/5 cursor-pointer ${
                            h.rank === clampedRank ? "bg-ozzy-cyan/10" : "hover:bg-white/5"
                          }`}
                        >
                          <td className="px-2.5 py-1.5 text-white">{h.rank}</td>
                          <td
                            className={`px-2.5 py-1.5 ${
                              h.isNull ? "text-ozzy-coral" : "text-ozzy-green"
                            }`}
                          >
                            {h.isNull ? "Null ●" : "Sig ◆"}
                          </td>
                          <td className="px-2.5 py-1.5 text-white">{fmtP(h.pValue)}</td>
                          <td className="px-2.5 py-1.5 text-ozzy-green">
                            {fmtP(h.bhCrit)}
                          </td>
                          <td className="px-2.5 py-1.5 text-ozzy-cyan">
                            {fmtP(h.qValue)}
                          </td>
                          <td className="px-2.5 py-1.5">
                            {h.rejectBonferroni ? "REJ" : "—"}
                          </td>
                          <td className="px-2.5 py-1.5">
                            {h.rejectHolm ? "REJ" : "—"}
                          </td>
                          <td className="px-2.5 py-1.5 font-bold">
                            {h.rejectBH ? (
                              <span className={h.isNull ? "text-ozzy-coral" : "text-ozzy-green"}>
                                REJ
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Preset-specific Callout */}
          <div className="ozzy-panel-coral rounded-2xl p-4 text-xs sm:text-sm text-ozzy-dim leading-relaxed space-y-2">
            <p>
              <strong className="text-white">
                {MULTIPLE_TESTING_PRESETS[preset].label}:
              </strong>{" "}
              {MULTIPLE_TESTING_PRESETS[preset].description}
            </p>
            <p>
              <strong className="text-ozzy-coral">Key trap:</strong> Testing{" "}
              <strong className="text-white">{m}</strong> independent hypotheses at{" "}
              <MathTex tex={`\\alpha = ${alpha.toFixed(3)}`} /> does{" "}
              <em>not</em> yield <MathTex tex={`m\\alpha = ${fmtPct(m * alpha, 0)}`} />{" "}
              (which can exceed 100%!). The true family-wise false-positive chance is{" "}
              <MathTex
                tex={`1 - (1 - ${alpha.toFixed(3)})^{${m}} = ${fmtPct(sim.fwerUncorrected, 1)}`}
              />
              .
            </p>
          </div>
        </div>

        {/* Right: Controls & Formulas */}
        <div className="lg:col-span-4 min-w-0 space-y-4">
          <div className="ozzy-panel rounded-2xl p-4 space-y-4">
            <button
              type="button"
              onClick={() => {
                setSeed(randomSeedTag());
                setSelectedRank(1);
              }}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-ozzy-green px-4 py-2.5 text-sm font-semibold text-black hover:bg-white transition-colors motion-reduce:transition-none"
            >
              <RefreshCw className="w-4 h-4 shrink-0" />
              Re-run Experiment
            </button>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-mono">
                <label htmlFor="mt-m" className="text-ozzy-cyan">
                  Hypotheses tested (m)
                </label>
                <span className="text-white font-bold tabular-nums">{m}</span>
              </div>
              <input
                id="mt-m"
                type="range"
                aria-label="Number of hypotheses tested m"
                min={1}
                max={100}
                step={1}
                value={m}
                onChange={(e) => {
                  const nextM = Number(e.target.value);
                  setM(nextM);
                  setTrueEffectsCount((prev) => Math.min(prev, nextM));
                }}
                className="ozzy-slider"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-mono">
                <label htmlFor="mt-signals" className="text-ozzy-green">
                  True signals (m₁)
                </label>
                <span className="text-white font-bold tabular-nums">
                  {safeSignals} / {m}
                </span>
              </div>
              <input
                id="mt-signals"
                type="range"
                aria-label="Number of true signals"
                min={0}
                max={m}
                step={1}
                value={safeSignals}
                onChange={(e) => setTrueEffectsCount(Number(e.target.value))}
                className="ozzy-slider ozzy-slider-green"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-mono">
                <label htmlFor="mt-d" className="text-ozzy-dim">
                  True effect size (Cohen&apos;s d)
                </label>
                <span className="text-white font-bold tabular-nums">
                  {effectD.toFixed(2)}
                </span>
              </div>
              <input
                id="mt-d"
                type="range"
                aria-label="Effect size Cohen d"
                min={0}
                max={2}
                step={0.05}
                value={effectD}
                onChange={(e) => setEffectD(Number(e.target.value))}
                className="ozzy-slider"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-mono">
                <label htmlFor="mt-n" className="text-ozzy-dim">
                  Sample size per group (n)
                </label>
                <span className="text-white font-bold tabular-nums">{sampleN}</span>
              </div>
              <input
                id="mt-n"
                type="range"
                aria-label="Sample size per group n"
                min={5}
                max={200}
                step={1}
                value={sampleN}
                onChange={(e) => setSampleN(Number(e.target.value))}
                className="ozzy-slider"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-mono">
                <label htmlFor="mt-alpha" className="text-ozzy-coral">
                  Significance level (α)
                </label>
                <span className="text-white font-bold tabular-nums">
                  {alpha.toFixed(3)}
                </span>
              </div>
              <input
                id="mt-alpha"
                type="range"
                aria-label="Significance level alpha"
                min={0.005}
                max={0.2}
                step={0.005}
                value={alpha}
                onChange={(e) => setAlpha(Number(e.target.value))}
                className="ozzy-slider ozzy-slider-coral"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-mono">
                <label htmlFor="mt-q" className="text-ozzy-green">
                  BH target FDR (q)
                </label>
                <span className="text-white font-bold tabular-nums">
                  {fdrQ.toFixed(2)}
                </span>
              </div>
              <input
                id="mt-q"
                type="range"
                aria-label="Benjamini-Hochberg target FDR q"
                min={0.01}
                max={0.3}
                step={0.01}
                value={fdrQ}
                onChange={(e) => setFdrQ(Number(e.target.value))}
                className="ozzy-slider ozzy-slider-green"
              />
            </div>
          </div>

          <div className="ozzy-panel rounded-2xl p-4 space-y-3 text-xs text-ozzy-dim overflow-x-auto">
            <div className="font-mono text-white font-semibold">Core Rules</div>
            <div className="overflow-x-auto">
              <MathTex tex={`\\text{FWER} = 1 - (1 - \\alpha)^m`} display />
            </div>
            <div className="overflow-x-auto">
              <MathTex tex={`p_{\\text{Bonf}} \\le \\frac{\\alpha}{m}, \\quad p_{\\text{BH},(i)} \\le \\frac{i}{m}q`} display />
            </div>
            <p className="leading-relaxed">
              <strong className="text-ozzy-green">Step-up rule:</strong> Find the{" "}
              <em>largest</em> rank <MathTex tex="k^*" /> crossing below the sloped line{" "}
              <MathTex tex="(i/m)q" />, then reject all ranks <MathTex tex="1 \ldots k^*" />
              — even if <MathTex tex="p_{(1)} > q/m" />!
            </p>
            <p className="leading-relaxed">
              <strong className="text-ozzy-cyan">Model:</strong> Two-sample z-tests with{" "}
              <MathTex tex={`Z \\sim \\mathcal{N}(d\\sqrt{n/2},\\, 1)`} /> for signals and{" "}
              <MathTex tex="\mathcal{N}(0, 1)" /> for nulls.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function MultipleTestingLabPage() {
  return (
    <Suspense
      fallback={
        <div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">
          Loading Multiple Testing &amp; FDR Lab...
        </div>
      }
    >
      <MultipleTestingLabInner />
    </Suspense>
  );
}
