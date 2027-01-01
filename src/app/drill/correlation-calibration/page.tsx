"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import { SearchParamsStage, type ParamsLike } from "@/components/pilot/Common";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { createRng, randomSeedTag } from "@/lib/prng";
import { useArenaProgress } from "@/lib/progressStore";
import { OZZY_COLORS } from "@/lib/theme";

interface CorrRound {
  id: number;
  pts: { x: number; y: number }[];
  trueR: number;
  slope: number;
  intercept: number;
}

function generateCorrRounds(seed: string): CorrRound[] {
  const rng = createRng(`ds3-drill-${seed}`);
  const targets = [-0.9, -0.55, 0.0, 0.55, 0.88];
  const shuffled = rng.shuffle(targets);

  return shuffled.map((targetR, idx) => {
    const pts: { x: number; y: number }[] = [];
    const n = 45;
    for (let i = 0; i < n; i++) {
      const z1 = rng.normal(0, 1);
      const z2 = rng.normal(0, 1);
      const yRaw = targetR * z1 + Math.sqrt(Math.max(0.02, 1 - targetR * targetR)) * z2;
      pts.push({ x: z1, y: yRaw });
    }
    const mx = pts.reduce((a, p) => a + p.x, 0) / n;
    const my = pts.reduce((a, p) => a + p.y, 0) / n;
    let sxx = 0;
    let syy = 0;
    let sxy = 0;
    for (const p of pts) {
      sxx += (p.x - mx) ** 2;
      syy += (p.y - my) ** 2;
      sxy += (p.x - mx) * (p.y - my);
    }
    const trueR = sxy / Math.sqrt(sxx * syy);
    const slope = sxy / sxx;
    const intercept = my - slope * mx;
    return { id: idx + 1, pts, trueR, slope, intercept };
  });
}

function CorrelationCalibrationInner({ searchParams }: { searchParams: ParamsLike }) {
  const [seed, setSeed] = useState(searchParams.get("seed") || "corr1");
  const [idx, setIdx] = useState(0);
  const [guess, setGuess] = useState(0);
  const [submitted, setSubmitted] = useState<null | { correct: boolean; err: number }>(null);
  const [score, setScore] = useState(0);
  const [stageMode, setStageMode] = useState(false);

  const { recordDrillAttempt, progress } = useArenaProgress();
  const rounds = useMemo(() => generateCorrRounds(seed), [seed]);
  const current = rounds[idx];

  const handleCheck = () => {
    if (submitted) return;
    const err = Math.abs(guess - current.trueR);
    const isCorrect = err <= 0.15;
    setSubmitted({ correct: isCorrect, err });
    if (isCorrect) setScore((s) => s + 1);
    recordDrillAttempt("correlation-calibration", isCorrect);
  };

  const nextRound = () => {
    if (idx < rounds.length - 1) {
      setIdx((i) => i + 1);
      setGuess(0);
      setSubmitted(null);
    } else {
      newVariant();
    }
  };

  const newVariant = () => {
    setSeed(randomSeedTag());
    setIdx(0);
    setGuess(0);
    setSubmitted(null);
    setScore(0);
  };

  const W = 420;
  const H = 320;
  const toSvg = (x: number, y: number) => ({
    sx: ((x + 3.2) / 6.4) * (W - 40) + 20,
    sy: H - 20 - ((y + 3.2) / 6.4) * (H - 40),
  });

  const rec = progress.drills["correlation-calibration"];

  return (
    <div data-stage={stageMode} className="space-y-5 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-ozzy-green mb-1">
            <Link href="/lab/correlation-leverage" className="text-ozzy-cyan hover:underline inline-flex items-center gap-1">
              <ArrowLeft className="w-3 h-3" /> Back to DS-3 Correlation Lab
            </Link>
            <span className="text-ozzy-dim/50">|</span>
            <span>SEED: {seed}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Calibrate Your Eye: Pearson r Sprint
          </h1>
        </div>
        <ShareEmbedBar
          statePath={`/drill/correlation-calibration?seed=${encodeURIComponent(seed)}`}
          stageMode={stageMode}
          onToggleStageMode={() => setStageMode((v) => !v)}
          onReset={newVariant}
        />
      </div>

      <div className="ozzy-panel rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <span className="text-ozzy-dim tabular-nums">
          Round {idx + 1} / {rounds.length} · Calibrated (±0.15): {score}/{rounds.length}
        </span>
        <div className="flex items-center gap-3">
          {rec && (
            <span className="text-ozzy-cyan tabular-nums">
              Streak: {rec.streak} · Lifetime: {rec.correct}/{rec.attempts}
            </span>
          )}
          <button
            type="button"
            onClick={newVariant}
            className="inline-flex items-center gap-1 rounded-md border border-ozzy-cyan/35 bg-ozzy-cyan/10 px-2.5 py-1 text-ozzy-cyan hover:bg-ozzy-cyan hover:text-black transition-colors"
          >
            <RefreshCw className="w-3 h-3" /> New Variant
          </button>
        </div>
      </div>

      <div className="ozzy-panel rounded-2xl p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        <div className="md:col-span-7 frame p-3">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Scatter plot for estimating Pearson correlation r">
            <line x1={20} y1={H / 2} x2={W - 20} y2={H / 2} stroke="var(--axis)" strokeWidth={1.5} />
            <line x1={W / 2} y1={20} x2={W / 2} y2={H - 20} stroke="var(--axis)" strokeWidth={1.5} />
            {submitted && (
              <line
                x1={toSvg(-3, current.intercept + current.slope * -3).sx}
                y1={toSvg(-3, current.intercept + current.slope * -3).sy}
                x2={toSvg(3, current.intercept + current.slope * 3).sx}
                y2={toSvg(3, current.intercept + current.slope * 3).sy}
                stroke="var(--lasso)"
                strokeWidth={2.5}
              />
            )}
            {current.pts.map((p, i) => {
              const s = toSvg(p.x, p.y);
              return <circle key={i} cx={s.sx} cy={s.sy} r={4} fill="var(--ridge)" fillOpacity={0.9} />;
            })}
          </svg>
        </div>

        <div className="md:col-span-5 space-y-4">
          <p className="text-sm text-white font-medium">
            Estimate the Pearson correlation coefficient <strong>r</strong> of this scatter plot:
          </p>
          <div className="rounded-xl bg-black/80 border border-white/10 p-4 space-y-2">
            <div className="flex justify-between font-mono text-sm">
              <span className="text-ozzy-dim">Your Estimate r:</span>
              <span className="text-ozzy-cyan text-xl font-bold tabular-nums">{guess.toFixed(2)}</span>
            </div>
            <input
              type="range"
              aria-label="Estimated correlation r"
              min={-1}
              max={1}
              step={0.02}
              disabled={submitted !== null}
              value={guess}
              onChange={(e) => setGuess(Number(e.target.value))}
              className="ozzy-slider"
            />
            <div className="flex justify-between text-[11px] font-mono text-ozzy-dim">
              <span>-1.0</span>
              <span>0.0</span>
              <span>+1.0</span>
            </div>
          </div>

          {submitted === null ? (
            <button
              type="button"
              onClick={handleCheck}
              className="w-full rounded-xl bg-ozzy-green px-4 py-2.5 text-sm font-semibold text-black hover:bg-white transition-colors"
            >
              Lock In Estimate
            </button>
          ) : (
            <div className={`rounded-xl p-4 space-y-2.5 ${submitted.correct ? "ozzy-panel-green" : "ozzy-panel-coral"}`}>
              <div className="flex items-center gap-2 font-display font-semibold text-sm">
                {submitted.correct ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-ozzy-green" />
                    <span className="text-ozzy-green">Sharp Eye!</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-ozzy-coral" />
                    <span className="text-ozzy-coral">Off by {submitted.err.toFixed(2)}</span>
                  </>
                )}
              </div>
              <div className="text-xs font-mono text-white tabular-nums">
                True r = <span className="text-ozzy-green font-bold">{current.trueR.toFixed(2)}</span> ·
                R² = {(current.trueR * current.trueR * 100).toFixed(0)}%
              </div>
              <button
                type="button"
                onClick={nextRound}
                className="w-full rounded-lg bg-ozzy-cyan px-3 py-2 text-xs font-semibold text-black hover:bg-white transition-colors"
              >
                {idx < rounds.length - 1 ? "Next Scatter Plot →" : "Fresh 5-Round Sprint →"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CorrelationCalibrationPage() {
  return (
    <SearchParamsStage
      render={(searchParams) => (
        <CorrelationCalibrationInner key={searchParams.toString()} searchParams={searchParams} />
      )}
    />
  );
}
