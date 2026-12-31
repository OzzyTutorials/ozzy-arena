"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useRef, useState } from "react";
import { ArrowRight, Grid3X3, Layers } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { OZZY_COLORS } from "@/lib/theme";
import { classroomPath, lessonLink, readNumbers } from "@/lib/classroom";
import { equationView, texNumber, reduceSystem } from "@/lib/linear";
import { NumberEntry } from "@/components/math/NumberEntry";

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

const defaultRows = [[1,2,-1,3], [2,4,-2,6], [0,1,1,2]];

function Elimination({ result }: { result: ReturnType<typeof reduceSystem> }) {
  return (
    <div className="space-y-2 text-ozzy-dim">
      <p className="break-words font-mono text-white" role="status">{result.description}</p>
      <details>
        <summary className="cursor-pointer text-ozzy-cyan">Trace the row operations</summary>
        <ol className="ml-6 list-decimal break-words font-mono">
          {result.steps.map((step,i) => <li key={i}>{step}</li>)}
        </ol>
        {!result.steps.length && <p>Already in reduced form.</p>}
        <pre className="overflow-auto py-2">{result.rref.map(row =>
          row.slice(0,-1).join("   ") + "  |  " + row[row.length-1]).join("\n")}</pre>
      </details>
    </div>
  );
}

function RankAndSystemsLabInner() {
  const searchParams = useSearchParams();
  const a = readNumbers(searchParams.get("a"), 4, 1e6);
  const b = readNumbers(searchParams.get("b"), 2, 1e6);
  const rows = readNumbers(searchParams.get("rows"), 12, 1e6);
  const invalidLink = ((searchParams.has("a") || searchParams.has("b")) && !(a && b))
    || (searchParams.has("rows") && !rows);
  const [mode, setMode] = useState<"2d" | "3d">(searchParams.get("mode") === "3d" ? "3d" : "2d");
  const [sys, setSys] = useState<System2x2>(a && b
    ? { a11:a[0], a12:a[1], a21:a[2], a22:a[3], b1:b[0], b2:b[1] } : PRESETS_2X2[0].sys);
  const [stageMode, setStageMode] = useState(searchParams.get("stage") === "1");
  const [dragging, setDragging] = useState<"a1" | "a2" | "b" | null>(null);
  const [mat3, setMat3] = useState(rows ? [rows.slice(0,4),rows.slice(4,8),rows.slice(8)] : defaultRows);

  const colSvgRef = useRef<SVGSVGElement | null>(null);

  const result = useMemo(() => reduceSystem([
    [sys.a11,sys.a12,sys.b1], [sys.a21,sys.a22,sys.b2]
  ]), [sys]);
  const {rank, nullity, solutionType: solType, solution} = result;
  const xSol = solution ? { x1: solution[0], x2: solution[1] } : null;

  // Coordinate helpers for 2D SVGs
  const SIZE = 420;
  const R = 5;
  const toSvg = (x: number, y: number) => ({
    sx: ((x + R) / (2 * R)) * SIZE,
    sy: ((R - y) / (2 * R)) * SIZE,
  });

  const handleColPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging || !colSvgRef.current) return;
    const ctm = colSvgRef.current.getScreenCTM();
    if (!ctm) return;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    const nx = pt.x / SIZE;
    const ny = pt.y / SIZE;
    const snap = (v: number) => Math.max(-4, Math.min(4, Math.round(v * 2) / 2));
    const mx = snap(nx * 2 * R - R);
    const my = snap(R - ny * 2 * R);
    if (dragging === "a1") setSys((p) => ({ ...p, a11: mx, a21: my }));
    if (dragging === "a2") setSys((p) => ({ ...p, a12: mx, a22: my }));
    if (dragging === "b") setSys((p) => ({ ...p, b1: mx, b2: my }));
  };

  // Compute row line endpoints for ax + by = c inside [-R, R]^2
  const getLineSegment = (a: number, b: number, c: number) => {
    if (Math.abs(b) >= Math.abs(a) && b !== 0) {
      return { p1: toSvg(-R, (c + a*R)/b), p2: toSvg(R, (c - a*R)/b) };
    }
    if (a !== 0) return { p1: toSvg((c + b*R)/a, -R), p2: toSvg((c - b*R)/a, R) };
    return null;
  };

  const rowViews = [equationView(sys.a11, sys.a12, sys.b1, R), equationView(sys.a21, sys.a22, sys.b2, R)];
  const row1Seg = rowViews[0] === "line" && getLineSegment(sys.a11, sys.a12, sys.b1);
  const row2Seg = rowViews[1] === "line" && getLineSegment(sys.a21, sys.a22, sys.b2);
  const oSvg = toSvg(0, 0);
  const a1Svg = toSvg(sys.a11, sys.a21);
  const a2Svg = toSvg(sys.a12, sys.a22);
  const bSvg = toSvg(sys.b1, sys.b2);

  // Span line when rank === 1
  const spanSeg = (() => {
    if (rank !== 1) return null;
    const vx = Math.hypot(sys.a11, sys.a21) > 0 ? sys.a11 : sys.a12;
    const vy = Math.hypot(sys.a11, sys.a21) > 0 ? sys.a21 : sys.a22;
    const len = Math.hypot(vx, vy) || 1;
    const ux = (vx / len) * 7;
    const uy = (vy / len) * 7;
    return { p1: toSvg(-ux, -uy), p2: toSvg(ux, uy) };
  })();

  const rref3 = useMemo(() => reduceSystem(mat3), [mat3]);
  const { a11,a12,a21,a22,b1,b2 } = sys;
  const query = new URLSearchParams({
    a: [a11,a12,a21,a22].join(","), b: [b1,b2].join(","), mode, rows: mat3.flat().join(",")
  });
  const lesson = searchParams.get("lesson");
  const back = lessonLink(lesson, stageMode, searchParams.get("embed") === "1");
  if (back && lesson) query.set("lesson",lesson);
  if (stageMode) query.set("stage","1");
  const statePath = "/lab/rank-and-systems?" + query;
  const teachingRows = mode==="2d" ? [[a11,a12,b1],[a21,a22,b2]] : mat3;
  const workshopPath = teachingRows.flat().every(x=>String(x).length<=16 && !/e/i.test(String(x)))
    ? "/linear-algebra/systems?matrix="+encodeURIComponent(teachingRows.map(r=>r.join(",")).join(";"))+(stageMode?"&stage=1":"")
    : null;
  const offscreen = [...Object.values(sys), ...(solution ?? []),
    ...(xSol ? [xSol.x1*a11,xSol.x1*a21] : [])].some(v => Math.abs(v) > R);
  const sysTex = `\\begin{bmatrix} ${texNumber(a11)} & ${texNumber(a12)} \\\\ ${texNumber(a21)} & ${texNumber(a22)} \\end{bmatrix}
    \\begin{bmatrix} x_1 \\\\ x_2 \\end{bmatrix} = \\begin{bmatrix} ${texNumber(b1)} \\\\ ${texNumber(b2)} \\end{bmatrix}`;

  return (
    <div className="space-y-5" data-stage={stageMode}>
      {back && <Link href={back.href} className="inline-block text-ozzy-cyan underline">← Back to {back.title}</Link>}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-ozzy-cyan mb-1">
            <span>LA-2 · INTERACTIVE VISUAL LAB</span>
            <span className="text-ozzy-dim/50">|</span>
            <Link
              href={classroomPath("/drill/rank-nullity-arena?from=" + encodeURIComponent(query.toString()) + (stageMode ? "&stage=1" : ""), searchParams.get("embed") === "1")}
              className="text-ozzy-green hover:underline inline-flex items-center gap-1"
            >
              Switch to Rank-Nullity Drill <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {workshopPath && <Link className="inline-block my-2 text-ozzy-cyan underline"
            href={classroomPath(workshopPath,searchParams.get("embed")==="1")}>Reduce this system step by step →</Link>}
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Linear Systems, Column Space &amp; Rank Collapse
          </h1>
        </div>
        <ShareEmbedBar
          statePath={statePath}
          stageMode={stageMode}
          onToggleStageMode={() => setStageMode((v) => !v)}
            onReset={() => { setSys(PRESETS_2X2[0].sys); setMat3(defaultRows); setMode("2d"); }}
        />
      </div>

      {invalidLink && <p role="alert">Some link values were invalid. Default values were used for those entries.</p>}
      <p className="text-ozzy-dim">Predict the solution count first. Is b in the span of the columns? How many free variables remain?</p>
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
          <div className="ozzy-panel rounded-2xl p-4 space-y-3">
            <div className="grid grid-cols-3 gap-3">
              {(["a11","a12","b1","a21","a22","b2"] as const).map(key =>
                <NumberEntry key={key} label={key} value={sys[key]}
                  onValue={value => setSys(prev => ({ ...prev, [key]:value }))} />)}
            </div>
            <Elimination result={result} />
            {offscreen && <p className="text-ozzy-coral">The plots show −5 to 5. Some vectors or the intersection extend outside this window. Use the exact result above.</p>}
            {rowViews.map((view,i) => view !== "line" && <p key={i}>
              Row {i+1} {view === "plane" ? "holds for every point in the plane (0 = 0)." :
                view === "empty" ? "is a contradiction. No point satisfies it." :
                "has a line entirely outside the displayed window."}
            </p>)}
          </div>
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
                  aria-label="Column vectors and target b" role="img"
                  onPointerCancel={() => setDragging(null)}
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
                  Row picture in (x₁, x₂)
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
                  <svg role="img" aria-label={"Row equations. " + result.description} viewBox={`0 0 ${SIZE} ${SIZE}`} className="w-full h-full">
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
                        ? `(${result.rref[0][2]}, ${result.rref[1][2]})`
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
                  <NumberEntry key={ci} label={ci === 3 ? "b" + (ri+1) : "a" + (ri+1) + (ci+1)}
                    value={val} onValue={num => setMat3(prev => prev.map((r,i) =>
                      i === ri ? r.map((v,j) => j === ci ? num : v) : r))} />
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
            <Elimination result={rref3} />
            <div className="grid grid-cols-4 gap-2 font-mono text-sm break-all">
              {rref3.rref.map((row, ri) =>
                row.map((val, ci) => {
                  const isPivot =
                    rref3.pivotCols[ri] === ci;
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
                      {val}
                    </div>
                  );
                })
              )}
            </div>
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-black/70 border border-white/10 p-3">
                <div className="text-ozzy-dim">Rank of A</div>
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
