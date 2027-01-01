"use client";
import {pilots} from "@/lib/pilots";
import {QueryStage} from "@/components/pilot/Common";
import {RidgeLab} from "@/components/pilot/Ridge";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useRef, useState } from "react";
import { ArrowRight, Lock, Unlock } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { LabHeader, LabProofDrawer } from "@/components/shell/LabStage";
import { classroomPath, readDecimal, readSlider } from "@/lib/classroom";
import {
  REGULARIZATION_PRESETS,
  REGULARIZATION_PRESET_ORDER,
  computeLassoRegime,
  computeRegularizationPath,
  conditionNumber2D,
  correlationFromQ,
  isSparseCornerLock,
  l1Radius,
  l2Radius,
  lassoZeroThreshold,
  quadraticLoss,
  rssContourGeometry,
  solveLasso2D,
  solveRidge2D,
  verifyLassoKKT,
  type ContourGeometry,
  type RegularizationPresetId,
  type Vec2,
} from "@/lib/regularization";
import { OZZY_COLORS } from "@/lib/theme";

const DOMAIN = 3.2;
const OLS_LIMIT = 2.8;
const BALL_SIZE = 420;
const BALL_PAD = 36;
const PATH_W = 420;
const PATH_H = 340;
const PATH_PAD_L = 48;
const PATH_PAD_R = 24;
const PATH_PAD_T = 26;
const PATH_PAD_B = 40;

function isPresetId(val: string | null): val is RegularizationPresetId {
  return (
    val !== null &&
    Object.prototype.hasOwnProperty.call(REGULARIZATION_PRESETS, val)
  );
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function roundStep(v: number, step: number): number {
  const rounded = Math.round(v / step) * step;
  return Object.is(rounded, -0) ? 0 : Number(rounded.toFixed(4));
}

function fmtExact(v: number, digits = 2): string {
  if (v === 0 || Object.is(v, -0)) return "0";
  if (Math.abs(v) < 1e-12) return "0";
  return Number(v.toFixed(digits)).toFixed(digits);
}

function fmtSci(v: number): string {
  if (v === 0) return "0";
  if (v < 1e-4) return v.toExponential(1);
  return v.toFixed(5);
}

function toBallSvg(x: number, y: number): { sx: number; sy: number } {
  const span = BALL_SIZE - 2 * BALL_PAD;
  return {
    sx: BALL_PAD + ((x + DOMAIN) / (2 * DOMAIN)) * span,
    sy: BALL_SIZE - BALL_PAD - ((y + DOMAIN) / (2 * DOMAIN)) * span,
  };
}

function fromBallSvg(sx: number, sy: number): Vec2 {
  const span = BALL_SIZE - 2 * BALL_PAD;
  const x = ((sx - BALL_PAD) / span) * (2 * DOMAIN) - DOMAIN;
  const y = ((BALL_SIZE - BALL_PAD - sy) / span) * (2 * DOMAIN) - DOMAIN;
  return [
    clamp(roundStep(x, 0.05), -OLS_LIMIT, OLS_LIMIT),
    clamp(roundStep(y, 0.05), -OLS_LIMIT, OLS_LIMIT),
  ];
}

function contourPathD(geom: ContourGeometry): string | null {
  if (geom.kind !== "ellipse" || geom.points.length === 0) return null;
  return (
    geom.points
      .map((pt, i) => {
        const { sx, sy } = toBallSvg(pt[0], pt[1]);
        return `${i === 0 ? "M" : "L"}${sx.toFixed(1)},${sy.toFixed(1)}`;
      })
      .join(" ") + " Z"
  );
}

function validCustomQ(
  q11: number,
  q12: number,
  q22: number
): boolean {
  if (q11 < 0.2 || q11 > 4 || q22 < 0.2 || q22 > 4) return false;
  const det = q11 * q22 - q12 * q12;
  return det >= -1e-9;
}

function parseInitialState(query: URLSearchParams) {
  const rawPreset = query.get("preset");
  const presetId: RegularizationPresetId = isPresetId(rawPreset)
    ? rawPreset
    : "diamond-corner";
  const base = REGULARIZATION_PRESETS[presetId];

  const b1 = readSlider(query.get("b1"), -OLS_LIMIT, OLS_LIMIT, 0.05, base.ols[0]);
  const b2 = readSlider(query.get("b2"), -OLS_LIMIT, OLS_LIMIT, 0.05, base.ols[1]);

  const rawQ11 = readDecimal(query.get("q11") ?? "");
  const rawQ12 = readDecimal(query.get("q12") ?? "");
  const rawQ22 = readDecimal(query.get("q22") ?? "");
  let q11 = base.q11;
  let q12 = base.q12;
  let q22 = base.q22;
  if (
    rawQ11 !== null &&
    rawQ12 !== null &&
    rawQ22 !== null &&
    validCustomQ(rawQ11, rawQ12, rawQ22)
  ) {
    q11 = rawQ11;
    q12 = rawQ12;
    q22 = rawQ22;
  }

  const rawLambda = readDecimal(query.get("lambda") ?? "");
  const lambda =
    rawLambda !== null && rawLambda >= 0 && rawLambda <= 25
      ? roundStep(rawLambda, 0.01)
      : base.lambda;

  return {
    presetId,
    ols: [b1, b2] as Vec2,
    q11,
    q12,
    q22,
    lambda,
    stageMode: query.get("stage") === "1",
    embed: query.get("embed") === "1",
  };
}

function clampLabel(x: number, y: number, padX = 36, padY = 16): { x: number; y: number } {
  return {
    x: clamp(x, padX, BALL_SIZE - padX),
    y: clamp(y, padY, BALL_SIZE - padY),
  };
}

function RidgeLassoGeometryLabInner() {
  const query = useSearchParams();
  const initial = useMemo(() => parseInitialState(query), [query]);

  const [presetId, setPresetId] = useState<RegularizationPresetId>(initial.presetId);
  const [ols, setOls] = useState<Vec2>(initial.ols);
  const [q11, setQ11] = useState(initial.q11);
  const [q12, setQ12] = useState(initial.q12);
  const [q22, setQ22] = useState(initial.q22);
  const [lambda, setLambda] = useState(initial.lambda);
  const [stageMode, setStageMode] = useState(initial.stageMode);
  const [draggingOls, setDraggingOls] = useState(false);
  const [draggingPath, setDraggingPath] = useState(false);

  const ballSvgRef = useRef<SVGSVGElement | null>(null);
  const pathSvgRef = useRef<SVGSVGElement | null>(null);
  const embed = initial.embed;

  const applyPreset = (id: RegularizationPresetId) => {
    const p = REGULARIZATION_PRESETS[id];
    setPresetId(id);
    setOls([p.ols[0], p.ols[1]]);
    setQ11(p.q11);
    setQ12(p.q12);
    setQ22(p.q22);
    setLambda(p.lambda);
  };

  const resetAll = () => applyPreset(presetId);

  const corr = correlationFromQ(q11, q12, q22) ?? 0;
  const setCorrelation = (nextR: number) => {
    const clampedR = clamp(roundStep(nextR, 0.01), -1, 1);
    const nextQ12 = clampedR * Math.sqrt(q11 * q22);
    setQ12(nextQ12);
  };

  const setDiagCurvature = (which: "q11" | "q22", val: number) => {
    const clampedVal = clamp(roundStep(val, 0.1), 0.2, 4.0);
    const nextQ11 = which === "q11" ? clampedVal : q11;
    const nextQ22 = which === "q22" ? clampedVal : q22;
    setQ11(nextQ11);
    setQ22(nextQ22);
    setQ12(clamp(corr, -1, 1) * Math.sqrt(nextQ11 * nextQ22));
  };

  // Exact analytical math
  const lambdaMax = useMemo(
    () => lassoZeroThreshold(ols, q11, q12, q22),
    [ols, q11, q12, q22]
  );
  const sliderMaxLambda = useMemo(() => {
    const baseMax = lambdaMax > 0 ? Math.ceil(lambdaMax * 1.15 * 20) / 20 : 2;
    return Math.max(baseMax, 1, lambda);
  }, [lambdaMax, lambda]);

  const ridge = useMemo(
    () => solveRidge2D(ols, q11, q12, q22, lambda),
    [ols, q11, q12, q22, lambda]
  );
  const lasso = useMemo(
    () => solveLasso2D(ols, q11, q12, q22, lambda),
    [ols, q11, q12, q22, lambda]
  );
  const kkt = useMemo(
    () => verifyLassoKKT(ols, q11, q12, q22, lambda, lasso),
    [ols, q11, q12, q22, lambda, lasso]
  );
  const path = useMemo(
    () => computeRegularizationPath(ols, q11, q12, q22, 80),
    [ols, q11, q12, q22]
  );

  const ridgeRad = l2Radius(ridge);
  const lassoRad = l1Radius(lasso);
  const ridgeLoss = quadraticLoss(ols, q11, q12, q22, ridge);
  const lassoLoss = quadraticLoss(ols, q11, q12, q22, lasso);
  const condNum = conditionNumber2D(q11, q12, q22);
  const lassoRegime = computeLassoRegime(lasso);
  const cornerLock = isSparseCornerLock(ridge, lasso);
  const allZeroLock = lassoRegime === "zero" && lambdaMax > 0;
  const isOrthonormal = Math.abs(q11 - 1) < 1e-9 && Math.abs(q22 - 1) < 1e-9 && Math.abs(q12) < 1e-9;

  // Contour geometries
  const ridgeContour = useMemo(
    () => rssContourGeometry(ols, q11, q12, q22, ridgeLoss, 96, 10),
    [ols, q11, q12, q22, ridgeLoss]
  );
  const lassoContour = useMemo(
    () => rssContourGeometry(ols, q11, q12, q22, lassoLoss, 96, 10),
    [ols, q11, q12, q22, lassoLoss]
  );
  const guideContours = useMemo(() => {
    const refLevel = Math.max(ridgeLoss, lassoLoss, 0.4);
    return [0.25, 0.6, 1.5].map((mult) =>
      rssContourGeometry(ols, q11, q12, q22, refLevel * mult, 84, 10)
    );
  }, [ols, q11, q12, q22, ridgeLoss, lassoLoss]);

  // Drag handlers for OLS optimum
  const updateOlsFromPointer = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!ballSvgRef.current) return;
    const rect = ballSvgRef.current.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * BALL_SIZE;
    const sy = ((e.clientY - rect.top) / rect.height) * BALL_SIZE;
    setOls(fromBallSvg(sx, sy));
  };

  const handleOlsKeyDown = (e: React.KeyboardEvent<SVGCircleElement>) => {
    const step = e.shiftKey ? 0.25 : 0.05;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setOls(([x, y]) => [clamp(roundStep(x - step, 0.05), -OLS_LIMIT, OLS_LIMIT), y]);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setOls(([x, y]) => [clamp(roundStep(x + step, 0.05), -OLS_LIMIT, OLS_LIMIT), y]);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setOls(([x, y]) => [x, clamp(roundStep(y + step, 0.05), -OLS_LIMIT, OLS_LIMIT)]);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setOls(([x, y]) => [x, clamp(roundStep(y - step, 0.05), -OLS_LIMIT, OLS_LIMIT)]);
    }
  };

  // Drag/click scrub on shrinkage path SVG
  const updateLambdaFromPathPointer = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!pathSvgRef.current) return;
    const rect = pathSvgRef.current.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * PATH_W;
    const innerW = PATH_W - PATH_PAD_L - PATH_PAD_R;
    const frac = clamp((sx - PATH_PAD_L) / innerW, 0, 1);
    setLambda(roundStep(frac * path.maxLambda, 0.01));
  };

  // SVG coordinates for Constraint Ball
  const originSvg = toBallSvg(0, 0);
  const olsSvg = toBallSvg(ols[0], ols[1]);
  const ridgeSvg = toBallSvg(ridge[0], ridge[1]);
  const lassoSvg = toBallSvg(lasso[0], lasso[1]);
  const unitScale = (BALL_SIZE - 2 * BALL_PAD) / (2 * DOMAIN);
  const ridgeCircleR = ridgeRad * unitScale;

  const diamondPoints = [
    toBallSvg(lassoRad, 0),
    toBallSvg(0, lassoRad),
    toBallSvg(-lassoRad, 0),
    toBallSvg(0, -lassoRad),
  ]
    .map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`)
    .join(" ");

  const olsLabel = clampLabel(olsSvg.sx + 10, olsSvg.sy - 14, 46, 18);
  const ridgeLabel = clampLabel(
    ridgeSvg.sx + (ridgeSvg.sx >= originSvg.sx ? -58 : 10),
    ridgeSvg.sy - 12,
    46,
    18
  );
  const lassoLabel = clampLabel(
    lassoSvg.sx + 10,
    lassoSvg.sy + 20,
    48,
    18
  );

  // Path plot scales
  const pathInnerW = PATH_W - PATH_PAD_L - PATH_PAD_R;
  const pathInnerH = PATH_H - PATH_PAD_T - PATH_PAD_B;
  const yExtent = useMemo(() => {
    let minY = Math.min(0, ols[0], ols[1]);
    let maxY = Math.max(0, ols[0], ols[1]);
    for (const pt of path.points) {
      minY = Math.min(minY, pt.ridge[0], pt.ridge[1], pt.lasso[0], pt.lasso[1]);
      maxY = Math.max(maxY, pt.ridge[0], pt.ridge[1], pt.lasso[0], pt.lasso[1]);
    }
    const span = Math.max(maxY - minY, 1);
    const pad = span * 0.14;
    return { min: minY - pad, max: maxY + pad };
  }, [path.points, ols]);

  const toPathX = (lam: number) =>
    PATH_PAD_L + (clamp(lam, 0, path.maxLambda) / path.maxLambda) * pathInnerW;
  const toPathY = (val: number) =>
    PATH_PAD_T + ((yExtent.max - val) / (yExtent.max - yExtent.min)) * pathInnerH;

  const polylineFor = (
    pick: (pt: (typeof path.points)[number]) => number
  ): string =>
    path.points
      .map((pt) => `${toPathX(pt.lambda).toFixed(1)},${toPathY(pick(pt)).toFixed(1)}`)
      .join(" ");

  const activeLamX = toPathX(lambda);
  const lamMaxX = path.lambdaMax > 0 ? toPathX(path.lambdaMax) : null;
  const zeroY = toPathY(0);

  // Deep-link serialization
  const stateParams = new URLSearchParams();
  stateParams.set("preset", presetId);
  stateParams.set("b1", String(ols[0]));
  stateParams.set("b2", String(ols[1]));
  stateParams.set("q11", String(roundStep(q11, 0.01)));
  stateParams.set("q12", String(roundStep(q12, 0.001)));
  stateParams.set("q22", String(roundStep(q22, 0.01)));
  stateParams.set("lambda", String(roundStep(lambda, 0.01)));
  if (stageMode) stateParams.set("stage", "1");
  const statePath = `/lab/ridge-lasso-geometry?${stateParams.toString()}`;
  const drillHref = classroomPath(
    `/drill/regularization-geometry-arena?from=${encodeURIComponent(stateParams.toString())}`,
    embed
  );

  // Formula text for live KaTeX
  const liveFormulaTex = isOrthonormal
    ? `\\hat{\\beta}^{\\text{Lasso}}_i = \\operatorname{sign}(z_i)\\max(|z_i|-\\lambda,\\,0) = (${fmtExact(lasso[0])},\\;${fmtExact(lasso[1])}), \\quad \\hat{\\beta}^{\\text{Ridge}}_i = \\frac{z_i}{1+\\lambda} = (${fmtExact(ridge[0])},\\;${fmtExact(ridge[1])})`
    : `\\hat{\\boldsymbol{\\beta}}^{\\text{Ridge}} = (Q + \\lambda I)^{-1} Q\\hat{\\boldsymbol{\\beta}}_{\\text{OLS}} = \\begin{bmatrix}${fmtExact(ridge[0])}\\\\${fmtExact(ridge[1])}\\end{bmatrix}, \\qquad 0 \\in Q(\\hat{\\boldsymbol{\\beta}}^{\\text{Lasso}} - \\hat{\\boldsymbol{\\beta}}_{\\text{OLS}}) + \\lambda\\,\\partial\\|\\hat{\\boldsymbol{\\beta}}^{\\text{Lasso}}\\|_1`;

  const lockedAxisText =
    lassoRegime === "zero"
      ? "Both weights locked at exact 0 (λ ≥ λ_max)"
      : lassoRegime === "x-only"
      ? "β₂ locked at exact 0 while Ridge keeps both nonzero"
      : lassoRegime === "y-only"
      ? "β₁ locked at exact 0 while Ridge keeps both nonzero"
      : "Both weights active inside quadrants";

  return (
    <div
      data-stage={stageMode ? "true" : "false"}
      className="space-y-5 min-w-0 overflow-x-clip"
    >
      {/* Header */}
      <LabHeader
        trackLabel="BR-4 · Linear Algebra ↔ Data Science"
        drillHref={drillHref}
        drillLabel="Switch to Regularization Drill"
        title="Ridge (L₂) vs. Lasso (L₁) Regularization & Sparsity Geometry"
        subtitle={
          <>
            Drag <strong className="text-ozzy-coral">β_OLS</strong> against the smooth cyan{" "}
            <strong className="text-ozzy-cyan">L₂ disk</strong> and sharp green{" "}
            <strong className="text-ozzy-green">L₁ diamond</strong> to watch exact zero-locking occur at the corners.
          </>
        }
        statePath={statePath}
        stageMode={stageMode}
        onToggleStageMode={() => setStageMode((v) => !v)}
        onReset={resetAll}
      />

      {/* Compact Preset & Corner-Lock Toolbar */}
      <div className="ozzy-panel rounded-2xl px-3.5 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Regularization scenario presets">
            {REGULARIZATION_PRESET_ORDER.map((id) => {
              const preset = REGULARIZATION_PRESETS[id];
              const active = presetId === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => applyPreset(id)}
                  className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-mono font-medium transition-colors motion-reduce:transition-none ${
                    active
                      ? "border-white/25 bg-ozzy-elevated text-white"
                      : "border-white/[0.08] bg-transparent text-ozzy-dim hover:text-white hover:bg-white/[0.04]"
                  }`}
                >
                  {preset.shortLabel}
                </button>
              );
            })}
          </div>
          <span className="hidden xl:inline text-xs text-ozzy-dim truncate">
            {lockedAxisText}
          </span>
        </div>

        <div
          role="status"
          aria-live="polite"
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-mono font-semibold self-start lg:self-auto shrink-0 ${
            cornerLock || allZeroLock
              ? "border-ozzy-green/45 bg-ozzy-green/10 text-ozzy-green"
              : "border-white/15 bg-ozzy-elevated/70 text-ozzy-cyan"
          }`}
        >
          {cornerLock ? (
            <>
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>SPARSE CORNER LOCK</span>
            </>
          ) : allZeroLock ? (
            <>
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>ALL-ZERO LOCK (λ ≥ λ_max)</span>
            </>
          ) : (
            <>
              <Unlock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>BOTH WEIGHTS ACTIVE</span>
            </>
          )}
        </div>
      </div>

      {/* Dual Synchronized SVG Canvases */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
        {/* (a) Constraint Ball & RSS Contour Canvas */}
        <section className="ozzy-panel rounded-2xl p-3.5 space-y-2.5 min-w-0" aria-label="Constraint ball and RSS contour visualization">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <span className="text-ozzy-ink font-semibold">
              (a) Constraint Balls &amp; RSS Contours
            </span>
            <span className="text-ozzy-dim">Drag β_OLS or use arrow keys</span>
          </div>

          <div
            className="ozzy-stage rounded-xl overflow-hidden aspect-square max-h-[430px] mx-auto w-full"
            style={{ touchAction: "none" }}
          >
            <svg
              ref={ballSvgRef}
              role="img"
              aria-label={`Constraint ball plot comparing Ridge L2 circle radius ${ridgeRad.toFixed(2)} at (${fmtExact(ridge[0])}, ${fmtExact(ridge[1])}) with Lasso L1 diamond radius ${lassoRad.toFixed(2)} at (${fmtExact(lasso[0])}, ${fmtExact(lasso[1])}) around β_OLS = (${fmtExact(ols[0])}, ${fmtExact(ols[1])}). ${lockedAxisText}.`}
              viewBox={`0 0 ${BALL_SIZE} ${BALL_SIZE}`}
              className="w-full h-full select-none"
              style={{ touchAction: "none" }}
              onPointerMove={(e) => {
                if (draggingOls) updateOlsFromPointer(e);
              }}
              onPointerUp={() => setDraggingOls(false)}
              onPointerCancel={() => setDraggingOls(false)}
              onPointerLeave={() => setDraggingOls(false)}
            >
              <defs>
                <clipPath id="rl-ball-clip">
                  <rect
                    x={BALL_PAD}
                    y={BALL_PAD}
                    width={BALL_SIZE - 2 * BALL_PAD}
                    height={BALL_SIZE - 2 * BALL_PAD}
                  />
                </clipPath>
              </defs>

              {/* Coordinate Grid */}
              {[-3, -2, -1, 0, 1, 2, 3].map((k) => {
                const vx = toBallSvg(k, 0).sx;
                const hy = toBallSvg(0, k).sy;
                const isAxis = k === 0;
                return (
                  <g key={k}>
                    <line
                      x1={vx}
                      y1={BALL_PAD}
                      x2={vx}
                      y2={BALL_SIZE - BALL_PAD}
                      stroke={isAxis ? "rgba(255,255,255,0.4)" : "rgba(0,217,255,0.10)"}
                      strokeWidth={isAxis ? 1.4 : 1}
                    />
                    <line
                      x1={BALL_PAD}
                      y1={hy}
                      x2={BALL_SIZE - BALL_PAD}
                      y2={hy}
                      stroke={isAxis ? "rgba(255,255,255,0.4)" : "rgba(0,217,255,0.10)"}
                      strokeWidth={isAxis ? 1.4 : 1}
                    />
                    {k !== 0 && Math.abs(k) <= 2 && (
                      <>
                        <text
                          x={vx}
                          y={originSvg.sy + 14}
                          textAnchor="middle"
                          fill={OZZY_COLORS.muted}
                          fontSize="10"
                          fontFamily="var(--font-jetbrains-mono)"
                        >
                          {k}
                        </text>
                        <text
                          x={originSvg.sx - 8}
                          y={hy + 3}
                          textAnchor="end"
                          fill={OZZY_COLORS.muted}
                          fontSize="10"
                          fontFamily="var(--font-jetbrains-mono)"
                        >
                          {k}
                        </text>
                      </>
                    )}
                  </g>
                );
              })}

              {/* Axis Labels */}
              <text
                x={BALL_SIZE - BALL_PAD + 8}
                y={originSvg.sy + 4}
                fill={OZZY_COLORS.white}
                fontSize="13"
                fontWeight="700"
                fontFamily="var(--font-jetbrains-mono)"
              >
                β₁
              </text>
              <text
                x={originSvg.sx}
                y={BALL_PAD - 10}
                textAnchor="middle"
                fill={OZZY_COLORS.white}
                fontSize="13"
                fontWeight="700"
                fontFamily="var(--font-jetbrains-mono)"
              >
                β₂
              </text>

              {/* Clipped geometric curves */}
              <g clipPath="url(#rl-ball-clip)">
                {/* Faint guide RSS contours */}
                {guideContours.map((g, i) => {
                  const d = contourPathD(g);
                  if (d) {
                    return (
                      <path
                        key={i}
                        d={d}
                        fill="none"
                        stroke="rgba(255,92,138,0.14)"
                        strokeWidth={1}
                      />
                    );
                  }
                  if (g.kind === "parallel-lines") {
                    return (
                      <g key={i}>
                        {g.lines.map(([a, b], li) => {
                          const pa = toBallSvg(a[0], a[1]);
                          const pb = toBallSvg(b[0], b[1]);
                          return (
                            <line
                              key={li}
                              x1={pa.sx}
                              y1={pa.sy}
                              x2={pb.sx}
                              y2={pb.sy}
                              stroke="rgba(255,92,138,0.18)"
                              strokeWidth={1}
                            />
                          );
                        })}
                      </g>
                    );
                  }
                  return null;
                })}

                {/* Equal-share diagonal guide when correlated */}
                {Math.abs(corr) > 0.7 && (
                  <line
                    x1={toBallSvg(-DOMAIN, corr >= 0 ? -DOMAIN : DOMAIN).sx}
                    y1={toBallSvg(-DOMAIN, corr >= 0 ? -DOMAIN : DOMAIN).sy}
                    x2={toBallSvg(DOMAIN, corr >= 0 ? DOMAIN : -DOMAIN).sx}
                    y2={toBallSvg(DOMAIN, corr >= 0 ? DOMAIN : -DOMAIN).sy}
                    stroke="rgba(173,190,217,0.22)"
                    strokeWidth={1.2}
                    strokeDasharray="3 5"
                  />
                )}

                {/* Tangent RSS Contour through Ridge optimum */}
                {(() => {
                  const d = contourPathD(ridgeContour);
                  if (d) {
                    return (
                      <path
                        d={d}
                        fill="none"
                        stroke={OZZY_COLORS.cyan}
                        strokeOpacity={0.45}
                        strokeWidth={1.5}
                        strokeDasharray="5 4"
                      />
                    );
                  }
                  if (ridgeContour.kind === "parallel-lines") {
                    return ridgeContour.lines.map(([a, b], li) => {
                      const pa = toBallSvg(a[0], a[1]);
                      const pb = toBallSvg(b[0], b[1]);
                      return (
                        <line
                          key={li}
                          x1={pa.sx}
                          y1={pa.sy}
                          x2={pb.sx}
                          y2={pb.sy}
                          stroke={OZZY_COLORS.cyan}
                          strokeOpacity={0.45}
                          strokeWidth={1.5}
                          strokeDasharray="5 4"
                        />
                      );
                    });
                  }
                  return null;
                })()}

                {/* Tangent RSS Contour through Lasso optimum */}
                {(() => {
                  const d = contourPathD(lassoContour);
                  if (d) {
                    return (
                      <path
                        d={d}
                        fill="none"
                        stroke={OZZY_COLORS.green}
                        strokeOpacity={0.55}
                        strokeWidth={1.6}
                        strokeDasharray="4 3"
                      />
                    );
                  }
                  if (lassoContour.kind === "parallel-lines") {
                    return lassoContour.lines.map(([a, b], li) => {
                      const pa = toBallSvg(a[0], a[1]);
                      const pb = toBallSvg(b[0], b[1]);
                      return (
                        <line
                          key={li}
                          x1={pa.sx}
                          y1={pa.sy}
                          x2={pb.sx}
                          y2={pb.sy}
                          stroke={OZZY_COLORS.green}
                          strokeOpacity={0.55}
                          strokeWidth={1.6}
                          strokeDasharray="4 3"
                        />
                      );
                    });
                  }
                  return null;
                })()}

                {/* L2 Ridge Circle */}
                {ridgeCircleR > 0.5 && (
                  <>
                    <circle
                      cx={originSvg.sx}
                      cy={originSvg.sy}
                      r={ridgeCircleR}
                      fill="rgba(0,217,255,0.08)"
                      stroke={OZZY_COLORS.cyan}
                      strokeOpacity={0.2}
                      strokeWidth={9}
                    />
                    <circle
                      cx={originSvg.sx}
                      cy={originSvg.sy}
                      r={ridgeCircleR}
                      fill="none"
                      stroke={OZZY_COLORS.cyan}
                      strokeWidth={2.6}
                    />
                  </>
                )}

                {/* L1 Lasso Diamond */}
                {lassoRad > 0.005 && (
                  <>
                    <polygon
                      points={diamondPoints}
                      fill="rgba(0,255,136,0.08)"
                      stroke={OZZY_COLORS.green}
                      strokeOpacity={0.2}
                      strokeWidth={9}
                      strokeLinejoin="round"
                    />
                    <polygon
                      points={diamondPoints}
                      fill="none"
                      stroke={OZZY_COLORS.green}
                      strokeWidth={2.6}
                      strokeLinejoin="miter"
                    />
                  </>
                )}

                {/* Connector lines from OLS to Ridge and Lasso */}
                <line
                  x1={olsSvg.sx}
                  y1={olsSvg.sy}
                  x2={ridgeSvg.sx}
                  y2={ridgeSvg.sy}
                  stroke={OZZY_COLORS.cyan}
                  strokeOpacity={0.35}
                  strokeWidth={1.2}
                  strokeDasharray="2 3"
                />
                <line
                  x1={olsSvg.sx}
                  y1={olsSvg.sy}
                  x2={lassoSvg.sx}
                  y2={lassoSvg.sy}
                  stroke={OZZY_COLORS.green}
                  strokeOpacity={0.35}
                  strokeWidth={1.2}
                  strokeDasharray="2 3"
                />
              </g>

              {/* Corner Lock Highlight Halo */}
              {(cornerLock || allZeroLock) && (
                <circle
                  cx={lassoSvg.sx}
                  cy={lassoSvg.sy}
                  r={14}
                  fill="none"
                  stroke={OZZY_COLORS.green}
                  strokeOpacity={0.65}
                  strokeWidth={2}
                  strokeDasharray="3 2"
                />
              )}

              {/* Ridge Optimum Marker (Circle) */}
              <circle
                cx={ridgeSvg.sx}
                cy={ridgeSvg.sy}
                r={6.5}
                fill={OZZY_COLORS.cyan}
                stroke="#000000"
                strokeWidth={2}
              />
              <text
                x={ridgeLabel.x}
                y={ridgeLabel.y}
                fill={OZZY_COLORS.cyan}
                fontSize="11"
                fontWeight="700"
                fontFamily="var(--font-jetbrains-mono)"
              >
                Ridge
              </text>

              {/* Lasso Optimum Marker (Diamond) */}
              <polygon
                points={`${lassoSvg.sx},${lassoSvg.sy - 8} ${lassoSvg.sx + 8},${lassoSvg.sy} ${lassoSvg.sx},${lassoSvg.sy + 8} ${lassoSvg.sx - 8},${lassoSvg.sy}`}
                fill={OZZY_COLORS.green}
                stroke="#000000"
                strokeWidth={2}
              />
              <text
                x={lassoLabel.x}
                y={lassoLabel.y}
                fill={OZZY_COLORS.green}
                fontSize="11"
                fontWeight="700"
                fontFamily="var(--font-jetbrains-mono)"
              >
                Lasso{cornerLock ? " (0!)" : ""}
              </text>

              {/* Draggable β_OLS Optimum with >=44px invisible touch hit target */}
              <g>
                <circle
                  cx={olsSvg.sx}
                  cy={olsSvg.sy}
                  r={7.5}
                  fill={OZZY_COLORS.coral}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />
                <text
                  x={olsLabel.x}
                  y={olsLabel.y}
                  fill={OZZY_COLORS.coral}
                  fontSize="12"
                  fontWeight="700"
                  fontFamily="var(--font-jetbrains-mono)"
                >
                  β_OLS
                </text>
                <circle
                  cx={olsSvg.sx}
                  cy={olsSvg.sy}
                  r={36}
                  fill="transparent"
                  role="slider"
                  tabIndex={0}
                  aria-label={`Drag or use arrow keys to move β_OLS, currently (${fmtExact(ols[0])}, ${fmtExact(ols[1])})`}
                  aria-valuemin={-OLS_LIMIT}
                  aria-valuemax={OLS_LIMIT}
                  aria-valuenow={ols[0]}
                  aria-valuetext={`beta 1 equals ${fmtExact(ols[0])}, beta 2 equals ${fmtExact(ols[1])}`}
                  className={draggingOls ? "cursor-grabbing focus:outline-none" : "cursor-grab focus:outline-none"}
                  onKeyDown={handleOlsKeyDown}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setDraggingOls(true);
                  }}
                />
              </g>

              {/* In-canvas badge for Sparse Corner Lock */}
              {cornerLock && (
                <g transform={`translate(${BALL_PAD + 6}, ${BALL_PAD + 6})`}>
                  <rect
                    width={168}
                    height={24}
                    rx={6}
                    fill="rgba(0,255,136,0.16)"
                    stroke={OZZY_COLORS.green}
                    strokeWidth={1.2}
                  />
                  <text
                    x={84}
                    y={16}
                    textAnchor="middle"
                    fill={OZZY_COLORS.green}
                    fontSize="10.5"
                    fontWeight="700"
                    fontFamily="var(--font-jetbrains-mono)"
                  >
                    SPARSE CORNER LOCK
                  </text>
                </g>
              )}
            </svg>
          </div>

          {/* Shape + color legend (non-color-only) */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-mono text-ozzy-dim">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-ozzy-cyan" aria-hidden="true" />
              Ridge L₂ Circle (●)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-2.5 rotate-45 bg-ozzy-green" aria-hidden="true" />
              Lasso L₁ Diamond (◆)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-ozzy-coral border border-white" aria-hidden="true" />
              OLS Optimum (drag)
            </span>
          </div>
        </section>

        {/* (b) Coefficient Shrinkage Path */}
        <section className="ozzy-panel rounded-2xl p-3.5 space-y-2.5 min-w-0" aria-label="Coefficient shrinkage path visualization">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <span className="text-ozzy-ink font-semibold">
              (b) Coefficient Shrinkage Path β(λ)
            </span>
            <span className="text-ozzy-dim">Tap/drag chart to scrub λ</span>
          </div>

          <div
            className="ozzy-stage rounded-xl overflow-hidden max-w-full"
            style={{ touchAction: "none" }}
          >
            <svg
              ref={pathSvgRef}
              role="img"
              aria-label={`Regularization shrinkage path plotting β1(λ) and β2(λ) for Ridge and Lasso from λ = 0 to ${path.maxLambda.toFixed(2)}. Vertical marker at λ = ${lambda.toFixed(2)}, all-zero threshold λ_max = ${lambdaMax.toFixed(2)}.`}
              viewBox={`0 0 ${PATH_W} ${PATH_H}`}
              className="w-full h-auto select-none cursor-ew-resize"
              style={{ touchAction: "none" }}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setDraggingPath(true);
                updateLambdaFromPathPointer(e);
              }}
              onPointerMove={(e) => {
                if (draggingPath) updateLambdaFromPathPointer(e);
              }}
              onPointerUp={() => setDraggingPath(false)}
              onPointerCancel={() => setDraggingPath(false)}
              onPointerLeave={() => setDraggingPath(false)}
            >
              {/* Horizontal zero baseline */}
              <line
                x1={PATH_PAD_L}
                y1={zeroY}
                x2={PATH_W - PATH_PAD_R}
                y2={zeroY}
                stroke="rgba(255,255,255,0.35)"
                strokeWidth={1.2}
              />

              {/* Axes frame */}
              <line
                x1={PATH_PAD_L}
                y1={PATH_PAD_T}
                x2={PATH_PAD_L}
                y2={PATH_H - PATH_PAD_B}
                stroke="rgba(255,255,255,0.35)"
                strokeWidth={1.2}
              />
              <line
                x1={PATH_PAD_L}
                y1={PATH_H - PATH_PAD_B}
                x2={PATH_W - PATH_PAD_R}
                y2={PATH_H - PATH_PAD_B}
                stroke="rgba(255,255,255,0.35)"
                strokeWidth={1.2}
              />

              {/* Y ticks */}
              {[-2, -1, 0, 1, 2]
                .filter((t) => t >= yExtent.min + 0.05 && t <= yExtent.max - 0.05)
                .map((t) => (
                  <g key={t}>
                    <line
                      x1={PATH_PAD_L - 4}
                      y1={toPathY(t)}
                      x2={PATH_W - PATH_PAD_R}
                      y2={toPathY(t)}
                      stroke={t === 0 ? "rgba(255,255,255,0.22)" : "rgba(0,217,255,0.08)"}
                    />
                    <text
                      x={PATH_PAD_L - 8}
                      y={toPathY(t) + 4}
                      textAnchor="end"
                      fill={OZZY_COLORS.muted}
                      fontSize="10"
                      fontFamily="var(--font-jetbrains-mono)"
                    >
                      {t}
                    </text>
                  </g>
                ))}

              {/* X labels */}
              <text
                x={PATH_PAD_L}
                y={PATH_H - PATH_PAD_B + 16}
                textAnchor="middle"
                fill={OZZY_COLORS.muted}
                fontSize="10"
                fontFamily="var(--font-jetbrains-mono)"
              >
                0
              </text>
              <text
                x={PATH_W - PATH_PAD_R}
                y={PATH_H - PATH_PAD_B + 16}
                textAnchor="end"
                fill={OZZY_COLORS.muted}
                fontSize="10"
                fontFamily="var(--font-jetbrains-mono)"
              >
                {path.maxLambda.toFixed(2)}
              </text>
              <text
                x={(PATH_PAD_L + PATH_W - PATH_PAD_R) / 2}
                y={PATH_H - 8}
                textAnchor="middle"
                fill={OZZY_COLORS.dim}
                fontSize="11"
                fontFamily="var(--font-jetbrains-mono)"
              >
                Penalty strength λ
              </text>

              {/* λ_max vertical guide */}
              {lamMaxX !== null && (
                <g>
                  <line
                    x1={lamMaxX}
                    y1={PATH_PAD_T}
                    x2={lamMaxX}
                    y2={PATH_H - PATH_PAD_B}
                    stroke={OZZY_COLORS.green}
                    strokeOpacity={0.5}
                    strokeWidth={1.3}
                    strokeDasharray="4 4"
                  />
                  <text
                    x={Math.min(lamMaxX, PATH_W - PATH_PAD_R - 2)}
                    y={PATH_PAD_T - 8}
                    textAnchor="end"
                    fill={OZZY_COLORS.green}
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="var(--font-jetbrains-mono)"
                  >
                    λ_max={lambdaMax.toFixed(2)}
                  </text>
                </g>
              )}

              {/* Ridge Curves */}
              <polyline
                fill="none"
                stroke={OZZY_COLORS.cyan}
                strokeWidth={2.3}
                points={polylineFor((pt) => pt.ridge[0])}
              />
              <polyline
                fill="none"
                stroke={OZZY_COLORS.cyan}
                strokeWidth={2}
                strokeDasharray="6 4"
                strokeOpacity={0.85}
                points={polylineFor((pt) => pt.ridge[1])}
              />

              {/* Lasso Curves */}
              <polyline
                fill="none"
                stroke={OZZY_COLORS.green}
                strokeWidth={2.5}
                points={polylineFor((pt) => pt.lasso[0])}
              />
              <polyline
                fill="none"
                stroke={OZZY_COLORS.green}
                strokeWidth={2.2}
                strokeDasharray="6 4"
                strokeOpacity={0.9}
                points={polylineFor((pt) => pt.lasso[1])}
              />

              {/* Exact Lasso Kink markers */}
              {path.kinks.map((kLam) => (
                <circle
                  key={kLam}
                  cx={toPathX(kLam)}
                  cy={zeroY}
                  r={3.5}
                  fill="#000000"
                  stroke={OZZY_COLORS.green}
                  strokeWidth={1.8}
                />
              ))}

              {/* Active λ vertical scrubber line */}
              <line
                x1={activeLamX}
                y1={PATH_PAD_T}
                x2={activeLamX}
                y2={PATH_H - PATH_PAD_B}
                stroke={OZZY_COLORS.coral}
                strokeWidth={2}
              />
              <text
                x={clamp(activeLamX, PATH_PAD_L + 30, PATH_W - PATH_PAD_R - 30)}
                y={PATH_H - PATH_PAD_B + 16}
                textAnchor="middle"
                fill={OZZY_COLORS.coral}
                fontSize="10"
                fontWeight="700"
                fontFamily="var(--font-jetbrains-mono)"
              >
                λ={lambda.toFixed(2)}
              </text>

              {/* Live dots at current λ */}
              <circle cx={activeLamX} cy={toPathY(ridge[0])} r={4.5} fill={OZZY_COLORS.cyan} stroke="#000" strokeWidth={1.5} />
              <circle cx={activeLamX} cy={toPathY(ridge[1])} r={4.5} fill={OZZY_COLORS.cyan} stroke="#000" strokeWidth={1.5} />
              <polygon
                points={`${activeLamX},${toPathY(lasso[0]) - 5.5} ${activeLamX + 5.5},${toPathY(lasso[0])} ${activeLamX},${toPathY(lasso[0]) + 5.5} ${activeLamX - 5.5},${toPathY(lasso[0])}`}
                fill={OZZY_COLORS.green}
                stroke="#000"
                strokeWidth={1.4}
              />
              <polygon
                points={`${activeLamX},${toPathY(lasso[1]) - 5.5} ${activeLamX + 5.5},${toPathY(lasso[1])} ${activeLamX},${toPathY(lasso[1]) + 5.5} ${activeLamX - 5.5},${toPathY(lasso[1])}`}
                fill={OZZY_COLORS.green}
                stroke="#000"
                strokeWidth={1.4}
              />
            </svg>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-mono text-ozzy-dim">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-4 h-0.5 bg-ozzy-cyan" aria-hidden="true" />
              Ridge β₁ (solid)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-4 border-t-2 border-dashed border-ozzy-cyan" aria-hidden="true" />
              Ridge β₂ (dash)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-4 h-0.5 bg-ozzy-green" aria-hidden="true" />
              Lasso β₁ (solid)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-4 border-t-2 border-dashed border-ozzy-green" aria-hidden="true" />
              Lasso β₂ (dash)
            </span>
          </div>

          {/* Inline quick penalty control right under path */}
          <div className="pt-2 border-t border-white/10 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <label htmlFor="rl-lambda-num" className="text-white font-semibold">
                Penalty λ = <span className="text-ozzy-coral tabular-nums">{lambda.toFixed(2)}</span>
              </label>
              <input
                id="rl-lambda-num"
                type="number"
                aria-label="Penalty strength lambda numeric input"
                min={0}
                max={25}
                step={0.05}
                value={lambda}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v)) setLambda(clamp(roundStep(v, 0.01), 0, 25));
                }}
                className="w-24 rounded-lg bg-black border border-ozzy-coral/45 px-2.5 py-1.5 text-xs font-mono text-white tabular-nums min-h-[44px]"
              />
            </div>
            <input
              type="range"
              aria-label="Penalty strength lambda"
              className="ozzy-slider ozzy-slider-coral"
              min={0}
              max={sliderMaxLambda}
              step={0.01}
              value={clamp(lambda, 0, sliderMaxLambda)}
              onChange={(e) => setLambda(Number(e.target.value))}
            />
          </div>
        </section>
      </div>

      {/* Primary Controls & Compact Live Readout */}
      <div className="ozzy-panel rounded-2xl p-4 space-y-4 min-w-0">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs font-mono">
                <label htmlFor="rl-b1-num" className="text-ozzy-dim">
                  Unpenalized <span className="text-ozzy-ink">β_OLS,1</span>
                </label>
                <input
                  id="rl-b1-num"
                  type="number"
                  aria-label="OLS coefficient beta 1 numeric input"
                  min={-OLS_LIMIT}
                  max={OLS_LIMIT}
                  step={0.05}
                  value={ols[0]}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v)) {
                      setOls(([, y]) => [clamp(roundStep(v, 0.05), -OLS_LIMIT, OLS_LIMIT), y]);
                    }
                  }}
                  className="w-20 rounded-lg bg-ozzy-stage border border-white/15 px-2 py-1 text-xs font-mono text-ozzy-ink tabular-nums min-h-[38px]"
                />
              </div>
              <input
                type="range"
                aria-label="OLS coefficient beta 1"
                className="ozzy-slider"
                min={-OLS_LIMIT}
                max={OLS_LIMIT}
                step={0.05}
                value={ols[0]}
                onChange={(e) => setOls(([, y]) => [Number(e.target.value), y])}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs font-mono">
                <label htmlFor="rl-b2-num" className="text-ozzy-dim">
                  Unpenalized <span className="text-ozzy-ink">β_OLS,2</span>
                </label>
                <input
                  id="rl-b2-num"
                  type="number"
                  aria-label="OLS coefficient beta 2 numeric input"
                  min={-OLS_LIMIT}
                  max={OLS_LIMIT}
                  step={0.05}
                  value={ols[1]}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v)) {
                      setOls(([x]) => [x, clamp(roundStep(v, 0.05), -OLS_LIMIT, OLS_LIMIT)]);
                    }
                  }}
                  className="w-20 rounded-lg bg-ozzy-stage border border-white/15 px-2 py-1 text-xs font-mono text-ozzy-ink tabular-nums min-h-[38px]"
                />
              </div>
              <input
                type="range"
                aria-label="OLS coefficient beta 2"
                className="ozzy-slider"
                min={-OLS_LIMIT}
                max={OLS_LIMIT}
                step={0.05}
                value={ols[1]}
                onChange={(e) => setOls(([x]) => [x, Number(e.target.value)])}
              />
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-3 gap-2.5 text-xs font-mono">
            <div className="rounded-xl bg-ozzy-stage border border-white/[0.08] px-3 py-2 min-w-0">
              <div className="text-[10px] uppercase tracking-wider text-ozzy-dim">Ridge (L₂)</div>
              <div className="text-ozzy-cyan text-xs sm:text-sm font-bold tabular-nums mt-0.5 truncate">
                ({fmtExact(ridge[0])}, {fmtExact(ridge[1])})
              </div>
            </div>
            <div className="rounded-xl bg-ozzy-stage border border-white/[0.08] px-3 py-2 min-w-0">
              <div className="text-[10px] uppercase tracking-wider text-ozzy-dim">Lasso (L₁)</div>
              <div className="text-ozzy-green text-xs sm:text-sm font-bold tabular-nums mt-0.5 truncate">
                ({fmtExact(lasso[0])}, {fmtExact(lasso[1])})
              </div>
            </div>
            <div className="rounded-xl bg-ozzy-stage border border-white/[0.08] px-3 py-2 min-w-0">
              <div className="text-[10px] uppercase tracking-wider text-ozzy-dim">λ_max / κ</div>
              <div className="text-ozzy-ink text-xs sm:text-sm font-bold tabular-nums mt-0.5 truncate">
                {lambdaMax.toFixed(2)} / {Number.isFinite(condNum) ? condNum.toFixed(1) : "∞"}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Progressive-Disclosure Proof, KKT Diagnostics & Q Curvature Drawer */}
      <LabProofDrawer
        title="Mathematical Proof, KKT Optimality & Q Curvature Controls"
        badge={kkt.ok ? "KKT VERIFIED ✓" : "KKT CHECK"}
        badgeTone={kkt.ok ? "green" : "coral"}
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs font-mono">
          <label className="space-y-1.5 text-ozzy-dim">
            <span>
              Correlation r = <strong className="text-ozzy-ink tabular-nums">{corr.toFixed(2)}</strong>
              {Math.abs(corr) > 0.9999 ? " (singular!)" : ""}
            </span>
            <input
              type="range"
              aria-label="Feature correlation r"
              className="ozzy-slider ozzy-slider-green"
              min={-1}
              max={1}
              step={0.01}
              value={corr}
              onChange={(e) => setCorrelation(Number(e.target.value))}
            />
          </label>

          <label className="space-y-1.5 text-ozzy-dim">
            <span>
              Curvature q₁₁ = <strong className="text-ozzy-ink tabular-nums">{q11.toFixed(2)}</strong>
            </span>
            <input
              type="range"
              aria-label="Curvature diagonal entry q11"
              className="ozzy-slider"
              min={0.2}
              max={4}
              step={0.1}
              value={q11}
              onChange={(e) => setDiagCurvature("q11", Number(e.target.value))}
            />
          </label>

          <label className="space-y-1.5 text-ozzy-dim">
            <span>
              Curvature q₂₂ = <strong className="text-ozzy-ink tabular-nums">{q22.toFixed(2)}</strong>
            </span>
            <input
              type="range"
              aria-label="Curvature diagonal entry q22"
              className="ozzy-slider"
              min={0.2}
              max={4}
              step={0.1}
              value={q22}
              onChange={(e) => setDiagCurvature("q22", Number(e.target.value))}
            />
          </label>
        </div>

        <div className="pt-3 border-t border-white/[0.07] overflow-x-auto">
          <MathTex tex={liveFormulaTex} display />
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono">
          <div className="rounded-xl bg-ozzy-stage border border-white/[0.08] p-3 min-w-0">
            <div className="text-ozzy-dim">Ridge Norm ‖β̂‖₂</div>
            <div className="text-ozzy-cyan text-sm font-bold tabular-nums mt-1">
              {ridgeRad.toFixed(3)}
            </div>
          </div>

          <div className="rounded-xl bg-ozzy-stage border border-white/[0.08] p-3 min-w-0">
            <div className="text-ozzy-dim">Lasso Norm ‖β̂‖₁</div>
            <div className="text-ozzy-green text-sm font-bold tabular-nums mt-1">
              {lassoRad.toFixed(3)}
            </div>
          </div>

          <div className="rounded-xl bg-ozzy-stage border border-white/[0.08] p-3 min-w-0">
            <div className="text-ozzy-dim">Condition κ(Q)</div>
            <div className="text-ozzy-ink text-sm font-bold tabular-nums mt-1">
              {Number.isFinite(condNum) ? condNum.toFixed(2) : "∞ (singular)"}
            </div>
            <div className="text-[11px] text-ozzy-dim mt-0.5 tabular-nums">
              r = {corr.toFixed(2)}
            </div>
          </div>

          <div className="rounded-xl bg-ozzy-stage border border-white/[0.08] p-3 min-w-0">
            <div className="text-ozzy-dim">Exact KKT Check</div>
            <div className={`text-sm font-bold tabular-nums mt-1 ${kkt.ok ? "text-ozzy-green" : "text-ozzy-coral"}`}>
              {kkt.ok ? "VERIFIED ✓" : "VIOLATION"}
            </div>
            <div className="text-[11px] text-ozzy-dim mt-0.5 tabular-nums">
              max |err| = {fmtSci(kkt.maxViolation)}
            </div>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-ozzy-dim leading-relaxed">
          <strong className="text-ozzy-ink">{REGULARIZATION_PRESETS[presetId].label}:</strong>{" "}
          {REGULARIZATION_PRESETS[presetId].description} {lockedAxisText}.
        </p>
      </LabProofDrawer>
    </div>
  );
}

export default function RidgeLassoGeometryLabPage() {
  if(pilots)return <QueryStage component={RidgeLab}/>;
  return (
    <Suspense
      fallback={
        <div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">
          Loading Ridge vs. Lasso Regularization Lab...
        </div>
      }
    >
      <RidgeLassoGeometryLabInner />
    </Suspense>
  );
}
