"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowRight, Pause, Play, Sparkles, Target } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { classroomPath, readDecimal } from "@/lib/classroom";
import {
  formatMetric,
  GD_PRESETS,
  type GdPresetId,
  MAX_TRACE_RADIUS,
  optimalHeavyBallParams,
  rotationCosSin,
  traceGradientDescent,
  type Vec2,
} from "@/lib/gradientDescent";
import { OZZY_COLORS } from "@/lib/theme";

const PRESET_ORDER: GdPresetId[] = ["narrow-canyon", "divergence-edge", "isotropic-bowl"];

function isPresetId(value: string | null): value is GdPresetId {
  return value === "narrow-canyon" || value === "divergence-edge" || value === "isotropic-bowl";
}

function clampParam(raw: string | null, min: number, max: number, fallback: number): number {
  if (raw === null) return fallback;
  const parsed = readDecimal(raw);
  if (parsed === null || parsed < min || parsed > max) return fallback;
  return parsed;
}

function formatSciPower(exp: number): string {
  const map: Record<string, string> = {
    "-": "⁻",
    "0": "⁰",
    "1": "¹",
    "2": "²",
    "3": "³",
    "4": "⁴",
    "5": "⁵",
    "6": "⁶",
    "7": "⁷",
    "8": "⁸",
    "9": "⁹",
  };
  const sup = String(exp)
    .split("")
    .map((ch) => map[ch] ?? ch)
    .join("");
  return `10${sup}`;
}

function GradientDescentLabInner() {
  const query = useSearchParams();
  const embed = query.get("embed") === "1";

  const initialPresetId: GdPresetId = isPresetId(query.get("preset"))
    ? (query.get("preset") as GdPresetId)
    : "narrow-canyon";
  const initialPreset = GD_PRESETS[initialPresetId];

  const [presetId, setPresetId] = useState<GdPresetId>(initialPresetId);
  const [lambda1, setLambda1] = useState<number>(() =>
    clampParam(query.get("l1"), 0, 40, initialPreset.lambda1)
  );
  const [lambda2, setLambda2] = useState<number>(() =>
    clampParam(query.get("l2"), 0, 40, initialPreset.lambda2)
  );
  const [angleDeg, setAngleDeg] = useState<number>(() =>
    clampParam(query.get("ang"), 0, 180, initialPreset.angleDeg)
  );
  const [lr, setLr] = useState<number>(() =>
    clampParam(query.get("lr"), 0, 0.6, initialPreset.lr)
  );
  const [momentum, setMomentum] = useState<number>(() =>
    clampParam(query.get("beta"), 0, 0.98, initialPreset.momentum)
  );
  const [w0, setW0] = useState<Vec2>(() => [
    clampParam(query.get("w1"), -3.8, 3.8, initialPreset.w0[0]),
    clampParam(query.get("w2"), -3.8, 3.8, initialPreset.w0[1]),
  ]);
  const [steps, setSteps] = useState<number>(initialPreset.steps);
  const [stageMode, setStageMode] = useState<boolean>(() => query.get("stage") === "1");
  const [activeStep, setActiveStep] = useState<number>(initialPreset.steps);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [draggingW0, setDraggingW0] = useState<boolean>(false);
  const [showAdvancedSliders, setShowAdvancedSliders] = useState<boolean>(false);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const timerRef = useRef<number | null>(null);

  const stopPlayback = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    };
  }, []);

  const result = useMemo(
    () =>
      traceGradientDescent({
        lambda1,
        lambda2,
        angleDeg,
        w0,
        lr,
        momentum,
        steps,
      }),
    [lambda1, lambda2, angleDeg, w0, lr, momentum, steps]
  );

  const clampedActiveStep = Math.min(activeStep, steps);

  const startPlayback = useCallback(() => {
    stopPlayback();
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setActiveStep(steps);
      return;
    }
    setActiveStep(0);
    setIsPlaying(true);
    let current = 0;
    timerRef.current = window.setInterval(() => {
      current += 1;
      setActiveStep(current);
      if (current >= steps) {
        if (timerRef.current !== null) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setIsPlaying(false);
      }
    }, 110);
  }, [steps, stopPlayback]);

  const applyPreset = (id: GdPresetId) => {
    stopPlayback();
    const p = GD_PRESETS[id];
    setPresetId(id);
    setLambda1(p.lambda1);
    setLambda2(p.lambda2);
    setAngleDeg(p.angleDeg);
    setLr(p.lr);
    setMomentum(p.momentum);
    setW0([p.w0[0], p.w0[1]]);
    setSteps(p.steps);
    setActiveStep(p.steps);
  };

  // Match custom tweaks vs preset cleanly for shareable URL
  const statePath = useMemo(() => {
    const params = new URLSearchParams();
    params.set("preset", presetId);
    const p = GD_PRESETS[presetId];
    if (lambda1 !== p.lambda1) params.set("l1", String(lambda1));
    if (lambda2 !== p.lambda2) params.set("l2", String(lambda2));
    if (angleDeg !== p.angleDeg) params.set("ang", String(angleDeg));
    if (lr !== p.lr) params.set("lr", String(lr));
    if (momentum !== p.momentum) params.set("beta", String(momentum));
    if (w0[0] !== p.w0[0]) params.set("w1", String(w0[0]));
    if (w0[1] !== p.w0[1]) params.set("w2", String(w0[1]));
    if (stageMode) params.set("stage", "1");
    return `/lab/gradient-descent-conditioning?${params.toString()}`;
  }, [presetId, lambda1, lambda2, angleDeg, lr, momentum, w0, stageMode]);

  const drillHref = useMemo(
    () =>
      classroomPath(
        `/drill/optimization-conditioning-arena?from=${encodeURIComponent(
          `preset=${presetId}${stageMode ? "&stage=1" : ""}`
        )}`,
        embed
      ),
    [embed, presetId, stageMode]
  );

  // Contour SVG coordinates: viewBox 0..480 covering [-4, 4] x [-4, 4]
  const SIZE = 480;
  const RANGE = 4;
  const SCALE = SIZE / (2 * RANGE);
  const HALF = SIZE / 2;
  const toSvg = (x: number, y: number) => ({
    sx: HALF + x * SCALE,
    sy: HALF - y * SCALE,
  });

  const toMathClamped = (clientX: number, clientY: number): Vec2 => {
    const svg = svgRef.current;
    if (!svg) return w0;
    const ctm = svg.getScreenCTM();
    if (!ctm) return w0;
    const pt = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
    const rawX = (pt.x - HALF) / SCALE;
    const rawY = (HALF - pt.y) / SCALE;
    const snap = (v: number) =>
      Math.max(-3.8, Math.min(3.8, Math.round(v * 10) / 10));
    return [snap(rawX), snap(rawY)];
  };

  const handlePointerDownW0 = (e: React.PointerEvent<SVGCircleElement>) => {
    e.stopPropagation();
    stopPlayback();
    setDraggingW0(true);
    svgRef.current?.setPointerCapture?.(e.pointerId);
    setW0(toMathClamped(e.clientX, e.clientY));
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingW0) return;
    setW0(toMathClamped(e.clientX, e.clientY));
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingW0) return;
    svgRef.current?.releasePointerCapture?.(e.pointerId);
    setDraggingW0(false);
  };

  const handleW0KeyDown = (e: React.KeyboardEvent<SVGCircleElement>) => {
    const step = e.shiftKey ? 0.5 : 0.1;
    let dx = 0;
    let dy = 0;
    if (e.key === "ArrowLeft") dx = -step;
    else if (e.key === "ArrowRight") dx = step;
    else if (e.key === "ArrowUp") dy = step;
    else if (e.key === "ArrowDown") dy = -step;
    else return;
    e.preventDefault();
    stopPlayback();
    setW0(([x, y]) => [
      Math.max(-3.8, Math.min(3.8, Number((x + dx).toFixed(1)))),
      Math.max(-3.8, Math.min(3.8, Number((y + dy).toFixed(1)))),
    ]);
  };

  // Eigenvector directions matching hessianMatrix(lambda1, lambda2, angleDeg)
  const [cosT, sinT] = rotationCosSin(angleDeg);
  const v1End = toSvg(cosT * 3.6, sinT * 3.6);
  const v1Neg = toSvg(-cosT * 3.6, -sinT * 3.6);
  const v2End = toSvg(-sinT * 3.6, cosT * 3.6);
  const v2Neg = toSvg(sinT * 3.6, -cosT * 3.6);

  // Contour levels scaled around initial loss f(w0) so contours stay visible across all λ
  const contourLevels = useMemo(() => {
    const baseLoss = result.vanilla.initialLoss;
    const reference = baseLoss > 1e-3 ? baseLoss : Math.max(1, 0.5 * result.lambdaMax * 4);
    const ratios = [0.06, 0.16, 0.35, 0.65, 1, 1.55, 2.3];
    return ratios.map((r) => reference * r).filter((val) => val > 0 && Number.isFinite(val));
  }, [result.vanilla.initialLoss, result.lambdaMax]);

  const vanillaSlice = result.vanilla.points.slice(0, clampedActiveStep + 1);
  const momentumSlice = result.momentumTrace.points.slice(0, clampedActiveStep + 1);

  const vanillaPolyline = vanillaSlice
    .map((pt) => {
      const s = toSvg(pt.w[0], pt.w[1]);
      return `${s.sx.toFixed(1)},${s.sy.toFixed(1)}`;
    })
    .join(" ");

  const momentumPolyline = momentumSlice
    .map((pt) => {
      const s = toSvg(pt.w[0], pt.w[1]);
      return `${s.sx.toFixed(1)},${s.sy.toFixed(1)}`;
    })
    .join(" ");

  const w0Svg = toSvg(w0[0], w0[1]);
  const g0 = result.vanilla.points[0].grad;
  const g0Norm = result.vanilla.points[0].gradNorm;

  // Normalized -∇f(w0) direction + tangent line to contour at w0
  const negGradTip = useMemo(() => {
    if (g0Norm < 1e-9) return null;
    const len = 0.85;
    const ux = -g0[0] / g0Norm;
    const uy = -g0[1] / g0Norm;
    const tx = -uy;
    const ty = ux;
    return {
      ux,
      uy,
      tx,
      ty,
      tip: { sx: HALF + (w0[0] + ux * len) * SCALE, sy: HALF - (w0[1] + uy * len) * SCALE },
      tanA: { sx: HALF + (w0[0] - tx * 0.72) * SCALE, sy: HALF - (w0[1] - ty * 0.72) * SCALE },
      tanB: { sx: HALF + (w0[0] + tx * 0.72) * SCALE, sy: HALF - (w0[1] + ty * 0.72) * SCALE },
      sq1: { sx: HALF + (w0[0] + ux * 0.16) * SCALE, sy: HALF - (w0[1] + uy * 0.16) * SCALE },
      sq2: {
        sx: HALF + (w0[0] + (ux + tx) * 0.16) * SCALE,
        sy: HALF - (w0[1] + (uy + ty) * 0.16) * SCALE,
      },
      sq3: { sx: HALF + (w0[0] + tx * 0.16) * SCALE, sy: HALF - (w0[1] + ty * 0.16) * SCALE },
    };
  }, [HALF, SCALE, g0, g0Norm, w0]);

  const vanillaExitsViewport = vanillaSlice.some(
    (pt) => Math.abs(pt.w[0]) > RANGE || Math.abs(pt.w[1]) > RANGE
  );
  const momentumExitsViewport = momentumSlice.some(
    (pt) => Math.abs(pt.w[0]) > RANGE || Math.abs(pt.w[1]) > RANGE
  );

  // Isotropic exact 1-step check
  const isIsotropicOneStep =
    result.lambdaMax > 0 &&
    Math.abs(lambda1 - lambda2) < 1e-9 &&
    Math.abs(lr - 1 / lambda1) < 1e-6 &&
    result.vanilla.points.length > 1 &&
    result.vanilla.points[1].loss < 1e-12;

  const isFlatValley = result.lambdaMin === 0 && result.lambdaMax > 0;
  const isZeroHessian = result.lambdaMax === 0;

  // Log-loss convergence SVG geometry
  const LOG_W = 480;
  const LOG_H = 210;
  const PAD_L = 52;
  const PAD_R = 16;
  const PAD_T = 16;
  const PAD_B = 30;
  const INNER_W = LOG_W - PAD_L - PAD_R;
  const INNER_H = LOG_H - PAD_T - PAD_B;
  const LOG_FLOOR = -12;

  const logDomain = useMemo(() => {
    const allLogs = [
      ...result.vanilla.points.map((p) => Math.log10(Math.max(p.loss, 1e-12))),
      ...result.momentumTrace.points.map((p) => Math.log10(Math.max(p.loss, 1e-12))),
    ].filter((v) => Number.isFinite(v));
    const maxVal = allLogs.length > 0 ? Math.max(...allLogs) : 2;
    const minVal = allLogs.length > 0 ? Math.min(...allLogs) : -4;
    const yMax = Math.ceil(Math.max(1, maxVal + 0.3));
    const yMin = Math.floor(Math.max(LOG_FLOOR, Math.min(-2, minVal - 0.5)));
    return { yMin, yMax: yMax <= yMin ? yMin + 2 : yMax };
  }, [result]);

  const mapStepX = (step: number) => PAD_L + (steps === 0 ? 0 : (step / steps) * INNER_W);
  const mapLossY = (loss: number) => {
    const raw = Math.log10(Math.max(loss, 1e-12));
    const clamped = Math.max(logDomain.yMin, Math.min(logDomain.yMax, raw));
    const frac = (clamped - logDomain.yMin) / (logDomain.yMax - logDomain.yMin);
    return PAD_T + INNER_H - frac * INNER_H;
  };

  const logTicks = useMemo(() => {
    const span = logDomain.yMax - logDomain.yMin;
    const stride = span > 10 ? 4 : span > 6 ? 2 : 1;
    const out: number[] = [];
    for (let e = Math.ceil(logDomain.yMin / stride) * stride; e <= logDomain.yMax; e += stride) {
      out.push(e);
    }
    return out;
  }, [logDomain]);

  const vanillaLogPath = result.vanilla.points
    .map((p) => `${mapStepX(p.step).toFixed(1)},${mapLossY(p.loss).toFixed(1)}`)
    .join(" ");
  const momentumLogPath = result.momentumTrace.points
    .map((p) => `${mapStepX(p.step).toFixed(1)},${mapLossY(p.loss).toFixed(1)}`)
    .join(" ");

  const activeVanilla = result.vanilla.points[clampedActiveStep];
  const activeMomentum = result.momentumTrace.points[clampedActiveStep];
  const hbOpt = optimalHeavyBallParams(lambda1, lambda2);

  return (
    <div data-stage={stageMode ? "true" : undefined} className="space-y-5 min-w-0">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-ozzy-coral mb-1">
            <span>BR-3 · LINEAR ALGEBRA ↔ DATA SCIENCE BRIDGE</span>
            <span className="text-ozzy-dim/50">|</span>
            <Link
              href={drillHref}
              className="text-ozzy-green hover:underline inline-flex items-center gap-1"
            >
              Switch to Conditioning Drill <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
            Gradient Descent, Hessian Conditioning &amp; Momentum
          </h1>
          <p className="text-sm text-ozzy-dim mt-1 max-w-3xl">
            {GD_PRESETS[presetId].tagline}
          </p>
        </div>
        <ShareEmbedBar
          statePath={statePath}
          stageMode={stageMode}
          onToggleStageMode={() => setStageMode((v) => !v)}
          onReset={() => applyPreset(presetId)}
        />
      </div>

      {/* Preset Selector */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Landscape presets">
        {PRESET_ORDER.map((id) => {
          const p = GD_PRESETS[id];
          const active = presetId === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => applyPreset(id)}
              className={`min-h-[44px] rounded-lg border px-3.5 py-2 text-xs font-mono font-semibold transition-colors ${
                active
                  ? id === "divergence-edge"
                    ? "border-ozzy-coral bg-ozzy-coral/20 text-ozzy-coral"
                    : id === "isotropic-bowl"
                      ? "border-ozzy-green bg-ozzy-green/20 text-ozzy-green"
                      : "border-ozzy-cyan bg-ozzy-cyan/20 text-ozzy-cyan"
                  : "border-white/15 bg-white/5 text-ozzy-dim hover:text-white hover:border-white/30"
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {/* Explicit Status / Warning Banners */}
      {result.diverged && (
        <div
          role="alert"
          className="ozzy-panel-coral rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-3 text-sm"
        >
          <AlertTriangle className="w-5 h-5 text-ozzy-coral shrink-0" />
          <div className="space-y-1 min-w-0">
            <div className="font-display font-bold text-ozzy-coral">
              Divergence Alert: Learning rate exceeds stability cliff!
            </div>
            <p className="text-xs sm:text-sm text-white/90">
              {result.vanilla.diverged && result.momentumTrace.diverged
                ? `Both Vanilla GD (cliff 2/λ_max = ${formatMetric(result.maxStableLr, 4)}) and Heavy-Ball Momentum (cliff 2(1+β)/λ_max = ${formatMetric(result.momentumStableLr, 4)}) diverge at η = ${formatMetric(lr, 4)}.`
                : result.vanilla.diverged
                  ? `Vanilla GD diverges because η = ${formatMetric(lr, 4)} > 2/λ_max = ${formatMetric(result.maxStableLr, 4)} (spectral radius ρ = ${formatMetric(result.vanilla.spectralRadius, 3)} > 1), while Heavy-Ball Momentum stays damped (ρ = ${formatMetric(result.momentumTrace.spectralRadius, 3)}).`
                  : `Heavy-Ball Momentum diverges at η = ${formatMetric(lr, 4)} (ρ = ${formatMetric(result.momentumTrace.spectralRadius, 3)} > 1).`}{" "}
              {(result.vanilla.clampedAtStep !== null ||
                result.momentumTrace.clampedAtStep !== null) &&
                `Coordinates are safely clamped to radius ${MAX_TRACE_RADIUS.toLocaleString("en-US")} (no NaN or overflow).`}
            </p>
          </div>
        </div>
      )}

      {!result.diverged && isIsotropicOneStep && (
        <div
          role="status"
          className="ozzy-panel-green rounded-2xl p-4 flex items-start gap-3 text-sm"
        >
          <Sparkles className="w-5 h-5 text-ozzy-green shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="font-display font-bold text-ozzy-green">
              Exact 1-Step Convergence (κ = 1, η = 1/λ)
            </div>
            <p className="text-xs sm:text-sm text-white/90">
              Because all contours are concentric circles, −∇f(w₀) points straight to the origin.
              One step with η = {formatMetric(lr, 4)} = 1/{formatMetric(lambda1, 2)} hits exact
              loss 0.
            </p>
          </div>
        </div>
      )}

      {isFlatValley && (
        <div
          role="status"
          className="ozzy-panel rounded-2xl p-4 border-ozzy-cyan/40 text-xs sm:text-sm text-ozzy-dim"
        >
          <strong className="text-ozzy-cyan">Semi-definite flat valley (λ_min = 0, κ = ∞):</strong>{" "}
          Contours collapse into parallel lines along the flat eigenvector. Every point on the
          dashed center line attains f(w) = 0; orthogonal error vanishes in 1 step at η = 1/λ₁ ={" "}
          {formatMetric(1 / result.lambdaMax, 4)}.
        </div>
      )}

      {isZeroHessian && (
        <div role="status" className="ozzy-panel rounded-2xl p-4 text-xs sm:text-sm text-ozzy-dim">
          <strong className="text-ozzy-cyan">Flat surface (λ₁ = λ₂ = 0):</strong> The gradient is
          everywhere 0, so every point is a stationary minimum with loss f(w) = 0.
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-w-0">
        {/* Left: 2D Contour Plot + Log-Loss Curve */}
        <div className={`space-y-5 min-w-0 ${stageMode ? "lg:col-span-8" : "lg:col-span-7"}`}>
          {/* Contour SVG Panel */}
          <div className="ozzy-panel rounded-2xl p-3 sm:p-4 space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 text-ozzy-coral">
                  <span className="inline-block w-4 border-t-2 border-dashed border-ozzy-coral" aria-hidden="true" />
                  Vanilla GD (β = 0)
                </span>
                <span className="inline-flex items-center gap-1.5 text-ozzy-green">
                  <span className="inline-block w-4 border-t-2 border-ozzy-green" aria-hidden="true" />
                  Momentum (β = {formatMetric(momentum, 2)})
                </span>
                <span className="inline-flex items-center gap-1.5 text-ozzy-cyan">
                  <span className="inline-block w-2.5 h-2.5 rounded-full bg-ozzy-cyan" aria-hidden="true" />
                  Drag w₀
                </span>
              </div>
              <span className="text-ozzy-dim tabular-nums">
                Step {clampedActiveStep}/{steps}
              </span>
            </div>

            <div className="w-full aspect-square max-h-[520px] mx-auto rounded-xl bg-black border border-ozzy-cyan/20 overflow-hidden relative">
              <svg
                ref={svgRef}
                viewBox={`0 0 ${SIZE} ${SIZE}`}
                className="w-full h-full touch-none select-none block"
                style={{ touchAction: "none" }}
                role="img"
                aria-label={`2D quadratic loss contours with condition number ${formatMetric(result.kappa, 2)}, starting weight (${formatMetric(w0[0], 1)}, ${formatMetric(w0[1], 1)}), Vanilla GD trajectory in coral dashed line, and Heavy-Ball Momentum trajectory in green solid line.`}
                onPointerMove={handleSvgPointerMove}
                onPointerUp={handleSvgPointerUp}
                onPointerCancel={handleSvgPointerUp}
              >
                <defs>
                  <clipPath id="gd-contour-clip">
                    <rect x={0} y={0} width={SIZE} height={SIZE} />
                  </clipPath>
                  <marker
                    id="gd-grad-arrow"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 0 L 10 5 L 0 10 z" fill={OZZY_COLORS.cyan} />
                  </marker>
                </defs>

                {/* Faint coordinate grid */}
                {[-3, -2, -1, 0, 1, 2, 3].map((k) => {
                  const p = toSvg(k, k);
                  const stroke = k === 0 ? "rgba(85,96,112,0.55)" : "rgba(0,217,255,0.08)";
                  return (
                    <g key={k}>
                      <line x1={p.sx} y1={0} x2={p.sx} y2={SIZE} stroke={stroke} strokeWidth={1} />
                      <line x1={0} y1={p.sy} x2={SIZE} y2={p.sy} stroke={stroke} strokeWidth={1} />
                    </g>
                  );
                })}

                <g clipPath="url(#gd-contour-clip)">
                  {/* Eigenvector axes */}
                  <line
                    x1={v1Neg.sx}
                    y1={v1Neg.sy}
                    x2={v1End.sx}
                    y2={v1End.sy}
                    stroke="rgba(255,92,138,0.22)"
                    strokeDasharray="3 5"
                    strokeWidth={1.2}
                  />
                  <line
                    x1={v2Neg.sx}
                    y1={v2Neg.sy}
                    x2={v2End.sx}
                    y2={v2End.sy}
                    stroke="rgba(0,217,255,0.22)"
                    strokeDasharray="3 5"
                    strokeWidth={1.2}
                  />

                  {/* Loss contours: ellipses (PD), parallel lines (PSD valley), or flat */}
                  {!isZeroHessian && lambda1 > 0 && lambda2 > 0 && (
                    <g transform={`translate(${HALF}, ${HALF}) rotate(${-angleDeg})`}>
                      {contourLevels.map((c, idx) => {
                        const rx = Math.sqrt((2 * c) / lambda1) * SCALE;
                        const ry = Math.sqrt((2 * c) / lambda2) * SCALE;
                        if (!Number.isFinite(rx) || !Number.isFinite(ry)) return null;
                        return (
                          <ellipse
                            key={idx}
                            cx={0}
                            cy={0}
                            rx={rx}
                            ry={ry}
                            fill="none"
                            stroke="rgba(0,217,255,0.26)"
                            strokeWidth={idx === 4 ? 1.5 : 1}
                          />
                        );
                      })}
                    </g>
                  )}

                  {isFlatValley && (
                    <g
                      transform={`translate(${HALF}, ${HALF}) rotate(${
                        lambda1 > 0 ? -angleDeg : -(angleDeg + 90)
                      })`}
                    >
                      <line
                        x1={0}
                        y1={-SIZE}
                        x2={0}
                        y2={SIZE}
                        stroke={OZZY_COLORS.green}
                        strokeDasharray="6 4"
                        strokeWidth={1.6}
                        strokeOpacity={0.7}
                      />
                      {contourLevels.map((c, idx) => {
                        const offset = Math.sqrt((2 * c) / result.lambdaMax) * SCALE;
                        if (!Number.isFinite(offset)) return null;
                        return (
                          <g key={idx}>
                            <line
                              x1={offset}
                              y1={-SIZE}
                              x2={offset}
                              y2={SIZE}
                              stroke="rgba(0,217,255,0.28)"
                              strokeWidth={1}
                            />
                            <line
                              x1={-offset}
                              y1={-SIZE}
                              x2={-offset}
                              y2={SIZE}
                              stroke="rgba(0,217,255,0.28)"
                              strokeWidth={1}
                            />
                          </g>
                        );
                      })}
                    </g>
                  )}

                  {/* Origin optimum marker */}
                  <circle cx={HALF} cy={HALF} r={6} fill="#000000" stroke="#FFFFFF" strokeWidth={2} />
                  <circle cx={HALF} cy={HALF} r={2} fill="#FFFFFF" />

                  {/* Gradient orthogonality guide at w0 */}
                  {negGradTip && (
                    <g opacity={0.85}>
                      <line
                        x1={negGradTip.tanA.sx}
                        y1={negGradTip.tanA.sy}
                        x2={negGradTip.tanB.sx}
                        y2={negGradTip.tanB.sy}
                        stroke="rgba(255,255,255,0.45)"
                        strokeWidth={1.2}
                        strokeDasharray="3 3"
                      />
                      <polyline
                        points={`${negGradTip.sq1.sx},${negGradTip.sq1.sy} ${negGradTip.sq2.sx},${negGradTip.sq2.sy} ${negGradTip.sq3.sx},${negGradTip.sq3.sy}`}
                        fill="none"
                        stroke="rgba(255,255,255,0.55)"
                        strokeWidth={1.1}
                      />
                      <line
                        x1={w0Svg.sx}
                        y1={w0Svg.sy}
                        x2={negGradTip.tip.sx}
                        y2={negGradTip.tip.sy}
                        stroke={OZZY_COLORS.cyan}
                        strokeWidth={2}
                        markerEnd="url(#gd-grad-arrow)"
                      />
                    </g>
                  )}

                  {/* Vanilla GD trajectory (Coral dashed + hollow dots) */}
                  {vanillaSlice.length > 1 && (
                    <polyline
                      points={vanillaPolyline}
                      fill="none"
                      stroke={OZZY_COLORS.coral}
                      strokeWidth={2.4}
                      strokeDasharray="7 4"
                      strokeLinejoin="round"
                    />
                  )}
                  {vanillaSlice.map((pt) => {
                    const s = toSvg(pt.w[0], pt.w[1]);
                    const isCurrent = pt.step === clampedActiveStep;
                    return (
                      <circle
                        key={`v-${pt.step}`}
                        cx={s.sx}
                        cy={s.sy}
                        r={isCurrent ? 6.5 : 3.2}
                        fill={isCurrent ? OZZY_COLORS.coral : "#000000"}
                        stroke={OZZY_COLORS.coral}
                        strokeWidth={isCurrent ? 2 : 1.5}
                      />
                    );
                  })}

                  {/* Heavy-Ball Momentum trajectory (Green solid + solid dots) */}
                  {momentumSlice.length > 1 && (
                    <polyline
                      points={momentumPolyline}
                      fill="none"
                      stroke={OZZY_COLORS.green}
                      strokeWidth={2.6}
                      strokeLinejoin="round"
                    />
                  )}
                  {momentumSlice.map((pt) => {
                    const s = toSvg(pt.w[0], pt.w[1]);
                    const isCurrent = pt.step === clampedActiveStep;
                    return (
                      <circle
                        key={`m-${pt.step}`}
                        cx={s.sx}
                        cy={s.sy}
                        r={isCurrent ? 6.5 : 2.8}
                        fill={OZZY_COLORS.green}
                        stroke={isCurrent ? "#FFFFFF" : "#000000"}
                        strokeWidth={isCurrent ? 2 : 0.8}
                      />
                    );
                  })}
                </g>

                {/* Axis labels */}
                <text x={SIZE - 26} y={HALF - 8} fill={OZZY_COLORS.dim} fontSize="12" fontFamily="var(--font-jetbrains-mono)">
                  w₁
                </text>
                <text x={HALF + 8} y={18} fill={OZZY_COLORS.dim} fontSize="12" fontFamily="var(--font-jetbrains-mono)">
                  w₂
                </text>
                <text x={12} y={SIZE - 12} fill="rgba(255,255,255,0.6)" fontSize="11" fontFamily="var(--font-jetbrains-mono)">
                  −∇f(w₀) ⊥ contour tangent
                </text>

                {/* Draggable starting point w0 with >=44px touch target even at 320px width */}
                <g>
                  <circle cx={w0Svg.sx} cy={w0Svg.sy} r={11} fill={OZZY_COLORS.cyan} fillOpacity={0.22} />
                  <circle
                    cx={w0Svg.sx}
                    cy={w0Svg.sy}
                    r={6.5}
                    fill={OZZY_COLORS.cyan}
                    stroke="#000000"
                    strokeWidth={2}
                  />
                  <text
                    x={Math.min(SIZE - 34, Math.max(8, w0Svg.sx + 10))}
                    y={Math.max(18, w0Svg.sy - 10)}
                    fill={OZZY_COLORS.cyan}
                    fontSize="12"
                    fontWeight="700"
                    fontFamily="var(--font-jetbrains-mono)"
                  >
                    w₀
                  </text>
                  <circle
                    cx={w0Svg.sx}
                    cy={w0Svg.sy}
                    r={42}
                    fill="transparent"
                    className="cursor-grab active:cursor-grabbing outline-none"
                    tabIndex={0}
                    role="button"
                    aria-label={`Starting weight w0 at (${formatMetric(w0[0], 1)}, ${formatMetric(w0[1], 1)}). Drag or use arrow keys to move.`}
                    onPointerDown={handlePointerDownW0}
                    onKeyDown={handleW0KeyDown}
                  />
                </g>
              </svg>
            </div>

            {(vanillaExitsViewport || momentumExitsViewport) && (
              <p className="text-xs font-mono text-ozzy-coral">
                Note: {vanillaExitsViewport && momentumExitsViewport
                  ? "Both trajectories leave the [−4, 4] frame."
                  : vanillaExitsViewport
                    ? "Vanilla GD leaves the [−4, 4] frame."
                    : "Momentum leaves the [−4, 4] frame."}{" "}
                Use the log-loss curve below to inspect growth or clamping.
              </p>
            )}

            {/* Playback Controls */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={isPlaying ? stopPlayback : startPlayback}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border border-ozzy-cyan/45 bg-ozzy-cyan/15 px-3.5 py-2 text-xs font-mono font-semibold text-ozzy-cyan hover:bg-ozzy-cyan hover:text-black transition-colors"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {isPlaying ? "Pause" : "Animate Steps"}
              </button>
              <div className="flex-1 min-w-[140px] flex items-center gap-2">
                <span className="text-xs font-mono text-ozzy-dim shrink-0">t</span>
                <input
                  aria-label="Displayed iteration step"
                  type="range"
                  min={0}
                  max={steps}
                  step={1}
                  value={clampedActiveStep}
                  onChange={(e) => {
                    stopPlayback();
                    setActiveStep(Number(e.target.value));
                  }}
                  className="ozzy-slider"
                />
                <span className="text-xs font-mono text-white tabular-nums w-8 text-right">
                  {clampedActiveStep}
                </span>
              </div>
            </div>
          </div>

          {/* Synchronized Log-Loss Curve SVG */}
          <div className="ozzy-panel rounded-2xl p-3 sm:p-4 space-y-2 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <h2 className="font-display text-xs uppercase tracking-wider text-ozzy-dim font-semibold">
                Synchronized Log-Loss Curve: log₁₀ f(wₜ)
              </h2>
              <div className="flex flex-wrap gap-3 tabular-nums">
                <span className="text-ozzy-coral">
                  Vanilla: {activeVanilla.loss < 1e-12 ? "exact 0" : formatMetric(activeVanilla.loss, 4)}
                </span>
                <span className="text-ozzy-green">
                  Momentum: {activeMomentum.loss < 1e-12 ? "exact 0" : formatMetric(activeMomentum.loss, 4)}
                </span>
              </div>
            </div>

            <div className="w-full rounded-xl bg-black border border-ozzy-cyan/20 overflow-hidden">
              <svg
                viewBox={`0 0 ${LOG_W} ${LOG_H}`}
                className="w-full h-auto block"
                role="img"
                aria-label={`Log-loss convergence plot over ${steps} steps. At step ${clampedActiveStep}, Vanilla GD loss is ${formatMetric(activeVanilla.loss, 4)} and Momentum loss is ${formatMetric(activeMomentum.loss, 4)}.`}
              >
                {/* Horizontal gridlines */}
                {logTicks.map((exp) => {
                  const y = mapLossY(Math.pow(10, exp));
                  return (
                    <g key={exp}>
                      <line
                        x1={PAD_L}
                        y1={y}
                        x2={LOG_W - PAD_R}
                        y2={y}
                        stroke="rgba(0,217,255,0.12)"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={PAD_L - 8}
                        y={y + 4}
                        textAnchor="end"
                        fill={OZZY_COLORS.dim}
                        fontSize="10"
                        fontFamily="var(--font-jetbrains-mono)"
                      >
                        {exp === LOG_FLOOR ? "≤10⁻¹²" : formatSciPower(exp)}
                      </text>
                    </g>
                  );
                })}

                {/* Axes */}
                <line
                  x1={PAD_L}
                  y1={PAD_T}
                  x2={PAD_L}
                  y2={LOG_H - PAD_B}
                  stroke={OZZY_COLORS.muted}
                />
                <line
                  x1={PAD_L}
                  y1={LOG_H - PAD_B}
                  x2={LOG_W - PAD_R}
                  y2={LOG_H - PAD_B}
                  stroke={OZZY_COLORS.muted}
                />

                {/* Step ticks */}
                {[0, Math.round(steps / 2), steps].map((t) => (
                  <text
                    key={t}
                    x={mapStepX(t)}
                    y={LOG_H - 10}
                    textAnchor="middle"
                    fill={OZZY_COLORS.dim}
                    fontSize="10"
                    fontFamily="var(--font-jetbrains-mono)"
                  >
                    {t}
                  </text>
                ))}

                {/* Active step guide line */}
                <line
                  x1={mapStepX(clampedActiveStep)}
                  y1={PAD_T}
                  x2={mapStepX(clampedActiveStep)}
                  y2={LOG_H - PAD_B}
                  stroke="rgba(0,217,255,0.45)"
                  strokeDasharray="4 3"
                />

                {/* Loss curves */}
                <polyline
                  points={vanillaLogPath}
                  fill="none"
                  stroke={OZZY_COLORS.coral}
                  strokeWidth={2.2}
                  strokeDasharray="6 3"
                />
                <polyline
                  points={momentumLogPath}
                  fill="none"
                  stroke={OZZY_COLORS.green}
                  strokeWidth={2.4}
                />

                {/* Synced step dots */}
                <circle
                  cx={mapStepX(clampedActiveStep)}
                  cy={mapLossY(activeVanilla.loss)}
                  r={5}
                  fill="#000000"
                  stroke={OZZY_COLORS.coral}
                  strokeWidth={2}
                />
                <circle
                  cx={mapStepX(clampedActiveStep)}
                  cy={mapLossY(activeMomentum.loss)}
                  r={4.5}
                  fill={OZZY_COLORS.green}
                  stroke="#FFFFFF"
                  strokeWidth={1.2}
                />
              </svg>
            </div>
          </div>
        </div>

        {/* Right: Controls & Conditioning Readouts */}
        <div className={`space-y-4 min-w-0 ${stageMode ? "lg:col-span-4" : "lg:col-span-5"}`}>
          {/* Controls Panel */}
          <div className="ozzy-panel rounded-2xl p-4 space-y-4 min-w-0">
            <h2 className="font-display text-xs uppercase tracking-wider text-ozzy-dim font-semibold">
              Optimizer &amp; Hessian Controls
            </h2>

            {/* Learning rate η */}
            <div className="space-y-1.5">
              <div className="flex justify-between gap-2 text-xs font-mono">
                <label htmlFor="gd-lr" className="text-ozzy-coral">
                  Learning rate η
                </label>
                <span className="text-white font-bold tabular-nums">{formatMetric(lr, 4)}</span>
              </div>
              <input
                id="gd-lr"
                aria-label="Learning rate eta"
                type="range"
                min={0}
                max={0.35}
                step={0.005}
                value={Math.min(0.35, lr)}
                onChange={(e) => {
                  stopPlayback();
                  setLr(Number(e.target.value));
                }}
                className="ozzy-slider ozzy-slider-coral"
              />
              <div className="flex flex-wrap gap-2 text-[11px] font-mono text-ozzy-dim tabular-nums">
                <span>Cliff 2/λ_max: {formatMetric(result.maxStableLr, 4)}</span>
                <span>·</span>
                <span>η_opt: {formatMetric(result.optimalLr, 4)}</span>
              </div>
            </div>

            {/* Momentum β */}
            <div className="space-y-1.5">
              <div className="flex justify-between gap-2 text-xs font-mono">
                <label htmlFor="gd-beta" className="text-ozzy-green">
                  Momentum β (Heavy-Ball)
                </label>
                <span className="text-white font-bold tabular-nums">{formatMetric(momentum, 2)}</span>
              </div>
              <input
                id="gd-beta"
                aria-label="Momentum beta"
                type="range"
                min={0}
                max={0.95}
                step={0.01}
                value={momentum}
                onChange={(e) => {
                  stopPlayback();
                  setMomentum(Number(e.target.value));
                }}
                className="ozzy-slider ozzy-slider-green"
              />
            </div>

            {/* Quick actions */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  stopPlayback();
                  if (Number.isFinite(result.optimalLr)) {
                    setLr(Number(result.optimalLr.toFixed(4)));
                  }
                }}
                disabled={!Number.isFinite(result.optimalLr)}
                className="min-h-[44px] flex-1 min-w-[125px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-ozzy-cyan/35 bg-ozzy-cyan/10 px-2.5 py-2 text-xs font-mono text-ozzy-cyan hover:bg-ozzy-cyan hover:text-black disabled:opacity-40 transition-colors"
              >
                <Target className="w-3.5 h-3.5" /> Snap η_opt
              </button>
              <button
                type="button"
                onClick={() => {
                  stopPlayback();
                  if (Number.isFinite(hbOpt.lr)) {
                    setLr(Number(hbOpt.lr.toFixed(4)));
                    setMomentum(Number(hbOpt.beta.toFixed(3)));
                  }
                }}
                disabled={!Number.isFinite(hbOpt.lr)}
                className="min-h-[44px] flex-1 min-w-[125px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-ozzy-green/35 bg-ozzy-green/10 px-2.5 py-2 text-xs font-mono text-ozzy-green hover:bg-ozzy-green hover:text-black disabled:opacity-40 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" /> Polyak Optimal
              </button>
            </div>

            {/* Starting point numeric keyboard controls */}
            <div className="pt-2 border-t border-white/10 space-y-2">
              <div className="text-xs font-mono text-ozzy-cyan">
                Starting weight w₀ (keyboard alternative)
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-mono text-ozzy-dim">
                  <span>w₁</span>
                  <input
                    aria-label="Starting weight w1 coordinate"
                    type="number"
                    min={-3.8}
                    max={3.8}
                    step={0.1}
                    value={w0[0]}
                    onChange={(e) => {
                      const val = readDecimal(e.target.value);
                      if (val !== null) {
                        stopPlayback();
                        setW0([Math.max(-3.8, Math.min(3.8, val)), w0[1]]);
                      }
                    }}
                    className="w-full min-h-[44px] rounded-lg bg-black border border-ozzy-cyan/35 px-3 py-2 font-mono text-sm text-white tabular-nums"
                  />
                </label>
                <label className="space-y-1 text-xs font-mono text-ozzy-dim">
                  <span>w₂</span>
                  <input
                    aria-label="Starting weight w2 coordinate"
                    type="number"
                    min={-3.8}
                    max={3.8}
                    step={0.1}
                    value={w0[1]}
                    onChange={(e) => {
                      const val = readDecimal(e.target.value);
                      if (val !== null) {
                        stopPlayback();
                        setW0([w0[0], Math.max(-3.8, Math.min(3.8, val))]);
                      }
                    }}
                    className="w-full min-h-[44px] rounded-lg bg-black border border-ozzy-cyan/35 px-3 py-2 font-mono text-sm text-white tabular-nums"
                  />
                </label>
              </div>
            </div>

            {/* Expandable Hessian curvature sliders */}
            <div className="pt-2 border-t border-white/10 space-y-3">
              <button
                type="button"
                aria-expanded={showAdvancedSliders}
                onClick={() => setShowAdvancedSliders((v) => !v)}
                className="min-h-[44px] w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-mono text-ozzy-dim hover:text-white transition-colors"
              >
                {showAdvancedSliders
                  ? "Hide Hessian Curvature Controls (λ₁, λ₂, θ)"
                  : "Adjust Hessian Curvature (λ₁, λ₂, θ)"}
              </button>

              {showAdvancedSliders && (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-mono">
                      <span className="text-ozzy-coral">Eigenvalue λ₁</span>
                      <span className="text-white font-bold tabular-nums">{formatMetric(lambda1, 2)}</span>
                    </div>
                    <input
                      aria-label="Hessian eigenvalue lambda 1"
                      type="range"
                      min={0}
                      max={40}
                      step={1}
                      value={lambda1}
                      onChange={(e) => {
                        stopPlayback();
                        setLambda1(Number(e.target.value));
                      }}
                      className="ozzy-slider ozzy-slider-coral"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-mono">
                      <span className="text-ozzy-cyan">Eigenvalue λ₂ (0 = flat valley)</span>
                      <span className="text-white font-bold tabular-nums">{formatMetric(lambda2, 2)}</span>
                    </div>
                    <input
                      aria-label="Hessian eigenvalue lambda 2"
                      type="range"
                      min={0}
                      max={40}
                      step={1}
                      value={lambda2}
                      onChange={(e) => {
                        stopPlayback();
                        setLambda2(Number(e.target.value));
                      }}
                      className="ozzy-slider"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-mono">
                      <span className="text-ozzy-dim">Contour rotation θ</span>
                      <span className="text-white font-bold tabular-nums">{angleDeg}°</span>
                    </div>
                    <input
                      aria-label="Contour rotation angle theta in degrees"
                      type="range"
                      min={0}
                      max={180}
                      step={5}
                      value={angleDeg}
                      onChange={(e) => {
                        stopPlayback();
                        setAngleDeg(Number(e.target.value));
                      }}
                      className="ozzy-slider"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Mathematical Readout Panel */}
          <div className="ozzy-panel rounded-2xl p-4 space-y-3 min-w-0">
            <h2 className="font-display text-xs uppercase tracking-wider text-ozzy-dim font-semibold">
              Exact Quadratic Diagnostics
            </h2>
            <MathTex
              tex={`f(w) = \\tfrac{1}{2} w^\\top H w, \\quad H = R(${angleDeg}^\\circ)\\operatorname{diag}(${formatMetric(lambda1, 2)},\\,${formatMetric(lambda2, 2)})R(${angleDeg}^\\circ)^\\top`}
              display
            />
            <div className="grid grid-cols-2 gap-2.5 text-xs font-mono tabular-nums">
              <div className="rounded-xl bg-black/70 border border-white/10 p-3">
                <div className="text-ozzy-dim">Condition κ = λ_max/λ_min</div>
                <div className="text-base font-bold text-white mt-0.5">
                  {formatMetric(result.kappa, 2)}
                </div>
              </div>
              <div className="rounded-xl bg-black/70 border border-white/10 p-3">
                <div className="text-ozzy-dim">Stability 2/λ_max</div>
                <div className="text-base font-bold text-ozzy-coral mt-0.5">
                  {formatMetric(result.maxStableLr, 4)}
                </div>
              </div>
              <div className="rounded-xl bg-black/70 border border-white/10 p-3">
                <div className="text-ozzy-dim">Optimal η_opt</div>
                <div className="text-base font-bold text-ozzy-cyan mt-0.5">
                  {formatMetric(result.optimalLr, 4)}
                </div>
              </div>
              <div className="rounded-xl bg-black/70 border border-white/10 p-3">
                <div className="text-ozzy-dim">Contraction (κ−1)/(κ+1)</div>
                <div className="text-base font-bold text-ozzy-green mt-0.5">
                  {formatMetric(result.optimalContraction, 3)}
                </div>
              </div>
            </div>
            <MathTex
              tex={`\\eta_{\\text{opt}} = \\frac{2}{\\lambda_{\\max}+\\lambda_{\\min}}, \\quad \\rho_{\\text{GD}} = \\frac{\\kappa-1}{\\kappa+1}, \\quad \\rho_{\\text{HB}} = \\frac{\\sqrt{\\kappa}-1}{\\sqrt{\\kappa}+1}`}
              display
            />
            <p className="text-xs text-ozzy-dim">
              Gradient vectors always strike level contours at 90°. When κ is large, steepest
              descent bounces side-to-side across the steep axis λ_max while crawling slowly along
              λ_min. Momentum averages out opposite-sign canyon bounces.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function GradientDescentConditioningPage() {
  return (
    <Suspense
      fallback={
        <div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">
          Loading Gradient Descent &amp; Conditioning Lab...
        </div>
      }
    >
      <GradientDescentLabInner />
    </Suspense>
  );
}
