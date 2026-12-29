"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Play, Pause, Sparkles } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { OZZY_COLORS } from "@/lib/theme";

interface Matrix2x2 {
  a: number;
  b: number;
  c: number;
  d: number;
}

const PRESETS: { id: string; label: string; m: Matrix2x2; note: string }[] = [
  { id: "identity", label: "Identity", m: { a: 1, b: 0, c: 0, d: 1 }, note: "No distortion" },
  { id: "shear", label: "Horizontal Shear", m: { a: 1, b: 1.5, c: 0, d: 1 }, note: "Area preserved (det = 1)" },
  {
    id: "rot45",
    label: "Rotation 45°",
    m: { a: 0.71, b: -0.71, c: 0.71, d: 0.71 },
    note: "Orthogonal (det ≈ 1)",
  },
  { id: "reflect", label: "Reflection", m: { a: 1, b: 0, c: 0, d: -1 }, note: "Flips orientation (det = -1)" },
  { id: "singular", label: "Rank-1 Collapse", m: { a: 2, b: 1, c: 1, d: 0.5 }, note: "Singular (det = 0)" },
  {
    id: "catmap",
    label: "Arnold's Cat Map",
    m: { a: 2, b: 1, c: 1, d: 1 },
    note: "Area-preserving chaos (det = 1)",
  },
];

function parseMatrixParam(raw: string | null): Matrix2x2 {
  if (!raw) return { a: 1.5, b: 1, c: 0.5, d: 1.5 };
  const parts = raw.split(",").map((s) => Number(s));
  if (parts.length === 4 && parts.every((v) => Number.isFinite(v))) {
    return {
      a: Math.max(-4, Math.min(4, parts[0])),
      b: Math.max(-4, Math.min(4, parts[1])),
      c: Math.max(-4, Math.min(4, parts[2])),
      d: Math.max(-4, Math.min(4, parts[3])),
    };
  }
  return { a: 1.5, b: 1, c: 0.5, d: 1.5 };
}

function fmt(n: number): string {
  const cleaned = Math.abs(n) < 1e-9 ? 0 : n;
  return Number.isInteger(cleaned) ? String(cleaned) : cleaned.toFixed(2);
}

function MatrixTransformationsLabInner() {
  const searchParams = useSearchParams();
  const initialMatrix = useMemo(() => parseMatrixParam(searchParams.get("m")), [searchParams]);

  const [matrix, setMatrix] = useState<Matrix2x2>(initialMatrix);
  const [probe, setProbe] = useState<{ x: number; y: number }>({ x: 1, y: 1 });
  const [showProbe, setShowProbe] = useState(true);
  const [stageMode, setStageMode] = useState(false);
  const [animT, setAnimT] = useState(1);
  const [isAnimating, setIsAnimating] = useState(false);
  const [dragging, setDragging] = useState<"i" | "j" | "x" | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    setMatrix(initialMatrix);
    setAnimT(1);
    setIsAnimating(false);
  }, [initialMatrix]);

  // Smooth I -> A interpolation animation
  const runAnimation = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setIsAnimating(true);
    setAnimT(0);
    const start = performance.now();
    const duration = 1100;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      // Smooth cubic ease-in-out
      const eased = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      setAnimT(eased);
      if (p < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        setIsAnimating(false);
      }
    };
    rafRef.current = requestAnimationFrame(step);
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Effective matrix at interpolation t
  const eff: Matrix2x2 = {
    a: 1 + (matrix.a - 1) * animT,
    b: matrix.b * animT,
    c: matrix.c * animT,
    d: 1 + (matrix.d - 1) * animT,
  };

  const det = matrix.a * matrix.d - matrix.b * matrix.c;
  const effDet = eff.a * eff.d - eff.b * eff.c;
  const isSingular = Math.abs(det) < 0.015;
  const isFlipped = det < -0.015;

  // SVG coordinate space: viewBox 0..560, math domain [-5, 5]
  const SIZE = 560;
  const RANGE = 5;
  const toSvg = (x: number, y: number) => ({
    sx: ((x + RANGE) / (2 * RANGE)) * SIZE,
    sy: ((RANGE - y) / (2 * RANGE)) * SIZE,
  });
  const toMath = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const nx = (clientX - rect.left) / rect.width;
    const ny = (clientY - rect.top) / rect.height;
    const rawX = nx * 2 * RANGE - RANGE;
    const rawY = RANGE - ny * 2 * RANGE;
    // Snap cleanly to 0.25 increments
    const snap = (v: number) => Math.max(-4, Math.min(4, Math.round(v * 4) / 4));
    return { x: snap(rawX), y: snap(rawY) };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    const pt = toMath(e.clientX, e.clientY);
    if (dragging === "i") {
      setAnimT(1);
      setMatrix((prev) => ({ ...prev, a: pt.x, c: pt.y }));
    } else if (dragging === "j") {
      setAnimT(1);
      setMatrix((prev) => ({ ...prev, b: pt.x, d: pt.y }));
    } else if (dragging === "x") {
      setProbe(pt);
    }
  };

  const handlePointerUp = () => setDragging(null);

  // Build transformed grid lines
  const gridRange = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5];
  const transformPt = (x: number, y: number) => ({
    x: eff.a * x + eff.b * y,
    y: eff.c * x + eff.d * y,
  });

  const oSvg = toSvg(0, 0);
  const iTip = toSvg(eff.a, eff.c);
  const jTip = toSvg(eff.b, eff.d);
  const ijTip = toSvg(eff.a + eff.b, eff.c + eff.d);

  const probeSvg = toSvg(probe.x, probe.y);
  const axPt = transformPt(probe.x, probe.y);
  const axSvg = toSvg(axPt.x, axPt.y);

  const statePath = `/lab/matrix-transformations?m=${fmt(matrix.a)},${fmt(matrix.b)},${fmt(
    matrix.c
  )},${fmt(matrix.d)}`;

  const paraFill = Math.abs(effDet) < 0.015
    ? "rgba(255, 92, 138, 0.35)"
    : effDet < 0
    ? "rgba(255, 92, 138, 0.22)"
    : "rgba(0, 217, 255, 0.2)";
  const paraStroke = Math.abs(effDet) < 0.015 || effDet < 0 ? OZZY_COLORS.coral : OZZY_COLORS.cyan;

  const matrixTex = `A = \\begin{bmatrix} ${fmt(matrix.a)} & ${fmt(matrix.b)} \\\\ ${fmt(
    matrix.c
  )} & ${fmt(matrix.d)} \\end{bmatrix}`;
  const detTex = `\\det(A) = (${fmt(matrix.a)})(${fmt(matrix.d)}) - (${fmt(matrix.b)})(${fmt(
    matrix.c
  )}) = ${fmt(det)}`;

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-ozzy-cyan mb-1">
            <span>LA-1 · INTERACTIVE VISUAL LAB</span>
            <span className="text-ozzy-dim/50">|</span>
            <Link
              href="/drill/transformation-detective"
              className="text-ozzy-green hover:underline inline-flex items-center gap-1"
            >
              Switch to Parameterized Drill <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            2D Linear Transformations &amp; Determinants
          </h1>
        </div>
        <ShareEmbedBar
          statePath={statePath}
          stageMode={stageMode}
          onToggleStageMode={() => setStageMode((v) => !v)}
          onReset={() => {
            setMatrix({ a: 1, b: 0, c: 0, d: 1 });
            setProbe({ x: 1, y: 1 });
            setAnimT(1);
          }}
        />
      </div>

      {/* Main Split Workspace */}
      <div
        className={`grid gap-5 ${
          stageMode ? "grid-cols-1 xl:grid-cols-12" : "grid-cols-1 lg:grid-cols-12"
        }`}
      >
        {/* Interactive Plane */}
        <div
          className={`ozzy-panel rounded-2xl p-3 sm:p-4 flex flex-col gap-3 ${
            stageMode ? "xl:col-span-8" : "lg:col-span-7"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-ozzy-cyan font-mono">
                <span className="h-2.5 w-2.5 rounded-full bg-ozzy-cyan shadow-glow-cyan" />
                Drag î&apos; = [{fmt(matrix.a)}, {fmt(matrix.c)}]ᵀ
              </span>
              <span className="inline-flex items-center gap-1.5 text-ozzy-green font-mono">
                <span className="h-2.5 w-2.5 rounded-full bg-ozzy-green shadow-glow-green" />
                Drag ĵ&apos; = [{fmt(matrix.b)}, {fmt(matrix.d)}]ᵀ
              </span>
            </div>
            <button
              type="button"
              onClick={runAnimation}
              disabled={isAnimating}
              className="inline-flex items-center gap-1.5 rounded-lg bg-ozzy-cyan/15 border border-ozzy-cyan/40 px-3 py-1 text-xs font-semibold text-ozzy-cyan hover:bg-ozzy-cyan hover:text-black transition-colors disabled:opacity-50"
            >
              {isAnimating ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              Animate I → A
            </button>
          </div>

          <div className="relative w-full aspect-square max-h-[620px] mx-auto rounded-xl bg-black border border-ozzy-cyan/20 overflow-hidden touch-none select-none">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${SIZE} ${SIZE}`}
              className="w-full h-full cursor-crosshair"
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
            >
              <defs>
                <filter id="glow-cyan" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <filter id="glow-green" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <filter id="glow-coral" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Original faint coordinate grid */}
              {gridRange.map((k) => {
                const v1 = toSvg(k, -RANGE);
                const v2 = toSvg(k, RANGE);
                const h1 = toSvg(-RANGE, k);
                const h2 = toSvg(RANGE, k);
                const isAxis = k === 0;
                return (
                  <g key={`orig-${k}`}>
                    <line
                      x1={v1.sx}
                      y1={v1.sy}
                      x2={v2.sx}
                      y2={v2.sy}
                      stroke={isAxis ? OZZY_COLORS.muted : "rgba(255,255,255,0.06)"}
                      strokeWidth={isAxis ? 1.6 : 1}
                    />
                    <line
                      x1={h1.sx}
                      y1={h1.sy}
                      x2={h2.sx}
                      y2={h2.sy}
                      stroke={isAxis ? OZZY_COLORS.muted : "rgba(255,255,255,0.06)"}
                      strokeWidth={isAxis ? 1.6 : 1}
                    />
                  </g>
                );
              })}

              {/* Transformed Cyan coordinate grid */}
              {gridRange.map((k) => {
                const pA = transformPt(k, -6);
                const pB = transformPt(k, 6);
                const qA = transformPt(-6, k);
                const qB = transformPt(6, k);
                const sA = toSvg(pA.x, pA.y);
                const sB = toSvg(pB.x, pB.y);
                const tA = toSvg(qA.x, qA.y);
                const tB = toSvg(qB.x, qB.y);
                const opacity = k === 0 ? 0.36 : 0.16;
                return (
                  <g key={`trans-${k}`}>
                    <line
                      x1={sA.sx}
                      y1={sA.sy}
                      x2={sB.sx}
                      y2={sB.sy}
                      stroke={OZZY_COLORS.cyan}
                      strokeOpacity={opacity}
                      strokeWidth={k === 0 ? 1.6 : 1}
                    />
                    <line
                      x1={tA.sx}
                      y1={tA.sy}
                      x2={tB.sx}
                      y2={tB.sy}
                      stroke={OZZY_COLORS.cyan}
                      strokeOpacity={opacity}
                      strokeWidth={k === 0 ? 1.6 : 1}
                    />
                  </g>
                );
              })}

              {/* Unit square ghost */}
              <polygon
                points={`${oSvg.sx},${oSvg.sy} ${toSvg(1, 0).sx},${toSvg(1, 0).sy} ${
                  toSvg(1, 1).sx
                },${toSvg(1, 1).sy} ${toSvg(0, 1).sx},${toSvg(0, 1).sy}`}
                fill="rgba(255,255,255,0.04)"
                stroke="rgba(255,255,255,0.22)"
                strokeDasharray="4 4"
                strokeWidth={1.2}
              />

              {/* Transformed unit parallelogram */}
              <polygon
                points={`${oSvg.sx},${oSvg.sy} ${iTip.sx},${iTip.sy} ${ijTip.sx},${ijTip.sy} ${jTip.sx},${jTip.sy}`}
                fill={paraFill}
                stroke={paraStroke}
                strokeWidth={2}
              />

              {/* Probe vector x -> Ax */}
              {showProbe && (
                <g>
                  <line
                    x1={oSvg.sx}
                    y1={oSvg.sy}
                    x2={probeSvg.sx}
                    y2={probeSvg.sy}
                    stroke="rgba(255,255,255,0.45)"
                    strokeDasharray="4 3"
                    strokeWidth={1.8}
                  />
                  <line
                    x1={oSvg.sx}
                    y1={oSvg.sy}
                    x2={axSvg.sx}
                    y2={axSvg.sy}
                    stroke={OZZY_COLORS.coral}
                    strokeOpacity={0.22}
                    strokeWidth={10}
                    strokeLinecap="round"
                  />
                  <line
                    x1={oSvg.sx}
                    y1={oSvg.sy}
                    x2={axSvg.sx}
                    y2={axSvg.sy}
                    stroke={OZZY_COLORS.coral}
                    strokeWidth={2.6}
                    strokeLinecap="round"
                  />
                  <circle
                    cx={axSvg.sx}
                    cy={axSvg.sy}
                    r={5.5}
                    fill={OZZY_COLORS.coral}
                    filter="url(#glow-coral)"
                  />
                  <text
                    x={axSvg.sx + 9}
                    y={axSvg.sy - 8}
                    fill={OZZY_COLORS.coral}
                    fontSize="13"
                    fontWeight="700"
                    fontFamily="var(--font-jetbrains-mono)"
                  >
                    Ax
                  </text>
                  {/* Draggable x handle */}
                  <circle
                    cx={probeSvg.sx}
                    cy={probeSvg.sy}
                    r={9}
                    fill="rgba(255,255,255,0.16)"
                    stroke="#FFFFFF"
                    strokeWidth={2}
                    className="cursor-grab active:cursor-grabbing"
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setDragging("x");
                    }}
                  />
                  <text
                    x={probeSvg.sx + 10}
                    y={probeSvg.sy + 14}
                    fill="#FFFFFF"
                    fontSize="12"
                    fontFamily="var(--font-jetbrains-mono)"
                  >
                    x
                  </text>
                </g>
              )}

              {/* Basis vector i' (CYAN double-stroke glow) */}
              <line
                x1={oSvg.sx}
                y1={oSvg.sy}
                x2={iTip.sx}
                y2={iTip.sy}
                stroke={OZZY_COLORS.cyan}
                strokeOpacity={0.22}
                strokeWidth={11}
                strokeLinecap="round"
              />
              <line
                x1={oSvg.sx}
                y1={oSvg.sy}
                x2={iTip.sx}
                y2={iTip.sy}
                stroke={OZZY_COLORS.cyan}
                strokeWidth={3.2}
                strokeLinecap="round"
              />
              <circle
                cx={iTip.sx}
                cy={iTip.sy}
                r={11}
                fill="rgba(0, 217, 255, 0.25)"
                stroke={OZZY_COLORS.cyan}
                strokeWidth={2.5}
                filter="url(#glow-cyan)"
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDragging("i");
                }}
              />
              <text
                x={iTip.sx + 14}
                y={iTip.sy - 10}
                fill={OZZY_COLORS.cyan}
                fontSize="14"
                fontWeight="700"
                fontFamily="var(--font-jetbrains-mono)"
              >
                î&apos;
              </text>

              {/* Basis vector j' (NEON_GREEN double-stroke glow) */}
              <line
                x1={oSvg.sx}
                y1={oSvg.sy}
                x2={jTip.sx}
                y2={jTip.sy}
                stroke={OZZY_COLORS.green}
                strokeOpacity={0.22}
                strokeWidth={11}
                strokeLinecap="round"
              />
              <line
                x1={oSvg.sx}
                y1={oSvg.sy}
                x2={jTip.sx}
                y2={jTip.sy}
                stroke={OZZY_COLORS.green}
                strokeWidth={3.2}
                strokeLinecap="round"
              />
              <circle
                cx={jTip.sx}
                cy={jTip.sy}
                r={11}
                fill="rgba(0, 255, 136, 0.25)"
                stroke={OZZY_COLORS.green}
                strokeWidth={2.5}
                filter="url(#glow-green)"
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDragging("j");
                }}
              />
              <text
                x={jTip.sx + 14}
                y={jTip.sy - 10}
                fill={OZZY_COLORS.green}
                fontSize="14"
                fontWeight="700"
                fontFamily="var(--font-jetbrains-mono)"
              >
                ĵ&apos;
              </text>

              {/* Origin */}
              <circle cx={oSvg.sx} cy={oSvg.sy} r={4} fill="#FFFFFF" />
            </svg>
          </div>
        </div>

        {/* Right Controls & Live Math Panel */}
        <div
          className={`space-y-4 ${stageMode ? "xl:col-span-4" : "lg:col-span-5"}`}
        >
          {/* Presets */}
          <div className="ozzy-panel rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xs uppercase tracking-wider text-ozzy-dim font-semibold">
                Classroom Presets
              </h2>
              <label className="inline-flex items-center gap-1.5 text-xs text-ozzy-dim cursor-pointer">
                <input
                  type="checkbox"
                  checked={showProbe}
                  onChange={(e) => setShowProbe(e.target.checked)}
                  className="accent-ozzy-coral"
                />
                Show x → Ax
              </label>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setMatrix(p.m);
                    setAnimT(1);
                  }}
                  className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-ozzy-dim hover:text-white hover:border-ozzy-cyan/50 hover:bg-ozzy-cyan/10 transition-colors"
                  title={p.note}
                >
                  {p.id === "catmap" && (
                    <Sparkles className="w-3 h-3 inline mr-1 text-ozzy-cyan" />
                  )}
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* 2x2 Matrix Sliders */}
          <div className="ozzy-panel rounded-2xl p-4 space-y-3">
            <h2 className="font-display text-xs uppercase tracking-wider text-ozzy-dim font-semibold">
              Matrix Entries A = [î&apos; &nbsp; ĵ&apos;]
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  { key: "a", label: "a (î' x)", color: "text-ozzy-cyan", slider: "" },
                  { key: "b", label: "b (ĵ' x)", color: "text-ozzy-green", slider: "ozzy-slider-green" },
                  { key: "c", label: "c (î' y)", color: "text-ozzy-cyan", slider: "" },
                  { key: "d", label: "d (ĵ' y)", color: "text-ozzy-green", slider: "ozzy-slider-green" },
                ] as const
              ).map((entry) => (
                <div
                  key={entry.key}
                  className="rounded-xl bg-black/70 border border-white/10 p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className={entry.color}>{entry.label}</span>
                    <span className="text-white font-semibold tabular-nums">
                      {fmt(matrix[entry.key])}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-4}
                    max={4}
                    step={0.25}
                    value={matrix[entry.key]}
                    onChange={(e) => {
                      setAnimT(1);
                      setMatrix((prev) => ({
                        ...prev,
                        [entry.key]: Number(e.target.value),
                      }));
                    }}
                    className={`ozzy-slider ${entry.slider}`}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Live KaTeX Readout & Geometric Verdict */}
          <div
            className={`rounded-2xl p-4 space-y-3 ${
              isSingular || isFlipped ? "ozzy-panel-coral" : "ozzy-panel-green"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-display text-xs uppercase tracking-wider text-ozzy-dim font-semibold">
                Live Determinant &amp; Area Verdict
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-mono font-semibold ${
                  isSingular
                    ? "bg-ozzy-coral/20 text-ozzy-coral border border-ozzy-coral/40"
                    : isFlipped
                    ? "bg-ozzy-coral/20 text-ozzy-coral border border-ozzy-coral/40"
                    : "bg-ozzy-green/20 text-ozzy-green border border-ozzy-green/40"
                }`}
              >
                {isSingular
                  ? "× Singular (Rank Collapse)"
                  : isFlipped
                  ? "↺ Orientation Flipped"
                  : "✓ Orientation Preserved"}
              </span>
            </div>

            <div className={stageMode ? "text-lg" : "text-sm sm:text-base"}>
              <MathTex tex={matrixTex} display />
              <MathTex tex={detTex} display />
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
              <div className="rounded-xl bg-black/60 border border-white/10 p-2.5">
                <div className="text-ozzy-dim/75">Area Scale Factor |det(A)|</div>
                <div className="font-mono text-lg font-bold text-white tabular-nums mt-0.5">
                  {fmt(Math.abs(det))}×
                </div>
              </div>
              <div className="rounded-xl bg-black/60 border border-white/10 p-2.5">
                <div className="text-ozzy-dim/75">Invertibility</div>
                <div
                  className={`font-mono text-sm font-bold mt-1 ${
                    isSingular ? "text-ozzy-coral" : "text-ozzy-green"
                  }`}
                >
                  {isSingular ? "Non-Invertible" : "Invertible (A⁻¹ exists)"}
                </div>
              </div>
            </div>

            {showProbe && (
              <div className="rounded-xl bg-black/60 border border-white/10 p-2.5 text-xs font-mono text-ozzy-dim tabular-nums">
                Probe:{" "}
                <span className="text-white">
                  x = [{fmt(probe.x)}, {fmt(probe.y)}]ᵀ
                </span>{" "}
                →{" "}
                <span className="text-ozzy-coral">
                  Ax = [{fmt(matrix.a * probe.x + matrix.b * probe.y)},{" "}
                  {fmt(matrix.c * probe.x + matrix.d * probe.y)}]ᵀ
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function MatrixTransformationsLabPage() {
  return (
    <Suspense
      fallback={
        <div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">
          Loading Linear Transformations Lab...
        </div>
      }
    >
      <MatrixTransformationsLabInner />
    </Suspense>
  );
}
