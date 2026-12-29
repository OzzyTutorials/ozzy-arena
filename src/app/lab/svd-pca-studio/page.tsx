"use client";

import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { ArrowRight, Compass, Sparkles } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { createRng } from "@/lib/prng";
import { OZZY_COLORS } from "@/lib/theme";

function SvdPcaStudioLabInner() {
  const [sigma1, setSigma1] = useState(2.2);
  const [sigma2, setSigma2] = useState(0.65);
  const [trueAngleDeg, setTrueAngleDeg] = useState(35);
  const [probeAngleDeg, setProbeAngleDeg] = useState(75);
  const [stageMode, setStageMode] = useState(false);

  const trueRad = (trueAngleDeg * Math.PI) / 180;
  const probeRad = (probeAngleDeg * Math.PI) / 180;

  // Generate 70 centered correlated points along principal axes
  const pts = useMemo(() => {
    const rng = createRng("svd-pca-cloud");
    const c = Math.cos(trueRad);
    const s = Math.sin(trueRad);
    const arr: { x: number; y: number }[] = [];
    for (let i = 0; i < 70; i++) {
      const z1 = rng.normal(0, sigma1);
      const z2 = rng.normal(0, sigma2);
      arr.push({ x: c * z1 - s * z2, y: s * z1 + c * z2 });
    }
    return arr;
  }, [sigma1, sigma2, trueRad]);

  // Exact variance along candidate projection direction u = (cos phi, sin phi)
  const ux = Math.cos(probeRad);
  const uy = Math.sin(probeRad);
  const projections = pts.map((p) => p.x * ux + p.y * uy);
  const meanProj = projections.reduce((a, b) => a + b, 0) / projections.length;
  const empProjVar =
    projections.reduce((acc, v) => acc + (v - meanProj) ** 2, 0) / projections.length;

  const lam1 = sigma1 * sigma1;
  const lam2 = sigma2 * sigma2;
  const totalVar = lam1 + lam2;
  const evr1 = (lam1 / totalVar) * 100;
  const rawMod = Math.abs(probeAngleDeg - trueAngleDeg) % 180;
  const diffAngle = Math.min(rawMod, 180 - rawMod);
  const isAtPc1 = diffAngle < 4;

  // Exact theoretical variance along probe angle
  const delta = probeRad - trueRad;
  const theoProjVar = lam1 * Math.cos(delta) ** 2 + lam2 * Math.sin(delta) ** 2;
  const capturedPct = (theoProjVar / totalVar) * 100;

  const SIZE = 480;
  const R = 5.5;
  const toSvg = (x: number, y: number) => ({
    sx: ((x + R) / (2 * R)) * SIZE,
    sy: ((R - y) / (2 * R)) * SIZE,
  });

  const oSvg = toSvg(0, 0);
  const pc1End = toSvg(Math.cos(trueRad) * sigma1 * 2, Math.sin(trueRad) * sigma1 * 2);
  const pc2End = toSvg(-Math.sin(trueRad) * sigma2 * 2, Math.cos(trueRad) * sigma2 * 2);
  const probe1 = toSvg(-ux * 5.2, -uy * 5.2);
  const probe2 = toSvg(ux * 5.2, uy * 5.2);

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-ozzy-coral mb-1">
            <span>BR-2 · LINEAR ALGEBRA ↔ DATA SCIENCE BRIDGE</span>
            <span className="text-ozzy-dim/50">|</span>
            <Link href="/drill/pca-variance-arena" className="text-ozzy-green hover:underline inline-flex items-center gap-1">
              Switch to SVD &amp; PCA Drill <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            SVD &amp; PCA: Eigen-Directions ↔ Maximum Variance
          </h1>
        </div>
        <ShareEmbedBar
          statePath={`/lab/svd-pca-studio?s1=${sigma1}&s2=${sigma2}&ang=${trueAngleDeg}`}
          stageMode={stageMode}
          onToggleStageMode={() => setStageMode((v) => !v)}
          onReset={() => {
            setSigma1(2.2);
            setSigma2(0.65);
            setTrueAngleDeg(35);
            setProbeAngleDeg(75);
          }}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Interactive PCA Canvas */}
        <div className={`ozzy-panel rounded-2xl p-4 space-y-3 ${stageMode ? "lg:col-span-8" : "lg:col-span-7"}`}>
          <div className="flex flex-wrap items-center justify-between text-xs font-mono">
            <div className="flex flex-wrap gap-3">
              <span className="text-ozzy-green">― PC1 (v₁, σ₁={sigma1.toFixed(2)})</span>
              <span className="text-ozzy-coral">― PC2 (v₂, σ₂={sigma2.toFixed(2)})</span>
              <span className="text-ozzy-cyan">╌ Candidate Axis φ={probeAngleDeg}°</span>
            </div>
            {isAtPc1 && (
              <span className="inline-flex items-center gap-1 text-ozzy-green font-bold">
                <Sparkles className="w-3.5 h-3.5" /> Max Variance Locked!
              </span>
            )}
          </div>

          <div className="w-full aspect-square max-h-[520px] mx-auto rounded-xl bg-black border border-ozzy-cyan/20 overflow-hidden">
            <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="w-full h-full">
              {[-4, -2, 0, 2, 4].map((k) => {
                const v1 = toSvg(k, -R);
                const v2 = toSvg(k, R);
                const h1 = toSvg(-R, k);
                const h2 = toSvg(R, k);
                return (
                  <g key={k}>
                    <line x1={v1.sx} y1={v1.sy} x2={v2.sx} y2={v2.sy} stroke={k === 0 ? OZZY_COLORS.muted : "rgba(0,217,255,0.08)"} />
                    <line x1={h1.sx} y1={h1.sy} x2={h2.sx} y2={h2.sy} stroke={k === 0 ? OZZY_COLORS.muted : "rgba(0,217,255,0.08)"} />
                  </g>
                );
              })}

              {/* Candidate projection line */}
              <line x1={probe1.sx} y1={probe1.sy} x2={probe2.sx} y2={probe2.sy} stroke={OZZY_COLORS.cyan} strokeDasharray="6 4" strokeWidth={2} />

              {/* Data points + projections onto candidate axis */}
              {pts.map((p, idx) => {
                const s = toSvg(p.x, p.y);
                const projScalar = p.x * ux + p.y * uy;
                const ps = toSvg(projScalar * ux, projScalar * uy);
                return (
                  <g key={idx}>
                    <line x1={s.sx} y1={s.sy} x2={ps.sx} y2={ps.sy} stroke="rgba(0,217,255,0.14)" strokeWidth={1} />
                    <circle cx={ps.sx} cy={ps.sy} r={2.5} fill={OZZY_COLORS.cyan} fillOpacity={0.75} />
                    <circle cx={s.sx} cy={s.sy} r={3.5} fill="#FFFFFF" fillOpacity={0.78} />
                  </g>
                );
              })}

              {/* PC1 (Neon Green) */}
              <line x1={oSvg.sx} y1={oSvg.sy} x2={pc1End.sx} y2={pc1End.sy} stroke={OZZY_COLORS.green} strokeOpacity={0.25} strokeWidth={11} strokeLinecap="round" />
              <line x1={oSvg.sx} y1={oSvg.sy} x2={pc1End.sx} y2={pc1End.sy} stroke={OZZY_COLORS.green} strokeWidth={3.2} strokeLinecap="round" />
              <circle cx={pc1End.sx} cy={pc1End.sy} r={5} fill={OZZY_COLORS.green} />
              <text x={pc1End.sx + 8} y={pc1End.sy - 6} fill={OZZY_COLORS.green} fontSize="13" fontWeight="700" fontFamily="var(--font-jetbrains-mono)">
                PC1
              </text>

              {/* PC2 (Coral) */}
              <line x1={oSvg.sx} y1={oSvg.sy} x2={pc2End.sx} y2={pc2End.sy} stroke={OZZY_COLORS.coral} strokeWidth={2.8} strokeLinecap="round" />
              <circle cx={pc2End.sx} cy={pc2End.sy} r={4.5} fill={OZZY_COLORS.coral} />
              <text x={pc2End.sx + 8} y={pc2End.sy - 6} fill={OZZY_COLORS.coral} fontSize="12" fontWeight="700" fontFamily="var(--font-jetbrains-mono)">
                PC2
              </text>
            </svg>
          </div>
        </div>

        {/* Right Controls & Variance Meter */}
        <div className={`space-y-4 ${stageMode ? "lg:col-span-4" : "lg:col-span-5"}`}>
          <div className="ozzy-panel rounded-2xl p-4 space-y-3.5">
            <h2 className="font-display text-xs uppercase tracking-wider text-ozzy-dim font-semibold">
              Rotate Candidate Projection Line
            </h2>
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-mono">
                <span className="text-ozzy-cyan">Projection Axis Angle φ</span>
                <span className="text-white font-bold tabular-nums">{probeAngleDeg}°</span>
              </div>
              <input
                type="range"
                min={0}
                max={180}
                step={1}
                value={probeAngleDeg}
                onChange={(e) => setProbeAngleDeg(Number(e.target.value))}
                className="ozzy-slider"
              />
            </div>

            <button
              type="button"
              onClick={() => setProbeAngleDeg(trueAngleDeg)}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-ozzy-green/40 bg-ozzy-green/10 px-3 py-2 text-xs font-mono font-semibold text-ozzy-green hover:bg-ozzy-green hover:text-black transition-colors"
            >
              <Compass className="w-3.5 h-3.5" /> Snap Candidate Axis to True PC1 ({trueAngleDeg}°)
            </button>

            <div className="pt-2 border-t border-white/10 space-y-2.5">
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-ozzy-green">Singular Spread σ₁ (PC1)</span>
                  <span className="text-white font-bold tabular-nums">{sigma1.toFixed(2)}</span>
                </div>
                <input type="range" min={0.8} max={2.8} step={0.05} value={sigma1} onChange={(e) => setSigma1(Number(e.target.value))} className="ozzy-slider ozzy-slider-green" />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-ozzy-coral">Singular Spread σ₂ (PC2)</span>
                  <span className="text-white font-bold tabular-nums">{sigma2.toFixed(2)}</span>
                </div>
                <input type="range" min={0.15} max={2.0} step={0.05} value={sigma2} onChange={(e) => setSigma2(Number(e.target.value))} className="ozzy-slider ozzy-slider-coral" />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-ozzy-dim">Data Cloud Orientation θ</span>
                  <span className="text-white font-bold tabular-nums">{trueAngleDeg}°</span>
                </div>
                <input type="range" min={0} max={175} step={5} value={trueAngleDeg} onChange={(e) => setTrueAngleDeg(Number(e.target.value))} className="ozzy-slider" />
              </div>
            </div>
          </div>

          <div className={`rounded-2xl p-4 space-y-3 ${isAtPc1 ? "ozzy-panel-green" : "ozzy-panel"}`}>
            <MathTex
              tex={`\\text{EVR}_{1} = \\frac{\\sigma_1^2}{\\sigma_1^2 + \\sigma_2^2} = \\frac{${lam1.toFixed(
                2
              )}}{${totalVar.toFixed(2)}} = ${evr1.toFixed(1)}\\%`}
              display
            />
            <div className="space-y-1.5 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-ozzy-cyan">Variance Captured Along φ:</span>
                <span className="text-white font-bold tabular-nums">{capturedPct.toFixed(1)}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-black border border-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, capturedPct)}%`,
                    backgroundColor: isAtPc1 ? OZZY_COLORS.green : OZZY_COLORS.cyan,
                  }}
                />
              </div>
              <div className="text-[11px] text-ozzy-dim pt-1 tabular-nums">
                Sample projected variance along φ: {empProjVar.toFixed(2)} (Max possible at PC1: {lam1.toFixed(2)})
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SvdPcaStudioLabPage() {
  return (
    <Suspense fallback={<div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">Loading SVD &amp; PCA Studio...</div>}>
      <SvdPcaStudioLabInner />
    </Suspense>
  );
}
