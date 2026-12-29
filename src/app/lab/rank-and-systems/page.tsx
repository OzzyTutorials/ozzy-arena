"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useRef, useState } from "react";
import { ArrowRight, Grid3X3, Layers } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { OZZY_COLORS } from "@/lib/theme";

interface System2x2 {
  a11: number;
  a12: number;
  a21: number;
  a22: number;
  b1: number;
  b2: number;
}

const PRESETS_2X2: { id: string; label: string; sys: System2x2 }[] = [
  {
    id: "unique",
    label: "Unique Solution (Full Rank)",
    sys: { a11: 2, a12: -1, a21: 1, a22: 2, b1: 1, b2: 3 },
  },
  {
    id: "inconsistent",
    label: "Inconsistent (0 Solutions)",
    sys: { a11: 2, a12: 1, a21: 2, a22: 1, b1: 3, b2: -1 },
  },
  {
    id: "scanner",
    label: "Redundant Scanner Rays (∞ Solutions)",
    sys: { a11: 2, a12: 1, a21: 2, a22: 1, b1: 2, b2: 2 },
  },
];

function fmt(n: number): string {
  const c = Math.abs(n) < 1e-7 ? 0 : n;
  return Number.isInteger(c) ? String(c) : c.toFixed(2);
}

function parseSystem2x2(aRaw: string | null, bRaw: string | null): System2x2 {
  const def = PRESETS_2X2[0].sys;
  const aParts = aRaw ? aRaw.split(",").map(Number) : [];
  const bParts = bRaw ? bRaw.split(",").map(Number) : [];
  if (
    aParts.length === 4 &&
    aParts.every(Number.isFinite) &&
    bParts.length === 2 &&
    bParts.every(Number.isFinite)
  ) {
    return {
      a11: aParts[0],
      a12: aParts[1],
      a21: aParts[2],
      a22: aParts[3],
      b1: bParts[0],
      b2: bParts[1],
    };
  }
  return def;
}

// Exact floating-point RREF for 3x4 augmented matrix [A | b]
function computeRref3x4(augInput: number[][]) {
  const M = augInput.map((row) => [...row]);
  const rows = 3;
  const cols = 4;
  const pivotCols: number[] = [];
  let r = 0;

  for (let c = 0; c < 3 && r < rows; c++) {
    let pivotRow = r;
    for (let i = r + 1; i < rows; i++) {
      if (Math.abs(M[i][c]) > Math.abs(M[pivotRow][c])) pivotRow = i;
    }
    if (Math.abs(M[pivotRow][c]) < 1e-9) continue;
    [M[r], M[pivotRow]] = [M[pivotRow], M[r]];
    const pv = M[r][c];
    for (let j = c; j < cols; j++) M[r][j] /= pv;
    for (let i = 0; i < rows; i++) {
      if (i !== r && Math.abs(M[i][c]) > 1e-9) {
        const f = M[i][c];
        for (let j = c; j < cols; j++) M[i][j] -= f * M[r][j];
      }
    }
    pivotCols.push(c);
    r++;
  }

  let inconsistent = false;
  for (let i = 0; i < rows; i++) {
    const allZeroA = Math.abs(M[i][0]) < 1e-7 && Math.abs(M[i][1]) < 1e-7 && Math.abs(M[i][2]) < 1e-7;
    if (allZeroA && Math.abs(M[i][3]) > 1e-6) inconsistent = true;
  }

  const rank = pivotCols.length;
  const nullity = 3 - rank;
  const solutionType: "0" | "1" | "∞" = inconsistent ? "0" : rank === 3 ? "1" : "∞";
  return { rref: M, pivotCols, rank, nullity, solutionType };
}

function RankAndSystemsLabInner() {
  const searchParams = useSearchParams();
  const initialSys = useMemo(
    () => parseSystem2x2(searchParams.get("a"), searchParams.get("b")),
    [searchParams]
  );

  const [mode, setMode] = useState<"2d" | "3d">("2d");
  const [sys, setSys] = useState<System2x2>(initialSys);
  const [stageMode, setStageMode] = useState(false);
  const [dragging, setDragging] = useState<"a1" | "a2" | "b" | null>(null);
  const [mat3, setMat3] = useState<number[][]>([
    [1, 2, -1, 3],
    [2, 4, -2, 6],
    [0, 1, 1, 2],
  ]);

  const colSvgRef = useRef<SVGSVGElement | null>(null);

  // Analyze 2x2 system
  const det = sys.a11 * sys.a22 - sys.a12 * sys.a21;
  const isZeroMat =
    Math.abs(sys.a11) < 1e-6 &&
    Math.abs(sys.a12) < 1e-6 &&
    Math.abs(sys.a21) < 1e-6 &&
    Math.abs(sys.a22) < 1e-6;
  const rank = Math.abs(det) > 0.02 ? 2 : isZeroMat ? 0 : 1;
  const nullity = 2 - rank;

  // Check reachability of b
  let solType: "0" | "1" | "∞" = "1";
  let xSol: { x1: number; x2: number } | null = null;
  if (rank === 2) {
    solType = "1";
    xSol = {
      x1: (sys.b1 * sys.a22 - sys.a12 * sys.b2) / det,
      x2: (sys.a11 * sys.b2 - sys.b1 * sys.a21) / det,
    };
  } else if (rank === 0) {
    solType = Math.hypot(sys.b1, sys.b2) < 0.05 ? "∞" : "0";
  } else {
    // Check if b is parallel to non-zero column
    const refX = Math.hypot(sys.a11, sys.a21) > 0.02 ? sys.a11 : sys.a12;
    const refY = Math.hypot(sys.a11, sys.a21) > 0.02 ? sys.a21 : sys.a22;
    const cross = refX * sys.b2 - refY * sys.b1;
    solType = Math.abs(cross) < 0.15 ? "∞" : "0";
  }

  // Coordinate helpers for 2D SVGs
  const SIZE = 420;
  const R = 5;
  const toSvg = (x: number, y: number) => ({
    sx: ((x + R) / (2 * R)) * SIZE,
    sy: ((R - y) / (2 * R)) * SIZE,
  });

  const handleColPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging || !colSvgRef.current) return;
    const rect = colSvgRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const snap = (v: number) => Math.max(-4, Math.min(4, Math.round(v * 2) / 2));
    const mx = snap(nx * 2 * R - R);
    const my = snap(R - ny * 2 * R);
    if (dragging === "a1") setSys((p) => ({ ...p, a11: mx, a21: my }));
    if (dragging === "a2") setSys((p) => ({ ...p, a12: mx, a22: my }));
    if (dragging === "b") setSys((p) => ({ ...p, b1: mx, b2: my }));
  };

  // Compute row line endpoints for ax + by = c inside [-R, R]^2
  const getLineSegment = (a: number, b: number, c: number) => {
    if (Math.abs(b) > 1e-6) {
      return {
        p1: toSvg(-R, (c - a * -R) / b),
        p2: toSvg(R, (c - a * R) / b),
      };
    }
    if (Math.abs(a) > 1e-6) {
      const xv = c / a;
      return { p1: toSvg(xv, -R), p2: toSvg(xv, R) };
    }
    return null;
  };

  const row1Seg = getLineSegment(sys.a11, sys.a12, sys.b1);
  const row2Seg = getLineSegment(sys.a21, sys.a22, sys.b2);
  const oSvg = toSvg(0, 0);
  const a1Svg = toSvg(sys.a11, sys.a21);
  const a2Svg = toSvg(sys.a12, sys.a22);
  const bSvg = toSvg(sys.b1, sys.b2);

  // Span line when rank === 1
  const spanSeg = (() => {
    if (rank !== 1) return null;
    const vx = Math.hypot(sys.a11, sys.a21) > 0.02 ? sys.a11 : sys.a12;
    const vy = Math.hypot(sys.a11, sys.a21) > 0.02 ? sys.a21 : sys.a22;
    const len = Math.hypot(vx, vy) || 1;
    const ux = (vx / len) * 7;
    const uy = (vy / len) * 7;
    return { p1: toSvg(-ux, -uy), p2: toSvg(ux, uy) };
  })();

  const rref3 = useMemo(() => computeRref3x4(mat3), [mat3]);

  const statePath = `/lab/rank-and-systems?a=${fmt(sys.a11)},${fmt(sys.a12)},${fmt(sys.a21)},${fmt(
    sys.a22
  )}&b=${fmt(sys.b1)},${fmt(sys.b2)}`;

  const sysTex = `\\begin{bmatrix} ${fmt(sys.a11)} & ${fmt(sys.a12)} \\\\ ${fmt(sys.a21)} & ${fmt(
    sys.a22
  )} \\end{bmatrix} \\begin{bmatrix} x_1 \\\\ x_2 \\end{bmatrix} = \\begin{bmatrix} ${fmt(
    sys.b1
  )} \\\\ ${fmt(sys.b2)} \\end{bmatrix}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-ozzy-cyan mb-1">
            <span>LA-2 · INTERACTIVE VISUAL LAB</span>
            <span className="text-ozzy-dim/50">|</span>
            <Link
              href="/drill/rank-nullity-arena"
              className="text-ozzy-green hover:underline inline-flex items-center gap-1"
            >
              Switch to Rank-Nullity Drill <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Linear Systems, Column Space &amp; Rank Collapse
          </h1>
        </div>
        <ShareEmbedBar
          statePath={statePath}
          stageMode={stageMode}
          onToggleStageMode={() => setStageMode((v) => !v)}
          onReset={() => setSys(PRESETS_2X2[0].sys)}
        />
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white/5 border border-white/10 p-1">
          <button
            type="button"
            onClick={() => setMode("2d")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === "2d" ? "bg-ozzy-cyan text-black" : "text-ozzy-dim hover:text-white"
            }`}
          >
            <Layers className="w-3.5 h-3.5" /> 2×2 Row &amp; Column Geometry
          </button>
          <button
            type="button"
            onClick={() => setMode("3d")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === "3d" ? "bg-ozzy-cyan text-black" : "text-ozzy-dim hover:text-white"
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5" /> 3×3 RREF &amp; Pivot Inspector
          </button>
        </div>

        {mode === "2d" && (
          <div className="flex flex-wrap gap-1.5">
            {PRESETS_2X2.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSys(p.sys)}
                className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-ozzy-dim hover:text-white hover:border-ozzy-cyan/50 transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {mode === "2d" ? (
        <div className="space-y-5">
          {/* Synchronized Dual Canvases */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Column Picture */}
            <div className="ozzy-panel rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-display font-semibold text-white">
                  Column Picture: x₁a₁ + x₂a₂ = b
                </span>
                <span className="font-mono text-ozzy-cyan">Drag a₁, a₂, b</span>
              </div>
              <div className="w-full aspect-square max-h-[420px] mx-auto rounded-xl bg-black border border-ozzy-cyan/20 overflow-hidden touch-none select-none">
                <svg
                  ref={colSvgRef}
                  viewBox={`0 0 ${SIZE} ${SIZE}`}
                  className="w-full h-full cursor-crosshair"
                  onPointerMove={handleColPointerMove}
                  onPointerUp={() => setDragging(null)}
                  onPointerLeave={() => setDragging(null)}
                >
                  {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((k) => {
                    const v1 = toSvg(k, -R);
                    const v2 = toSvg(k, R);
                    const h1 = toSvg(-R, k);
                    const h2 = toSvg(R, k);
                    return (
                      <g key={k}>
                        <line
                          x1={v1.sx}
                          y1={v1.sy}
                          x2={v2.sx}
                          y2={v2.sy}
                          stroke={k === 0 ? OZZY_COLORS.muted : "rgba(0,217,255,0.08)"}
                          strokeWidth={k === 0 ? 1.5 : 1}
                        />
                        <line
                          x1={h1.sx}
                          y1={h1.sy}
                          x2={h2.sx}
                          y2={h2.sy}
                          stroke={k === 0 ? OZZY_COLORS.muted : "rgba(0,217,255,0.08)"}
                          strokeWidth={k === 0 ? 1.5 : 1}
                        />
                      </g>
                    );
                  })}

                  {/* Collapsed 1D Column Space Line */}
                  {spanSeg && (
                    <>
                      <line
                        x1={spanSeg.p1.sx}
                        y1={spanSeg.p1.sy}
                        x2={spanSeg.p2.sx}
                        y2={spanSeg.p2.sy}
                        stroke={OZZY_COLORS.coral}
                        strokeOpacity={0.22}
                        strokeWidth={12}
                      />
                      <line
                        x1={spanSeg.p1.sx}
                        y1={spanSeg.p1.sy}
                        x2={spanSeg.p2.sx}
                        y2={spanSeg.p2.sy}
                        stroke={OZZY_COLORS.coral}
                        strokeDasharray="6 4"
                        strokeWidth={2}
                      />
                    </>
                  )}

                  {/* Linear combination path x1*a1 -> b when unique */}
                  {xSol && (
                    <g>
                      <line
                        x1={oSvg.sx}
                        y1={oSvg.sy}
                        x2={toSvg(xSol.x1 * sys.a11, xSol.x1 * sys.a21).sx}
                        y2={toSvg(xSol.x1 * sys.a11, xSol.x1 * sys.a21).sy}
                        stroke="rgba(0,255,136,0.45)"
                        strokeDasharray="4 3"
                        strokeWidth={2}
                      />
                      <line
                        x1={toSvg(xSol.x1 * sys.a11, xSol.x1 * sys.a21).sx}
                        y1={toSvg(xSol.x1 * sys.a11, xSol.x1 * sys.a21).sy}
                        x2={bSvg.sx}
                        y2={bSvg.sy}
                        stroke="rgba(0,255,136,0.45)"
                        strokeDasharray="4 3"
                        strokeWidth={2}
                      />
                    </g>
                  )}

                  {/* Column a1 */}
                  <line
                    x1={oSvg.sx}
                    y1={oSvg.sy}
                    x2={a1Svg.sx}
                    y2={a1Svg.sy}
                    stroke={OZZY_COLORS.cyan}
                    strokeWidth={3}
                  />
                  <circle
                    cx={a1Svg.sx}
                    cy={a1Svg.sy}
                    r={10}
                    fill="rgba(0,217,255,0.25)"
                    stroke={OZZY_COLORS.cyan}
                    strokeWidth={2.2}
                    className="cursor-grab"
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setDragging("a1");
                    }}
                  />
                  <text
                    x={a1Svg.sx + 12}
                    y={a1Svg.sy - 8}
                    fill={OZZY_COLORS.cyan}
                    fontSize="13"
                    fontWeight="700"
                    fontFamily="var(--font-jetbrains-mono)"
                  >
                    a₁
                  </text>

                  {/* Column a2 */}
                  <line
                    x1={oSvg.sx}
                    y1={oSvg.sy}
                    x2={a2Svg.sx}
                    y2={a2Svg.sy}
                    stroke="#60A5FA"
                    strokeWidth={3}
                  />
                  <circle
                    cx={a2Svg.sx}
                    cy={a2Svg.sy}
                    r={10}
                    fill="rgba(96,165,250,0.25)"
                    stroke="#60A5FA"
                    strokeWidth={2.2}
                    className="cursor-grab"
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setDragging("a2");
                    }}
                  />
                  <text
                    x={a2Svg.sx + 12}
                    y={a2Svg.sy - 8}
                    fill="#60A5FA"
                    fontSize="13"
                    fontWeight="700"
                    fontFamily="var(--font-jetbrains-mono)"
                  >
                    a₂
                  </text>

                  {/* Target vector b */}
                  <line
                    x1={oSvg.sx}
                    y1={oSvg.sy}
                    x2={bSvg.sx}
                    y2={bSvg.sy}
                    stroke={solType === "0" ? OZZY_COLORS.coral : OZZY_COLORS.green}
                    strokeWidth={3.2}
                  />
                  <circle
                    cx={bSvg.sx}
                    cy={bSvg.sy}
                    r={10}
                    fill={
                      solType === "0"
                        ? "rgba(255,92,138,0.28)"
                        : "rgba(0,255,136,0.28)"
                    }
                    stroke={solType === "0" ? OZZY_COLORS.coral : OZZY_COLORS.green}
                    strokeWidth={2.4}
                    className="cursor-grab"
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setDragging("b");
                    }}
                  />
                  <text
                    x={bSvg.sx + 12}
                    y={bSvg.sy + 14}
                    fill={solType === "0" ? OZZY_COLORS.coral : OZZY_COLORS.green}
                    fontSize="13"
                    fontWeight="700"
                    fontFamily="var(--font-jetbrains-mono)"
                  >
                    b
                  </text>
                </svg>
              </div>
            </div>

            {/* Row Picture */}
            <div className="ozzy-panel rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-display font-semibold text-white">
                  Row Picture: Intersecting Lines in (x₁, x₂)
                </span>
                <span
                  className={`font-mono font-semibold ${
                    solType === "0" ? "text-ozzy-coral" : "text-ozzy-green"
                  }`}
                >
                  Solutions: {solType}
                </span>
              </div>
              <div className="w-full aspect-square max-h-[420px] mx-auto rounded-xl bg-black border border-ozzy-cyan/20 overflow-hidden">
                <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="w-full h-full">
                  {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((k) => {
                    const v1 = toSvg(k, -R);
                    const v2 = toSvg(k, R);
                    const h1 = toSvg(-R, k);
                    const h2 = toSvg(R, k);
                    return (
                      <g key={k}>
                        <line
                          x1={v1.sx}
                          y1={v1.sy}
                          x2={v2.sx}
                          y2={v2.sy}
                          stroke={k === 0 ? OZZY_COLORS.muted : "rgba(0,217,255,0.08)"}
                          strokeWidth={k === 0 ? 1.5 : 1}
                        />
                        <line
                          x1={h1.sx}
                          y1={h1.sy}
                          x2={h2.sx}
                          y2={h2.sy}
                          stroke={k === 0 ? OZZY_COLORS.muted : "rgba(0,217,255,0.08)"}
                          strokeWidth={k === 0 ? 1.5 : 1}
                        />
                      </g>
                    );
                  })}

                  {row1Seg && (
                    <line
                      x1={row1Seg.p1.sx}
                      y1={row1Seg.p1.sy}
                      x2={row1Seg.p2.sx}
                      y2={row1Seg.p2.sy}
                      stroke={OZZY_COLORS.cyan}
                      strokeWidth={3}
                    />
                  )}
                  {row2Seg && (
                    <line
                      x1={row2Seg.p1.sx}
                      y1={row2Seg.p1.sy}
                      x2={row2Seg.p2.sx}
                      y2={row2Seg.p2.sy}
                      stroke={OZZY_COLORS.coral}
                      strokeWidth={3}
                      strokeDasharray={solType === "∞" ? "8 5" : undefined}
                    />
                  )}
                  {xSol && (
                    <g>
                      <circle
                        cx={toSvg(xSol.x1, xSol.x2).sx}
                        cy={toSvg(xSol.x1, xSol.x2).sy}
                        r={12}
                        fill="rgba(0,255,136,0.22)"
                      />
                      <circle
                        cx={toSvg(xSol.x1, xSol.x2).sx}
                        cy={toSvg(xSol.x1, xSol.x2).sy}
                        r={5.5}
                        fill={OZZY_COLORS.green}
                      />
                    </g>
                  )}
                </svg>
              </div>
            </div>
          </div>

          {/* Rank-Nullity Verdict Strip */}
          <div
            className={`rounded-2xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center ${
              solType === "0" ? "ozzy-panel-coral" : "ozzy-panel-green"
            }`}
          >
            <div className="lg:col-span-5">
              <MathTex tex={sysTex} display className={stageMode ? "text-xl" : "text-base"} />
            </div>
            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-xl bg-black/65 border border-white/10 p-3">
                <div className="text-ozzy-dim/75">rank(A)</div>
                <div className="font-mono text-xl font-bold text-ozzy-cyan tabular-nums">
                  {rank}
                </div>
              </div>
              <div className="rounded-xl bg-black/65 border border-white/10 p-3">
                <div className="text-ozzy-dim/75">nullity(A)</div>
                <div className="font-mono text-xl font-bold text-ozzy-coral tabular-nums">
                  {nullity}
                </div>
              </div>
              <div className="rounded-xl bg-black/65 border border-white/10 p-3">
                <div className="text-ozzy-dim/75">Rank-Nullity</div>
                <div className="font-mono text-base font-bold text-white tabular-nums mt-1">
                  {rank} + {nullity} = 2 ✓
                </div>
              </div>
              <div className="rounded-xl bg-black/65 border border-white/10 p-3">
                <div className="text-ozzy-dim/75">Solution Set</div>
                <div
                  className={`font-mono text-sm font-bold tabular-nums mt-1 ${
                    solType === "0" ? "text-ozzy-coral" : "text-ozzy-green"
                  }`}
                >
                  {solType === "1" && xSol
                    ? `(${fmt(xSol.x1)}, ${fmt(xSol.x2)})`
                    : solType === "∞"
                    ? "∞ Solutions"
                    : "No Solution"}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* 3x3 RREF Inspector Tab */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 ozzy-panel rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-white">
                Edit Augmented Matrix [A | b]
              </h2>
              <button
                type="button"
                onClick={() =>
                  setMat3([
                    [1, 2, -1, 3],
                    [2, 4, -2, 7],
                    [0, 1, 1, 2],
                  ])
                }
                className="text-xs text-ozzy-coral hover:underline font-mono"
              >
                Load Inconsistent 3×3
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {mat3.map((row, ri) =>
                row.map((val, ci) => (
                  <input
                    key={`${ri}-${ci}`}
                    type="number"
                    step="1"
                    value={val}
                    onChange={(e) => {
                      const num = Number(e.target.value);
                      setMat3((prev) =>
                        prev.map((r, rIdx) =>
                          rIdx === ri
                            ? r.map((v, cIdx) => (cIdx === ci ? (Number.isFinite(num) ? num : 0) : v))
                            : r
                        )
                      );
                    }}
                    className={`rounded-lg bg-black border px-2.5 py-2 text-center font-mono text-sm tabular-nums focus:outline-none ${
                      ci === 3
                        ? "border-ozzy-green/40 text-ozzy-green"
                        : "border-ozzy-cyan/30 text-white"
                    }`}
                  />
                ))
              )}
            </div>
            <p className="text-xs text-ozzy-dim/80">
              Columns 1–3 are matrix <MathTex tex="A" />; column 4 (green) is target vector{" "}
              <MathTex tex="\mathbf{b}" />.
            </p>
          </div>

          <div
            className={`lg:col-span-6 rounded-2xl p-5 space-y-4 ${
              rref3.solutionType === "0" ? "ozzy-panel-coral" : "ozzy-panel-green"
            }`}
          >
            <h2 className="font-display text-sm font-semibold text-white">
              Exact Reduced Row Echelon Form (RREF)
            </h2>
            <div className="grid grid-cols-4 gap-2 font-mono text-sm">
              {rref3.rref.map((row, ri) =>
                row.map((val, ci) => {
                  const isPivot =
                    rref3.pivotCols[ri] === ci && Math.abs(val - 1) < 1e-6;
                  return (
                    <div
                      key={`rref-${ri}-${ci}`}
                      className={`rounded-lg px-2 py-2 text-center tabular-nums border ${
                        isPivot
                          ? "bg-ozzy-cyan/20 border-ozzy-cyan text-ozzy-cyan font-bold"
                          : ci === 3
                          ? "bg-black/70 border-ozzy-green/30 text-ozzy-green"
                          : "bg-black/70 border-white/10 text-ozzy-dim"
                      }`}
                    >
                      {fmt(val)}
                    </div>
                  );
                })
              )}
            </div>
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-black/70 border border-white/10 p-3">
                <div className="text-ozzy-dim/75">Rank</div>
                <div className="font-mono text-lg font-bold text-ozzy-cyan tabular-nums">
                  {rref3.rank}
                </div>
              </div>
              <div className="rounded-xl bg-black/70 border border-white/10 p-3">
                <div className="text-ozzy-dim/75">Nullity</div>
                <div className="font-mono text-lg font-bold text-ozzy-coral tabular-nums">
                  {rref3.nullity}
                </div>
              </div>
              <div className="rounded-xl bg-black/70 border border-white/10 p-3">
                <div className="text-ozzy-dim/75">Solutions</div>
                <div className="font-mono text-lg font-bold text-white tabular-nums">
                  {rref3.solutionType}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function RankAndSystemsLabPage() {
  return (
    <Suspense
      fallback={
        <div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">
          Loading Rank &amp; Linear Systems Lab...
        </div>
      }
    >
      <RankAndSystemsLabInner />
    </Suspense>
  );
}
