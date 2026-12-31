"use client";

import { useEffect, useState } from "react";
import { Activities, TryNumber, action, panel, primary } from "@/components/math/WorkshopTools";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import {
  QR_PRESETS,
  parseQrParams,
  qrFactorize,
  qrPath,
  qrQuestion,
  stabilityExperiment,
  type QRMethod,
  type QRMode,
} from "@/lib/qr";
import { formatNum, type NumMatrix } from "@/lib/numeric";

function NumTable({
  name,
  M,
  onCellClick,
  activeCell,
}: {
  name: string;
  M: NumMatrix;
  onCellClick?: (i: number, j: number) => void;
  activeCell?: { i: number; j: number } | null;
}) {
  return (
    <div className="space-y-1 max-w-full">
      <p className="text-xs font-mono text-ozzy-dim">
        {name} ({M.length} × {M[0].length})
      </p>
      <div className="overflow-x-auto pb-1" role="region" tabIndex={0} aria-label={`${name} matrix`}>
        <table className="font-mono text-sm border-x-2 border-white/50">
          <tbody>
            {M.map((row, i) => (
              <tr key={i}>
                {row.map((val, j) => {
                  const isActive = activeCell?.i === i && activeCell?.j === j;
                  const text = formatNum(val, 4);
                  return (
                    <td key={j} className="p-0.5">
                      {onCellClick ? (
                        <button
                          type="button"
                          onClick={() => onCellClick(i, j)}
                          aria-pressed={isActive}
                          className={`min-w-14 px-2 py-1 rounded text-center whitespace-nowrap ${
                            isActive
                              ? "bg-ozzy-cyan text-black font-bold"
                              : "hover:bg-white/10"
                          }`}
                        >
                          {text}
                        </button>
                      ) : (
                        <span className="inline-block min-w-14 px-2 py-1 text-center whitespace-nowrap">
                          {text}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function GramSchmidtLab({ preset, setPreset }: { preset: string; setPreset: (p: string) => void }) {
  const [step, setStep] = useState(0);
  const A = QR_PRESETS[preset];
  const res = qrFactorize(A, "mgs", "reduced");
  const maxStep = Math.max(0, res.frames.length - 1);
  const safeStep = Math.min(step, maxStep);
  const frame = res.frames[safeStep];

  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Gram–Schmidt Construction Studio</h2>
      <p>
        Step through how Modified Gram–Schmidt extracts an orthonormal basis column by column—removing earlier projections, inspecting the orthogonal residual, normalizing, or skipping dependent vectors.
      </p>
      <div className="flex flex-wrap gap-2">
        {Object.keys(QR_PRESETS).map((name) => (
          <button
            key={name}
            className={action}
            aria-pressed={preset === name}
            onClick={() => { setPreset(name); setStep(0); }}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button className={action} disabled={safeStep === 0} onClick={() => setStep(0)}>Start</button>
        <button className={action} disabled={safeStep === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>Previous</button>
        <button className={primary} disabled={safeStep >= maxStep} onClick={() => setStep((s) => Math.min(maxStep, s + 1))}>Next step →</button>
        <button className={action} onClick={() => setStep(maxStep)}>Finish</button>
        <span className="font-mono text-sm text-ozzy-dim">
          Step {safeStep + 1} of {res.frames.length}
        </span>
      </div>
      {frame && (
        <div role="status" className="rounded-xl bg-black/60 p-4 space-y-3 border border-white/10">
          <p className="text-lg font-semibold text-ozzy-green">{frame.title}</p>
          <p className="text-sm">{frame.detail}</p>
          <div className="grid gap-3 sm:grid-cols-2 font-mono text-xs">
            <div className="rounded-lg bg-black/50 p-3 border border-white/10">
              <p className="text-ozzy-cyan mb-1">Original column a{frame.column + 1}</p>
              <p>({frame.currentVec.map((v) => formatNum(v, 4)).join(", ")})ᵀ</p>
            </div>
            <div className="rounded-lg bg-black/50 p-3 border border-white/10">
              <p className="text-ozzy-coral mb-1">Current residual / normalized vector</p>
              <p>({frame.residualVec.map((v) => formatNum(v, 4)).join(", ")})ᵀ</p>
            </div>
          </div>
          <div>
            <p className="text-xs font-mono text-ozzy-dim mb-1">
              Accepted orthonormal basis so far ({frame.orthonormalCols.length} vector{frame.orthonormalCols.length === 1 ? "" : "s"}):
            </p>
            {frame.orthonormalCols.length ? (
              <ul className="space-y-1 font-mono text-sm text-ozzy-cyan">
                {frame.orthonormalCols.map((col, idx) => (
                  <li key={idx}>q{idx + 1} = ({col.map((v) => formatNum(v, 4)).join(", ")})ᵀ</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ozzy-dim">Empty — no vector normalized yet.</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function QrExplorer({
  preset,
  setPreset,
  mode,
  setMode,
}: {
  preset: string;
  setPreset: (p: string) => void;
  mode: QRMode;
  setMode: (m: QRMode) => void;
}) {
  const [method, setMethod] = useState<QRMethod>("householder");
  const [activeCell, setActiveCell] = useState<{ i: number; j: number } | null>({ i: 0, j: 0 });
  const A = QR_PRESETS[preset];
  const res = qrFactorize(A, method, mode);

  const trace = activeCell && res.R[activeCell.i]?.[activeCell.j] !== undefined
    ? activeCell.i > activeCell.j
      ? `R(${activeCell.i + 1}, ${activeCell.j + 1}) = 0 because column a${activeCell.j + 1} lies in the span of the first ${activeCell.j + 1} orthonormal vectors (upper triangular structure).`
      : `R(${activeCell.i + 1}, ${activeCell.j + 1}) = q${activeCell.i + 1}ᵀ a${activeCell.j + 1} = ${formatNum(res.R[activeCell.i][activeCell.j], 6)}.`
    : "Click any entry of R to inspect how it is obtained from QᵀA.";

  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">QR Factorization Explorer</h2>
      <p>
        Inspect <strong>A</strong>, <strong>Q</strong>, and <strong>R</strong> side by side. Toggle reduced vs full QR, compare algorithms, and click any entry of R to trace <strong>Rᵢⱼ = qᵢᵀaⱼ</strong>.
      </p>
      <div className="flex flex-wrap gap-2">
        {Object.keys(QR_PRESETS).map((name) => (
          <button key={name} className={action} aria-pressed={preset === name} onClick={() => { setPreset(name); setActiveCell({ i: 0, j: 0 }); }}>
            {name}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {(["householder", "mgs", "cgs"] as QRMethod[]).map((m) => (
          <button key={m} className={action} aria-pressed={method === m} onClick={() => setMethod(m)}>
            {m === "householder" ? "Householder QR" : m === "mgs" ? "Modified GS" : "Classical GS"}
          </button>
        ))}
        <button className={action} aria-pressed={mode === "reduced"} onClick={() => setMode("reduced")}>Reduced QR</button>
        <button className={action} aria-pressed={mode === "full"} onClick={() => setMode("full")}>Full QR</button>
      </div>
      <div className="flex flex-wrap gap-6 rounded-xl bg-black/50 p-4 border border-white/10 items-start">
        <NumTable name="A" M={A} />
        <NumTable name="Q" M={res.Q} />
        <NumTable name="R" M={res.R} activeCell={activeCell} onCellClick={(i, j) => setActiveCell({ i, j })} />
      </div>
      <div role="status" className="rounded-xl bg-black/60 p-4 space-y-2 text-sm">
        <p className="font-mono text-ozzy-cyan">{trace}</p>
        <p>
          Numerical rank: <strong>{res.rank}</strong> · ‖QᵀQ − I‖_F ={" "}
          <span className="font-mono text-ozzy-green">{res.orthogonalityError.toExponential(2)}</span> · ‖A − QR‖_F ={" "}
          <span className="font-mono text-ozzy-green">{res.reconstructionError.toExponential(2)}</span>
        </p>
        <p className="text-ozzy-dim">{res.explanation}</p>
      </div>
    </section>
  );
}

function StabilityLab({ logEps, setLogEps }: { logEps: number; setLogEps: (v: number) => void }) {
  const [family, setFamily] = useState<"lauchli" | "hilbert">("lauchli");
  const comp = stabilityExperiment(family === "lauchli" ? logEps : 6, family);

  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Numerical Stability Experiment</h2>
      <p>
        Compare <strong>Classical Gram–Schmidt</strong>, <strong>Modified Gram–Schmidt</strong>, and <strong>Householder QR</strong> in finite precision (IEEE-754 double precision, ε_mach ≈ 2.2 × 10⁻¹⁶).
      </p>
      <div className="flex flex-wrap gap-2">
        <button className={action} aria-pressed={family === "lauchli"} onClick={() => setFamily("lauchli")}>
          Läuchli 4 × 3 (nearly dependent)
        </button>
        <button className={action} aria-pressed={family === "hilbert"} onClick={() => setFamily("hilbert")}>
          Hilbert 6 × 6 (ill-conditioned)
        </button>
      </div>
      {family === "lauchli" && (
        <label className="block max-w-md text-sm">
          Perturbation exponent log₁₀(ε) = {logEps} ({comp.parameterLabel})
          <input
            type="range"
            aria-label="Perturbation exponent log10 epsilon"
            min={-9}
            max={-1}
            step={1}
            value={logEps}
            onChange={(e) => setLogEps(Number(e.target.value))}
            className="ozzy-slider"
          />
        </label>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-white/20 text-left text-ozzy-dim">
              <th className="py-2 pr-4">Algorithm</th>
              <th className="py-2 pr-4">Orthogonality error ‖QᵀQ − I‖_F</th>
              <th className="py-2">Reconstruction error ‖A − QR‖_F</th>
            </tr>
          </thead>
          <tbody>
            {comp.results.map((r) => {
              const bad = r.orthogonalityError > 1e-6;
              return (
                <tr key={r.method} className="border-b border-white/10 font-mono">
                  <td className="py-2 pr-4 font-sans">{r.label}</td>
                  <td className={`py-2 pr-4 ${bad ? "text-ozzy-coral font-bold" : "text-ozzy-green"}`}>
                    {r.orthogonalityError.toExponential(2)}
                  </td>
                  <td className="py-2">{r.reconstructionError.toExponential(2)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-ozzy-dim">{comp.explanation}</p>
    </section>
  );
}

function Practice() {
  const [index, setIndex] = useState(0);
  const q = qrQuestion(index);
  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Practice Gram–Schmidt &amp; QR</h2>
      <TryNumber key={index} {...q} />
      <div className="flex flex-wrap gap-2">
        <button className={action} disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>Previous</button>
        <button className={primary} onClick={() => setIndex((i) => i + 1)}>Next question</button>
      </div>
    </section>
  );
}

export function QrStudio() {
  const [preset, setPreset] = useState("3×2 Tall");
  const [mode, setMode] = useState<QRMode>("reduced");
  const [logEps, setLogEps] = useState(-8);
  const [stage, setStage] = useState(false);

  useEffect(() => {
    const parsed = parseQrParams(new URLSearchParams(window.location.search));
    setPreset(parsed.preset);
    setMode(parsed.mode);
    setLogEps(parsed.logEps);
    if (new URLSearchParams(window.location.search).get("stage") === "1") setStage(true);
  }, []);

  const sharePath = `${qrPath}?preset=${encodeURIComponent(preset)}&mode=${mode}&eps=${logEps}${stage ? "&stage=1" : ""}`;

  return (
    <div data-stage={stage} className="space-y-4">
      <div className="flex justify-end">
        <ShareEmbedBar
          statePath={sharePath}
          stageMode={stage}
          onToggleStageMode={() => setStage((s) => !s)}
          onReset={() => { setPreset("3×2 Tall"); setMode("reduced"); setLogEps(-8); }}
        />
      </div>
      <Activities
        items={[
          { name: "Gram–Schmidt", body: <GramSchmidtLab preset={preset} setPreset={setPreset} /> },
          { name: "QR explorer", body: <QrExplorer preset={preset} setPreset={setPreset} mode={mode} setMode={setMode} /> },
          { name: "Stability", body: <StabilityLab logEps={logEps} setLogEps={setLogEps} /> },
          { name: "Practice", body: <Practice /> },
        ]}
      />
    </div>
  );
}
