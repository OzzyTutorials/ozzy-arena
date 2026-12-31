"use client";

import { useEffect, useState } from "react";
import { Activities, TryNumber, action, panel, primary } from "@/components/math/WorkshopTools";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import {
  compareNormalVsQr,
  fitPolynomial,
  leastSquaresPath,
  leastSquaresQuestion,
  parseLsParams,
  sensorNetworkModel,
  solveLeastSquares,
  type DataPoint,
} from "@/lib/leastSquares";
import { formatNum } from "@/lib/numeric";
import { OZZY_COLORS } from "@/lib/theme";

const DEFAULT_POINTS: DataPoint[] = [
  { x: 0, y: 1.2, w: 1 },
  { x: 1, y: 2.0, w: 1 },
  { x: 2, y: 2.6, w: 1 },
  { x: 3, y: 3.9, w: 1 },
  { x: 4, y: 3.4, w: 4 },
];

function BestFitLab({ degree, setDegree }: { degree: number; setDegree: (d: number) => void }) {
  const [pts, setPts] = useState<DataPoint[]>(DEFAULT_POINTS);
  const [candB0, setCandB0] = useState(1);
  const [candB1, setCandB1] = useState(0.5);
  const [useWeights, setUseWeights] = useState(false);

  const fit = fitPolynomial(pts, degree, useWeights);
  const candSSE = pts.reduce((acc, p) => {
    const err = p.y - (candB0 + candB1 * p.x);
    return acc + (useWeights ? p.w ?? 1 : 1) * err * err;
  }, 0);

  const W = 440;
  const H = 280;
  const pad = 38;
  const sx = (x: number) => pad + (x / 4.5) * (W - 2 * pad);
  const sy = (y: number) => H - pad - (y / 5.5) * (H - 2 * pad);

  const optCurve = Array.from({ length: 46 }, (_, i) => {
    const x = (i / 45) * 4.4;
    return `${i === 0 ? "M" : "L"}${sx(x).toFixed(1)},${sy(fit.predict(x)).toFixed(1)}`;
  }).join(" ");

  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Best-Fit &amp; Polynomial Approximation Lab</h2>
      <p>
        Compare your candidate line against the optimal least-squares fit. Toggle polynomial degree, switch on reliability weights, or test constant responses and degenerate predictors.
      </p>
      <div className="flex flex-wrap gap-2">
        {[0, 1, 2, 3].map((d) => (
          <button key={d} className={action} aria-pressed={degree === d} onClick={() => setDegree(d)}>
            {["Constant (deg 0)", "Line (deg 1)", "Quadratic (deg 2)", "Cubic (deg 3)"][d]}
          </button>
        ))}
        <button className={action} aria-pressed={useWeights} onClick={() => setUseWeights((v) => !v)}>
          {useWeights ? "Weighted LS: ON" : "Weighted LS: OFF"}
        </button>
        <button
          className={action}
          onClick={() => setPts(DEFAULT_POINTS.map((p) => ({ ...p, y: 2.5 })))}
        >
          Constant y (R² undefined)
        </button>
        <button
          className={action}
          onClick={() => setPts([{ x: 2, y: 1, w: 1 }, { x: 2, y: 2, w: 1 }, { x: 2, y: 4, w: 1 }])}
        >
          Degenerate x (all x=2)
        </button>
        <button className={action} onClick={() => { setPts(DEFAULT_POINTS); setDegree(1); setUseWeights(false); }}>
          Reset data
        </button>
      </div>
      <div className="grid gap-5 lg:grid-cols-2 items-start">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Scatter plot of ${pts.length} points with optimal degree-${degree} fit. SSE = ${fit.sse.toFixed(4)}.`}
          className="w-full rounded-xl bg-black border border-ozzy-cyan/20"
        >
          <line x1={pad} y1={H - pad} x2={W - pad} y2={H - pad} stroke="#66788e" />
          <line x1={pad} y1={pad} x2={pad} y2={H - pad} stroke="#66788e" />
          {degree === 1 && (
            <line
              x1={sx(0)}
              y1={sy(candB0)}
              x2={sx(4.4)}
              y2={sy(candB0 + candB1 * 4.4)}
              stroke={OZZY_COLORS.coral}
              strokeWidth={2}
              strokeDasharray="6 4"
            />
          )}
          <path d={optCurve} fill="none" stroke={OZZY_COLORS.green} strokeWidth={2.8} />
          {pts.map((p, i) => {
            const yh = fit.predict(p.x);
            return (
              <g key={i}>
                <line x1={sx(p.x)} y1={sy(p.y)} x2={sx(p.x)} y2={sy(yh)} stroke={OZZY_COLORS.coral} strokeOpacity={0.7} strokeWidth={2} />
                <circle cx={sx(p.x)} cy={sy(p.y)} r={useWeights && (p.w ?? 1) > 1 ? 8 : 5.5} fill={OZZY_COLORS.cyan} />
              </g>
            );
          })}
        </svg>

        <div className="space-y-3 text-sm">
          {degree === 1 && (
            <div className="rounded-xl bg-black/50 p-4 border border-white/10 space-y-2">
              <p className="font-semibold text-ozzy-coral">Candidate line: y = {candB0.toFixed(2)} + {candB1.toFixed(2)}x</p>
              <label className="block">
                Intercept β₀ = {candB0.toFixed(2)}
                <input type="range" aria-label="Candidate intercept beta0" min={-1} max={4} step={0.1} value={candB0} onChange={(e) => setCandB0(Number(e.target.value))} className="ozzy-slider ozzy-slider-coral" />
              </label>
              <label className="block">
                Slope β₁ = {candB1.toFixed(2)}
                <input type="range" aria-label="Candidate slope beta1" min={-1} max={2} step={0.05} value={candB1} onChange={(e) => setCandB1(Number(e.target.value))} className="ozzy-slider ozzy-slider-coral" />
              </label>
              <p className="font-mono">
                Candidate SSE = {candSSE.toFixed(4)} (excess above optimum: +{(candSSE - fit.sse).toFixed(4)})
              </p>
            </div>
          )}

          <div role="status" className="rounded-xl bg-black/60 p-4 border border-ozzy-green/30 space-y-1.5">
            <p className="font-mono text-ozzy-green">
              Optimal coefficients ({fit.methodUsed}): [{fit.xHat.map((c) => formatNum(c, 4)).join(", ")}]
            </p>
            <p className="font-mono">
              Optimal SSE = {fit.sse.toFixed(4)} · R² ={" "}
              {fit.r2 === null ? "Undefined (SST = 0)" : `${(fit.r2 * 100).toFixed(2)}%`}
            </p>
            <p className="font-mono text-xs text-ozzy-dim">
              Orthogonality ‖AᵀW(b − Ax̂)‖₂ = {fit.normalResidualNorm.toExponential(2)} · Unique x̂: {fit.uniqueCoefficients ? "Yes" : "No (rank-deficient)"}
            </p>
            <p className="text-ozzy-dim">{fit.explanation}</p>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs text-ozzy-dim">Adjust point heights (keyboard accessible):</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {pts.map((p, i) => (
                <label key={i} className="text-xs font-mono">
                  (x={p.x}, y={p.y.toFixed(1)}{useWeights ? `, w=${p.w}` : ""})
                  <input
                    type="range"
                    aria-label={`Point ${i + 1} response y`}
                    min={0.2}
                    max={5}
                    step={0.1}
                    value={p.y}
                    onChange={(e) => {
                      const next = pts.slice();
                      next[i] = { ...p, y: Number(e.target.value) };
                      setPts(next);
                    }}
                    className="ozzy-slider"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ColumnSpaceLab() {
  const [rankDef, setRankDef] = useState(false);
  const A = rankDef
    ? [[1, 0, 1], [0, 1, 1], [1, 1, 2]]
    : [[1, 0], [0, 1], [1, 1]];
  const b = [3, 5, 9];
  const fit = solveLeastSquares(A, b);

  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Column Space Geometry &amp; Rank Deficiency</h2>
      <p>
        In every least-squares problem, the fitted vector <strong>b̂ = Ax̂ ∈ Col(A)</strong> is <strong>always unique</strong>.
        The coefficient vector <strong>x̂</strong> is unique <em>exactly when</em> A has full column rank.
      </p>
      <div className="flex flex-wrap gap-2">
        <button className={action} aria-pressed={!rankDef} onClick={() => setRankDef(false)}>
          Full column rank (3 × 2)
        </button>
        <button className={action} aria-pressed={rankDef} onClick={() => setRankDef(true)}>
          Rank-deficient (3 × 3, col₃ = col₁ + col₂)
        </button>
      </div>
      <div className="grid gap-4 md:grid-cols-2 rounded-xl bg-black/50 p-4 border border-white/10 text-sm font-mono">
        <div className="space-y-1.5">
          <p className="text-ozzy-cyan">Target b = [{b.join(", ")}]ᵀ</p>
          <p className="text-ozzy-green">Unique fitted vector b̂ = [{fit.bHat.map((v) => formatNum(v, 4)).join(", ")}]ᵀ</p>
          <p className="text-ozzy-coral">Residual r = b − b̂ = [{fit.residual.map((v) => formatNum(v, 4)).join(", ")}]ᵀ</p>
          <p className="text-ozzy-dim">‖Aᵀr‖₂ = {fit.normalResidualNorm.toExponential(2)} (r ∈ N(Aᵀ) ✓)</p>
        </div>
        <div className="space-y-1.5">
          <p>Rank = {fit.rank} / {fit.n} columns · Method: {fit.methodUsed}</p>
          <p className="text-ozzy-green">x̂ = [{fit.xHat.map((v) => formatNum(v, 4)).join(", ")}]ᵀ</p>
          <p className="text-ozzy-dim">
            {fit.nullBasis.length
              ? `Nonunique! N(A) basis: (${fit.nullBasis[0].map((v) => formatNum(v, 3)).join(", ")})ᵀ`
              : "N(A) = {0}: coefficient vector x̂ is unique."}
          </p>
        </div>
      </div>
      <p className="text-sm text-ozzy-dim">{fit.explanation}</p>
    </section>
  );
}

function ConditioningLab({ logDelta, setLogDelta }: { logDelta: number; setLogDelta: (v: number) => void }) {
  const comp = compareNormalVsQr(logDelta);
  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Normal Equations versus Householder QR</h2>
      <p>
        Explicitly forming and solving <strong>(AᵀA)x = Aᵀb</strong> squares the condition number from{" "}
        <strong>κ(A)</strong> to <strong>κ(A)²</strong>. Slide δ downward to watch double precision fail!
      </p>
      <label className="block max-w-md text-sm">
        Läuchli parameter log₁₀(δ) = {logDelta} (δ = {comp.delta.toExponential(1)})
        <input
          type="range"
          aria-label="Conditioning parameter log10 delta"
          min={-9}
          max={-1}
          step={1}
          value={logDelta}
          onChange={(e) => setLogDelta(Number(e.target.value))}
          className="ozzy-slider"
        />
      </label>
      <div className="grid gap-4 md:grid-cols-2 text-sm font-mono">
        <div className="rounded-xl bg-black/60 p-4 border border-ozzy-green/35 space-y-1">
          <p className="text-ozzy-green font-semibold font-sans">Householder QR (stable)</p>
          <p>κ₂(A) ≈ {comp.conditionA.toExponential(2)}</p>
          <p>x̂ = [{comp.qrX.map((v) => formatNum(v, 6)).join(", ")}]</p>
          <p>Error ‖x̂ − (1, 2)‖₂ = {comp.qrError.toExponential(2)}</p>
        </div>
        <div className="rounded-xl bg-black/60 p-4 border border-ozzy-coral/35 space-y-1">
          <p className="text-ozzy-coral font-semibold font-sans">Normal Equations (AᵀA)⁻¹Aᵀb</p>
          <p>κ₂(AᵀA) ≈ {comp.conditionATA.toExponential(2)}</p>
          {comp.normalFailed || !comp.normalX ? (
            <p className="text-ozzy-coral font-bold">SINGULAR FAILURE (1 + δ² rounded to 1!)</p>
          ) : (
            <>
              <p>x̂ = [{comp.normalX.map((v) => formatNum(v, 6)).join(", ")}]</p>
              <p>Error ‖x̂ − (1, 2)‖₂ = {comp.normalError?.toExponential(2)}</p>
            </>
          )}
        </div>
      </div>
      <p className="text-sm text-ozzy-dim">{comp.explanation}</p>
    </section>
  );
}

function SensorAppLab() {
  const [mode, setMode] = useState<"clean" | "noisy" | "redundant">("noisy");
  const [noise, setNoise] = useState(1);
  const scenario = sensorNetworkModel(mode, noise);
  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Sensor Reconstruction Application</h2>
      <p>
        Compare exact clean measurements, a single noisy sum sensor, and a redundant five-sensor array reconstructing true state <strong>(x, y) = (3, 5)</strong>.
      </p>
      <div className="flex flex-wrap gap-2">
        {(["clean", "noisy", "redundant"] as const).map((m) => (
          <button key={m} className={action} aria-pressed={mode === m} onClick={() => setMode(m)}>
            {m[0].toUpperCase() + m.slice(1)} sensors
          </button>
        ))}
      </div>
      {mode !== "clean" && (
        <label className="block max-w-sm text-sm">
          Noise offset on sum sensor = {noise.toFixed(1)}
          <input
            type="range"
            aria-label="Sensor noise offset"
            min={-2}
            max={2}
            step={0.25}
            value={noise}
            onChange={(e) => setNoise(Number(e.target.value))}
            className="ozzy-slider"
          />
        </label>
      )}
      <div role="status" className="rounded-xl bg-black/50 p-4 border border-white/10 font-mono text-sm space-y-1.5">
        <p className="text-ozzy-cyan">Readings b = [{scenario.b.map((v) => formatNum(v, 3)).join(", ")}]ᵀ</p>
        <p className="text-ozzy-green">Estimated (x̂, ŷ) = ({scenario.fit.xHat.map((v) => formatNum(v, 4)).join(", ")})</p>
        <p className="text-ozzy-coral">Residuals r = [{scenario.fit.residual.map((v) => formatNum(v, 4)).join(", ")}]ᵀ · SSE = {scenario.fit.sse.toFixed(4)}</p>
        <p className="text-ozzy-dim">Normal equations check ‖Aᵀr‖₂ = {scenario.fit.normalResidualNorm.toExponential(2)}</p>
      </div>
    </section>
  );
}

function Practice() {
  const [index, setIndex] = useState(0);
  const q = leastSquaresQuestion(index);
  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Practice Least Squares</h2>
      <TryNumber key={index} {...q} />
      <div className="flex flex-wrap gap-2">
        <button className={action} disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>Previous</button>
        <button className={primary} onClick={() => setIndex((i) => i + 1)}>Next question</button>
      </div>
    </section>
  );
}

export function LeastSquaresStudio() {
  const [degree, setDegree] = useState(1);
  const [logDelta, setLogDelta] = useState(-8);
  const [stage, setStage] = useState(false);

  useEffect(() => {
    const parsed = parseLsParams(new URLSearchParams(window.location.search));
    setDegree(parsed.degree);
    setLogDelta(parsed.logDelta);
    if (new URLSearchParams(window.location.search).get("stage") === "1") setStage(true);
  }, []);

  const sharePath = `${leastSquaresPath}?deg=${degree}&delta=${logDelta}${stage ? "&stage=1" : ""}`;

  return (
    <div data-stage={stage} className="space-y-4">
      <div className="flex justify-end">
        <ShareEmbedBar
          statePath={sharePath}
          stageMode={stage}
          onToggleStageMode={() => setStage((s) => !s)}
          onReset={() => { setDegree(1); setLogDelta(-8); }}
        />
      </div>
      <Activities
        items={[
          { name: "Best fit", body: <BestFitLab degree={degree} setDegree={setDegree} /> },
          { name: "Col(A) geometry", body: <ColumnSpaceLab /> },
          { name: "Normal vs QR", body: <ConditioningLab logDelta={logDelta} setLogDelta={setLogDelta} /> },
          { name: "Sensors", body: <SensorAppLab /> },
          { name: "Practice", body: <Practice /> },
        ]}
      />
    </div>
  );
}
