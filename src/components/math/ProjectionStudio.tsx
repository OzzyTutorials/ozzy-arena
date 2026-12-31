"use client";

import { useEffect, useState } from "react";
import { Activities, Table, TryNumber, action, field, panel, primary, tuple } from "@/components/math/WorkshopTools";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import {
  MATRIX_DETECTIVE_PRESETS,
  SENSOR_FIXTURE,
  buildProjectionQuery,
  checkOrthogonalComplementVector,
  classifyProjectionMatrix,
  fundamentalDecomposition,
  parseProjectionParams,
  projectOntoSubspace,
  projectOntoVector,
  projectionQuestion,
  rationalToNumber,
  type ProjectionMatrixKind,
} from "@/lib/projections";
import { OZZY_COLORS } from "@/lib/theme";
import type { Grid } from "@/lib/linear";

function toStr(n: number): string {
  return String(Math.round(n * 4) / 4);
}

function ClosestPointLab({
  u,
  v,
  setU,
  setV,
}: {
  u: [number, number];
  v: [number, number];
  setU: (val: [number, number]) => void;
  setV: (val: [number, number]) => void;
}) {
  const [c, setC] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const uu = u[0] * u[0] + u[1] * u[1];
  const uv = u[0] * v[0] + u[1] * v[1];
  const isZeroU = uu === 0;
  const cStar = isZeroU ? 0 : uv / uu;

  const cand: [number, number] = [c * u[0], c * u[1]];
  const candErr: [number, number] = [v[0] - cand[0], v[1] - cand[1]];
  const candDist = Math.hypot(candErr[0], candErr[1]);

  const opt: [number, number] = [cStar * u[0], cStar * u[1]];
  const optErr: [number, number] = [v[0] - opt[0], v[1] - opt[1]];
  const optDist = Math.hypot(optErr[0], optErr[1]);

  const exactRes = projectOntoVector([toStr(v[0]), toStr(v[1])], [toStr(u[0]), toStr(u[1])]);

  // SVG coordinate helper
  const SIZE = 380;
  const R = 4.5;
  const sx = (x: number) => ((x + R) / (2 * R)) * SIZE;
  const sy = (y: number) => ((R - y) / (2 * R)) * SIZE;
  const uLen = Math.hypot(u[0], u[1]);

  // Distance curve E(t) = ||v - t u|| for t in [-2, 3]
  const tMin = -2;
  const tMax = 3;
  const samples = Array.from({ length: 51 }, (_, i) => {
    const t = tMin + (i / 50) * (tMax - tMin);
    const d = Math.hypot(v[0] - t * u[0], v[1] - t * u[1]);
    return { t, d };
  });
  const maxD = Math.max(1, ...samples.map((p) => p.d));
  const curveW = 360;
  const curveH = 140;
  const cx = (t: number) => 36 + ((t - tMin) / (tMax - tMin)) * (curveW - 52);
  const cy = (d: number) => curveH - 26 - (d / maxD) * (curveH - 42);
  const curvePath = samples
    .map((p, i) => `${i === 0 ? "M" : "L"}${cx(p.t).toFixed(1)},${cy(p.d).toFixed(1)}`)
    .join(" ");

  // Right-angle square marker at opt
  let rightAnglePath = "";
  if (!isZeroU && optDist > 0.15) {
    const s = 0.25;
    const ux = u[0] / uLen;
    const uy = u[1] / uLen;
    const ex = optErr[0] / optDist;
    const ey = optErr[1] / optDist;
    const p1 = [opt[0] + s * ux, opt[1] + s * uy];
    const p2 = [opt[0] + s * ux + s * ex, opt[1] + s * uy + s * ey];
    const p3 = [opt[0] + s * ex, opt[1] + s * ey];
    rightAnglePath = `M${sx(p1[0])},${sy(p1[1])} L${sx(p2[0])},${sy(p2[1])} L${sx(p3[0])},${sy(p3[1])}`;
  }

  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Closest Point Laboratory</h2>
      <p>
        Move the candidate coefficient <strong>c</strong> to place <strong>c·u</strong> as close as possible to{" "}
        <strong>v</strong>. Observe how the residual meets the line at a right angle exactly at the minimum.
      </p>
      <div className="grid gap-6 lg:grid-cols-2 items-start">
        <div className="space-y-3">
          <svg
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            role="img"
            aria-label={`Target vector v = (${v[0]}, ${v[1]}), direction u = (${u[0]}, ${u[1]}), candidate approximation c u with c = ${c}. Candidate distance ${candDist.toFixed(3)}.`}
            className="w-full max-w-md mx-auto rounded-xl bg-black border border-ozzy-cyan/25"
          >
            {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((k) => (
              <g key={k} stroke={k === 0 ? "#66788e" : "rgba(0,217,255,0.08)"}>
                <line x1={sx(k)} y1={0} x2={sx(k)} y2={SIZE} />
                <line x1={0} y1={sy(k)} x2={SIZE} y2={sy(k)} />
              </g>
            ))}
            {!isZeroU && (
              <line
                x1={sx((-u[0] / uLen) * 6)}
                y1={sy((-u[1] / uLen) * 6)}
                x2={sx((u[0] / uLen) * 6)}
                y2={sy((u[1] / uLen) * 6)}
                stroke="rgba(255,255,255,0.22)"
                strokeDasharray="6 5"
                strokeWidth={1.6}
              />
            )}
            {revealed && rightAnglePath && (
              <path d={rightAnglePath} fill="none" stroke={OZZY_COLORS.green} strokeWidth={2} />
            )}
            {revealed && !isZeroU && (
              <>
                <line
                  x1={sx(opt[0])}
                  y1={sy(opt[1])}
                  x2={sx(v[0])}
                  y2={sy(v[1])}
                  stroke={OZZY_COLORS.green}
                  strokeWidth={2.5}
                  strokeDasharray="5 3"
                />
                <circle cx={sx(opt[0])} cy={sy(opt[1])} r={6} fill={OZZY_COLORS.green} />
                <text x={sx(opt[0]) + 8} y={sy(opt[1]) + 18} fill={OZZY_COLORS.green} fontSize="12" fontWeight="700">
                  proj
                </text>
              </>
            )}
            {/* Candidate residual */}
            <line
              x1={sx(cand[0])}
              y1={sy(cand[1])}
              x2={sx(v[0])}
              y2={sy(v[1])}
              stroke={OZZY_COLORS.coral}
              strokeWidth={2.5}
              strokeDasharray="4 4"
            />
            <circle cx={sx(cand[0])} cy={sy(cand[1])} r={6} fill={OZZY_COLORS.coral} />
            {/* u */}
            <line x1={sx(0)} y1={sy(0)} x2={sx(u[0])} y2={sy(u[1])} stroke="#ffffff" strokeWidth={2.5} />
            <circle cx={sx(u[0])} cy={sy(u[1])} r={4.5} fill="#ffffff" />
            <text x={sx(u[0]) + 8} y={sy(u[1]) - 6} fill="#ffffff" fontSize="13">u</text>
            {/* v */}
            <line x1={sx(0)} y1={sy(0)} x2={sx(v[0])} y2={sy(v[1])} stroke={OZZY_COLORS.cyan} strokeWidth={3} />
            <circle cx={sx(v[0])} cy={sy(v[1])} r={5.5} fill={OZZY_COLORS.cyan} />
            <text x={sx(v[0]) + 8} y={sy(v[1]) - 8} fill={OZZY_COLORS.cyan} fontSize="13" fontWeight="700">v</text>
          </svg>

          <svg
            viewBox={`0 0 ${curveW} ${curveH}`}
            role="img"
            aria-label={`Distance curve ||v - c u|| for c between -2 and 3. Current candidate c = ${c} gives distance ${candDist.toFixed(3)}.`}
            className="w-full max-w-md mx-auto rounded-xl bg-black/70 border border-white/15"
          >
            <line x1={36} y1={curveH - 26} x2={curveW - 16} y2={curveH - 26} stroke="#66788e" />
            <line x1={36} y1={14} x2={36} y2={curveH - 26} stroke="#66788e" />
            <path d={curvePath} fill="none" stroke={OZZY_COLORS.cyan} strokeWidth={2.2} />
            {revealed && !isZeroU && cStar >= tMin && cStar <= tMax && (
              <circle cx={cx(cStar)} cy={cy(optDist)} r={5.5} fill={OZZY_COLORS.green} />
            )}
            <circle cx={cx(c)} cy={cy(candDist)} r={5.5} fill={OZZY_COLORS.coral} />
            <text x={curveW / 2 - 42} y={curveH - 6} fill="#adbed9" fontSize="11">candidate c</text>
            <text x={8} y={24} fill="#adbed9" fontSize="11">‖e‖</text>
          </svg>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl bg-black/50 p-4 space-y-3 border border-white/10">
            <label className="block">
              <span className="flex justify-between font-mono text-sm">
                <span className="text-ozzy-coral">Candidate coefficient c</span>
                <span>{c.toFixed(2)}</span>
              </span>
              <input
                type="range"
                aria-label="Candidate coefficient c"
                min={-2}
                max={3}
                step={0.05}
                value={c}
                onChange={(e) => setC(Number(e.target.value))}
                className="ozzy-slider ozzy-slider-coral"
              />
            </label>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <label>
                v₁ = {v[0]}
                <input
                  type="range"
                  aria-label="Target v1"
                  min={-4}
                  max={4}
                  step={0.5}
                  value={v[0]}
                  onChange={(e) => setV([Number(e.target.value), v[1]])}
                  className="ozzy-slider"
                />
              </label>
              <label>
                v₂ = {v[1]}
                <input
                  type="range"
                  aria-label="Target v2"
                  min={-4}
                  max={4}
                  step={0.5}
                  value={v[1]}
                  onChange={(e) => setV([v[0], Number(e.target.value)])}
                  className="ozzy-slider"
                />
              </label>
              <label>
                u₁ = {u[0]}
                <input
                  type="range"
                  aria-label="Direction u1"
                  min={-4}
                  max={4}
                  step={0.5}
                  value={u[0]}
                  onChange={(e) => setU([Number(e.target.value), u[1]])}
                  className="ozzy-slider ozzy-slider-green"
                />
              </label>
              <label>
                u₂ = {u[1]}
                <input
                  type="range"
                  aria-label="Direction u2"
                  min={-4}
                  max={4}
                  step={0.5}
                  value={u[1]}
                  onChange={(e) => setU([u[0], Number(e.target.value)])}
                  className="ozzy-slider ozzy-slider-green"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className={action} onClick={() => setU([0, 0])}>Test u = (0, 0)</button>
              <button className={action} onClick={() => { setU([2, 1]); setV([1, 3]); setC(0); }}>Reset vectors</button>
              <button className={primary} onClick={() => setRevealed((r) => !r)}>
                {revealed ? "Hide exact formula" : "Reveal exact formula"}
              </button>
            </div>
          </div>

          <div role="status" className="rounded-xl bg-black/60 p-4 space-y-2 text-sm">
            <p className="font-mono text-ozzy-coral">
              Candidate error ‖v − cu‖ = {candDist.toFixed(4)}
            </p>
            <p className="font-mono">
              uᵀ(v − cu) = {(u[0] * candErr[0] + u[1] * candErr[1]).toFixed(4)}
            </p>
            {isZeroU ? (
              <p className="text-[#ffcf88]">
                {exactRes.defined === false ? exactRes.reason : ""}
              </p>
            ) : revealed && exactRes.defined ? (
              <div className="space-y-1 border-t border-white/15 pt-2 text-ozzy-green">
                <p>
                  Exact optimal scalar: c* = uᵀv / uᵀu = <strong>{exactRes.scalar}</strong> (≈ {cStar.toFixed(4)})
                </p>
                <p>
                  Optimal projection: {tuple(exactRes.projection)} · residual: {tuple(exactRes.residual)}
                </p>
                <p>
                  Right-angle check: uᵀ(v − proj) = {exactRes.innerWithDirection} ✓ · Minimum distance = {optDist.toFixed(4)}
                </p>
                <button
                  className={action}
                  onClick={() => setC(Number(Math.max(-2, Math.min(3, cStar)).toFixed(2)))}
                >
                  Snap candidate c to c*
                </button>
              </div>
            ) : (
              <p className="text-ozzy-dim">
                Predict when the distance curve bottoms out. Notice what happens to uᵀ(v − cu) at the minimum!
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function DecompositionLab({ weight, setWeight }: { weight: number; setWeight: (w: number) => void }) {
  const [preset, setPreset] = useState<"line2d" | "plane3d" | "sensor">("sensor");
  const presets: Record<typeof preset, { name: string; b: string[]; cols: Grid; weights: string[] }> = {
    line2d: {
      name: "Line in ℝ²",
      b: ["1", "3"],
      cols: [["2"], ["1"]],
      weights: ["1", String(weight)],
    },
    plane3d: {
      name: "Plane in ℝ³",
      b: ["2", "4", "1"],
      cols: [["1", "0"], ["0", "1"], ["1", "1"]],
      weights: ["1", String(weight), "1"],
    },
    sensor: {
      name: "Sensor fixture (R16)",
      b: SENSOR_FIXTURE.b,
      cols: SENSOR_FIXTURE.A,
      weights: ["1", "1", "1"],
    },
  };
  const active = presets[preset];
  const res = projectOntoSubspace(active.b, active.cols, active.weights);

  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Orthogonal Decomposition Laboratory</h2>
      <p>
        Every vector decomposes uniquely as <strong>b = proj<sub>W</sub>(b) + r</strong> with <strong>r ∈ W⊥</strong>.
        Switch to weighted inner products to observe how <strong>WP = PᵀW</strong> replaces ordinary symmetry <strong>Pᵀ = P</strong>.
      </p>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(presets) as (keyof typeof presets)[]).map((key) => (
          <button key={key} className={action} aria-pressed={preset === key} onClick={() => setPreset(key)}>
            {presets[key].name}
          </button>
        ))}
      </div>
      {preset !== "sensor" && (
        <label className="block max-w-xs text-sm">
          Inner-product weight w₂ = {weight} (W = diag({active.weights.join(", ")}))
          <input
            type="range"
            aria-label="Vertical inner-product weight w2"
            min={1}
            max={4}
            step={1}
            value={weight}
            onChange={(e) => setWeight(Number(e.target.value))}
            className="ozzy-slider"
          />
        </label>
      )}
      <div className="grid gap-4 md:grid-cols-2 rounded-xl bg-black/50 p-4 border border-white/10">
        <div className="space-y-3">
          <Table name="A" a={active.cols} />
          <p className="font-mono text-sm">b = {tuple(active.b)}ᵀ</p>
          <p className="font-mono text-ozzy-green">proj(b) = {tuple(res.projection)}ᵀ</p>
          <p className="font-mono text-ozzy-coral">r = b − proj(b) = {tuple(res.residual)}ᵀ</p>
        </div>
        <div className="space-y-3">
          <Table name="P" a={res.projectionMatrix} />
          <ul className="text-sm space-y-1">
            <li>Idempotent (P² = P): <strong className="text-ozzy-green">{res.isIdempotent ? "Yes ✓" : "No"}</strong></li>
            <li>Ordinary symmetric (Pᵀ = P): <strong className={res.isEuclideanSymmetric ? "text-ozzy-green" : "text-[#ffcf88]"}>{res.isEuclideanSymmetric ? "Yes ✓" : "No (weighted geometry!)"}</strong></li>
            <li>Weighted self-adjoint (WP = PᵀW): <strong className="text-ozzy-green">{res.isWeightedSelfAdjoint ? "Yes ✓" : "No"}</strong></li>
            <li>Normal equations AᵀWr = 0: <strong className="text-ozzy-green">{res.normalResidualZero ? "Yes ✓" : "No"}</strong></li>
          </ul>
        </div>
      </div>
      <p className="text-sm text-ozzy-dim">{res.explanation}</p>
      {preset === "sensor" && (
        <div className="rounded-xl border border-ozzy-green/35 bg-ozzy-green/5 p-3 text-sm">
          Exact sensor regression check: proj(b) = ({res.projection.join(", ")}) ≈ (
          {res.projection.map((s) => rationalToNumber(s).toFixed(3)).join(", ")}), residual r = (
          {res.residual.join(", ")}). Verifying orthogonality: Aᵀr = [r₁ + r₃, r₂ + r₃] = [−1/3 + 1/3, −1/3 + 1/3] = [0, 0], so r ∈ N(Aᵀ).
        </div>
      )}
    </section>
  );
}

function MatrixDetective() {
  const [idx, setIdx] = useState(0);
  const [guess, setGuess] = useState<ProjectionMatrixKind | null>(null);
  const preset = MATRIX_DETECTIVE_PRESETS[idx];
  const info = classifyProjectionMatrix(preset.matrix, preset.weights);

  const choices: { id: ProjectionMatrixKind; label: string }[] = [
    { id: "orthogonal-projection", label: "Euclidean orthogonal projection" },
    { id: "weighted-orthogonal-projection", label: "Weighted orthogonal projection" },
    { id: "oblique-projection", label: "Oblique projection" },
    { id: "non-projection", label: "Not a projection" },
  ];

  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Projection Matrix Detective</h2>
      <p>
        Idempotence (<strong>P² = P</strong>) alone does <em>not</em> guarantee an orthogonal projection!
        Inspect each matrix and predict its classification before checking <strong>P²</strong>, <strong>Pᵀ</strong>, and <strong>WP = PᵀW</strong>.
      </p>
      <div className="flex flex-wrap gap-2">
        {MATRIX_DETECTIVE_PRESETS.map((p, i) => (
          <button
            key={p.id}
            className={action}
            aria-pressed={i === idx}
            onClick={() => { setIdx(i); setGuess(null); }}
          >
            {p.name}
          </button>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2 rounded-xl bg-black/50 p-4 border border-white/10 items-center">
        <div className="space-y-2">
          <Table name="P" a={preset.matrix} />
          <p className="text-sm text-ozzy-dim">Inner-product weights: W = diag({preset.weights.join(", ")})</p>
        </div>
        <div className="space-y-3">
          <p className="font-semibold">What kind of linear operator is P?</p>
          <div className="grid gap-2">
            {choices.map((ch) => (
              <button
                key={ch.id}
                className={`${action} text-left`}
                aria-pressed={guess === ch.id}
                onClick={() => setGuess(ch.id)}
              >
                {ch.label}
              </button>
            ))}
          </div>
        </div>
      </div>
      {guess && (
        <div role="status" className="rounded-xl bg-black/60 p-4 space-y-2 border border-white/10">
          <p className={guess === info.kind ? "text-ozzy-green font-semibold" : "text-[#ffcf88] font-semibold"}>
            {guess === info.kind ? "Correct! " : "Look closer. "}
            {info.label}
          </p>
          <p className="text-sm">{info.explanation}</p>
          {info.witnessNote && <p className="text-sm font-mono text-ozzy-cyan">{info.witnessNote}</p>}
          <div className="flex flex-wrap gap-5 pt-2">
            <Table name="P²" a={info.P2} />
            <Table name="Pᵀ" a={info.PT} />
          </div>
        </div>
      )}
    </section>
  );
}

function FundamentalBridge() {
  const [mode, setMode] = useState<"sensor" | "wide">("sensor");
  const A: Grid =
    mode === "sensor"
      ? SENSOR_FIXTURE.A
      : [["1", "2", "-1"], ["2", "4", "-2"]];
  const x = mode === "sensor" ? ["1", "2"] : ["1", "0", "2"];
  const b = mode === "sensor" ? SENSOR_FIXTURE.b : ["1", "3"];
  const dec = fundamentalDecomposition(A, x, b);

  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Fundamental Subspaces Bridge</h2>
      <p>
        Orthogonal complements connect the four fundamental subspaces:{" "}
        <strong>Row(A) ⊥ N(A)</strong> in the domain and <strong>Col(A) ⊥ N(Aᵀ)</strong> in the codomain.
      </p>
      <div className="flex flex-wrap gap-2">
        <button className={action} aria-pressed={mode === "sensor"} onClick={() => setMode("sensor")}>
          Sensor reconstruction (3 × 2)
        </button>
        <button className={action} aria-pressed={mode === "wide"} onClick={() => setMode("wide")}>
          Wide rank-1 matrix (2 × 3)
        </button>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl bg-black/50 p-4 border border-white/10 space-y-2 text-sm">
          <h3 className="font-semibold text-lg text-ozzy-cyan">Domain: x = x_row + x_null</h3>
          <Table name="A" a={A} />
          <p className="font-mono">x = {tuple(x)}</p>
          <p className="font-mono text-ozzy-green">x_row ∈ Row(A): {tuple(dec.domainProj.projection)}</p>
          <p className="font-mono text-ozzy-coral">x_null ∈ N(A): {tuple(dec.domainProj.residual)}</p>
          <p className="text-ozzy-dim">
            Ax = {tuple(dec.Ax)} · Ax_row = {tuple(dec.AxRow)} · Ax_null = {tuple(dec.AxNull)}
          </p>
        </div>
        <div className="rounded-xl bg-black/50 p-4 border border-white/10 space-y-2 text-sm">
          <h3 className="font-semibold text-lg text-ozzy-green">Codomain: b = b_col + b_left</h3>
          <p className="font-mono">b = {tuple(b)}</p>
          <p className="font-mono text-ozzy-green">b_col ∈ Col(A): {tuple(dec.codomainProj.projection)}</p>
          <p className="font-mono text-ozzy-coral">b_left ∈ N(Aᵀ): {tuple(dec.codomainProj.residual)}</p>
          <p className="text-ozzy-dim">
            Left-null check Aᵀb_left = {tuple(dec.ATbLeft)} (must be zero ✓)
          </p>
          <p className="text-ozzy-dim">
            N(Aᵀ) basis: {dec.study.bases.left.length ? dec.study.bases.left.map(tuple).join(", ") : "∅"}
          </p>
        </div>
      </div>
    </section>
  );
}

function PracticeAndChallenge() {
  const [index, setIndex] = useState(0);
  const [vec, setVec] = useState(["", "", ""]);
  const [compFeedback, setCompFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const q = projectionQuestion(index);
  const targetBasis: Grid = [["1", "2", "1"], ["0", "1", "-1"]];

  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Practice &amp; Complement Challenge</h2>
      <TryNumber key={index} prompt={q.prompt} answer={q.answer} hint={q.hint} reason={q.reason} opposite={q.opposite} />
      <div className="flex flex-wrap gap-2">
        <button className={action} disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>Previous</button>
        <button className={primary} onClick={() => setIndex((i) => i + 1)}>Next question</button>
      </div>
      <form
        className="border-t border-white/15 pt-4 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          setCompFeedback(checkOrthogonalComplementVector(targetBasis, vec, true));
        }}
      >
        <h3 className="text-lg font-semibold">Challenge · Construct a vector in W⊥</h3>
        <p className="text-sm text-ozzy-dim">
          W = span{"{(1, 2, 1), (0, 1, −1)}"} in ℝ³. Enter any <strong>nonzero</strong> vector orthogonal to both generators (any nonzero multiple works!).
        </p>
        <div className="flex flex-wrap gap-2">
          {vec.map((val, i) => (
            <label key={i} className="text-sm">
              w{i + 1}
              <input
                aria-label={`Complement coordinate ${i + 1}`}
                className={`${field} block w-24`}
                value={val}
                onChange={(e) => {
                  const next = vec.slice();
                  next[i] = e.target.value;
                  setVec(next);
                  setCompFeedback(null);
                }}
              />
            </label>
          ))}
        </div>
        <button className={primary}>Verify orthogonality</button>
        {compFeedback && (
          <p role="status" className={compFeedback.ok ? "text-ozzy-green" : "text-[#ffcf88]"}>
            {compFeedback.message}
          </p>
        )}
      </form>
    </section>
  );
}

export function ProjectionStudio() {
  const [u, setU] = useState<[number, number]>([2, 1]);
  const [v, setV] = useState<[number, number]>([1, 3]);
  const [weight, setWeight] = useState(1);
  const [stage, setStage] = useState(false);

  // Restore share parameters after mount so SSR markup stays synchronous and deterministic.
  useEffect(() => {
    const parsed = parseProjectionParams(new URLSearchParams(window.location.search));
    setU(parsed.u);
    setV(parsed.v);
    setWeight(parsed.w);
    if (new URLSearchParams(window.location.search).get("stage") === "1") setStage(true);
  }, []);

  const sharePath = buildProjectionQuery({ tab: 0, u, v, w: weight }) + (stage ? "&stage=1" : "");

  return (
    <div data-stage={stage} className="space-y-4">
      <div className="flex justify-end">
        <ShareEmbedBar
          statePath={sharePath}
          stageMode={stage}
          onToggleStageMode={() => setStage((s) => !s)}
          onReset={() => { setU([2, 1]); setV([1, 3]); setWeight(1); }}
        />
      </div>
      <Activities
        items={[
          { name: "Closest point", body: <ClosestPointLab u={u} v={v} setU={setU} setV={setV} /> },
          { name: "Decomposition", body: <DecompositionLab weight={weight} setWeight={setWeight} /> },
          { name: "Matrix detective", body: <MatrixDetective /> },
          { name: "Four subspaces", body: <FundamentalBridge /> },
          { name: "Practice", body: <PracticeAndChallenge /> },
        ]}
      />
    </div>
  );
}
