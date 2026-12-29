"use client";

import Link from "next/link";
import { Suspense, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { OZZY_COLORS } from "@/lib/theme";

interface DataPt {
  x: number;
  y: number;
}

const DEFAULT_PTS: [DataPt, DataPt, DataPt] = [
  { x: 1, y: 1.5 },
  { x: 2, y: 3.5 },
  { x: 3, y: 3.0 },
];

function fmt(n: number): string {
  const c = Math.abs(n) < 1e-6 ? 0 : n;
  return c.toFixed(2);
}

// Isometric 3D -> 2D projection for R^3 observation space
function isoProject(x: number, y: number, z: number) {
  const cx = 210;
  const cy = 240;
  const scale = 34;
  return {
    sx: cx + (x * 0.86 - y * 0.86) * scale,
    sy: cy + (x * 0.38 + y * 0.38 - z * 0.92) * scale,
  };
}

function LeastSquaresGeometryLabInner() {
  const [pts, setPts] = useState<[DataPt, DataPt, DataPt]>(DEFAULT_PTS);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const [stageMode, setStageMode] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  // Compute exact OLS for 3 points: y_hat = b0 + b1 * x
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const mx = (xs[0] + xs[1] + xs[2]) / 3;
  const my = (ys[0] + ys[1] + ys[2]) / 3;
  const sxx = xs.reduce((acc, x) => acc + (x - mx) ** 2, 0) || 1e-6;
  const sxy = xs.reduce((acc, x, i) => acc + (x - mx) * (ys[i] - my), 0);
  const b1 = sxy / sxx;
  const b0 = my - b1 * mx;

  const yHat = xs.map((x) => b0 + b1 * x);
  const eVec = ys.map((y, i) => y - yHat[i]);

  // Verify orthogonality X^T e = [sum(e), sum(x*e)]
  const eDot1 = eVec[0] + eVec[1] + eVec[2];
  const eDotX = xs[0] * eVec[0] + xs[1] * eVec[1] + xs[2] * eVec[2];
  const sse = eVec.reduce((acc, e) => acc + e * e, 0);
  const sst = ys.reduce((acc, y) => acc + (y - my) ** 2, 0) || 1e-6;
  const r2 = Math.max(0, 1 - sse / sst);

  // Left Data Space SVG helpers
  const W = 420;
  const H = 360;
  const PAD = 38;
  const toDataSvg = (x: number, y: number) => ({
    sx: PAD + (x / 4) * (W - 2 * PAD),
    sy: H - PAD - (y / 5) * (H - 2 * PAD),
  });

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingIdx === null || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const ny = ((e.clientY - rect.top) / rect.height) * H;
    const newY = ((H - PAD - ny) / (H - 2 * PAD)) * 5;
    const clampedY = Math.max(0.2, Math.min(4.8, Math.round(newY * 10) / 10));
    setPts((prev) => {
      const next = [...prev] as [DataPt, DataPt, DataPt];
      next[draggingIdx] = { ...next[draggingIdx], y: clampedY };
      return next;
    });
  };

  // Right Observation Space R^3 projection
  const o3 = isoProject(0, 0, 0);
  const y3 = isoProject(ys[0], ys[1], ys[2]);
  const yh3 = isoProject(yHat[0], yHat[1], yHat[2]);

  // Plane patch representing Col(X) = span{1, x}
  const colPoint = (c0: number, c1: number) =>
    isoProject(c0 + c1 * xs[0], c0 + c1 * xs[1], c0 + c1 * xs[2]);
  const pA = colPoint(-0.4, -0.3);
  const pB = colPoint(3.4, -0.3);
  const pC = colPoint(3.4, 1.5);
  const pD = colPoint(-0.4, 1.5);

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-ozzy-coral mb-1">
            <span>BR-1 · LINEAR ALGEBRA ↔ DATA SCIENCE BRIDGE</span>
            <span className="text-ozzy-dim/50">|</span>
            <Link href="/drill/least-squares-arena" className="text-ozzy-green hover:underline inline-flex items-center gap-1">
              Switch to Least Squares Drill <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Least Squares: Scatter Residuals ↔ Orthogonal Projection
          </h1>
        </div>
        <ShareEmbedBar
          statePath="/lab/least-squares-geometry"
          stageMode={stageMode}
          onToggleStageMode={() => setStageMode((v) => !v)}
          onReset={() => setPts(DEFAULT_PTS)}
        />
      </div>

      {/* Synchronized Dual Canvases */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Left: Data Science (x, y) */}
        <div className="ozzy-panel rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-white font-semibold">Data Science View: Feature Space (x, y)</span>
            <span className="text-ozzy-cyan">Drag any cyan point vertically</span>
          </div>
          <div className="rounded-xl bg-black border border-ozzy-cyan/20 overflow-hidden touch-none select-none">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${W} ${H}`}
              className="w-full h-auto"
              onPointerMove={handlePointerMove}
              onPointerUp={() => setDraggingIdx(null)}
              onPointerLeave={() => setDraggingIdx(null)}
            >
              {[0, 1, 2, 3, 4].map((k) => {
                const vx = toDataSvg(k, 0).sx;
                const hy = toDataSvg(0, k).sy;
                return (
                  <g key={k}>
                    <line x1={vx} y1={PAD} x2={vx} y2={H - PAD} stroke={k === 0 ? OZZY_COLORS.muted : "rgba(0,217,255,0.08)"} />
                    <line x1={PAD} y1={hy} x2={W - PAD} y2={hy} stroke={k === 0 ? OZZY_COLORS.muted : "rgba(0,217,255,0.08)"} />
                  </g>
                );
              })}

              {/* OLS Best-Fit Line */}
              <line
                x1={toDataSvg(0, b0).sx}
                y1={toDataSvg(0, b0).sy}
                x2={toDataSvg(4, b0 + 4 * b1).sx}
                y2={toDataSvg(4, b0 + 4 * b1).sy}
                stroke={OZZY_COLORS.green}
                strokeOpacity={0.22}
                strokeWidth={10}
              />
              <line
                x1={toDataSvg(0, b0).sx}
                y1={toDataSvg(0, b0).sy}
                x2={toDataSvg(4, b0 + 4 * b1).sx}
                y2={toDataSvg(4, b0 + 4 * b1).sy}
                stroke={OZZY_COLORS.green}
                strokeWidth={3}
              />

              {/* Residuals + Draggable Points */}
              {pts.map((p, i) => {
                const pSvg = toDataSvg(p.x, p.y);
                const hSvg = toDataSvg(p.x, yHat[i]);
                return (
                  <g key={i}>
                    <line
                      x1={pSvg.sx}
                      y1={pSvg.sy}
                      x2={hSvg.sx}
                      y2={hSvg.sy}
                      stroke={OZZY_COLORS.coral}
                      strokeWidth={2.8}
                      strokeDasharray="4 3"
                    />
                    <circle cx={hSvg.sx} cy={hSvg.sy} r={4} fill={OZZY_COLORS.green} />
                    <circle
                      cx={pSvg.sx}
                      cy={pSvg.sy}
                      r={10}
                      fill="rgba(0,217,255,0.25)"
                      stroke={OZZY_COLORS.cyan}
                      strokeWidth={2.4}
                      className="cursor-ns-resize"
                      onPointerDown={(e) => {
                        e.currentTarget.setPointerCapture(e.pointerId);
                        setDraggingIdx(i);
                      }}
                    />
                    <text x={pSvg.sx + 13} y={pSvg.sy - 6} fill={OZZY_COLORS.cyan} fontSize="12" fontFamily="var(--font-jetbrains-mono)">
                      y{i + 1}={p.y.toFixed(1)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Right: Linear Algebra Observation Space R^3 */}
        <div className="ozzy-panel rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-white font-semibold">Linear Algebra View: Observation Space ℝ³</span>
            <span className="text-ozzy-green">e = y − ŷ ⊥ Col(X)</span>
          </div>
          <div className="rounded-xl bg-black border border-ozzy-green/25 overflow-hidden">
            <svg viewBox="0 0 420 360" className="w-full h-auto">
              {/* Col(X) 2D subspace plane */}
              <polygon
                points={`${pA.sx},${pA.sy} ${pB.sx},${pB.sy} ${pC.sx},${pC.sy} ${pD.sx},${pD.sy}`}
                fill="rgba(0,255,136,0.09)"
                stroke="rgba(0,255,136,0.35)"
                strokeWidth={1.4}
              />
              <text x={pC.sx - 55} y={pC.sy - 8} fill={OZZY_COLORS.green} fontSize="12" fontFamily="var(--font-jetbrains-mono)">
                Col(X)
              </text>

              {/* Axes */}
              {[
                { p: isoProject(4, 0, 0), label: "y₁" },
                { p: isoProject(0, 4, 0), label: "y₂" },
                { p: isoProject(0, 0, 4), label: "y₃" },
              ].map((ax) => (
                <g key={ax.label}>
                  <line x1={o3.sx} y1={o3.sy} x2={ax.p.sx} y2={ax.p.sy} stroke="rgba(255,255,255,0.18)" strokeDasharray="3 3" />
                  <text x={ax.p.sx + 4} y={ax.p.sy} fill={OZZY_COLORS.muted} fontSize="11" fontFamily="var(--font-jetbrains-mono)">
                    {ax.label}
                  </text>
                </g>
              ))}

              {/* Projection vector y_hat (Green) */}
              <line x1={o3.sx} y1={o3.sy} x2={yh3.sx} y2={yh3.sy} stroke={OZZY_COLORS.green} strokeOpacity={0.25} strokeWidth={10} />
              <line x1={o3.sx} y1={o3.sy} x2={yh3.sx} y2={yh3.sy} stroke={OZZY_COLORS.green} strokeWidth={3.2} />
              <circle cx={yh3.sx} cy={yh3.sy} r={5} fill={OZZY_COLORS.green} />
              <text x={yh3.sx + 10} y={yh3.sy + 26} fill={OZZY_COLORS.green} fontSize="13" fontWeight="700" fontFamily="var(--font-jetbrains-mono)">
                ŷ = Xβ̂
              </text>

              {/* Observed vector y (Cyan) */}
              <line x1={o3.sx} y1={o3.sy} x2={y3.sx} y2={y3.sy} stroke={OZZY_COLORS.cyan} strokeWidth={2.8} />
              <circle cx={y3.sx} cy={y3.sy} r={5.5} fill={OZZY_COLORS.cyan} />
              <text x={y3.sx + 8} y={y3.sy - 6} fill={OZZY_COLORS.cyan} fontSize="13" fontWeight="700" fontFamily="var(--font-jetbrains-mono)">
                y
              </text>

              {/* Orthogonal residual vector e = y - y_hat (Coral) */}
              <line x1={yh3.sx} y1={yh3.sy} x2={y3.sx} y2={y3.sy} stroke={OZZY_COLORS.coral} strokeOpacity={0.25} strokeWidth={10} />
              <line x1={yh3.sx} y1={yh3.sy} x2={y3.sx} y2={y3.sy} stroke={OZZY_COLORS.coral} strokeWidth={2.8} strokeDasharray="5 3" />
              <text
                x={(yh3.sx + y3.sx) / 2 + 8}
                y={(yh3.sy + y3.sy) / 2}
                fill={OZZY_COLORS.coral}
                fontSize="12"
                fontWeight="700"
                fontFamily="var(--font-jetbrains-mono)"
              >
                e ⊥ Col(X)
              </text>
            </svg>
          </div>
        </div>
      </div>

      {/* Live Normal Equations Verification */}
      <div className="ozzy-panel-green rounded-2xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        <div className="lg:col-span-6">
          <MathTex
            tex={`X^T X \\hat{\\boldsymbol{\\beta}} = X^T \\mathbf{y} \\implies \\hat{y} = ${fmt(
              b0
            )} + (${fmt(b1)})x`}
            display
          />
        </div>
        <div className="lg:col-span-6 grid grid-cols-3 gap-2.5 text-xs font-mono">
          <div className="rounded-xl bg-black/70 border border-white/10 p-2.5">
            <div className="text-ozzy-dim/75">Xᵀe (Orthogonality)</div>
            <div className="text-ozzy-green text-sm font-bold tabular-nums mt-1">
              [{fmt(eDot1)}, {fmt(eDotX)}]ᵀ ✓
            </div>
          </div>
          <div className="rounded-xl bg-black/70 border border-white/10 p-2.5">
            <div className="text-ozzy-dim/75">SSE = ‖e‖²</div>
            <div className="text-ozzy-coral text-lg font-bold tabular-nums">{fmt(sse)}</div>
          </div>
          <div className="rounded-xl bg-black/70 border border-white/10 p-2.5">
            <div className="text-ozzy-dim/75">R² = cos²θ</div>
            <div className="text-ozzy-cyan text-lg font-bold tabular-nums">{(r2 * 100).toFixed(1)}%</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LeastSquaresGeometryLabPage() {
  return (
    <Suspense fallback={<div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">Loading Least Squares Bridge Lab...</div>}>
      <LeastSquaresGeometryLabInner />
    </Suspense>
  );
}
