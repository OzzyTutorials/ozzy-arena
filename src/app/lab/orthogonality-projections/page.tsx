"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useRef, useState } from "react";
import { ArrowRight, Compass, Sparkles } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { createRng } from "@/lib/prng";
import { OZZY_COLORS } from "@/lib/theme";

function fmt(n: number): string {
  const c = Math.abs(n) < 1e-7 ? 0 : n;
  return Number.isInteger(c) ? String(c) : c.toFixed(2);
}

function OrthogonalityLabInner() {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<"proj" | "highdim">(
    searchParams.get("tab") === "highdim" ? "highdim" : "proj"
  );
  const [stageMode, setStageMode] = useState(false);

  // Tab 1: 2D Orthogonal Projection
  const [u, setU] = useState({ x: 3, y: 1 });
  const [v, setV] = useState({ x: 1.5, y: 3 });
  const [dragging, setDragging] = useState<"u" | "v" | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  // Tab 2: High-Dimensional Random Vector Angle Concentration
  const [dim, setDim] = useState(50);
  const [simSeed, setSimSeed] = useState(1);

  const uu = u.x * u.x + u.y * u.y || 1e-6;
  const uv = u.x * v.x + u.y * v.y;
  const scalar = uv / uu;
  const proj = { x: scalar * u.x, y: scalar * u.y };
  const err = { x: v.x - proj.x, y: v.y - proj.y };
  const cosTheta = uv / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y) || 1);
  const angleDeg = (Math.acos(Math.max(-1, Math.min(1, cosTheta))) * 180) / Math.PI;

  const SIZE = 480;
  const R = 4.5;
  const toSvg = (x: number, y: number) => ({
    sx: ((x + R) / (2 * R)) * SIZE,
    sy: ((R - y) / (2 * R)) * SIZE,
  });

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const snap = (val: number) => Math.max(-4, Math.min(4, Math.round(val * 4) / 4));
    const pt = { x: snap(nx * 2 * R - R), y: snap(R - ny * 2 * R) };
    if (dragging === "u" && Math.hypot(pt.x, pt.y) > 0.3) setU(pt);
    if (dragging === "v") setV(pt);
  };

  // High-dimensional angle simulation: 1,500 random pairs in R^d
  const highDimData = useMemo(() => {
    const rng = createRng(`highdim-${dim}-${simSeed}`);
    const trials = 1500;
    const angles: number[] = [];
    let within5 = 0;
    for (let t = 0; t < trials; t++) {
      let dotVal = 0;
      let n1 = 0;
      let n2 = 0;
      for (let k = 0; k < dim; k++) {
        const a = rng.normal(0, 1);
        const b = rng.normal(0, 1);
        dotVal += a * b;
        n1 += a * a;
        n2 += b * b;
      }
      const c = Math.max(-1, Math.min(1, dotVal / Math.sqrt(n1 * n2)));
      const deg = (Math.acos(c) * 180) / Math.PI;
      angles.push(deg);
      if (Math.abs(deg - 90) <= 5) within5++;
    }
    const bins = new Array<number>(36).fill(0); // 0..180 deg in 5-deg bins
    for (const a of angles) {
      const bi = Math.min(35, Math.max(0, Math.floor(a / 5)));
      bins[bi]++;
    }
    return {
      bins,
      maxBin: Math.max(1, ...bins),
      pctWithin5: (within5 / trials) * 100,
    };
  }, [dim, simSeed]);

  const oSvg = toSvg(0, 0);
  const uSvg = toSvg(u.x, u.y);
  const vSvg = toSvg(v.x, v.y);
  const pSvg = toSvg(proj.x, proj.y);

  // Extended line along u
  const uLen = Math.hypot(u.x, u.y) || 1;
  const line1 = toSvg((-u.x / uLen) * 6, (-u.y / uLen) * 6);
  const line2 = toSvg((u.x / uLen) * 6, (u.y / uLen) * 6);

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-ozzy-cyan mb-1">
            <span>LA-4 · INTERACTIVE VISUAL LAB</span>
            <span className="text-ozzy-dim/50">|</span>
            <Link
              href="/drill/projection-challenge"
              className="text-ozzy-green hover:underline inline-flex items-center gap-1"
            >
              Switch to Projection Drill <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Orthogonal Projections &amp; High-Dimensional Angles
          </h1>
        </div>
        <ShareEmbedBar
          statePath={`/lab/orthogonality-projections?tab=${tab}`}
          stageMode={stageMode}
          onToggleStageMode={() => setStageMode((x) => !x)}
          onReset={() => {
            setU({ x: 3, y: 1 });
            setV({ x: 1.5, y: 3 });
            setDim(50);
          }}
        />
      </div>

      <div className="inline-flex rounded-xl bg-white/5 border border-white/10 p-1">
        <button
          type="button"
          onClick={() => setTab("proj")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            tab === "proj" ? "bg-ozzy-cyan text-black" : "text-ozzy-dim hover:text-white"
          }`}
        >
          <Compass className="w-3.5 h-3.5" /> Orthogonal Projection &amp; Error (e ⊥ u)
        </button>
        <button
          type="button"
          onClick={() => setTab("highdim")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            tab === "highdim" ? "bg-ozzy-green text-black" : "text-ozzy-dim hover:text-white"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" /> Almost-Orthogonal High-Dim Simulator
        </button>
      </div>

      {tab === "proj" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 ozzy-panel rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap gap-3 text-xs font-mono">
              <span className="text-ozzy-cyan">● Drag v</span>
              <span className="text-white">● Drag subspace u</span>
              <span className="text-ozzy-green">● projᵤ(v)</span>
              <span className="text-ozzy-coral">● Residual e = v − projᵤ(v)</span>
            </div>
            <div className="w-full aspect-square max-h-[500px] mx-auto rounded-xl bg-black border border-ozzy-cyan/20 overflow-hidden touch-none select-none">
              <svg
                ref={svgRef}
                viewBox={`0 0 ${SIZE} ${SIZE}`}
                className="w-full h-full cursor-crosshair"
                onPointerMove={handlePointerMove}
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
                      <line x1={v1.sx} y1={v1.sy} x2={v2.sx} y2={v2.sy} stroke={k === 0 ? OZZY_COLORS.muted : "rgba(0,217,255,0.08)"} />
                      <line x1={h1.sx} y1={h1.sy} x2={h2.sx} y2={h2.sy} stroke={k === 0 ? OZZY_COLORS.muted : "rgba(0,217,255,0.08)"} />
                    </g>
                  );
                })}

                {/* Span(u) line */}
                <line x1={line1.sx} y1={line1.sy} x2={line2.sx} y2={line2.sy} stroke="rgba(255,255,255,0.22)" strokeDasharray="5 5" strokeWidth={1.6} />

                {/* Error residual e = v - proj */}
                <line x1={pSvg.sx} y1={pSvg.sy} x2={vSvg.sx} y2={vSvg.sy} stroke={OZZY_COLORS.coral} strokeOpacity={0.25} strokeWidth={10} />
                <line x1={pSvg.sx} y1={pSvg.sy} x2={vSvg.sx} y2={vSvg.sy} stroke={OZZY_COLORS.coral} strokeWidth={2.8} strokeDasharray="5 3" />

                {/* Projection vector proj_u(v) */}
                <line x1={oSvg.sx} y1={oSvg.sy} x2={pSvg.sx} y2={pSvg.sy} stroke={OZZY_COLORS.green} strokeOpacity={0.25} strokeWidth={11} strokeLinecap="round" />
                <line x1={oSvg.sx} y1={oSvg.sy} x2={pSvg.sx} y2={pSvg.sy} stroke={OZZY_COLORS.green} strokeWidth={3.5} strokeLinecap="round" />
                <circle cx={pSvg.sx} cy={pSvg.sy} r={5} fill={OZZY_COLORS.green} />

                {/* Subspace direction u */}
                <line x1={oSvg.sx} y1={oSvg.sy} x2={uSvg.sx} y2={uSvg.sy} stroke="#FFFFFF" strokeWidth={2.2} />
                <circle
                  cx={uSvg.sx}
                  cy={uSvg.sy}
                  r={10}
                  fill="rgba(255,255,255,0.18)"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                  className="cursor-grab"
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setDragging("u");
                  }}
                />
                <text x={uSvg.sx + 12} y={uSvg.sy + 14} fill="#FFFFFF" fontSize="13" fontFamily="var(--font-jetbrains-mono)">u</text>

                {/* Input vector v */}
                <line x1={oSvg.sx} y1={oSvg.sy} x2={vSvg.sx} y2={vSvg.sy} stroke={OZZY_COLORS.cyan} strokeWidth={3} strokeLinecap="round" />
                <circle
                  cx={vSvg.sx}
                  cy={vSvg.sy}
                  r={11}
                  fill="rgba(0,217,255,0.25)"
                  stroke={OZZY_COLORS.cyan}
                  strokeWidth={2.4}
                  className="cursor-grab"
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setDragging("v");
                  }}
                />
                <text x={vSvg.sx + 12} y={vSvg.sy - 8} fill={OZZY_COLORS.cyan} fontSize="13" fontWeight="700" fontFamily="var(--font-jetbrains-mono)">v</text>
              </svg>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="ozzy-panel-green rounded-2xl p-5 space-y-3">
              <h2 className="font-display text-xs uppercase tracking-wider text-ozzy-dim font-semibold">
                Orthogonal Decomposition
              </h2>
              <MathTex
                tex={`\\operatorname{proj}_{\\mathbf{u}}(\\mathbf{v}) = \\frac{\\mathbf{v}\\cdot\\mathbf{u}}{\\mathbf{u}\\cdot\\mathbf{u}}\\mathbf{u} = ${fmt(
                  scalar
                )}\\begin{bmatrix}${fmt(u.x)}\\\\${fmt(u.y)}\\end{bmatrix} = \\begin{bmatrix}${fmt(
                  proj.x
                )}\\\\${fmt(proj.y)}\\end{bmatrix}`}
                display
              />
              <div className="grid grid-cols-2 gap-2.5 text-xs font-mono">
                <div className="rounded-xl bg-black/70 border border-white/10 p-2.5">
                  <div className="text-ozzy-dim/75">Angle θ</div>
                  <div className="text-ozzy-cyan text-lg font-bold tabular-nums">{angleDeg.toFixed(1)}°</div>
                </div>
                <div className="rounded-xl bg-black/70 border border-white/10 p-2.5">
                  <div className="text-ozzy-dim/75">Orthogonality e·u</div>
                  <div className="text-ozzy-green text-lg font-bold tabular-nums">
                    {fmt(err.x * u.x + err.y * u.y)} ✓
                  </div>
                </div>
                <div className="rounded-xl bg-black/70 border border-white/10 p-2.5">
                  <div className="text-ozzy-dim/75">Cosine Similarity</div>
                  <div className="text-white text-base font-bold tabular-nums">{cosTheta.toFixed(3)}</div>
                </div>
                <div className="rounded-xl bg-black/70 border border-white/10 p-2.5">
                  <div className="text-ozzy-dim/75">Residual Norm ‖e‖</div>
                  <div className="text-ozzy-coral text-base font-bold tabular-nums">
                    {Math.hypot(err.x, err.y).toFixed(2)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* High-Dimensional Almost-Orthogonal Simulator */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 ozzy-panel rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between text-xs font-mono">
              <span className="text-ozzy-cyan">Angle Distribution of 1,500 Random Vector Pairs in ℝ^{dim}</span>
              <span className="text-ozzy-green font-bold tabular-nums">
                {highDimData.pctWithin5.toFixed(1)}% within 90° ± 5°
              </span>
            </div>
            <div className="rounded-xl bg-black border border-ozzy-cyan/20 p-3">
              <svg viewBox="0 0 640 280" className="w-full h-auto">
                {highDimData.bins.map((cnt, i) => {
                  const bw = (610 - 30) / 36;
                  const h = (cnt / highDimData.maxBin) * 210;
                  const degMid = i * 5 + 2.5;
                  const near90 = Math.abs(degMid - 90) <= 5;
                  return (
                    <rect
                      key={i}
                      x={30 + i * bw + 1}
                      y={240 - h}
                      width={Math.max(2, bw - 2)}
                      height={h}
                      rx={2}
                      fill={near90 ? "rgba(0,255,136,0.45)" : "rgba(0,217,255,0.28)"}
                      stroke={near90 ? OZZY_COLORS.green : OZZY_COLORS.cyan}
                      strokeWidth={1}
                    />
                  );
                })}
                <line x1={320} y1={20} x2={320} y2={240} stroke={OZZY_COLORS.green} strokeDasharray="4 4" strokeWidth={1.8} />
                <line x1={30} y1={240} x2={610} y2={240} stroke={OZZY_COLORS.muted} strokeWidth={1.5} />
                <text x={30} y={262} fill={OZZY_COLORS.muted} fontSize="11" fontFamily="var(--font-jetbrains-mono)">0°</text>
                <text x={308} y={262} fill={OZZY_COLORS.green} fontSize="12" fontWeight="700" fontFamily="var(--font-jetbrains-mono)">90°</text>
                <text x={582} y={262} fill={OZZY_COLORS.muted} fontSize="11" fontFamily="var(--font-jetbrains-mono)">180°</text>
              </svg>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="ozzy-panel rounded-2xl p-4 space-y-3">
              <div className="flex justify-between text-xs font-mono">
                <span className="text-ozzy-cyan">Dimension d</span>
                <span className="text-white text-lg font-bold tabular-nums">{dim}</span>
              </div>
              <input
                type="range"
                min={2}
                max={300}
                step={1}
                value={dim}
                onChange={(e) => setDim(Number(e.target.value))}
                className="ozzy-slider ozzy-slider-green"
              />
              <div className="flex flex-wrap gap-1.5">
                {[2, 5, 20, 100, 300].map((dVal) => (
                  <button
                    key={dVal}
                    type="button"
                    onClick={() => setDim(dVal)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-mono border ${
                      dim === dVal
                        ? "bg-ozzy-green/20 border-ozzy-green text-ozzy-green"
                        : "bg-white/5 border-white/15 text-ozzy-dim"
                    }`}
                  >
                    d = {dVal}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setSimSeed((s) => s + 1)}
                className="w-full rounded-lg bg-ozzy-cyan px-3 py-2 text-xs font-semibold text-black hover:bg-white transition-colors"
              >
                Re-Sample 1,500 Random Pairs
              </button>
            </div>

            <div className="ozzy-panel-green rounded-2xl p-4 space-y-2 text-xs text-ozzy-dim">
              <MathTex tex={`\\operatorname{SD}(\\cos\\theta) \\approx \\frac{1}{\\sqrt{d}} = ${(1 / Math.sqrt(dim)).toFixed(3)}`} display />
              <p>
                In high-dimensional ML embedding spaces (d = 100–1536), almost every pair of random
                vectors is nearly perpendicular—unlocking Johnson–Lindenstrauss projections and
                attention orthogonality.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function OrthogonalityLabPage() {
  return (
    <Suspense fallback={<div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">Loading Orthogonality Lab...</div>}>
      <OrthogonalityLabInner />
    </Suspense>
  );
}
