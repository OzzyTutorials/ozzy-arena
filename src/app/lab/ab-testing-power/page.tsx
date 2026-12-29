"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { Activity, ArrowRight, Eye, Sparkles } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { createRng } from "@/lib/prng";
import { OZZY_COLORS } from "@/lib/theme";

// Standard normal CDF (Abramowitz & Stegun approximation, accurate to ~1e-7)
function normCdf(z: number): number {
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t) *
      Math.exp(-x * x);
  return 0.5 * (1 + sign * y);
}

function normPdf(x: number, mu: number, sd: number): number {
  const z = (x - mu) / sd;
  return Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI));
}

const Z_CRIT: Record<number, number> = {
  0.01: 2.5758,
  0.05: 1.96,
  0.1: 1.6449,
};

function AbTestingPowerLabInner() {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<"power" | "peeking">(
    searchParams.get("tab") === "peeking" ? "peeking" : "power"
  );
  const [stageMode, setStageMode] = useState(false);

  // Tab 1: Power Analysis
  const [effectD, setEffectD] = useState(0.35);
  const [nPerGroup, setNPerGroup] = useState(100);
  const [alpha, setAlpha] = useState<0.01 | 0.05 | 0.1>(0.05);

  // Tab 2: A/B Peeking Simulator
  const [peeks, setPeeks] = useState(20);
  const [peekSim, setPeekSim] = useState<{
    runs: number;
    falsePositives: number;
    samplePaths: { pVals: number[]; triggered: boolean }[];
  }>(() => runPeekingSim(20, 1));

  function runPeekingSim(numPeeks: number, salt: number) {
    const rng = createRng(`peek-${numPeeks}-${salt}`);
    const runs = 1500;
    const perPeekN = 25;
    let falsePositives = 0;
    const samplePaths: { pVals: number[]; triggered: boolean }[] = [];

    for (let r = 0; r < runs; r++) {
      let sumDiff = 0;
      let totalN = 0;
      let triggered = false;
      const pVals: number[] = [];

      for (let p = 0; p < numPeeks; p++) {
        // Under H0: true diff = 0, sd of diff per pair = sqrt(2)
        for (let k = 0; k < perPeekN; k++) {
          sumDiff += rng.normal(0, Math.SQRT2);
        }
        totalN += perPeekN;
        const z = Math.abs(sumDiff / Math.sqrt(2 * totalN));
        const pVal = 2 * (1 - normCdf(z));
        if (r < 18) pVals.push(pVal);
        if (pVal < 0.05) triggered = true;
      }
      if (triggered) falsePositives++;
      if (r < 18) samplePaths.push({ pVals, triggered });
    }
    return { runs, falsePositives, samplePaths };
  }

  // Two-sample z-test power calculation (sd=1 each group -> SE = sqrt(2/n))
  const se = Math.sqrt(2 / nPerGroup);
  const zCrit = Z_CRIT[alpha];
  const critThreshold = zCrit * se;
  const power = 1 - normCdf((critThreshold - effectD) / se) + normCdf((-critThreshold - effectD) / se);
  const beta = Math.max(0, 1 - power);
  const reqN80 = Math.ceil((2 * (zCrit + 0.8416) ** 2) / (effectD * effectD));

  // Build SVG curves for H0 and H1
  const powerCurves = useMemo(() => {
    const xMin = -0.7;
    const xMax = Math.max(1.2, effectD + 4 * se);
    const W = 620;
    const H = 260;
    const mapX = (x: number) => 30 + ((x - xMin) / (xMax - xMin)) * (W - 60);
    const maxPdf = normPdf(0, 0, se) * 1.12;
    const mapY = (y: number) => H - 30 - (y / maxPdf) * (H - 55);

    const h0Pts: string[] = [];
    const h1Pts: string[] = [];
    const powerFillPts: string[] = [`${mapX(critThreshold).toFixed(1)},${H - 30}`];
    const alphaFillPts: string[] = [`${mapX(critThreshold).toFixed(1)},${H - 30}`];

    for (let i = 0; i <= 140; i++) {
      const x = xMin + (i / 140) * (xMax - xMin);
      const sx = mapX(x);
      const y0 = normPdf(x, 0, se);
      const y1 = normPdf(x, effectD, se);
      h0Pts.push(`${sx.toFixed(1)},${mapY(y0).toFixed(1)}`);
      h1Pts.push(`${sx.toFixed(1)},${mapY(y1).toFixed(1)}`);
      if (x >= critThreshold) {
        powerFillPts.push(`${sx.toFixed(1)},${mapY(y1).toFixed(1)}`);
        alphaFillPts.push(`${sx.toFixed(1)},${mapY(y0).toFixed(1)}`);
      }
    }
    powerFillPts.push(`${mapX(xMax).toFixed(1)},${H - 30}`);
    alphaFillPts.push(`${mapX(xMax).toFixed(1)},${H - 30}`);

    return {
      h0Path: `M ${h0Pts.join(" L ")}`,
      h1Path: `M ${h1Pts.join(" L ")}`,
      powerFill: `M ${powerFillPts.join(" L ")} Z`,
      alphaFill: `M ${alphaFillPts.join(" L ")} Z`,
      critX: mapX(critThreshold),
      zeroX: mapX(0),
      effX: mapX(effectD),
    };
  }, [effectD, se, critThreshold]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-ozzy-green mb-1">
            <span>DS-4 · INTERACTIVE VISUAL LAB</span>
            <span className="text-ozzy-dim/50">|</span>
            <Link href="/drill/hypothesis-decision-arena" className="text-ozzy-cyan hover:underline inline-flex items-center gap-1">
              Switch to Hypothesis &amp; A/B Drill <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Hypothesis Testing, Statistical Power &amp; A/B Peeking
          </h1>
        </div>
        <ShareEmbedBar
          statePath={`/lab/ab-testing-power?tab=${tab}`}
          stageMode={stageMode}
          onToggleStageMode={() => setStageMode((v) => !v)}
          onReset={() => {
            setEffectD(0.35);
            setNPerGroup(100);
            setAlpha(0.05);
          }}
        />
      </div>

      <div className="inline-flex rounded-xl bg-white/5 border border-white/10 p-1">
        <button
          type="button"
          onClick={() => setTab("power")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            tab === "power" ? "bg-ozzy-green text-black" : "text-ozzy-dim hover:text-white"
          }`}
        >
          <Activity className="w-3.5 h-3.5" /> Power &amp; Sample Size Curves
        </button>
        <button
          type="button"
          onClick={() => setTab("peeking")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            tab === "peeking" ? "bg-ozzy-coral text-black" : "text-ozzy-dim hover:text-white"
          }`}
        >
          <Eye className="w-3.5 h-3.5" /> A/B Peeking False-Positive Simulator
        </button>
      </div>

      {tab === "power" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 ozzy-panel rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <div className="flex flex-wrap gap-3">
                <span className="text-ozzy-cyan">― Null H₀ (Effect = 0)</span>
                <span className="text-ozzy-green">― Alt H₁ (Effect d = {effectD.toFixed(2)})</span>
                <span className="text-ozzy-coral">■ α = {alpha}</span>
              </div>
              <span className="text-ozzy-green font-bold tabular-nums">
                Power (1 − β) = {(power * 100).toFixed(1)}%
              </span>
            </div>

            <div className="rounded-xl bg-black border border-ozzy-cyan/20 p-3">
              <svg viewBox="0 0 620 260" className="w-full h-auto">
                <path d={powerCurves.powerFill} fill="rgba(0,255,136,0.22)" />
                <path d={powerCurves.alphaFill} fill="rgba(255,92,138,0.45)" />
                <path d={powerCurves.h0Path} fill="none" stroke={OZZY_COLORS.cyan} strokeWidth={2.6} />
                <path d={powerCurves.h1Path} fill="none" stroke={OZZY_COLORS.green} strokeWidth={2.6} />
                <line
                  x1={powerCurves.critX}
                  y1={20}
                  x2={powerCurves.critX}
                  y2={230}
                  stroke={OZZY_COLORS.coral}
                  strokeDasharray="5 4"
                  strokeWidth={2}
                />
                <line x1={30} y1={230} x2={590} y2={230} stroke={OZZY_COLORS.muted} strokeWidth={1.5} />
                <text x={powerCurves.zeroX - 10} y={248} fill={OZZY_COLORS.cyan} fontSize="11" fontFamily="var(--font-jetbrains-mono)">H₀</text>
                <text x={powerCurves.effX - 10} y={248} fill={OZZY_COLORS.green} fontSize="11" fontFamily="var(--font-jetbrains-mono)">H₁</text>
                <text x={powerCurves.critX + 6} y={36} fill={OZZY_COLORS.coral} fontSize="11" fontWeight="700" fontFamily="var(--font-jetbrains-mono)">
                  Reject H₀ →
                </text>
              </svg>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="ozzy-panel rounded-2xl p-4 space-y-3.5">
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-ozzy-green">Effect Size (Cohen&apos;s d / MDE)</span>
                  <span className="text-white font-bold tabular-nums">{effectD.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={0.9}
                  step={0.05}
                  value={effectD}
                  onChange={(e) => setEffectD(Number(e.target.value))}
                  className="ozzy-slider ozzy-slider-green"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-ozzy-cyan">Sample Size n (per group)</span>
                  <span className="text-white font-bold tabular-nums">{nPerGroup}</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={500}
                  step={5}
                  value={nPerGroup}
                  onChange={(e) => setNPerGroup(Number(e.target.value))}
                  className="ozzy-slider"
                />
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-mono text-ozzy-coral">Significance Level α</span>
                <div className="flex gap-2">
                  {([0.01, 0.05, 0.1] as const).map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => setAlpha(a)}
                      className={`flex-1 rounded-lg py-1.5 text-xs font-mono border ${
                        alpha === a
                          ? "bg-ozzy-coral/20 border-ozzy-coral text-ozzy-coral font-bold"
                          : "bg-white/5 border-white/15 text-ozzy-dim"
                      }`}
                    >
                      α = {a}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className={`rounded-2xl p-4 space-y-2.5 text-xs font-mono ${power >= 0.8 ? "ozzy-panel-green" : "ozzy-panel-coral"}`}>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-black/70 border border-white/10 p-2.5">
                  <div className="text-ozzy-dim/75">Power (1 − β)</div>
                  <div className={`text-lg font-bold tabular-nums ${power >= 0.8 ? "text-ozzy-green" : "text-ozzy-coral"}`}>
                    {(power * 100).toFixed(1)}%
                  </div>
                </div>
                <div className="rounded-xl bg-black/70 border border-white/10 p-2.5">
                  <div className="text-ozzy-dim/75">Type II Error β</div>
                  <div className="text-white text-lg font-bold tabular-nums">{(beta * 100).toFixed(1)}%</div>
                </div>
              </div>
              <div className="rounded-xl bg-black/70 border border-white/10 p-2.5 flex justify-between items-center">
                <span className="text-ozzy-dim">Required n/group for 80% Power:</span>
                <span className="text-ozzy-cyan text-base font-bold tabular-nums">{reqN80}</span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* A/B Peeking Simulator */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 ozzy-panel-coral rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <span className="text-white">
                18 Sample p-Value Trajectories Under True Null H₀ (Zero Real Lift!)
              </span>
              <span className="text-ozzy-coral font-bold tabular-nums">
                Actual False Positive Rate: {((peekSim.falsePositives / peekSim.runs) * 100).toFixed(1)}% (vs 5% nominal!)
              </span>
            </div>

            <div className="rounded-xl bg-black border border-ozzy-coral/30 p-3">
              <svg viewBox="0 0 620 260" className="w-full h-auto">
                {/* p = 0.05 threshold line */}
                <line
                  x1={35}
                  y1={230 - 0.05 * 200}
                  x2={600}
                  y2={230 - 0.05 * 200}
                  stroke={OZZY_COLORS.coral}
                  strokeDasharray="6 4"
                  strokeWidth={2}
                />
                <text x={515} y={230 - 0.05 * 200 - 6} fill={OZZY_COLORS.coral} fontSize="11" fontWeight="700" fontFamily="var(--font-jetbrains-mono)">
                  p = 0.05
                </text>

                {peekSim.samplePaths.map((path, pi) => {
                  const pts = path.pVals.map((pv, i) => {
                    const x = 35 + (i / Math.max(1, path.pVals.length - 1)) * (600 - 35);
                    const y = 230 - pv * 200;
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  });
                  return (
                    <polyline
                      key={pi}
                      points={pts.join(" ")}
                      fill="none"
                      stroke={path.triggered ? OZZY_COLORS.coral : "rgba(0,217,255,0.28)"}
                      strokeWidth={path.triggered ? 2 : 1.1}
                    />
                  );
                })}
                <line x1={35} y1={230} x2={600} y2={230} stroke={OZZY_COLORS.muted} strokeWidth={1.5} />
                <text x={35} y={250} fill={OZZY_COLORS.muted} fontSize="11" fontFamily="var(--font-jetbrains-mono)">Peek #1</text>
                <text x={545} y={250} fill={OZZY_COLORS.muted} fontSize="11" fontFamily="var(--font-jetbrains-mono)">Peek #{peeks}</text>
              </svg>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="ozzy-panel rounded-2xl p-4 space-y-3">
              <div className="flex justify-between text-xs font-mono">
                <span className="text-ozzy-coral">Number of Peeks (Early Checks)</span>
                <span className="text-white text-lg font-bold tabular-nums">{peeks}</span>
              </div>
              <input
                type="range"
                min={1}
                max={40}
                step={1}
                value={peeks}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setPeeks(v);
                  setPeekSim(runPeekingSim(v, v));
                }}
                className="ozzy-slider ozzy-slider-coral"
              />
              <button
                type="button"
                onClick={() => setPeekSim(runPeekingSim(peeks, Math.floor(Math.random() * 99999)))}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-ozzy-coral px-3.5 py-2.5 text-xs font-semibold text-black hover:bg-white transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" /> Re-Run 1,500 A/A Experiments
              </button>
              <MathTex tex={`\\alpha_{\\text{nominal}} = 5.0\\% \\;\\longrightarrow\\; \\alpha_{\\text{peeking}} \\approx ${((peekSim.falsePositives / peekSim.runs) * 100).toFixed(1)}\\%`} display />
              <p className="text-xs text-ozzy-dim/85 leading-relaxed">
                Every coral line above is a <strong>false alarm</strong> where two identical A/A variants crossed{" "}
                <MathTex tex="p < 0.05" /> simply because the analyst kept peeking and stopped early!
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AbTestingPowerLabPage() {
  return (
    <Suspense fallback={<div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">Loading Power &amp; A/B Lab...</div>}>
      <AbTestingPowerLabInner />
    </Suspense>
  );
}
