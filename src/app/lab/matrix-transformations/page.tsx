"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Play, Pause, Sparkles } from "lucide-react";
import { frame } from "@/lib/transformations";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { OZZY_COLORS } from "@/lib/theme";
import { NumberEntry } from "@/components/math/NumberEntry";
import { texNumber, determinantReading, applyMatrix, type Matrix2 } from "@/lib/linear";
import { classroomPath, lessonLink, readNumbers } from "@/lib/classroom";

interface Matrix2x2 {
  a: number;
  b: number;
  c: number;
  d: number;
}

const PRESETS: { id: string; label: string; m: Matrix2x2; note: string }[] = [
  { id: "identity", label: "Identity", m: { a: 1, b: 0, c: 0, d: 1 }, note: "No distortion" },
  { id: "turn90", label: "Quarter turn", m:{a:0,b:-1,c:1,d:0},note:"Rotate 90° counterclockwise" },
  { id: "turn180", label: "Half turn", m:{a:-1,b:0,c:0,d:-1},note:"Compare rotation and interpolation at t = 0.5" },
  { id: "stretch", label: "Stretch", m:{a:2,b:0,c:0,d:0.5},note:"Double width and halve height" },
  { id: "project", label: "Projection", m:{a:1,b:0,c:0,d:0},note:"Project onto the horizontal axis" },
  { id: "zero", label: "Zero map", m:{a:0,b:0,c:0,d:0},note:"Every input maps to the origin" },
  { id: "shear", label: "Horizontal Shear", m: { a: 1, b: 1.5, c: 0, d: 1 }, note: "Area preserved (det = 1)" },
  {
    id: "rot45",
    label: "Rotation 45°",
    m: { a: Math.SQRT1_2, b: -Math.SQRT1_2, c: Math.SQRT1_2, d: Math.SQRT1_2 },
    note: "45° rotation (rounded for display)",
  },
  { id: "reflect", label: "Reflection", m: { a: 1, b: 0, c: 0, d: -1 }, note: "Flips orientation (det = -1)" },
  { id: "singular", label: "Rank-1 Collapse", m: { a: 2, b: 1, c: 1, d: 0.5 }, note: "Singular (det = 0)" },
  {
    id: "catmap",
    label: "Cat map matrix",
    m: { a: 2, b: 1, c: 1, d: 1 },
    note: "Linear part only, before reduction modulo 1",
  },
];

function fmt(n: number) {
  return String(Number(n.toPrecision(12)));
}

function MatrixTransformationsLabInner() {
  const searchParams = useSearchParams();
  const m = readNumbers(searchParams.get("m"), 4, 4);
  const x = readNumbers(searchParams.get("x"), 2, 4);
  const [matrix, setMatrix] = useState<Matrix2x2>(m
    ? {a:m[0], b:m[1], c:m[2], d:m[3]} : PRESETS[0].m);
  const [probe, setProbe] = useState(x ? { x:x[0], y:x[1] } : {x:1, y:1});
  const [showProbe, setShowProbe] = useState(searchParams.get("show") !== "0");
  const [stageMode, setStageMode] = useState(searchParams.get("stage") === "1");
  const [circular,setCircular]=useState(searchParams.get("path")!=="linear");
  const progress=readNumbers(searchParams.get("t"),1,1)?.[0];
  const [animT, setAnimT] = useState(progress!==undefined && progress>=0?progress:1);
  const [isAnimating, setIsAnimating] = useState(false);
  const [dragging, setDragging] = useState<"i" | "j" | "x" | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopAnimation = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setAnimT(1);
    setIsAnimating(false);
  };

  // Ease the time parameter along the selected path.
  const runAnimation = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {setAnimT(0.5);setIsAnimating(false);return;}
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

  const entries: Matrix2 = [matrix.a,matrix.b,matrix.c,matrix.d];
  const rotation=PRESETS.some(p=>["turn90","turn180","rot45"].includes(p.id) &&
    p.m.a===matrix.a && p.m.b===matrix.b && p.m.c===matrix.c && p.m.d===matrix.d);
  const [fa,fb,fc,fd]=frame(entries,animT,circular && rotation);
  const eff={a:fa,b:fb,c:fc,d:fd};
  const {value:det, rounded, approximate} = determinantReading(entries);
  const effDet = animT === 1 ? det : eff.a * eff.d - eff.b * eff.c;
  const isSingular = det === 0;
  const isFlipped = det < 0;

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
    const ctm = svg.getScreenCTM();
    if (!ctm) return {x:0,y:0};
    const pt = new DOMPoint(clientX,clientY).matrixTransform(ctm.inverse());
    const nx = pt.x / SIZE;
    const ny = pt.y / SIZE;
    const rawX = nx * 2 * RANGE - RANGE;
    const rawY = RANGE - ny * 2 * RANGE;
    // Snap cleanly to 0.25 increments
    const snap = (v: number) => Math.max(-4, Math.min(4, Math.round(v * 4) / 4));
    return { x: snap(rawX), y: snap(rawY) };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    stopAnimation();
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
  const [ax,ay] = applyMatrix(entries,[probe.x,probe.y]);
  const axPt = animT === 1 ? {x:ax,y:ay} : transformPt(probe.x,probe.y);
  const axSvg = toSvg(axPt.x, axPt.y);
  const clipped = [eff.a+eff.b, eff.c+eff.d, ...(showProbe ? [axPt.x,axPt.y] : [])]
    .some(v => Math.abs(v) > RANGE);
  const query = new URLSearchParams({m:entries.join(","), x:[probe.x,probe.y].join(","), show:showProbe?"1":"0"});
  const lesson = searchParams.get("lesson");
  const back = lessonLink(lesson, stageMode, searchParams.get("embed") === "1");
  if (back && lesson) query.set("lesson",lesson);
  if (stageMode) query.set("stage","1");
  const snapshot=new URLSearchParams(query);
  if(!isAnimating && animT!==1)snapshot.set("t",String(animT));
  if(rotation && !circular)snapshot.set("path","linear");
  const statePath = "/lab/matrix-transformations?" + snapshot;

  const paraFill = effDet === 0
    ? "rgba(255, 92, 138, 0.35)"
    : effDet < 0
    ? "rgba(255, 92, 138, 0.22)"
    : "rgba(0, 217, 255, 0.2)";
  const paraStroke = effDet <= 0 ? OZZY_COLORS.coral : OZZY_COLORS.cyan;

  const matrixTex = `A = \\begin{bmatrix} ${texNumber(matrix.a)} & ${texNumber(matrix.b)} \\\\ ${texNumber(matrix.c)} & ${texNumber(matrix.d)} \\end{bmatrix}`;
  const detTex = `\\det(A) = ad-bc ${approximate ? "\\approx" : "="} ${texNumber(rounded)}`;

  return (
    <div className="space-y-5" data-stage={stageMode}>
      {back && <Link href={back.href} className="inline-block text-ozzy-cyan underline">← Back to {back.title}</Link>}
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-ozzy-cyan mb-1">
            <span>LA-1 · INTERACTIVE VISUAL LAB</span>
            <span className="text-ozzy-dim/50">|</span>
            <Link
              href={classroomPath("/drill/transformation-detective?from=" + encodeURIComponent(query.toString()) + (stageMode ? "&stage=1" : ""), searchParams.get("embed") === "1")}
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
            setShowProbe(true);
            setCircular(true);
            stopAnimation();
          }}
        />
      </div>

      {((searchParams.has("m") && !m) || (searchParams.has("x") && !x)) &&
        <p role="alert">Invalid link values were replaced by defaults. Enter coordinates from −4 to 4.</p>}
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-ozzy-dim">Predict Ax from the two columns. Values below the plot describe the final matrix.</p>
        <Link className="text-ozzy-cyan underline" href={classroomPath("/linear-algebra/transformations?view=basis"+
          ([...entries,probe.x,probe.y].every(v=>String(v).length<=8 && !/e/i.test(String(v)))?"&a="+entries.join(",")+"&x="+[probe.x,probe.y].join(","):"")+
          (stageMode?"&stage=1":""),searchParams.get("embed")==="1")}>Open transformation studio →</Link>
      </div>
      {clipped && <p className="text-ozzy-coral" role="status">Part of this frame lies outside the −5 to 5 window.</p>}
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
                {animT===1?"Drag":"Frame"} î&apos; ≈ [{fmt(eff.a)}, {fmt(eff.c)}]ᵀ
              </span>
              <span className="inline-flex items-center gap-1.5 text-ozzy-green font-mono">
                <span className="h-2.5 w-2.5 rounded-full bg-ozzy-green shadow-glow-green" />
                {animT===1?"Drag":"Frame"} ĵ&apos; ≈ [{fmt(eff.b)}, {fmt(eff.d)}]ᵀ
              </span>
            </div>
            <button
              type="button"
              onClick={runAnimation}
              disabled={isAnimating}
              className="inline-flex items-center gap-1.5 rounded-lg bg-ozzy-cyan/15 border border-ozzy-cyan/40 px-3 py-1 text-xs font-semibold text-ozzy-cyan hover:bg-ozzy-cyan hover:text-black transition-colors disabled:opacity-50"
            >
              {isAnimating ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {rotation && circular?"Animate rotation":"Animate interpolation"}
            </button>
          </div>

          <div className="space-y-2 text-sm">
            {rotation && <div className="flex flex-wrap gap-2">
              {["Rotation","Entrywise interpolation"].map((label,i)=><button key={label} aria-pressed={circular===(i===0)}
                className="rounded-lg border border-white/25 px-3 py-2 aria-pressed:text-ozzy-cyan aria-pressed:border-ozzy-cyan"
                onClick={()=>{if(rafRef.current)cancelAnimationFrame(rafRef.current);setIsAnimating(false);setCircular(i===0)}}>{label}</button>)}
            </div>}
            <p>{rotation && circular?"The angle changes continuously. Lengths and area stay fixed.":"Each entry follows (1 − t)I + tA. Even invertible endpoints can pass through a singular matrix."}</p>
            <label className="block">Path progress · t = {Number(animT.toFixed(3))}
              <input className="ozzy-slider" type="range" min="0" max="1" step="0.01" aria-label="Path progress" value={animT}
                onChange={e=>{stopAnimation();setAnimT(+e.target.value)}}/>
            </label>
            <button className="underline text-ozzy-cyan" onClick={()=>{stopAnimation();setAnimT(0.5)}}>Inspect midpoint</button>
            <span className="ml-3 font-mono">Frame determinant ≈ {fmt(effDet)}</span>
            {showProbe && animT!==1 && <p className="font-mono text-ozzy-coral">A(t)x ≈ ({fmt(axPt.x)}, {fmt(axPt.y)})</p>}
            {rotation && matrix.a===-1 && animT===0.5 && <p role="status">{circular?"At 90° the rotated square still has area 1.":"At the midpoint (I + (−I))/2 = 0. The whole plane maps to the origin."}</p>}
          </div>
          <div className="relative w-full aspect-square max-h-[620px] mx-auto rounded-xl bg-black border border-ozzy-cyan/20 overflow-hidden touch-none select-none">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${SIZE} ${SIZE}`}
              className="w-full h-full cursor-crosshair"
              onPointerMove={handlePointerMove}
                onPointerCancel={handlePointerUp}
                role="img" aria-label="Basis images, unit square and transformed probe"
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
                    x={axSvg.sx - 14} textAnchor="end"
                    y={axSvg.sy - 8}
                    fill={OZZY_COLORS.coral}
                    fontSize="13"
                    fontWeight="700"
                    fontFamily="var(--font-jetbrains-mono)"
                  >
                    {animT===1?"Ax":"A(t)x"}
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
                x={jTip.sx - 14} textAnchor="end"
                y={jTip.sy + 18}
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
                Examples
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
                  stopAnimation();
                  setMatrix(p.m);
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

          {showProbe && <div className="grid grid-cols-2 gap-3">
            {(["x","y"] as const).map((k,i) => <NumberEntry key={k} label={"Probe x" + (i+1)}
              value={probe[k]} limit={4} onValue={v => setProbe(p => ({...p,[k]:v}))} />)}
          </div>}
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
                  <NumberEntry label={entry.label} value={matrix[entry.key]} limit={4}
                    onValue={value => { stopAnimation(); setMatrix(prev => ({...prev,[entry.key]:value})); }} />
                  <input
                    type="range"
                    min={-4}
                    max={4}
                    step="any"
                    aria-label={entry.label + " slider"}
                    value={matrix[entry.key]}
                    onChange={(e) => {
                      stopAnimation();
                      const value = e.currentTarget.valueAsNumber;
                      setMatrix(prev => ({ ...prev, [entry.key]: Math.round(value*100)/100 }));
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
                Final Determinant &amp; Area Verdict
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
                  ? entries.every(v=>v===0)?"Rank 0 · image is the origin":"Rank 1 · image is a line"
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
                  {approximate && "≈ "}{Math.abs(rounded)}×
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
                  x = [{probe.x}, {probe.y}]ᵀ
                </span>{" "}
                →{" "}
                <span className="text-ozzy-coral">
                    Ax ≈ [{fmt(ax)}, {fmt(ay)}]ᵀ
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
