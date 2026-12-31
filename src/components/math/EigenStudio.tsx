"use client";

import { useEffect, useState } from "react";
import { Activities, Table, TryNumber, action, field, panel, primary, tuple } from "@/components/math/WorkshopTools";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import {
  EIGEN_COUNTEREXAMPLES,
  analyzeEigen,
  checkEigenvectorCandidate,
  eigenPath,
  eigenQuestion,
  matrixDynamics,
  parseEigenParams,
} from "@/lib/eigen";
import { formatNum } from "@/lib/numeric";

function DiscoveryLab({ presetId, setPresetId }: { presetId: string; setPresetId: (id: string) => void }) {
  const preset = EIGEN_COUNTEREXAMPLES.find((p) => p.id === presetId) ?? EIGEN_COUNTEREXAMPLES[0];
  const analysis = analyzeEigen(preset.matrix);
  const [cand, setCand] = useState<string[]>(() => preset.matrix.map((_, i) => (i === 0 ? "1" : "0")));
  const [check, setCheck] = useState<ReturnType<typeof checkEigenvectorCandidate> | null>(null);

  useEffect(() => {
    setCand(preset.matrix.map((_, i) => (i === 0 ? "1" : "0")));
    setCheck(null);
  }, [preset.id, preset.matrix]);

  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Eigenvector Discovery &amp; Classification</h2>
      <p>
        Select a matrix, inspect its characteristic polynomial and spectrum, and test whether any candidate vector <strong>v</strong> is an eigenvector (remember: <strong>0</strong> is excluded, while <strong>λ = 0</strong> is allowed!).
      </p>
      <div className="flex flex-wrap gap-2">
        {EIGEN_COUNTEREXAMPLES.map((p) => (
          <button key={p.id} className={action} aria-pressed={p.id === preset.id} onClick={() => setPresetId(p.id)}>
            {p.name}
          </button>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2 rounded-xl bg-black/50 p-4 border border-white/10">
        <div className="space-y-2 text-sm">
          <Table name="A" a={analysis.matrixExact} />
          <p className="font-mono text-ozzy-cyan">det(λI − A) = {analysis.charPoly.formatted}</p>
          <p className="text-ozzy-dim">{preset.note}</p>
          <ul className="space-y-1 font-mono text-xs">
            {analysis.eigenvalues.map((e, i) => (
              <li key={i} className="text-ozzy-green">
                λ = {e.label} · AM = {e.algebraicMultiplicity}, GM = {e.geometricMultiplicity}
                {e.basisExact?.length ? ` · basis: ${e.basisExact.map(tuple).join(", ")}` : ""}
              </li>
            ))}
          </ul>
          <p className="text-xs text-ozzy-dim">
            Trace check: {formatNum(analysis.traceCheck.computed, 4)} vs {formatNum(analysis.traceCheck.expected, 4)} {analysis.traceCheck.matches ? "✓" : "⚠"} ·
            Det check: {formatNum(analysis.detCheck.computed, 4)} vs {formatNum(analysis.detCheck.expected, 4)} {analysis.detCheck.matches ? "✓" : "⚠"}
          </p>
          {analysis.nearRepeatedWarning && (
            <p className="text-xs text-[#ffcf88]">
              Numerical notice: two eigenvalues are nearly equal; computed eigenvector directions are sensitive to small perturbations.
            </p>
          )}
        </div>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            setCheck(checkEigenvectorCandidate(preset.matrix, cand));
          }}
        >
          <p className="font-semibold">Test a candidate eigenvector v</p>
          <div className="flex flex-wrap gap-2">
            {cand.map((val, i) => (
              <label key={i} className="text-sm">
                v{i + 1}
                <input
                  aria-label={`Candidate vector entry ${i + 1}`}
                  className={`${field} block w-20`}
                  value={val}
                  onChange={(e) => {
                    const next = cand.slice();
                    next[i] = e.target.value;
                    setCand(next);
                    setCheck(null);
                  }}
                />
              </label>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button className={primary}>Check Av = λv</button>
            <button type="button" className={action} onClick={() => { setCand(cand.map(() => "0")); setCheck(null); }}>
              Try zero vector
            </button>
          </div>
          {check && (
            <p role="status" className={`text-sm ${check.ok ? "text-ozzy-green" : "text-[#ffcf88]"}`}>
              {check.message}
            </p>
          )}
        </form>
      </div>
    </section>
  );
}

function DiagonalizationLab({ presetId }: { presetId: string }) {
  const preset = EIGEN_COUNTEREXAMPLES.find((p) => p.id === presetId) ?? EIGEN_COUNTEREXAMPLES[0];
  const analysis = analyzeEigen(preset.matrix);

  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Diagonalization Studio · A = PDP⁻¹</h2>
      <p>
        Changing to an eigenbasis turns repeated multiplication <strong>Aᵏx</strong> into simple coordinate-wise scaling <strong>PDᵏP⁻¹x</strong>.
      </p>
      <div className="rounded-xl bg-black/50 p-4 border border-white/10 space-y-3 text-sm">
        <p className="font-semibold text-ozzy-cyan">
          Over ℝ: {analysis.diagonalizableReal ? "Diagonalizable ✓" : "Not diagonalizable"} ·
          Over ℂ: {analysis.diagonalizableComplex ? "Diagonalizable ✓" : "Defective (not diagonalizable)"}
        </p>
        <p className="text-ozzy-dim">{analysis.explanation}</p>
        {analysis.diagonalizableReal && analysis.P && analysis.D && analysis.PInv && (
          <div className="space-y-2 font-mono text-xs pt-2">
            <div className="grid gap-3 md:grid-cols-3">
              <div className="rounded bg-black/60 p-3 border border-white/10">
                <p className="text-ozzy-cyan mb-1">P (unit eigenvectors)</p>
                {analysis.P.map((row, i) => <p key={i}>[{row.map((v) => formatNum(v, 3)).join(", ")}]</p>)}
              </div>
              <div className="rounded bg-black/60 p-3 border border-white/10">
                <p className="text-ozzy-green mb-1">D (eigenvalues)</p>
                {analysis.D.map((row, i) => <p key={i}>[{row.map((v) => formatNum(v, 3)).join(", ")}]</p>)}
              </div>
              <div className="rounded bg-black/60 p-3 border border-white/10">
                <p className="text-ozzy-coral mb-1">P⁻¹</p>
                {analysis.PInv.map((row, i) => <p key={i}>[{row.map((v) => formatNum(v, 3)).join(", ")}]</p>)}
              </div>
            </div>
            <p className="text-ozzy-green">
              Reconstruction error ‖A − PDP⁻¹‖_F = {(analysis.reconstructionError ?? 0).toExponential(2)}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

function DynamicsLab({ presetId }: { presetId: string }) {
  const preset = EIGEN_COUNTEREXAMPLES.find((p) => p.id === presetId) ?? EIGEN_COUNTEREXAMPLES[0];
  const analysis = analyzeEigen(preset.matrix);
  const [step, setStep] = useState(0);
  const x0 = preset.matrix.length === 2 ? [1, 0] : [1, 1, 1];
  const states = matrixDynamics(analysis.matrixNum, x0, 10);
  const safeStep = Math.min(step, states.length - 1);

  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Matrix Dynamics · Repeated Action Aᵏx₀</h2>
      <p>
        Step through repeated applications of <strong>{preset.name}</strong> starting at <strong>x₀ = ({x0.join(", ")})ᵀ</strong>. Observe growth, decay, oscillation, rotation, or Markov non-convergence!
      </p>
      <div className="flex flex-wrap gap-2 items-center">
        <button className={action} disabled={safeStep === 0} onClick={() => setStep(0)}>Reset k = 0</button>
        <button className={action} disabled={safeStep === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>Previous</button>
        <button className={primary} disabled={safeStep >= states.length - 1} onClick={() => setStep((s) => Math.min(states.length - 1, s + 1))}>Next step k+1</button>
        <span className="font-mono text-sm text-ozzy-cyan">k = {safeStep}</span>
      </div>
      <div className="overflow-x-auto rounded-xl bg-black/50 p-3 border border-white/10">
        <table className="w-full font-mono text-xs text-left">
          <thead>
            <tr className="border-b border-white/20 text-ozzy-dim">
              <th className="py-1 pr-4">Step k</th>
              <th className="py-1">State x_k = Aᵏx₀</th>
            </tr>
          </thead>
          <tbody>
            {states.slice(0, safeStep + 1).map((vec, k) => (
              <tr key={k} className={`border-b border-white/10 ${k === safeStep ? "text-ozzy-green font-bold" : ""}`}>
                <td className="py-1 pr-4">{k}</td>
                <td className="py-1">({vec.map((v) => formatNum(v, 4)).join(", ")})ᵀ</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function CounterexampleLab() {
  const claims = [
    {
      statement: "If a matrix has a repeated eigenvalue, it cannot be diagonalizable.",
      truth: false,
      witness: "Counterexample: 2I has λ = 2 with algebraic multiplicity 2 AND geometric multiplicity 2. It is already diagonal!",
    },
    {
      statement: "The zero vector 0 is an eigenvector of every square matrix.",
      truth: false,
      witness: "False by definition: eigenvectors must be nonzero, because A·0 = λ·0 holds for every scalar λ simultaneously.",
    },
    {
      statement: "Zero can be an eigenvalue of a nonzero matrix.",
      truth: true,
      witness: "True! Every singular matrix has λ = 0 as an eigenvalue, with eigenspace equal to its null space N(A).",
    },
    {
      statement: "A unique stationary distribution of a Markov chain guarantees convergence from every starting distribution.",
      truth: false,
      witness: "Counterexample: [[0, 1], [1, 0]] has unique stationary (1/2, 1/2), yet eigenvalue λ = −1 makes (1, 0) alternate forever.",
    },
  ];
  const [idx, setIdx] = useState(0);
  const [guess, setGuess] = useState<boolean | null>(null);
  const c = claims[idx];

  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Counterexample Laboratory</h2>
      <div className="flex flex-wrap gap-2">
        {claims.map((_, i) => (
          <button key={i} className={action} aria-pressed={idx === i} onClick={() => { setIdx(i); setGuess(null); }}>
            Claim {i + 1}
          </button>
        ))}
      </div>
      <p className="text-lg font-medium">{c.statement}</p>
      <div className="flex gap-2">
        <button className={action} aria-pressed={guess === true} onClick={() => setGuess(true)}>True</button>
        <button className={action} aria-pressed={guess === false} onClick={() => setGuess(false)}>False</button>
      </div>
      {guess !== null && (
        <p role="status" className={guess === c.truth ? "text-ozzy-green" : "text-[#ffcf88]"}>
          {guess === c.truth ? "Correct! " : "Not quite. "}
          {c.witness}
        </p>
      )}
    </section>
  );
}

function Practice() {
  const [index, setIndex] = useState(0);
  const q = eigenQuestion(index);
  return (
    <section className={panel}>
      <h2 className="text-2xl font-semibold">Practice Eigenvalues &amp; Multiplicities</h2>
      <TryNumber key={index} {...q} />
      <div className="flex flex-wrap gap-2">
        <button className={action} disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>Previous</button>
        <button className={primary} onClick={() => setIndex((i) => i + 1)}>Next question</button>
      </div>
    </section>
  );
}

export function EigenStudio() {
  const [presetId, setPresetId] = useState("distinct");
  const [stage, setStage] = useState(false);

  useEffect(() => {
    const parsed = parseEigenParams(new URLSearchParams(window.location.search));
    setPresetId(parsed.preset);
    if (new URLSearchParams(window.location.search).get("stage") === "1") setStage(true);
  }, []);

  const sharePath = `${eigenPath}?preset=${encodeURIComponent(presetId)}${stage ? "&stage=1" : ""}`;

  return (
    <div data-stage={stage} className="space-y-4">
      <div className="flex justify-end">
        <ShareEmbedBar
          statePath={sharePath}
          stageMode={stage}
          onToggleStageMode={() => setStage((s) => !s)}
          onReset={() => setPresetId("distinct")}
        />
      </div>
      <Activities
        items={[
          { name: "Discovery", body: <DiscoveryLab presetId={presetId} setPresetId={setPresetId} /> },
          { name: "Diagonalization", body: <DiagonalizationLab presetId={presetId} /> },
          { name: "Dynamics", body: <DynamicsLab presetId={presetId} /> },
          { name: "Counterexamples", body: <CounterexampleLab /> },
          { name: "Practice", body: <Practice /> },
        ]}
      />
    </div>
  );
}
