"use client";

import { useEffect, useState } from "react";
import { Activities, TryNumber, action, panel, primary } from "@/components/math/WorkshopTools";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import {
  SVD_PRESETS,
  SYNTHETIC_IMAGES,
  computeSVD,
  lowRankApproximation,
  moorePenroseAnalysis,
  parseSvdParams,
  svdPath,
  svdQuestion,
} from "@/lib/svd";
import { formatNum, matVec, transposeNum } from "@/lib/numeric";
import { OZZY_COLORS } from "@/lib/theme";

function TransformLab() {
  const [stageStep, setStageStep] = useState(3); // 0=identity, 1=V^T, 2=Sigma V^T, 3=U Sigma V^T
  const [a, setA] = useState(1.5);
  const [b, setB] = useState(1.0);
  const [c, setC] = useState(0.0);
  const [d, setD] = useState(1.0);

  const A = [[a, b], [c, d]];
  const svd = computeSVD(A);
  const Vt = transposeNum(svd.V);
  const Sigma = [[svd.S[0], 0], [0, svd.S[1]]];

  const applyStep = (pt: [number, number]): [number, number] => {
    if (stageStep === 0) return pt;
    const p1 = matVec(Vt, pt) as [number, number];
    if (stageStep === 1) return p1;
    const p2 = matVec(Sigma, p1) as [number, number];
    if (stageStep === 2) return p2;
    return matVec(svd.U, p2) as [number, number];
  };

  const circlePts = Array.from({ length: 49 }, (_, i) => {
    const ang = (i / 48) * 2 * Math.PI;
    return applyStep([Math.cos(ang), Math.sin(ang)]);
  });

  const SIZE = 320;
  const R = Math.max(2.5, svd.spectralNorm * 1.25);
  const sx = (x: number) => ((x + R) / (2 * R)) * SIZE;
  const sy = (y: number) => ((R - y) / (2 * R)) * SIZE;
  const poly = circlePts.map((p) => `${sx(p[0]).toFixed(1)},${sy(p[1]).toFixed(1)}`).join(" ");

  const v1 = [svd.V[0][0], svd.V[1][0]] as [number, number];
  const v2 = [svd.V[0][1], svd.V[1][1]] as [number, number];
  const w1 = applyStep(v1);
  const w2 = applyStep(v2);

  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">SVD Transformation &amp; Unit Circle to Ellipse</h2>
      <p>
        Every matrix factors as <strong>A = UΣVᵀ</strong>: first rotate/reflect (<strong>Vᵀ</strong>), then stretch/collapse along perpendicular axes (<strong>Σ</strong>), then rotate/reflect again (<strong>U</strong>).
      </p>
      <div className="flex flex-wrap gap-2">
        {["0 · Original circle", "1 · Apply Vᵀ", "2 · Apply ΣVᵀ", "3 · Apply UΣVᵀ = A"].map((lbl, i) => (
          <button key={lbl} className={action} aria-pressed={stageStep === i} onClick={() => setStageStep(i)}>
            {lbl}
          </button>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2 items-center">
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          role="img"
          aria-label={`Transformed unit circle at stage ${stageStep}. Singular values ${formatNum(svd.S[0], 3)} and ${formatNum(svd.S[1], 3)}.`}
          className="w-full max-w-sm mx-auto rounded-xl bg-black border border-ozzy-cyan/25"
        >
          <line x1={0} y1={SIZE / 2} x2={SIZE} y2={SIZE / 2} stroke="#44566c" />
          <line x1={SIZE / 2} y1={0} x2={SIZE / 2} y2={SIZE} stroke="#44566c" />
          <polygon points={poly} fill="rgba(0,217,255,0.14)" stroke={OZZY_COLORS.cyan} strokeWidth={2.5} />
          <line x1={sx(0)} y1={sy(0)} x2={sx(w1[0])} y2={sy(w1[1])} stroke={OZZY_COLORS.green} strokeWidth={3} />
          <line x1={sx(0)} y1={sy(0)} x2={sx(w2[0])} y2={sy(w2[1])} stroke={OZZY_COLORS.coral} strokeWidth={2.8} />
        </svg>

        <div className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-3">
            {([["a", a, setA], ["b", b, setB], ["c", c, setC], ["d", d, setD]] as const).map(([lbl, val, fn]) => (
              <label key={lbl} className="font-mono text-xs">
                {lbl} = {val.toFixed(1)}
                <input type="range" aria-label={`Matrix entry ${lbl}`} min={-2.5} max={2.5} step={0.1} value={val} onChange={(e) => fn(Number(e.target.value))} className="ozzy-slider" />
              </label>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button className={action} onClick={() => { setA(1.5); setB(1); setC(0); setD(1); }}>Shear</button>
            <button className={action} onClick={() => { setA(2); setB(1); setC(1); setD(0.5); }}>Rank 1 collapse</button>
            <button className={action} onClick={() => { setA(0); setB(0); setC(0); setD(0); }}>Zero matrix</button>
          </div>
          <div role="status" className="rounded-xl bg-black/60 p-4 border border-white/10 font-mono text-xs space-y-1.5">
            <p className="text-ozzy-green">σ₁ = {formatNum(svd.S[0], 4)}, σ₂ = {formatNum(svd.S[1], 4)}</p>
            <p>Rank = {svd.rank} · ‖A‖_F = {formatNum(svd.frobeniusNorm, 4)} · κ₂(A) = {Number.isFinite(svd.condition2) ? formatNum(svd.condition2, 3) : "∞"}</p>
            <p className="text-ozzy-dim">‖A − UΣVᵀ‖_F = {svd.reconstructionError.toExponential(2)} · ‖UᵀU − I‖_F = {svd.uOrthogonalityError.toExponential(2)}</p>
            <p className="text-ozzy-dim font-sans">{svd.explanation}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function ImageCompressionLab({ k, setK }: { k: number; setK: (v: number) => void }) {
  const [imgName, setImgName] = useState("Geometric frame");
  const mat = SYNTHETIC_IMAGES[imgName];
  const clampedK = Math.max(0, Math.min(16, k));
  const lr = lowRankApproximation(mat, clampedK);

  const renderGrid = (M: number[][], label: string) => (
    <svg
      viewBox="0 0 160 160"
      role="img"
      aria-label={label}
      className="w-full max-w-[200px] mx-auto rounded-lg border border-white/20 bg-black"
    >
      {M.map((row, i) =>
        row.map((val, j) => {
          const g = Math.max(0, Math.min(255, Math.round(val * 255)));
          return <rect key={`${i}-${j}`} x={j * 10} y={i * 10} width={10.2} height={10.2} fill={`rgb(${g},${g},${g})`} />;
        })
      )}
    </svg>
  );

  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Low-Rank Approximation &amp; Image Compression</h2>
      <p>
        Slide retained rank <strong>k</strong> to compare the original 16 × 16 synthetic matrix against its best rank-k approximation <strong>Aₖ = Σ σᵢuᵢvᵢᵀ</strong> (Eckart–Young–Mirsky theorem).
      </p>
      <div className="flex flex-wrap gap-2">
        {Object.keys(SYNTHETIC_IMAGES).map((name) => (
          <button key={name} className={action} aria-pressed={imgName === name} onClick={() => setImgName(name)}>
            {name}
          </button>
        ))}
      </div>
      <label className="block max-w-md text-sm">
        Retained rank k = {clampedK} / 16
        <input type="range" aria-label="Retained SVD rank k" min={0} max={16} step={1} value={clampedK} onChange={(e) => setK(Number(e.target.value))} className="ozzy-slider ozzy-slider-green" />
      </label>
      <div className="grid gap-4 sm:grid-cols-2 items-center text-center">
        <div className="space-y-1">
          {renderGrid(mat, `Original 16x16 ${imgName} synthetic image`)}
          <p className="text-xs text-ozzy-dim">Original ({lr.rawEntries} entries)</p>
        </div>
        <div className="space-y-1">
          {renderGrid(lr.approx, `Rank-${clampedK} reconstruction of ${imgName}`)}
          <p className="text-xs text-ozzy-green">Rank {clampedK} ({lr.storedEntries} stored entries)</p>
        </div>
      </div>
      <div role="status" className="rounded-xl bg-black/60 p-4 border border-white/10 text-xs font-mono space-y-1.5">
        <p className="text-ozzy-cyan">
          Retained energy: {lr.retainedEnergy === null ? "N/A (zero matrix)" : `${(lr.retainedEnergy * 100).toFixed(2)}%`} ·
          Unique best approx: {lr.uniqueBestApprox ? "Yes" : "No (tied singular value σ_k = σ_{k+1})"}
        </p>
        <p>
          Frobenius error ‖A − Aₖ‖_F = {lr.actualFrobError.toExponential(2)} (theory: {lr.theoryFrobError.toExponential(2)})
        </p>
        <p>
          Spectral error ‖A − Aₖ‖₂ = {lr.actualSpectralError.toExponential(2)} (theory σ_k+1: {lr.theorySpectralError.toExponential(2)})
        </p>
        <p className={lr.savingsRatio > 0 ? "text-ozzy-green font-sans text-sm" : "text-[#ffcf88] font-sans text-sm"}>
          {lr.explanation}
        </p>
      </div>
    </section>
  );
}

function PseudoinverseLab({ presetName, setPresetName }: { presetName: string; setPresetName: (n: string) => void }) {
  const { A, b } = SVD_PRESETS[presetName];
  const rep = moorePenroseAnalysis(A, b);
  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Moore–Penrose Pseudoinverse &amp; Minimum-Norm Solutions</h2>
      <p>
        <strong>A⁺ = V_c Σ_c⁻¹ U_cᵀ</strong> generalizes the matrix inverse to rectangular, rank-deficient, and zero matrices—always yielding the unique minimum-norm least-squares solution.
      </p>
      <div className="flex flex-wrap gap-2">
        {Object.keys(SVD_PRESETS).map((name) => (
          <button key={name} className={action} aria-pressed={presetName === name} onClick={() => setPresetName(name)}>
            {name}
          </button>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2 rounded-xl bg-black/50 p-4 border border-white/10 font-mono text-xs">
        <div className="space-y-1">
          <p className="text-ozzy-cyan font-bold mb-1">A⁺ ({rep.pinv.length}×{rep.pinv[0].length})</p>
          {rep.pinv.map((row, i) => <p key={i}>[{row.map((v) => formatNum(v, 3)).join(", ")}]</p>)}
        </div>
        <div className="space-y-1.5">
          <p className="text-ozzy-green font-bold">Four Moore–Penrose axioms ({rep.allHold ? "ALL PASS ✓" : "CHECK"})</p>
          <p>‖AA⁺A − A‖_F = {rep.cond1.toExponential(1)}</p>
          <p>‖A⁺AA⁺ − A⁺‖_F = {rep.cond2.toExponential(1)}</p>
          <p>‖(AA⁺)ᵀ − AA⁺‖_F = {rep.cond3.toExponential(1)}</p>
          <p>‖(A⁺A)ᵀ − A⁺A‖_F = {rep.cond4.toExponential(1)}</p>
        </div>
      </div>
      {rep.minNormSolution && (
        <div className="rounded-xl bg-black/60 p-4 border border-white/10 text-sm space-y-1">
          <p className="font-mono text-ozzy-green">
            Minimum-norm x⁺ = A⁺b = ({rep.minNormSolution.map((v) => formatNum(v, 4)).join(", ")})ᵀ · ‖x⁺‖₂ = {formatNum(rep.minNormLength ?? 0, 4)}
          </p>
          {rep.altSolution && (
            <p className="font-mono text-xs text-ozzy-coral">
              Adding unit nullspace vector z ∈ N(A): ‖x⁺ + z‖₂ = {formatNum(rep.altSolutionLength ?? 0, 4)} &gt; ‖x⁺‖₂
            </p>
          )}
          <p className="text-ozzy-dim">{rep.explanation}</p>
        </div>
      )}
    </section>
  );
}

function Practice() {
  const [index, setIndex] = useState(0);
  const q = svdQuestion(index);
  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Practice SVD &amp; Low-Rank Error</h2>
      <TryNumber key={index} {...q} />
      <div className="flex flex-wrap gap-2">
        <button className={action} disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>Previous</button>
        <button className={primary} onClick={() => setIndex((i) => i + 1)}>Next question</button>
      </div>
    </section>
  );
}

export function SvdStudio() {
  const [k, setK] = useState(2);
  const [presetName, setPresetName] = useState("2×2 Shear");
  const [stage, setStage] = useState(false);

  useEffect(() => {
    const parsed = parseSvdParams(new URLSearchParams(window.location.search));
    setK(parsed.k);
    setPresetName(parsed.preset);
    if (new URLSearchParams(window.location.search).get("stage") === "1") setStage(true);
  }, []);

  const sharePath = `${svdPath}?k=${k}&preset=${encodeURIComponent(presetName)}${stage ? "&stage=1" : ""}`;

  return (
    <div data-stage={stage} className="space-y-4">
      <div className="flex justify-end">
        <ShareEmbedBar
          statePath={sharePath}
          stageMode={stage}
          onToggleStageMode={() => setStage((s) => !s)}
          onReset={() => { setK(2); setPresetName("2×2 Shear"); }}
        />
      </div>
      <Activities
        items={[
          { name: "Transform & ellipse", body: <TransformLab /> },
          { name: "Compression", body: <ImageCompressionLab k={k} setK={setK} /> },
          { name: "Pseudoinverse", body: <PseudoinverseLab presetName={presetName} setPresetName={setPresetName} /> },
          { name: "Practice", body: <Practice /> },
        ]}
      />
    </div>
  );
}
