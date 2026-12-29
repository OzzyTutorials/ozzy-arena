"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useRef, useState } from "react";
import { ArrowRight, Compass, Sparkles } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { OZZY_COLORS } from "@/lib/theme";

interface Mat2 {
  a: number;
  b: number;
  c: number;
  d: number;
}

const EIGEN_PRESETS: { id: string; label: string; m: Mat2 }[] = [
  { id: "distinct", label: "Distinct Real (Stretch)", m: { a: 2, b: 1, c: 1, d: 2 } },
  { id: "saddle", label: "Saddle (λ₁ > 1, |λ₂| < 1)", m: { a: 1.5, b: 0.5, c: 0.5, d: 0.5 } },
  { id: "rotation", label: "Pure Rotation (Complex λ)", m: { a: 0, b: -1, c: 1, d: 0 } },
  { id: "shear", label: "Defective Shear (Repeated λ=1)", m: { a: 1, b: 1.5, c: 0, d: 1 } },
  { id: "markov", label: "Markov Transition Matrix", m: { a: 0.8, b: 0.3, c: 0.2, d: 0.7 } },
];

function fmt(n: number): string {
  const c = Math.abs(n) < 1e-7 ? 0 : n;
  return Number.isInteger(c) ? String(c) : c.toFixed(2);
}

function parseMat(raw: string | null): Mat2 {
  if (!raw) return EIGEN_PRESETS[0].m;
  const p = raw.split(",").map(Number);
  if (p.length === 4 && p.every(Number.isFinite)) {
    return { a: p[0], b: p[1], c: p[2], d: p[3] };
  }
  return EIGEN_PRESETS[0].m;
}

function computeEigen2x2(m: Mat2) {
  const tr = m.a + m.d;
  const det = m.a * m.d - m.b * m.c;
  const disc = tr * tr - 4 * det;
  if (disc < -1e-6) {
    const re = tr / 2;
    const im = Math.sqrt(-disc) / 2;
    return { type: "complex" as const, tr, det, re, im, dirs: [] as { vx: number; vy: number; lambda: number }[] };
  }
  const s = Math.sqrt(Math.max(0, disc));
  const l1 = (tr + s) / 2;
  const l2 = (tr - s) / 2;
  const getVec = (lam: number) => {
    const r1x = m.a - lam;
    const r1y = m.b;
    const r2x = m.c;
    const r2y = m.d - lam;
    let vx = 1;
    let vy = 0;
    if (Math.hypot(r1x, r1y) > 1e-6) {
      vx = -r1y;
      vy = r1x;
    } else if (Math.hypot(r2x, r2y) > 1e-6) {
      vx = -r2y;
      vy = r2x;
    }
    const len = Math.hypot(vx, vy) || 1;
    return { vx: vx / len, vy: vy / len, lambda: lam };
  };
  const d1 = getVec(l1);
  const dirs = [d1];
  if (Math.abs(l1 - l2) > 1e-5) {
    dirs.push(getVec(l2));
  }
  return { type: "real" as const, tr, det, l1, l2, dirs };
}

function EigenExplorerLabInner() {
  const searchParams = useSearchParams();
  const initialMat = useMemo(() => parseMat(searchParams.get("m")), [searchParams]);

  const [m, setM] = useState<Mat2>(initialMat);
  const [angleDeg, setAngleDeg] = useState(25);
  const [showPowers, setShowPowers] = useState(true);
  const [stageMode, setStageMode] = useState(false);
  const [dragging, setDragging] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const eigen = useMemo(() => computeEigen2x2(m), [m]);

  const rad = (angleDeg * Math.PI) / 180;
  const vx = Math.cos(rad);
  const vy = Math.sin(rad);
  const avx = m.a * vx + m.b * vy;
  const avy = m.c * vx + m.d * vy;
  const avLen = Math.hypot(avx, avy);

  // Measure colinearity: |sin(theta)| = |v x Av| / (|v| |Av|)
  const cross = vx * avy - vy * avx;
  const dot = vx * avx + vy * avy;
  const sinDiff = avLen > 1e-6 ? Math.abs(cross) / avLen : 0;
  const isEigenLock = avLen < 1e-4 || sinDiff < 0.055; // ~3.1 degrees
  const estLambda = dot; // since |v| = 1

  // Compute A^k x0 trajectory starting from v (scaled to radius 1)
  const trajectory = useMemo(() => {
    const pts: { x: number; y: number }[] = [{ x: vx, y: vy }];
    let cx = vx;
    let cy = vy;
    for (let k = 0; k < 7; k++) {
      const nx = m.a * cx + m.b * cy;
      const ny = m.c * cx + m.d * cy;
      if (Math.hypot(nx, ny) > 8) break;
      pts.push({ x: nx, y: ny });
      cx = nx;
      cy = ny;
    }
    return pts;
  }, [m, vx, vy]);

  const SIZE = 520;
  const R = 4.2;
  const toSvg = (x: number, y: number) => ({
    sx: ((x + R) / (2 * R)) * SIZE,
    sy: ((R - y) / (2 * R)) * SIZE,
  });

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const mx = nx * 2 * R - R;
    const my = R - ny * 2 * R;
    const deg = (Math.atan2(my, mx) * 180) / Math.PI;
    setAngleDeg(Math.round((deg + 360) % 360));
  };

  const oSvg = toSvg(0, 0);
  const vSvg = toSvg(vx, vy);
  const avSvg = toSvg(avx, avy);
  const unitR = (1 / (2 * R)) * SIZE;

  const statePath = `/lab/eigen-explorer?m=${fmt(m.a)},${fmt(m.b)},${fmt(m.c)},${fmt(m.d)}`;

  const charTex =
    eigen.type === "real"
      ? `\\lambda_1 = ${fmt(eigen.l1)},\\quad \\lambda_2 = ${fmt(eigen.l2)}`
      : `\\lambda = ${fmt(eigen.re)} \\pm ${fmt(eigen.im)}i \\text{ (Complex — Pure Rotation/Spiral)}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-ozzy-cyan mb-1">
            <span>LA-3 · INTERACTIVE VISUAL LAB</span>
            <span className="text-ozzy-dim/50">|</span>
            <Link
              href="/drill/eigen-intuition"
              className="text-ozzy-green hover:underline inline-flex items-center gap-1"
            >
              Switch to Eigenvalues Drill <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Eigenvalues, Eigenvectors &amp; Matrix Powers
          </h1>
        </div>
        <ShareEmbedBar
          statePath={statePath}
          stageMode={stageMode}
          onToggleStageMode={() => setStageMode((v) => !v)}
          onReset={() => {
            setM(EIGEN_PRESETS[0].m);
            setAngleDeg(25);
          }}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Interactive Eigen Sweep Canvas */}
        <div className={`ozzy-panel rounded-2xl p-4 space-y-3 ${stageMode ? "lg:col-span-8" : "lg:col-span-7"}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-3 font-mono">
              <span className="text-ozzy-cyan">● Drag v on Unit Circle ({angleDeg}°)</span>
              <span className={isEigenLock ? "text-ozzy-green font-bold" : "text-ozzy-coral"}>
                ● Av {isEigenLock ? `LOCKED! λ ≈ ${fmt(estLambda)}` : "(not colinear)"}
              </span>
            </div>
            <label className="inline-flex items-center gap-1.5 text-ozzy-dim cursor-pointer">
              <input
                type="checkbox"
                checked={showPowers}
                onChange={(e) => setShowPowers(e.target.checked)}
                className="accent-ozzy-green"
              />
              Show Aᵏv trajectory
            </label>
          </div>

          <div className="w-full aspect-square max-h-[560px] mx-auto rounded-xl bg-black border border-ozzy-cyan/20 overflow-hidden touch-none select-none">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${SIZE} ${SIZE}`}
              className="w-full h-full cursor-crosshair"
              onPointerMove={handlePointerMove}
              onPointerUp={() => setDragging(false)}
              onPointerLeave={() => setDragging(false)}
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

              {/* Unit circle */}
              <circle
                cx={oSvg.sx}
                cy={oSvg.sy}
                r={unitR}
                fill="none"
                stroke="rgba(255,255,255,0.22)"
                strokeDasharray="4 4"
                strokeWidth={1.4}
              />

              {/* Faint true eigenlines */}
              {eigen.type === "real" &&
                eigen.dirs.map((d, i) => {
                  const p1 = toSvg(-d.vx * 6, -d.vy * 6);
                  const p2 = toSvg(d.vx * 6, d.vy * 6);
                  return (
                    <line
                      key={i}
                      x1={p1.sx}
                      y1={p1.sy}
                      x2={p2.sx}
                      y2={p2.sy}
                      stroke="rgba(0,255,136,0.22)"
                      strokeDasharray="6 5"
                      strokeWidth={1.5}
                    />
                  );
                })}

              {/* Matrix Power Trajectory A^k v */}
              {showPowers && trajectory.length > 1 && (
                <g>
                  <polyline
                    points={trajectory.map((pt) => `${toSvg(pt.x, pt.y).sx},${toSvg(pt.x, pt.y).sy}`).join(" ")}
                    fill="none"
                    stroke="rgba(173,190,217,0.4)"
                    strokeWidth={1.6}
                    strokeDasharray="3 3"
                  />
                  {trajectory.slice(2).map((pt, idx) => {
                    const s = toSvg(pt.x, pt.y);
                    return (
                      <circle
                        key={idx}
                        cx={s.sx}
                        cy={s.sy}
                        r={3.5}
                        fill="rgba(173,190,217,0.75)"
                      />
                    );
                  })}
                </g>
              )}

              {/* Av vector */}
              <line
                x1={oSvg.sx}
                y1={oSvg.sy}
                x2={avSvg.sx}
                y2={avSvg.sy}
                stroke={isEigenLock ? OZZY_COLORS.green : OZZY_COLORS.coral}
                strokeOpacity={0.25}
                strokeWidth={12}
                strokeLinecap="round"
              />
              <line
                x1={oSvg.sx}
                y1={oSvg.sy}
                x2={avSvg.sx}
                y2={avSvg.sy}
                stroke={isEigenLock ? OZZY_COLORS.green : OZZY_COLORS.coral}
                strokeWidth={3.2}
                strokeLinecap="round"
              />
              <circle
                cx={avSvg.sx}
                cy={avSvg.sy}
                r={5.5}
                fill={isEigenLock ? OZZY_COLORS.green : OZZY_COLORS.coral}
              />
              <text
                x={avSvg.sx + 10}
                y={avSvg.sy - 8}
                fill={isEigenLock ? OZZY_COLORS.green : OZZY_COLORS.coral}
                fontSize="13"
                fontWeight="700"
                fontFamily="var(--font-jetbrains-mono)"
              >
                Av
              </text>

              {/* Draggable unit vector v */}
              <line
                x1={oSvg.sx}
                y1={oSvg.sy}
                x2={vSvg.sx}
                y2={vSvg.sy}
                stroke={OZZY_COLORS.cyan}
                strokeWidth={3}
                strokeLinecap="round"
              />
              <circle
                cx={vSvg.sx}
                cy={vSvg.sy}
                r={11}
                fill="rgba(0,217,255,0.28)"
                stroke={OZZY_COLORS.cyan}
                strokeWidth={2.4}
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDragging(true);
                }}
              />
              <text
                x={vSvg.sx + 12}
                y={vSvg.sy + 14}
                fill={OZZY_COLORS.cyan}
                fontSize="13"
                fontWeight="700"
                fontFamily="var(--font-jetbrains-mono)"
              >
                v
              </text>
              <circle cx={oSvg.sx} cy={oSvg.sy} r={3.5} fill="#FFFFFF" />
            </svg>
          </div>
        </div>

        {/* Right Controls */}
        <div className={`space-y-4 ${stageMode ? "lg:col-span-4" : "lg:col-span-5"}`}>
          <div className="ozzy-panel rounded-2xl p-4 space-y-3">
            <h2 className="font-display text-xs uppercase tracking-wider text-ozzy-dim font-semibold">
              Sweep Angle &amp; Presets
            </h2>
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-mono">
                <span className="text-ozzy-cyan">Sweep Unit Vector Angle θ</span>
                <span className="text-white font-bold tabular-nums">{angleDeg}°</span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                step={1}
                value={angleDeg}
                onChange={(e) => setAngleDeg(Number(e.target.value))}
                className="ozzy-slider"
              />
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {EIGEN_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setM(p.m)}
                  className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-ozzy-dim hover:text-white hover:border-ozzy-cyan/50 transition-colors"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="ozzy-panel rounded-2xl p-4 space-y-3">
            <h2 className="font-display text-xs uppercase tracking-wider text-ozzy-dim font-semibold">
              Matrix A Entries
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              {(["a", "b", "c", "d"] as const).map((k) => (
                <div key={k} className="rounded-xl bg-black/70 border border-white/10 p-2.5 space-y-1">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-ozzy-dim">{k}</span>
                    <span className="text-white font-bold tabular-nums">{fmt(m[k])}</span>
                  </div>
                  <input
                    type="range"
                    min={-3}
                    max={3}
                    step={0.1}
                    value={m[k]}
                    onChange={(e) => setM((prev) => ({ ...prev, [k]: Number(e.target.value) }))}
                    className="ozzy-slider"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className={`rounded-2xl p-4 space-y-3 ${isEigenLock ? "ozzy-panel-green" : "ozzy-panel"}`}>
            <div className="flex items-center justify-between">
              <span className="font-display text-xs uppercase tracking-wider text-ozzy-dim font-semibold">
                Spectral Summary
              </span>
              {isEigenLock && (
                <span className="inline-flex items-center gap-1 rounded-full bg-ozzy-green/20 border border-ozzy-green/40 px-2.5 py-0.5 text-[11px] font-mono text-ozzy-green font-semibold">
                  <Sparkles className="w-3 h-3" /> Eigenvector Locked!
                </span>
              )}
            </div>
            <MathTex tex={charTex} display />
            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div className="rounded-xl bg-black/70 border border-white/10 p-2.5">
                <div className="text-ozzy-dim/75">Trace = λ₁ + λ₂</div>
                <div className="text-ozzy-cyan text-base font-bold tabular-nums">
                  {fmt(eigen.tr)}
                </div>
              </div>
              <div className="rounded-xl bg-black/70 border border-white/10 p-2.5">
                <div className="text-ozzy-dim/75">Det = λ₁ · λ₂</div>
                <div className="text-ozzy-green text-base font-bold tabular-nums">
                  {fmt(eigen.det)}
                </div>
              </div>
            </div>
            {eigen.type === "real" && (
              <div className="flex flex-wrap gap-2 pt-1">
                {eigen.dirs.map((d, idx) => {
                  const snapDeg = Math.round(((Math.atan2(d.vy, d.vx) * 180) / Math.PI + 360) % 360);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setAngleDeg(snapDeg)}
                      className="inline-flex items-center gap-1 rounded-lg border border-ozzy-green/40 bg-ozzy-green/10 px-2.5 py-1 text-xs font-mono text-ozzy-green hover:bg-ozzy-green hover:text-black transition-colors"
                    >
                      <Compass className="w-3 h-3" /> Snap to v{idx + 1} (λ={fmt(d.lambda)})
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function EigenExplorerLabPage() {
  return (
    <Suspense
      fallback={
        <div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">
          Loading Eigenvalues &amp; Eigenvectors Lab...
        </div>
      }
    >
      <EigenExplorerLabInner />
    </Suspense>
  );
}
