"use client";

import { useEffect, useState } from "react";
import { Activities, TryNumber, action, panel, primary } from "@/components/math/WorkshopTools";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import {
  SPECTRAL_PRESETS,
  analyzeQuadraticForm,
  choleskyFactor,
  parseSpectralParams,
  rayleighQuotient,
  spectralDecompose,
  spectralPath,
  spectralQuestion,
} from "@/lib/spectral";
import { formatNum } from "@/lib/numeric";
import { OZZY_COLORS } from "@/lib/theme";

function QuadraticLandscape({
  a,
  b,
  c,
  setA,
  setB,
  setC,
}: {
  a: number;
  b: number;
  c: number;
  setA: (v: number) => void;
  setB: (v: number) => void;
  setC: (v: number) => void;
}) {
  const [skewAdd, setSkewAdd] = useState(0);
  const M = [
    [a, b + skewAdd],
    [b - skewAdd, c],
  ];
  const info = analyzeQuadraticForm(M);
  const chol = choleskyFactor(M);

  // Build accessible contour points sampled on a grid
  const SIZE = 260;
  const cells = 20;
  const step = (2 * 2.5) / cells;
  const maxVal = Math.max(
    1,
    Math.abs(info.eigenvalues[0]) * 6.25,
    Math.abs(info.eigenvalues[1]) * 6.25
  );

  const colorFor = (val: number) => {
    const norm = Math.max(-1, Math.min(1, val / maxVal));
    if (Math.abs(norm) < 0.06) return "rgba(255,255,255,0.2)";
    return norm > 0
      ? `rgba(0, 217, 255, ${(0.12 + 0.65 * norm).toFixed(2)})`
      : `rgba(255, 92, 138, ${(0.12 + 0.65 * -norm).toFixed(2)})`;
  };

  const toSvg = (x: number, y: number) => ({
    sx: ((x + 2.5) / 5) * SIZE,
    sy: ((2.5 - y) / 5) * SIZE,
  });

  const q1 = [info.Q[0][0], info.Q[1][0]];
  const q2 = [info.Q[0][1], info.Q[1][1]];

  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Quadratic Form Landscape</h2>
      <p>
        Modify <strong>S = [[a, b], [b, c]]</strong> to inspect the quadratic form <strong>q(x, y) = ax² + 2bxy + cy²</strong>, its principal axes, definiteness classification, and Cholesky factorization.
      </p>
      <div className="grid gap-6 lg:grid-cols-2 items-start">
        <div className="space-y-2">
          <svg
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            role="img"
            aria-label={`Level-set heatmap of quadratic form with eigenvalues ${info.eigenvalues.map((e) => formatNum(e, 2)).join(" and ")}. Classification: ${info.definitenessLabel}.`}
            className="w-full max-w-sm mx-auto rounded-xl border border-white/15 bg-black"
          >
            {Array.from({ length: cells }, (_, iy) =>
              Array.from({ length: cells }, (_, ix) => {
                const x = -2.5 + (ix + 0.5) * step;
                const y = 2.5 - (iy + 0.5) * step;
                const val = info.evalForm([x, y]);
                return (
                  <rect
                    key={`${ix}-${iy}`}
                    x={(ix * SIZE) / cells}
                    y={(iy * SIZE) / cells}
                    width={SIZE / cells + 0.5}
                    height={SIZE / cells + 0.5}
                    fill={colorFor(val)}
                  />
                );
              })
            )}
            {/* Principal axes */}
            <line
              x1={toSvg(-q1[0] * 2.2, -q1[1] * 2.2).sx}
              y1={toSvg(-q1[0] * 2.2, -q1[1] * 2.2).sy}
              x2={toSvg(q1[0] * 2.2, q1[1] * 2.2).sx}
              y2={toSvg(q1[0] * 2.2, q1[1] * 2.2).sy}
              stroke={OZZY_COLORS.green}
              strokeWidth={2.5}
            />
            <line
              x1={toSvg(-q2[0] * 2.2, -q2[1] * 2.2).sx}
              y1={toSvg(-q2[0] * 2.2, -q2[1] * 2.2).sy}
              x2={toSvg(q2[0] * 2.2, q2[1] * 2.2).sx}
              y2={toSvg(q2[0] * 2.2, q2[1] * 2.2).sy}
              stroke="#ffffff"
              strokeWidth={2}
              strokeDasharray="5 4"
            />
          </svg>
          <p className="text-xs text-ozzy-dim text-center">
            Accessible legend: Cyan = positive q(x,y), Coral = negative q(x,y), Solid green = axis q₁ (λ₁), Dashed white = axis q₂ (λ₂).
          </p>
        </div>

        <div className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <label>
              a = {a}
              <input type="range" aria-label="Diagonal entry a" min={-4} max={4} step={0.5} value={a} onChange={(e) => setA(Number(e.target.value))} className="ozzy-slider" />
            </label>
            <label>
              c = {c}
              <input type="range" aria-label="Diagonal entry c" min={-4} max={4} step={0.5} value={c} onChange={(e) => setC(Number(e.target.value))} className="ozzy-slider" />
            </label>
            <label>
              Symmetric off-diag b = {b}
              <input type="range" aria-label="Symmetric off-diagonal b" min={-4} max={4} step={0.5} value={b} onChange={(e) => setB(Number(e.target.value))} className="ozzy-slider ozzy-slider-green" />
            </label>
            <label>
              Skew shift k = {skewAdd}
              <input type="range" aria-label="Skew-symmetric perturbation k" min={-2} max={2} step={0.5} value={skewAdd} onChange={(e) => setSkewAdd(Number(e.target.value))} className="ozzy-slider ozzy-slider-coral" />
            </label>
          </div>
          <div role="status" className="rounded-xl bg-black/60 p-4 border border-white/10 space-y-2">
            <p className="font-semibold text-ozzy-cyan">{info.definitenessLabel}</p>
            <p className="font-mono text-xs">
              λ₁ = {formatNum(info.eigenvalues[0], 4)}, λ₂ = {formatNum(info.eigenvalues[1], 4)} ·
              q(x) = {formatNum(info.eigenvalues[0], 3)}y₁² + {formatNum(info.eigenvalues[1], 3)}y₂²
            </p>
            <p className="text-ozzy-dim">{info.explanation}</p>
            <div className="border-t border-white/15 pt-2 text-xs font-mono">
              {chol.ok ? (
                <p className="text-ozzy-green">
                  Cholesky L = [[{formatNum(chol.L[0][0], 3)}, 0], [{formatNum(chol.L[1][0], 3)}, {formatNum(chol.L[1][1], 3)}]] (err = {chol.reconstructionError.toExponential(1)})
                </p>
              ) : (
                <p className="text-[#ffcf88]">Cholesky unavailable: {chol.reason}</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function SpectralExpansionLab() {
  const [name, setName] = useState("3×3 Repeated λ");
  const valid = Object.keys(SPECTRAL_PRESETS).filter((k) => k !== "Unsymmetric");
  const spec = spectralDecompose(SPECTRAL_PRESETS[name]);

  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Spectral Decomposition · A = QΛQᵀ = Σ λᵢ qᵢqᵢᵀ</h2>
      <div className="flex flex-wrap gap-2">
        {valid.map((k) => (
          <button key={k} className={action} aria-pressed={name === k} onClick={() => setName(k)}>
            {k}
          </button>
        ))}
      </div>
      <div className="space-y-3 text-sm font-mono">
        <p className="text-ozzy-green">
          ‖QᵀQ − I‖_F = {spec.orthogonalityError.toExponential(2)} · ‖A − QΛQᵀ‖_F = {spec.reconstructionError.toExponential(2)}
          {spec.hasRepeatedEigenvalue ? " · Repeated eigenvalue orthonormalized ✓" : ""}
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          {spec.terms.map((t, i) => (
            <div key={i} className="rounded-xl bg-black/50 p-3 border border-white/10 space-y-1 text-xs">
              <p className="text-ozzy-cyan font-bold">Mode {i + 1}: λ = {formatNum(t.lambda, 4)}</p>
              <p>q{i + 1} = ({t.q.map((v) => formatNum(v, 3)).join(", ")})ᵀ</p>
              <p className="text-ozzy-dim pt-1">λ q qᵀ:</p>
              {t.outer.map((row, r) => (
                <p key={r}>[{row.map((v) => formatNum(v, 2)).join(", ")}]</p>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function RayleighLab({ a, b, c }: { a: number; b: number; c: number }) {
  const [deg, setDeg] = useState(30);
  const M = [[a, b], [b, c]];
  const info = analyzeQuadraticForm(M);
  const rad = (deg * Math.PI) / 180;
  const x = [Math.cos(rad), Math.sin(rad)];
  const rq = rayleighQuotient(M, x) ?? 0;

  const samples = Array.from({ length: 73 }, (_, i) => {
    const ang = (i / 72) * 180;
    const rr = (ang * Math.PI) / 180;
    return { ang, r: rayleighQuotient(M, [Math.cos(rr), Math.sin(rr)]) ?? 0 };
  });
  const lMin = info.eigenvalues[info.eigenvalues.length - 1];
  const lMax = info.eigenvalues[0];
  const span = Math.max(1, lMax - lMin);
  const W = 400;
  const H = 160;
  const px = (ang: number) => 36 + (ang / 180) * (W - 52);
  const py = (r: number) => H - 28 - ((r - (lMin - 0.1 * span)) / (1.2 * span)) * (H - 44);
  const path = samples.map((s, i) => `${i === 0 ? "M" : "L"}${px(s.ang).toFixed(1)},${py(s.r).toFixed(1)}`).join(" ");

  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Rayleigh Quotient Explorer</h2>
      <p>
        Rotate a unit vector <strong>x = (cos θ, sin θ)ᵀ</strong> around the unit circle. The Rayleigh quotient{" "}
        <strong>R(x) = xᵀSx / xᵀx</strong> always stays trapped between <strong>λ_min</strong> and <strong>λ_max</strong>.
      </p>
      <label className="block max-w-md text-sm">
        Unit vector angle θ = {deg}°
        <input type="range" aria-label="Rayleigh angle theta" min={0} max={180} step={1} value={deg} onChange={(e) => setDeg(Number(e.target.value))} className="ozzy-slider" />
      </label>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Rayleigh quotient curve from 0 to 180 degrees bounded between ${formatNum(lMin, 3)} and ${formatNum(lMax, 3)}.`}
        className="w-full max-w-xl rounded-xl bg-black/70 border border-white/15"
      >
        <line x1={36} y1={py(lMax)} x2={W - 16} y2={py(lMax)} stroke={OZZY_COLORS.green} strokeDasharray="5 4" />
        <line x1={36} y1={py(lMin)} x2={W - 16} y2={py(lMin)} stroke={OZZY_COLORS.coral} strokeDasharray="5 4" />
        <path d={path} fill="none" stroke={OZZY_COLORS.cyan} strokeWidth={2.4} />
        <circle cx={px(deg)} cy={py(rq)} r={5.5} fill="#ffffff" />
        <text x={42} y={py(lMax) - 4} fill={OZZY_COLORS.green} fontSize="10">λ_max = {formatNum(lMax, 2)}</text>
        <text x={42} y={py(lMin) + 12} fill={OZZY_COLORS.coral} fontSize="10">λ_min = {formatNum(lMin, 2)}</text>
      </svg>
      <p role="status" className="font-mono text-sm">
        R({formatNum(x[0], 3)}, {formatNum(x[1], 3)}) = <strong className="text-ozzy-cyan">{formatNum(rq, 4)}</strong> ∈ [{formatNum(lMin, 4)}, {formatNum(lMax, 4)}]
      </p>
    </section>
  );
}

function Practice() {
  const [index, setIndex] = useState(0);
  const q = spectralQuestion(index);
  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Practice Spectral Theory &amp; Quadratic Forms</h2>
      <TryNumber key={index} {...q} />
      <div className="flex flex-wrap gap-2">
        <button className={action} disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>Previous</button>
        <button className={primary} onClick={() => setIndex((i) => i + 1)}>Next question</button>
      </div>
    </section>
  );
}

export function SpectralStudio() {
  const [a, setA] = useState(3);
  const [b, setB] = useState(1);
  const [c, setC] = useState(2);
  const [stage, setStage] = useState(false);

  useEffect(() => {
    const parsed = parseSpectralParams(new URLSearchParams(window.location.search));
    setA(parsed.a);
    setB(parsed.b);
    setC(parsed.c);
    if (new URLSearchParams(window.location.search).get("stage") === "1") setStage(true);
  }, []);

  const sharePath = `${spectralPath}?a=${a}&b=${b}&c=${c}${stage ? "&stage=1" : ""}`;

  return (
    <div data-stage={stage} className="space-y-4">
      <div className="flex justify-end">
        <ShareEmbedBar
          statePath={sharePath}
          stageMode={stage}
          onToggleStageMode={() => setStage((s) => !s)}
          onReset={() => { setA(3); setB(1); setC(2); }}
        />
      </div>
      <Activities
        items={[
          { name: "Quadratic form", body: <QuadraticLandscape a={a} b={b} c={c} setA={setA} setB={setB} setC={setC} /> },
          { name: "Spectral decomposition", body: <SpectralExpansionLab /> },
          { name: "Rayleigh quotient", body: <RayleighLab a={a} b={b} c={c} /> },
          { name: "Practice", body: <Practice /> },
        ]}
      />
    </div>
  );
}
