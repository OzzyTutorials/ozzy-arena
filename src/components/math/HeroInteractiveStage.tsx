"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { ArrowRight, Lock, Unlock } from "lucide-react";
import {
  isSparseCornerLock,
  l1Radius,
  l2Radius,
  quadraticLoss,
  rssContourGeometry,
  solveLasso2D,
  solveRidge2D,
  type ContourGeometry,
  type Vec2,
} from "@/lib/regularization";
import { OZZY_COLORS } from "@/lib/theme";

type StageMode = "lasso" | "projection";

const W = 380;
const H = 264;
const CX = 186;
const CY = 136;
const SCALE = 48; // px per math unit

const Q11 = 1.6;
const Q12 = 0.7;
const Q22 = 1.2;
const LAMBDA = 2.0;

const BASIS_U: Vec2 = [2.4, 0.75];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function roundStep(v: number, step = 0.05): number {
  const r = Math.round(v / step) * step;
  return Object.is(r, -0) ? 0 : Number(r.toFixed(2));
}

function toSvg(x: number, y: number): { sx: number; sy: number } {
  return { sx: CX + x * SCALE, sy: CY - y * SCALE };
}

function fromSvg(sx: number, sy: number): Vec2 {
  return [
    clamp(roundStep((sx - CX) / SCALE, 0.05), -2.9, 3.0),
    clamp(roundStep((CY - sy) / SCALE, 0.05), -2.2, 2.3),
  ];
}

function contourPathD(geom: ContourGeometry): string | null {
  if (geom.kind !== "ellipse" || geom.points.length === 0) return null;
  return (
    geom.points
      .map((pt, i) => {
        const { sx, sy } = toSvg(pt[0], pt[1]);
        return `${i === 0 ? "M" : "L"}${sx.toFixed(1)},${sy.toFixed(1)}`;
      })
      .join(" ") + " Z"
  );
}

function fmt(v: number): string {
  if (Math.abs(v) < 1e-9 || Object.is(v, -0)) return "0.00";
  return v.toFixed(2);
}

export function HeroInteractiveStage() {
  const [mode, setMode] = useState<StageMode>("lasso");
  const [ols, setOls] = useState<Vec2>([2.4, 0.9]);
  const [vecV, setVecV] = useState<Vec2>([1.25, 2.15]);
  const [dragging, setDragging] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const lassoMath = useMemo(() => {
    const ridge = solveRidge2D(ols, Q11, Q12, Q22, LAMBDA);
    const lasso = solveLasso2D(ols, Q11, Q12, Q22, LAMBDA);
    const ridgeR = l2Radius(ridge);
    const lassoR = l1Radius(lasso);
    const ridgeLoss = quadraticLoss(ols, Q11, Q12, Q22, ridge);
    const lassoLoss = quadraticLoss(ols, Q11, Q12, Q22, lasso);
    const lassoContour = rssContourGeometry(ols, Q11, Q12, Q22, lassoLoss, 72, 10);
    const guideContour = rssContourGeometry(
      ols,
      Q11,
      Q12,
      Q22,
      Math.max(lassoLoss * 0.4, ridgeLoss * 0.45, 0.2),
      64,
      10
    );
    const cornerLock = isSparseCornerLock(ridge, lasso);
    const allZero = Math.abs(lasso[0]) < 1e-9 && Math.abs(lasso[1]) < 1e-9;
    return {
      ridge,
      lasso,
      ridgeR,
      lassoR,
      lassoContour,
      guideContour,
      cornerLock,
      allZero,
    };
  }, [ols]);

  const projMath = useMemo(() => {
    const uu = BASIS_U[0] * BASIS_U[0] + BASIS_U[1] * BASIS_U[1];
    const uv = BASIS_U[0] * vecV[0] + BASIS_U[1] * vecV[1];
    const c = uv / uu;
    const proj: Vec2 = [c * BASIS_U[0], c * BASIS_U[1]];
    const res: Vec2 = [vecV[0] - proj[0], vecV[1] - proj[1]];
    const resNorm = Math.hypot(res[0], res[1]);
    const dotCheck = BASIS_U[0] * res[0] + BASIS_U[1] * res[1];
    const uNorm = Math.sqrt(uu);
    const uUnit: Vec2 = [BASIS_U[0] / uNorm, BASIS_U[1] / uNorm];
    const rUnit: Vec2 = resNorm > 1e-4 ? [res[0] / resNorm, res[1] / resNorm] : [-uUnit[1], uUnit[0]];
    const sq = 0.24;
    const sign = c >= 0 ? -1 : 1;
    const m1 = toSvg(proj[0] + sign * uUnit[0] * sq, proj[1] + sign * uUnit[1] * sq);
    const m2 = toSvg(
      proj[0] + sign * uUnit[0] * sq + rUnit[0] * sq,
      proj[1] + sign * uUnit[1] * sq + rUnit[1] * sq
    );
    const m3 = toSvg(proj[0] + rUnit[0] * sq, proj[1] + rUnit[1] * sq);
    return { proj, res, resNorm, dotCheck, rightAnglePts: `${m1.sx.toFixed(1)},${m1.sy.toFixed(1)} ${m2.sx.toFixed(1)},${m2.sy.toFixed(1)} ${m3.sx.toFixed(1)},${m3.sy.toFixed(1)}`, showAngle: resNorm > 0.22 };
  }, [vecV]);

  const updateFromPointer = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * W;
    const sy = ((e.clientY - rect.top) / rect.height) * H;
    const next = fromSvg(sx, sy);
    if (mode === "lasso") setOls(next);
    else setVecV(next);
  };

  const handleKeyDown = (e: React.KeyboardEvent<SVGCircleElement>) => {
    const step = e.shiftKey ? 0.25 : 0.1;
    let dx = 0;
    let dy = 0;
    if (e.key === "ArrowLeft") dx = -step;
    else if (e.key === "ArrowRight") dx = step;
    else if (e.key === "ArrowUp") dy = step;
    else if (e.key === "ArrowDown") dy = -step;
    else return;
    e.preventDefault();
    if (mode === "lasso") {
      setOls(([x, y]) => [clamp(roundStep(x + dx), -2.9, 3.0), clamp(roundStep(y + dy), -2.2, 2.3)]);
    } else {
      setVecV(([x, y]) => [clamp(roundStep(x + dx), -2.9, 3.0), clamp(roundStep(y + dy), -2.2, 2.3)]);
    }
  };

  const origin = toSvg(0, 0);
  const olsPt = toSvg(ols[0], ols[1]);
  const ridgePt = toSvg(lassoMath.ridge[0], lassoMath.ridge[1]);
  const lassoPt = toSvg(lassoMath.lasso[0], lassoMath.lasso[1]);
  const dPts = [
    toSvg(lassoMath.lassoR, 0),
    toSvg(0, lassoMath.lassoR),
    toSvg(-lassoMath.lassoR, 0),
    toSvg(0, -lassoMath.lassoR),
  ]
    .map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`)
    .join(" ");

  const uPt = toSvg(BASIS_U[0], BASIS_U[1]);
  const vPt = toSvg(vecV[0], vecV[1]);
  const pPt = toSvg(projMath.proj[0], projMath.proj[1]);

  const activePoint = mode === "lasso" ? ols : vecV;
  const activeSvgPt = mode === "lasso" ? olsPt : vPt;

  return (
    <div className="ozzy-stage rounded-2xl p-3 sm:p-4 space-y-3 min-w-0">
      {/* Compact mode switch */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="inline-flex rounded-lg border border-white/10 bg-ozzy-panel p-0.5 text-[11px] font-mono"
          role="group"
          aria-label="Hero interactive mode"
        >
          <button
            type="button"
            aria-pressed={mode === "lasso"}
            onClick={() => setMode("lasso")}
            className={`min-h-[34px] rounded-md px-2.5 py-1 font-medium transition-colors ${
              mode === "lasso"
                ? "bg-ozzy-elevated text-white border border-white/15"
                : "text-ozzy-dim hover:text-white border border-transparent"
            }`}
          >
            Lasso Zero-Snap
          </button>
          <button
            type="button"
            aria-pressed={mode === "projection"}
            onClick={() => setMode("projection")}
            className={`min-h-[34px] rounded-md px-2.5 py-1 font-medium transition-colors ${
              mode === "projection"
                ? "bg-ozzy-elevated text-white border border-white/15"
                : "text-ozzy-dim hover:text-white border border-transparent"
            }`}
          >
            Orthogonal Projection
          </button>
        </div>

        <span className="text-[11px] font-mono text-ozzy-dim">
          Drag coral handle
        </span>
      </div>

      {/* Live geometric SVG */}
      <div className="rounded-xl overflow-hidden bg-ozzy-stage" style={{ touchAction: "none" }}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={
            mode === "lasso"
              ? `Interactive Ridge versus Lasso geometry preview. Unpenalized OLS at (${fmt(ols[0])}, ${fmt(ols[1])}), Ridge at (${fmt(lassoMath.ridge[0])}, ${fmt(lassoMath.ridge[1])}), Lasso at (${fmt(lassoMath.lasso[0])}, ${fmt(lassoMath.lasso[1])}).`
              : `Interactive orthogonal projection preview. Vector v at (${fmt(vecV[0])}, ${fmt(vecV[1])}) projects orthogonally onto basis vector u with residual norm ${fmt(projMath.resNorm)}.`
          }
          className="w-full h-auto block select-none"
          style={{ touchAction: "none" }}
          onPointerMove={(e) => {
            if (dragging) updateFromPointer(e);
          }}
          onPointerUp={() => setDragging(false)}
          onPointerCancel={() => setDragging(false)}
          onPointerLeave={() => setDragging(false)}
        >
          {/* Quiet subtle grid */}
          {[-3, -2, -1, 0, 1, 2, 3].map((k) => {
            const x = CX + k * SCALE;
            const isAxis = k === 0;
            return (
              <line
                key={`v${k}`}
                x1={x}
                y1={12}
                x2={x}
                y2={H - 12}
                stroke={isAxis ? "rgba(236, 242, 250, 0.24)" : "rgba(148, 163, 184, 0.08)"}
                strokeWidth={isAxis ? 1.25 : 1}
              />
            );
          })}
          {[-2, -1, 0, 1, 2].map((k) => {
            const y = CY - k * SCALE;
            const isAxis = k === 0;
            return (
              <line
                key={`h${k}`}
                x1={14}
                y1={y}
                x2={W - 14}
                y2={y}
                stroke={isAxis ? "rgba(236, 242, 250, 0.24)" : "rgba(148, 163, 184, 0.08)"}
                strokeWidth={isAxis ? 1.25 : 1}
              />
            );
          })}

          {mode === "lasso" ? (
            <>
              {/* RSS guide + active tangent ellipse */}
              {(() => {
                const gD = contourPathD(lassoMath.guideContour);
                const lD = contourPathD(lassoMath.lassoContour);
                return (
                  <>
                    {gD && (
                      <path
                        d={gD}
                        fill="none"
                        stroke="rgba(255, 92, 138, 0.16)"
                        strokeWidth={1}
                      />
                    )}
                    {lD && (
                      <path
                        d={lD}
                        fill="none"
                        stroke={OZZY_COLORS.green}
                        strokeOpacity={0.48}
                        strokeWidth={1.4}
                        strokeDasharray="4 3"
                      />
                    )}
                  </>
                );
              })()}

              {/* L2 Ridge circle */}
              {lassoMath.ridgeR > 0.02 && (
                <>
                  <circle
                    cx={origin.sx}
                    cy={origin.sy}
                    r={lassoMath.ridgeR * SCALE}
                    fill="rgba(0, 217, 255, 0.07)"
                    stroke={OZZY_COLORS.cyan}
                    strokeOpacity={0.2}
                    strokeWidth={8}
                  />
                  <circle
                    cx={origin.sx}
                    cy={origin.sy}
                    r={lassoMath.ridgeR * SCALE}
                    fill="none"
                    stroke={OZZY_COLORS.cyan}
                    strokeWidth={2.2}
                  />
                </>
              )}

              {/* L1 Lasso diamond */}
              {lassoMath.lassoR > 0.02 && (
                <>
                  <polygon
                    points={dPts}
                    fill="rgba(0, 255, 136, 0.07)"
                    stroke={OZZY_COLORS.green}
                    strokeOpacity={0.2}
                    strokeWidth={8}
                    strokeLinejoin="round"
                  />
                  <polygon
                    points={dPts}
                    fill="none"
                    stroke={OZZY_COLORS.green}
                    strokeWidth={2.2}
                  />
                </>
              )}

              {/* Connectors */}
              <line
                x1={olsPt.sx}
                y1={olsPt.sy}
                x2={ridgePt.sx}
                y2={ridgePt.sy}
                stroke={OZZY_COLORS.cyan}
                strokeOpacity={0.35}
                strokeDasharray="2 3"
              />
              <line
                x1={olsPt.sx}
                y1={olsPt.sy}
                x2={lassoPt.sx}
                y2={lassoPt.sy}
                stroke={OZZY_COLORS.green}
                strokeOpacity={0.35}
                strokeDasharray="2 3"
              />

              {/* Ridge dot & Lasso diamond */}
              <circle
                cx={ridgePt.sx}
                cy={ridgePt.sy}
                r={5.5}
                fill={OZZY_COLORS.cyan}
                stroke={OZZY_COLORS.bg}
                strokeWidth={1.8}
              />
              <text
                x={clamp(ridgePt.sx + 10, 24, W - 28)}
                y={clamp(ridgePt.sy - 10, 20, H - 14)}
                textAnchor="start"
                fill={OZZY_COLORS.cyan}
                stroke={OZZY_COLORS.bg}
                strokeWidth={4}
                strokeLinejoin="round"
                style={{ paintOrder: "stroke" }}
                fontSize="10.5"
                fontWeight="700"
                fontFamily="var(--font-jetbrains-mono)"
              >
                L₂
              </text>

              {(lassoMath.cornerLock || lassoMath.allZero) && (
                <circle
                  cx={lassoPt.sx}
                  cy={lassoPt.sy}
                  r={13}
                  fill="none"
                  stroke={OZZY_COLORS.green}
                  strokeOpacity={0.65}
                  strokeWidth={1.6}
                  strokeDasharray="3 2"
                />
              )}
              <polygon
                points={`${lassoPt.sx},${lassoPt.sy - 7} ${lassoPt.sx + 7},${lassoPt.sy} ${lassoPt.sx},${lassoPt.sy + 7} ${lassoPt.sx - 7},${lassoPt.sy}`}
                fill={OZZY_COLORS.green}
                stroke={OZZY_COLORS.bg}
                strokeWidth={1.8}
              />
              <text
                x={clamp(lassoPt.sx + 10, 26, W - 52)}
                y={clamp(lassoPt.sy + 18, 22, H - 14)}
                fill={OZZY_COLORS.green}
                fontSize="10.5"
                fontWeight="700"
                fontFamily="var(--font-jetbrains-mono)"
              >
                L₁{lassoMath.cornerLock ? " (0!)" : ""}
              </text>

              <text
                x={W - 18}
                y={CY - 8}
                textAnchor="end"
                fill={OZZY_COLORS.dim}
                fontSize="11"
                fontFamily="var(--font-jetbrains-mono)"
              >
                β₁
              </text>
              <text
                x={CX + 8}
                y={24}
                fill={OZZY_COLORS.dim}
                fontSize="11"
                fontFamily="var(--font-jetbrains-mono)"
              >
                β₂
              </text>
            </>
          ) : (
            <>
              {/* Infinite span line of u */}
              <line
                x1={toSvg(-BASIS_U[0] * 1.8, -BASIS_U[1] * 1.8).sx}
                y1={toSvg(-BASIS_U[0] * 1.8, -BASIS_U[1] * 1.8).sy}
                x2={toSvg(BASIS_U[0] * 1.8, BASIS_U[1] * 1.8).sx}
                y2={toSvg(BASIS_U[0] * 1.8, BASIS_U[1] * 1.8).sy}
                stroke={OZZY_COLORS.cyan}
                strokeOpacity={0.22}
                strokeWidth={1.4}
                strokeDasharray="4 4"
              />

              {/* Right-angle marker */}
              {projMath.showAngle && (
                <polyline
                  points={projMath.rightAnglePts}
                  fill="none"
                  stroke={OZZY_COLORS.white}
                  strokeOpacity={0.65}
                  strokeWidth={1.4}
                />
              )}

              {/* Residual vector e = v - proj_u(v) */}
              <line
                x1={pPt.sx}
                y1={pPt.sy}
                x2={vPt.sx}
                y2={vPt.sy}
                stroke={OZZY_COLORS.coral}
                strokeWidth={2.2}
                strokeDasharray="5 4"
              />

              {/* Basis vector u (cyan halo + core) */}
              <line
                x1={origin.sx}
                y1={origin.sy}
                x2={uPt.sx}
                y2={uPt.sy}
                stroke={OZZY_COLORS.cyan}
                strokeOpacity={0.2}
                strokeWidth={9}
                strokeLinecap="round"
              />
              <line
                x1={origin.sx}
                y1={origin.sy}
                x2={uPt.sx}
                y2={uPt.sy}
                stroke={OZZY_COLORS.cyan}
                strokeWidth={2.6}
                strokeLinecap="round"
              />
              <circle cx={uPt.sx} cy={uPt.sy} r={4.5} fill={OZZY_COLORS.cyan} />
              <text
                x={clamp(uPt.sx + 8, 22, W - 26)}
                y={clamp(uPt.sy + 14, 22, H - 14)}
                fill={OZZY_COLORS.cyan}
                fontSize="11"
                fontWeight="700"
                fontFamily="var(--font-jetbrains-mono)"
              >
                u
              </text>

              {/* Orthogonal projection vector (green) */}
              <line
                x1={origin.sx}
                y1={origin.sy}
                x2={pPt.sx}
                y2={pPt.sy}
                stroke={OZZY_COLORS.green}
                strokeOpacity={0.22}
                strokeWidth={9}
                strokeLinecap="round"
              />
              <line
                x1={origin.sx}
                y1={origin.sy}
                x2={pPt.sx}
                y2={pPt.sy}
                stroke={OZZY_COLORS.green}
                strokeWidth={2.8}
                strokeLinecap="round"
              />
              <circle
                cx={pPt.sx}
                cy={pPt.sy}
                r={5.5}
                fill={OZZY_COLORS.green}
                stroke={OZZY_COLORS.bg}
                strokeWidth={1.6}
              />
              <text
                x={clamp(pPt.sx + 6, 22, W - 52)}
                y={clamp(pPt.sy + 18, 22, H - 12)}
                fill={OZZY_COLORS.green}
                fontSize="10.5"
                fontWeight="700"
                fontFamily="var(--font-jetbrains-mono)"
              >
                proj_u(v)
              </text>

              {/* Vector v (soft white) */}
              <line
                x1={origin.sx}
                y1={origin.sy}
                x2={vPt.sx}
                y2={vPt.sy}
                stroke={OZZY_COLORS.white}
                strokeWidth={2.2}
                strokeLinecap="round"
              />
            </>
          )}

          {/* Shared draggable coral handle */}
          <g>
            <circle
              cx={activeSvgPt.sx}
              cy={activeSvgPt.sy}
              r={7}
              fill={OZZY_COLORS.coral}
              stroke={OZZY_COLORS.white}
              strokeWidth={2}
            />
            <text
              x={clamp(activeSvgPt.sx + 10, 26, W - 54)}
              y={clamp(activeSvgPt.sy - 10, 22, H - 14)}
              fill={OZZY_COLORS.coral}
              fontSize="11"
              fontWeight="700"
              fontFamily="var(--font-jetbrains-mono)"
            >
              {mode === "lasso" ? "β_OLS" : "v"}
            </text>
            <circle
              cx={activeSvgPt.sx}
              cy={activeSvgPt.sy}
              r={26}
              fill="transparent"
              role="slider"
              tabIndex={0}
              aria-label={
                mode === "lasso"
                  ? `Drag or use arrow keys to move β_OLS, currently (${fmt(activePoint[0])}, ${fmt(activePoint[1])})`
                  : `Drag or use arrow keys to move vector v, currently (${fmt(activePoint[0])}, ${fmt(activePoint[1])})`
              }
              aria-valuemin={-2.9}
              aria-valuemax={3.0}
              aria-valuenow={activePoint[0]}
              aria-valuetext={`${fmt(activePoint[0])}, ${fmt(activePoint[1])}`}
              className={dragging ? "cursor-grabbing" : "cursor-grab"}
              onKeyDown={handleKeyDown}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setDragging(true);
              }}
            />
          </g>
        </svg>
      </div>

      {/* Live readout & lab deep-link */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] font-mono tabular-nums">
        {mode === "lasso" ? (
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-semibold ${
                lassoMath.cornerLock || lassoMath.allZero
                  ? "border-ozzy-green/45 bg-ozzy-green/10 text-ozzy-green"
                  : "border-white/15 bg-ozzy-panel text-ozzy-dim"
              }`}
            >
              {lassoMath.cornerLock ? (
                <>
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  SPARSE LOCK: {Math.abs(lassoMath.lasso[1]) < 1e-9 ? "β₂ = 0" : "β₁ = 0"}
                </>
              ) : lassoMath.allZero ? (
                <>
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  ALL-ZERO LOCK
                </>
              ) : (
                <>
                  <Unlock className="w-3 h-3" aria-hidden="true" />
                  INTERIOR ACTIVE
                </>
              )}
            </span>
            <span className="text-ozzy-dim">
              L₁=({fmt(lassoMath.lasso[0])},{fmt(lassoMath.lasso[1])})
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-md border border-ozzy-green/40 bg-ozzy-green/10 px-2 py-0.5 font-semibold text-ozzy-green">
              u·e = {Math.abs(projMath.dotCheck) < 1e-10 ? "0.00" : fmt(projMath.dotCheck)}
            </span>
            <span className="text-ozzy-dim">
              ‖e‖₂ = <strong className="text-ozzy-coral">{fmt(projMath.resNorm)}</strong>
            </span>
          </div>
        )}

        <Link
          href={mode === "lasso" ? "/lab/ridge-lasso-geometry" : "/lab/orthogonality-projections"}
          className="inline-flex items-center gap-1 text-ozzy-cyan hover:underline font-semibold whitespace-nowrap"
        >
          Open full lab <ArrowRight className="w-3 h-3" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
