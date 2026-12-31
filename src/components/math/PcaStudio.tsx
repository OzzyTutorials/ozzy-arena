"use client";

import { useEffect, useState } from "react";
import { Activities, TryNumber, action, panel, primary } from "@/components/math/WorkshopTools";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import {
  PCA_DATASETS,
  analyzePCA,
  candidateDirectionVariance,
  parsePcaParams,
  pcaPath,
  pcaQuestion,
  type PcaDivisor,
} from "@/lib/pca";
import { formatNum } from "@/lib/numeric";
import { OZZY_COLORS } from "@/lib/theme";

function DiscoverPC1Lab() {
  const [angle, setAngle] = useState(20);
  const [withOutlier, setWithOutlier] = useState(false);
  const raw = withOutlier ? PCA_DATASETS.outlier.data : PCA_DATASETS.correlated2d.data;
  const pca = analyzePCA(raw, { center: true, standardize: false, divisor: "n-1", retainedK: 1 });
  const candVar = candidateDirectionVariance(raw, angle, "n-1");
  const optVar = pca.eigenvaluesSVD[0];
  const mx = pca.means[0];
  const my = pca.means[1];
  const pc1 = [pca.loadings[0][0], pca.loadings[1][0]];

  const SIZE = 320;
  const R = 3.8;
  const sx = (x: number) => ((x + R) / (2 * R)) * SIZE;
  const sy = (y: number) => ((R - y) / (2 * R)) * SIZE;
  const rad = (angle * Math.PI) / 180;
  const u = [Math.cos(rad), Math.sin(rad)];

  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Discover the First Principal Component</h2>
      <p>
        Rotate the candidate axis to maximize the spread (variance) of the projected points. Toggle an outlier to observe how squared deviations pull PC1 away from the main trend!
      </p>
      <div className="flex flex-wrap gap-2">
        <button className={action} aria-pressed={!withOutlier} onClick={() => setWithOutlier(false)}>
          Clean correlated cloud
        </button>
        <button className={action} aria-pressed={withOutlier} onClick={() => setWithOutlier(true)}>
          Add outlier (−2.5, 3.2)
        </button>
      </div>
      <div className="grid gap-6 lg:grid-cols-2 items-center">
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          role="img"
          aria-label={`Centered 2D scatter plot with candidate projection axis at ${angle} degrees. Projected variance ${candVar.toFixed(3)} vs optimal ${optVar.toFixed(3)}.`}
          className="w-full max-w-sm mx-auto rounded-xl bg-black border border-ozzy-cyan/25"
        >
          <line x1={0} y1={SIZE / 2} x2={SIZE} y2={SIZE / 2} stroke="#44566c" />
          <line x1={SIZE / 2} y1={0} x2={SIZE / 2} y2={SIZE} stroke="#44566c" />
          <line x1={sx(-pc1[0] * 3.8)} y1={sy(-pc1[1] * 3.8)} x2={sx(pc1[0] * 3.8)} y2={sy(pc1[1] * 3.8)} stroke={OZZY_COLORS.green} strokeOpacity={0.35} strokeDasharray="6 5" strokeWidth={2} />
          <line x1={sx(-u[0] * 3.8)} y1={sy(-u[1] * 3.8)} x2={sx(u[0] * 3.8)} y2={sy(u[1] * 3.8)} stroke={OZZY_COLORS.cyan} strokeWidth={2.2} />
          {raw.map((pt, i) => {
            const cx = pt[0] - mx;
            const cy = pt[1] - my;
            const proj = cx * u[0] + cy * u[1];
            return (
              <g key={i}>
                <line x1={sx(cx)} y1={sy(cy)} x2={sx(proj * u[0])} y2={sy(proj * u[1])} stroke={OZZY_COLORS.coral} strokeOpacity={0.6} strokeWidth={1.3} />
                <circle cx={sx(proj * u[0])} cy={sy(proj * u[1])} r={3} fill={OZZY_COLORS.cyan} />
                <circle cx={sx(cx)} cy={sy(cy)} r={4.5} fill={withOutlier && i === raw.length - 1 ? OZZY_COLORS.coral : "#ffffff"} />
              </g>
            );
          })}
        </svg>

        <div className="space-y-4 text-sm">
          <label className="block">
            Candidate direction angle φ = {angle}°
            <input type="range" aria-label="Candidate PC1 angle" min={0} max={180} step={1} value={angle} onChange={(e) => setAngle(Number(e.target.value))} className="ozzy-slider" />
          </label>
          <div role="status" className="rounded-xl bg-black/60 p-4 border border-white/10 font-mono text-xs space-y-1.5">
            <p className="text-ozzy-cyan">Variance along candidate φ: {candVar.toFixed(4)}</p>
            <p className="text-ozzy-green">Optimal PC1 variance (λ₁): {optVar.toFixed(4)}</p>
            <p>
              Captured: {pca.totalVariance > 0 ? `${((candVar / optVar) * 100).toFixed(1)}% of optimum` : "Undefined"}
            </p>
            <p className="text-ozzy-dim">
              PC1 direction: ({pc1.map((v) => formatNum(v, 3)).join(", ")})ᵀ (sign flip −PC1 is equivalent).
            </p>
          </div>
          <p className="text-xs text-ozzy-dim">
            Note: PCA is an <strong>unsupervised</strong> variance-maximizing method. High variance does not imply causal importance or best separation of class labels!
          </p>
        </div>
      </div>
    </section>
  );
}

function ScalingLab({ datasetId, setDatasetId }: { datasetId: string; setDatasetId: (id: string) => void }) {
  const [center, setCenter] = useState(true);
  const [standardize, setStandardize] = useState(false);
  const [divisor, setDivisor] = useState<PcaDivisor>("n-1");
  const ds = PCA_DATASETS[datasetId];
  const pca = analyzePCA(ds.data, { center, standardize, divisor, retainedK: Math.min(2, ds.features.length) });

  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Centering, Scaling &amp; Covariance vs SVD</h2>
      <div className="flex flex-wrap gap-2">
        {Object.entries(PCA_DATASETS).map(([id, item]) => (
          <button key={id} className={action} aria-pressed={datasetId === id} onClick={() => setDatasetId(id)}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <button className={action} aria-pressed={!center && !standardize} onClick={() => { setCenter(false); setStandardize(false); }}>Raw (uncentered)</button>
        <button className={action} aria-pressed={center && !standardize} onClick={() => { setCenter(true); setStandardize(false); }}>Centered</button>
        <button className={action} aria-pressed={standardize} onClick={() => { setCenter(true); setStandardize(true); }}>Standardized</button>
        <button className={action} aria-pressed={divisor === "n-1"} onClick={() => setDivisor("n-1")}>Divisor n − 1</button>
        <button className={action} aria-pressed={divisor === "n"} onClick={() => setDivisor("n")}>Divisor n</button>
      </div>
      <p className="text-sm text-ozzy-dim">{ds.note}</p>
      <div role="status" className="rounded-xl bg-black/60 p-4 border border-white/10 font-mono text-xs space-y-2">
        <p className="text-ozzy-green">
          SVD eigenvalues (σᵢ²/{pca.divisorValue}): [{pca.eigenvaluesSVD.map((v) => formatNum(v, 4)).join(", ")}]
        </p>
        <p className="text-ozzy-cyan">
          Covariance eigenvalues: [{pca.eigenvaluesCov.map((v) => formatNum(v, 4)).join(", ")}] · Max |diff| = {pca.svdCovMaxDiff.toExponential(1)}
        </p>
        <p>
          Explained variance ratios:{" "}
          {pca.evr ? pca.evr.map((r) => `${(r * 100).toFixed(1)}%`).join(", ") : "Undefined (total variance = 0)"}
        </p>
        <p className="text-ozzy-dim">
          Centered feature means check: [{pca.centeredMeansCheck.map((v) => v.toExponential(1)).join(", ")}]
        </p>
        {pca.warnings.map((w, i) => (
          <p key={i} className="text-[#ffcf88] font-sans text-sm">⚠ {w}</p>
        ))}
      </div>
    </section>
  );
}

function ReductionLab({ k, setK }: { k: number; setK: (v: number) => void }) {
  const ds = PCA_DATASETS.telemetry4d;
  const clampedK = Math.max(0, Math.min(4, k));
  const pca = analyzePCA(ds.data, { center: true, standardize: true, divisor: "n-1", retainedK: clampedK });

  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Dimensionality Reduction &amp; Scree Plot (4D Telemetry)</h2>
      <p>
        Choose how many standardized principal components <strong>k</strong> to retain. Notice that reconstruction MSE is strictly <strong>nonincreasing</strong> as <strong>k</strong> grows.
      </p>
      <label className="block max-w-md text-sm">
        Retained components k = {clampedK} / 4
        <input type="range" aria-label="Retained PCA components k" min={0} max={4} step={1} value={clampedK} onChange={(e) => setK(Number(e.target.value))} className="ozzy-slider ozzy-slider-green" />
      </label>
      <div className="grid gap-4 md:grid-cols-2">
        <svg viewBox="0 0 320 180" role="img" aria-label={`Scree plot for 4D telemetry retaining ${clampedK} components.`} className="w-full rounded-xl bg-black/70 border border-white/15">
          {(pca.evr ?? [0, 0, 0, 0]).map((ratio, i) => {
            const h = ratio * 120;
            const kept = i < clampedK;
            return (
              <g key={i}>
                <rect x={40 + i * 65} y={145 - h} width={44} height={h} rx={4} fill={kept ? OZZY_COLORS.green : "rgba(255,255,255,0.2)"} />
                <text x={62 + i * 65} y={165} textAnchor="middle" fill="#adbed9" fontSize="11">PC{i + 1}</text>
                <text x={62 + i * 65} y={138 - h} textAnchor="middle" fill="#ffffff" fontSize="10">{(ratio * 100).toFixed(1)}%</text>
              </g>
            );
          })}
        </svg>
        <div role="status" className="rounded-xl bg-black/60 p-4 border border-white/10 font-mono text-xs space-y-2">
          <p className="text-ozzy-green">
            Cumulative EVR (k = {clampedK}):{" "}
            {clampedK === 0 ? "0.0%" : pca.cumulativeEvr ? `${(pca.cumulativeEvr[clampedK - 1] * 100).toFixed(2)}%` : "Undefined"}
          </p>
          <p>Reconstruction MSE by k (standardized space):</p>
          <ul className="space-y-1">
            {pca.reconstructionErrors.map((err, idx) => (
              <li key={idx} className={idx === clampedK ? "text-ozzy-cyan font-bold" : "text-ozzy-dim"}>
                k = {idx}: {err.toFixed(5)}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Practice() {
  const [index, setIndex] = useState(0);
  const q = pcaQuestion(index);
  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Practice PCA &amp; Variance Ratios</h2>
      <TryNumber key={index} {...q} />
      <div className="flex flex-wrap gap-2">
        <button className={action} disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>Previous</button>
        <button className={primary} onClick={() => setIndex((i) => i + 1)}>Next question</button>
      </div>
    </section>
  );
}

export function PcaStudio() {
  const [datasetId, setDatasetId] = useState("mixedUnits");
  const [k, setK] = useState(2);
  const [stage, setStage] = useState(false);

  useEffect(() => {
    const parsed = parsePcaParams(new URLSearchParams(window.location.search));
    setDatasetId(parsed.dataset);
    setK(parsed.k);
    if (new URLSearchParams(window.location.search).get("stage") === "1") setStage(true);
  }, []);

  const sharePath = `${pcaPath}?dataset=${encodeURIComponent(datasetId)}&k=${k}${stage ? "&stage=1" : ""}`;

  return (
    <div data-stage={stage} className="space-y-4">
      <div className="flex justify-end">
        <ShareEmbedBar
          statePath={sharePath}
          stageMode={stage}
          onToggleStageMode={() => setStage((s) => !s)}
          onReset={() => { setDatasetId("mixedUnits"); setK(2); }}
        />
      </div>
      <Activities
        items={[
          { name: "Discover PC1", body: <DiscoverPC1Lab /> },
          { name: "Scaling & SVD", body: <ScalingLab datasetId={datasetId} setDatasetId={setDatasetId} /> },
          { name: "Reduction", body: <ReductionLab k={k} setK={setK} /> },
          { name: "Practice", body: <Practice /> },
        ]}
      />
    </div>
  );
}
