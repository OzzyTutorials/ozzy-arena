"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useRef, useState } from "react";
import { ArrowRight, Plus } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { classroomPath } from "@/lib/classroom";
import { createRng } from "@/lib/prng";
import { OZZY_COLORS } from "@/lib/theme";

interface Pt {
  x: number;
  y: number;
}

type PresetId = "leverage" | "parabola" | "monotonic" | "clean";

const COORD_MIN = 0.3;
const COORD_MAX = 9.7;

function parsePreset(raw: string | null): PresetId {
  if (raw === "leverage" || raw === "parabola" || raw === "monotonic" || raw === "clean") {
    return raw;
  }
  return "leverage";
}

function clampCoord(value: number): number {
  return Math.max(COORD_MIN, Math.min(COORD_MAX, Math.round(value * 10) / 10));
}

function parseCoord(raw: string | null, fallback: number): number {
  if (raw === null || raw.trim() === "") return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return clampCoord(parsed);
}

function makePreset(id: PresetId): { base: Pt[]; outlier: Pt } {
  const rng = createRng(`ds3-${id}`);
  const base: Pt[] = [];
  if (id === "leverage") {
    for (let i = 0; i < 14; i++) {
      const x = 1.2 + i * 0.34;
      const y = 2.0 + 0.72 * x + rng.normal(0, 0.35);
      base.push({ x, y: Math.max(0.8, Math.min(9.2, y)) });
    }
    return { base, outlier: { x: 9.0, y: 1.5 } };
  }
  if (id === "parabola") {
    for (let i = 0; i < 15; i++) {
      const x = 1 + (i / 14) * 8;
      const y = 1.5 + 0.45 * (x - 5) ** 2 + rng.normal(0, 0.2);
      base.push({ x, y: Math.max(0.6, Math.min(9.4, y)) });
    }
    return { base, outlier: { x: 5, y: 1.6 } };
  }
  if (id === "monotonic") {
    for (let i = 0; i < 14; i++) {
      const x = 1 + i * 0.55;
      const y = 1.0 + 0.08 * Math.exp(0.55 * x);
      base.push({ x, y: Math.min(9.3, y) });
    }
    return { base, outlier: { x: 8.8, y: 9.3 } };
  }
  for (let i = 0; i < 15; i++) {
    const x = 1.2 + i * 0.52;
    const y = 1.5 + 0.75 * x + rng.normal(0, 0.55);
    base.push({ x, y: Math.max(0.6, Math.min(9.4, y)) });
  }
  return { base, outlier: { x: 8.6, y: 8.1 } };
}

function rankArray(vals: number[]): number[] {
  const indexed = vals.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const ranks = new Array<number>(vals.length);
  for (let k = 0; k < indexed.length; k++) ranks[indexed[k].i] = k + 1;
  return ranks;
}

function computeRegression(pts: Pt[]) {
  const n = pts.length;
  const mx = pts.reduce((a, p) => a + p.x, 0) / n;
  const my = pts.reduce((a, p) => a + p.y, 0) / n;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const p of pts) {
    sxx += (p.x - mx) ** 2;
    syy += (p.y - my) ** 2;
    sxy += (p.x - mx) * (p.y - my);
  }
  const slope = sxx > 1e-9 ? sxy / sxx : 0;
  const intercept = my - slope * mx;
  const r = sxx > 1e-9 && syy > 1e-9 ? sxy / Math.sqrt(sxx * syy) : 0;
  const sse = pts.reduce((acc, p) => acc + (p.y - (intercept + slope * p.x)) ** 2, 0);

  // Spearman rank correlation
  const rx = rankArray(pts.map((p) => p.x));
  const ry = rankArray(pts.map((p) => p.y));
  const mrx = (n + 1) / 2;
  let rsxx = 0;
  let rsyy = 0;
  let rsxy = 0;
  for (let i = 0; i < n; i++) {
    rsxx += (rx[i] - mrx) ** 2;
    rsyy += (ry[i] - mrx) ** 2;
    rsxy += (rx[i] - mrx) * (ry[i] - mrx);
  }
  const spearman = rsxx > 0 && rsyy > 0 ? rsxy / Math.sqrt(rsxx * rsyy) : 0;

  // Robust Theil-Sen median slope
  const slopes: number[] = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (Math.abs(pts[j].x - pts[i].x) > 0.05) {
        slopes.push((pts[j].y - pts[i].y) / (pts[j].x - pts[i].x));
      }
    }
  }
  slopes.sort((a, b) => a - b);
  const robustSlope = slopes.length > 0 ? slopes[Math.floor(slopes.length / 2)] : 0;
  const intercepts = pts.map((p) => p.y - robustSlope * p.x).sort((a, b) => a - b);
  const robustIntercept = intercepts[Math.floor(intercepts.length / 2)] ?? 0;

  return { slope, intercept, r, r2: r * r, sse, spearman, robustSlope, robustIntercept };
}

function CorrelationLeverageLabInner() {
  const searchParams = useSearchParams();
  const embed = searchParams.get("embed") === "1";

  const [activePreset, setActivePreset] = useState<PresetId>(() =>
    parsePreset(searchParams.get("preset"))
  );
  const [basePts, setBasePts] = useState<Pt[]>(() =>
    makePreset(parsePreset(searchParams.get("preset"))).base
  );
  const [outlier, setOutlier] = useState<Pt>(() => {
    const preset = makePreset(parsePreset(searchParams.get("preset")));
    return {
      x: parseCoord(searchParams.get("ox"), preset.outlier.x),
      y: parseCoord(searchParams.get("oy"), preset.outlier.y),
    };
  });
  const [showSquares, setShowSquares] = useState(() => searchParams.get("squares") === "1");
  const [showRobust, setShowRobust] = useState(() => searchParams.get("robust") !== "0");
  const [stageMode, setStageMode] = useState(() => searchParams.get("stage") === "1");
  const [dragging, setDragging] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const allPts = useMemo(() => [...basePts, outlier], [basePts, outlier]);
  const reg = useMemo(() => computeRegression(allPts), [allPts]);

  const W = 540;
  const H = 440;
  const PAD = 40;
  const toSvg = (x: number, y: number) => ({
    sx: PAD + (x / 10) * (W - 2 * PAD),
    sy: H - PAD - (y / 10) * (H - 2 * PAD),
  });
  const fromClient = (cx: number, cy: number): Pt => {
    const svg = svgRef.current;
    if (!svg) return { x: 5, y: 5 };
    const rect = svg.getBoundingClientRect();
    const nx = ((cx - rect.left) / rect.width) * W;
    const ny = ((cy - rect.top) / rect.height) * H;
    const x = ((nx - PAD) / (W - 2 * PAD)) * 10;
    const y = ((H - PAD - ny) / (H - 2 * PAD)) * 10;
    return {
      x: clampCoord(x),
      y: clampCoord(y),
    };
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (dragging) return;
    const pt = fromClient(e.clientX, e.clientY);
    if (Math.hypot(pt.x - outlier.x, pt.y - outlier.y) < 0.5) return;
    setBasePts((prev) => [...prev.slice(-30), pt]);
  };

  const handleOutlierKeyDown = (e: React.KeyboardEvent<SVGGElement>) => {
    const step = 0.2;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setOutlier((prev) => ({ ...prev, x: clampCoord(prev.x - step) }));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setOutlier((prev) => ({ ...prev, x: clampCoord(prev.x + step) }));
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setOutlier((prev) => ({ ...prev, y: clampCoord(prev.y - step) }));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setOutlier((prev) => ({ ...prev, y: clampCoord(prev.y + step) }));
    }
  };

  const loadPreset = (id: PresetId) => {
    const next = makePreset(id);
    setActivePreset(id);
    setBasePts(next.base);
    setOutlier(next.outlier);
  };

  const statePath = useMemo(() => {
    const params = new URLSearchParams({
      preset: activePreset,
      ox: outlier.x.toFixed(1),
      oy: outlier.y.toFixed(1),
      squares: showSquares ? "1" : "0",
      robust: showRobust ? "1" : "0",
      stage: stageMode ? "1" : "0",
    });
    return `/lab/correlation-leverage?${params.toString()}`;
  }, [activePreset, outlier.x, outlier.y, showSquares, showRobust, stageMode]);

  const olsP1 = toSvg(0, reg.intercept);
  const olsP2 = toSvg(10, reg.intercept + reg.slope * 10);
  const robP1 = toSvg(0, reg.robustIntercept);
  const robP2 = toSvg(10, reg.robustIntercept + reg.robustSlope * 10);
  const outSvg = toSvg(outlier.x, outlier.y);

  return (
    <div data-stage={stageMode ? "true" : "false"} className="space-y-5 max-w-full overflow-x-clip">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-ozzy-green mb-1">
            <span>DS-3 · INTERACTIVE VISUAL LAB</span>
            <span className="text-ozzy-dim/50" aria-hidden="true">|</span>
            <Link
              href={classroomPath("/drill/correlation-calibration", embed)}
              className="text-ozzy-cyan hover:underline inline-flex items-center gap-1 min-h-[44px] sm:min-h-0"
            >
              Switch to Correlation Calibration Sprint <ArrowRight className="w-3 h-3 shrink-0" />
            </Link>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white break-words">
            Correlation, Leverage Outliers &amp; OLS Residuals
          </h1>
        </div>
        <ShareEmbedBar
          statePath={statePath}
          stageMode={stageMode}
          onToggleStageMode={() => setStageMode((v) => !v)}
          onReset={() => {
            loadPreset("leverage");
            setShowSquares(false);
            setShowRobust(true);
          }}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className={`ozzy-panel min-w-0 rounded-2xl p-4 space-y-3 ${stageMode ? "lg:col-span-8" : "lg:col-span-7"}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <span className="text-ozzy-coral">● Drag Coral Leverage Point · Click plane to add points</span>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 text-ozzy-dim cursor-pointer">
                <input
                  type="checkbox"
                  checked={showSquares}
                  onChange={(e) => setShowSquares(e.target.checked)}
                  className="accent-ozzy-coral"
                />
                SSE Squares
              </label>
              <label className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 text-ozzy-dim cursor-pointer">
                <input
                  type="checkbox"
                  checked={showRobust}
                  onChange={(e) => setShowRobust(e.target.checked)}
                  className="accent-ozzy-green"
                />
                Robust Fit
              </label>
            </div>
          </div>

          <div className="w-full rounded-xl bg-black border border-ozzy-cyan/20 overflow-hidden touch-none select-none">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${W} ${H}`}
              className="w-full h-auto cursor-crosshair"
              onClick={handleSvgClick}
              onPointerMove={(e) => {
                if (!dragging) return;
                setOutlier(fromClient(e.clientX, e.clientY));
              }}
              onPointerUp={() => setDragging(false)}
              onPointerCancel={() => setDragging(false)}
              onPointerLeave={() => setDragging(false)}
            >
              {[0, 2, 4, 6, 8, 10].map((k) => {
                const vx = toSvg(k, 0).sx;
                const hy = toSvg(0, k).sy;
                return (
                  <g key={k}>
                    <line x1={vx} y1={PAD} x2={vx} y2={H - PAD} stroke={k === 0 ? OZZY_COLORS.muted : "rgba(0,217,255,0.08)"} />
                    <line x1={PAD} y1={hy} x2={W - PAD} y2={hy} stroke={k === 0 ? OZZY_COLORS.muted : "rgba(0,217,255,0.08)"} />
                  </g>
                );
              })}

              {/* Residual lines & optional SSE squares */}
              {allPts.map((p, idx) => {
                const yHat = reg.intercept + reg.slope * p.x;
                const pSvg = toSvg(p.x, p.y);
                const hSvg = toSvg(p.x, yHat);
                const side = Math.abs(pSvg.sy - hSvg.sy);
                const topY = Math.min(pSvg.sy, hSvg.sy);
                return (
                  <g key={idx}>
                    {showSquares && (
                      <rect
                        x={pSvg.sx}
                        y={topY}
                        width={side}
                        height={side}
                        fill="rgba(255,92,138,0.12)"
                        stroke="rgba(255,92,138,0.45)"
                        strokeWidth={1}
                      />
                    )}
                    <line
                      x1={pSvg.sx}
                      y1={pSvg.sy}
                      x2={hSvg.sx}
                      y2={hSvg.sy}
                      stroke="rgba(255,92,138,0.5)"
                      strokeDasharray="3 3"
                      strokeWidth={1.3}
                    />
                  </g>
                );
              })}

              {/* Robust Theil-Sen Fit (Green) */}
              {showRobust && (
                <line
                  x1={robP1.sx}
                  y1={robP1.sy}
                  x2={robP2.sx}
                  y2={robP2.sy}
                  stroke={OZZY_COLORS.green}
                  strokeDasharray="7 4"
                  strokeWidth={2.5}
                />
              )}

              {/* OLS Fit (Cyan glow) */}
              <line x1={olsP1.sx} y1={olsP1.sy} x2={olsP2.sx} y2={olsP2.sy} stroke={OZZY_COLORS.cyan} strokeOpacity={0.22} strokeWidth={10} />
              <line x1={olsP1.sx} y1={olsP1.sy} x2={olsP2.sx} y2={olsP2.sy} stroke={OZZY_COLORS.cyan} strokeWidth={3} />

              {/* Base points */}
              {basePts.map((p, idx) => {
                const s = toSvg(p.x, p.y);
                return <circle key={idx} cx={s.sx} cy={s.sy} r={4.5} fill={OZZY_COLORS.cyan} />;
              })}

              {/* Draggable Coral Leverage Outlier */}
              <g
                role="slider"
                tabIndex={0}
                aria-label="Leverage outlier position"
                aria-valuemin={COORD_MIN}
                aria-valuemax={COORD_MAX}
                aria-valuenow={outlier.x}
                aria-valuetext={`x = ${outlier.x.toFixed(1)}, y = ${outlier.y.toFixed(1)}`}
                className="cursor-grab active:cursor-grabbing focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffcd72]"
                onKeyDown={handleOutlierKeyDown}
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDragging(true);
                }}
              >
                <circle cx={outSvg.sx} cy={outSvg.sy} r={26} fill="transparent" />
                <circle cx={outSvg.sx} cy={outSvg.sy} r={14} fill="rgba(255,92,138,0.22)" />
                <circle
                  cx={outSvg.sx}
                  cy={outSvg.sy}
                  r={8.5}
                  fill={OZZY_COLORS.coral}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />
              </g>
            </svg>
          </div>
        </div>

        <div className={`space-y-4 min-w-0 ${stageMode ? "lg:col-span-4" : "lg:col-span-5"}`}>
          <div className="ozzy-panel rounded-2xl p-4 space-y-3">
            <h2 className="font-display text-xs uppercase tracking-wider text-ozzy-dim font-semibold">
              Regression &amp; Correlation Traps
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "leverage", label: "Single Leverage Hijack" },
                  { id: "parabola", label: "Parabola (r ≈ 0 Trap)" },
                  { id: "monotonic", label: "Monotonic (ρ = 1 vs r)" },
                  { id: "clean", label: "Clean Linear" },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={activePreset === p.id}
                  onClick={() => loadPreset(p.id)}
                  className={`rounded-lg border px-2.5 py-2 min-h-[44px] text-xs transition-colors motion-reduce:transition-none ${
                    activePreset === p.id
                      ? "border-ozzy-cyan bg-ozzy-cyan/15 text-white font-semibold"
                      : "border-white/15 bg-white/5 text-ozzy-dim hover:text-white hover:border-ozzy-cyan/50"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="text-[11px] text-ozzy-dim/75 flex items-center gap-1">
              <Plus className="w-3 h-3 text-ozzy-cyan shrink-0" />
              <span>Click anywhere on the plot to add points ({allPts.length} active).</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-white/10">
              <label className="space-y-1 text-xs font-mono block min-w-0">
                <span className="text-ozzy-coral">Outlier x</span>
                <input
                  type="number"
                  aria-label="Outlier x coordinate"
                  min={COORD_MIN}
                  max={COORD_MAX}
                  step={0.1}
                  inputMode="decimal"
                  value={outlier.x}
                  onChange={(e) => {
                    const raw = e.target.value.trim();
                    if (raw === "") return;
                    const val = Number(raw);
                    if (Number.isFinite(val)) {
                      setOutlier((prev) => ({ ...prev, x: clampCoord(val) }));
                    }
                  }}
                  className="w-full min-h-[44px] rounded-lg bg-black border border-ozzy-coral/35 px-2.5 py-2 text-white tabular-nums"
                />
              </label>
              <label className="space-y-1 text-xs font-mono block min-w-0">
                <span className="text-ozzy-coral">Outlier y</span>
                <input
                  type="number"
                  aria-label="Outlier y coordinate"
                  min={COORD_MIN}
                  max={COORD_MAX}
                  step={0.1}
                  inputMode="decimal"
                  value={outlier.y}
                  onChange={(e) => {
                    const raw = e.target.value.trim();
                    if (raw === "") return;
                    const val = Number(raw);
                    if (Number.isFinite(val)) {
                      setOutlier((prev) => ({ ...prev, y: clampCoord(val) }));
                    }
                  }}
                  className="w-full min-h-[44px] rounded-lg bg-black border border-ozzy-coral/35 px-2.5 py-2 text-white tabular-nums"
                />
              </label>
            </div>
          </div>

          <div className="ozzy-panel rounded-2xl p-4 space-y-3">
            <MathTex
              tex={`\\hat{y}_{\\text{OLS}} = ${reg.intercept.toFixed(2)} + (${reg.slope.toFixed(2)})x`}
              display
            />
            <div className="grid grid-cols-2 gap-2.5 text-xs font-mono">
              <div className="rounded-xl bg-black/70 border border-ozzy-cyan/30 p-2.5">
                <div className="text-ozzy-dim/75">Pearson r</div>
                <div className="text-ozzy-cyan text-xl font-bold tabular-nums">{reg.r.toFixed(3)}</div>
              </div>
              <div className="rounded-xl bg-black/70 border border-ozzy-green/30 p-2.5">
                <div className="text-ozzy-dim/75">Spearman ρ (Rank)</div>
                <div className="text-ozzy-green text-xl font-bold tabular-nums">{reg.spearman.toFixed(3)}</div>
              </div>
              <div className="rounded-xl bg-black/70 border border-white/10 p-2.5">
                <div className="text-ozzy-dim/75">R² (Var Explained)</div>
                <div className="text-white text-lg font-bold tabular-nums">{(reg.r2 * 100).toFixed(1)}%</div>
              </div>
              <div className="rounded-xl bg-black/70 border border-ozzy-coral/30 p-2.5">
                <div className="text-ozzy-dim/75">Sum Sq. Error (SSE)</div>
                <div className="text-ozzy-coral text-lg font-bold tabular-nums">{reg.sse.toFixed(1)}</div>
              </div>
            </div>
            <p className="text-xs text-ozzy-dim/85 leading-relaxed">
              Notice how dragging one high-leverage point on the far right pivots the{" "}
              <span className="text-ozzy-cyan font-semibold">OLS line</span> drastically, while the{" "}
              <span className="text-ozzy-green font-semibold">Robust Theil-Sen median slope</span>{" "}
              ({reg.robustSlope.toFixed(2)}) barely flinches.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CorrelationLeverageLabPage() {
  return (
    <Suspense fallback={<div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">Loading Correlation Lab...</div>}>
      <CorrelationLeverageLabInner />
    </Suspense>
  );
}
