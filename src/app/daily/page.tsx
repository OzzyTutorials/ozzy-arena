"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Calendar,
  Check,
  ExternalLink,
  Flame,
  Share2,
  Sparkles,
  Trophy,
} from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { YOUTUBE_CHANNEL_URL } from "@/lib/catalog";
import { SITE_DISPLAY } from "@/lib/site";
import { createRng, getUtcDateKey } from "@/lib/prng";
import { useArenaProgress } from "@/lib/progressStore";
import { dailyScore } from "@/lib/grading";
import { readDecimal } from "@/lib/classroom";
import { OZZY_COLORS } from "@/lib/theme";
import { pilots } from "@/lib/pilots";

const BUILD_UTC_DATE = getUtcDateKey(0);

interface DailyPuzzle {
  dateKey: string;
  dayNumber: number;
  r1: {
    topic: string;
    labPath: string;
    prompt: string;
    tex: string;
    answer: number;
    placeholder: string;
    matrix?: { a: number; b: number; c: number; d: number; det: number };
  };
  r2: {
    topic: string;
    labPath: string;
    scenario: string;
    exactPct: number;
  };
  r3: {
    topic: string;
    labPath: string;
    prompt: string;
    tex: string;
    answer: number;
    unit?: string;
    placeholder: string;
  };
}

function buildDailyPuzzle(dateKey: string): DailyPuzzle {
  const rng = createRng(`ozzy-daily-v2-${dateKey}`);
  const epoch = Date.UTC(2026, 0, 1);
  const curr = Date.parse(`${dateKey}T00:00:00Z`);
  const dayNumber = Math.max(1, Math.floor((curr - epoch) / 86400000) + 1);

  // Round 1 rotates across LA-1 (Determinants), LA-3 (Eigenvalues), LA-4 (Orthogonality)
  const r1Mode = dayNumber % 3;
  let r1: DailyPuzzle["r1"];
  if (r1Mode === 0) {
    const a = rng.pick([-3, -2, -1, 1, 2, 3]);
    const b = rng.pick([-2, -1, 0, 1, 2]);
    const c = rng.pick([-2, -1, 0, 1, 2]);
    const d = rng.pick([-3, -2, -1, 1, 2, 3]);
    const det = a * d - b * c;
    r1 = {
      topic: "LA-1 · Determinant Geometry",
      labPath: "/lab/matrix-transformations",
      prompt: "Compute the exact signed determinant det(A) of the 2D transformation shown:",
      tex: `A = \\begin{bmatrix} ${a} & ${b} \\\\ ${c} & ${d} \\end{bmatrix}`,
      answer: det,
      placeholder: "det(A)...",
      matrix: { a, b, c, d, det },
    };
  } else if (r1Mode === 1) {
    const l1 = rng.pick([3, 4, 5, 6]);
    const l2 = rng.pick([-2, -1, 1, 2]);
    r1 = {
      topic: "LA-3 · Eigenvalue Recovery",
      labPath: "/lab/eigen-explorer",
      prompt: "A 2×2 matrix has the trace and determinant below. Find its LARGER eigenvalue λ₁:",
      tex: `\\operatorname{tr}(A) = ${l1 + l2},\\quad \\det(A) = ${l1 * l2}`,
      answer: l1,
      placeholder: "λ₁...",
    };
  } else {
    const u2 = rng.pick([1, 2, -1, -2]);
    const mult = rng.pick([1, 2, 3]);
    const u1 = u2 * mult;
    const v1 = rng.pick([2, 4, -2, -4]);
    const k = -(u1 * v1) / u2;
    r1 = {
      topic: "LA-4 · Orthogonality",
      labPath: "/lab/orthogonality-projections",
      prompt: "Find the exact value of k so that vectors u and v are orthogonal (u ⊥ v):",
      tex: `\\mathbf{u} = \\begin{bmatrix} ${u1} \\\\ ${u2} \\end{bmatrix},\\quad \\mathbf{v} = \\begin{bmatrix} ${v1} \\\\ k \\end{bmatrix}`,
      answer: k,
      placeholder: "k...",
    };
  }

  // Round 2: DS-2 Probabilistic Calibration (Bayes)
  const p = rng.pick([0.01, 0.02, 0.05, 0.1]);
  const sens = rng.pick([0.9, 0.95, 0.99]);
  const fpr = rng.pick([0.01, 0.03, 0.05, 0.08]);
  const exactPct = ((p * sens) / (p * sens + (1 - p) * fpr)) * 100;
  const scenario = rng.pick([
    `A rare bug affects ${(p * 100).toFixed(0)}% of builds. Automated alerts catch ${(
      sens * 100
    ).toFixed(0)}% of bugs with a ${(fpr * 100).toFixed(
      0
    )}% false-alarm rate. Estimate P(Real Bug | Alert).`,
    `A condition has ${(p * 100).toFixed(0)}% prevalence. A test has ${(sens * 100).toFixed(
      0
    )}% sensitivity and ${(fpr * 100).toFixed(
      0
    )}% false-positive rate. Estimate P(Condition | +).`,
  ]);

  // Round 3 rotates across DS-1 (CLT SE), DS-4 (A/B Sample Size), BR-2 (SVD/PCA EVR)
  const r3Mode = dayNumber % 3;
  let r3: DailyPuzzle["r3"];
  if (r3Mode === 0) {
    const sigma = rng.pick([12, 16, 20, 24, 30, 36]);
    const rootN = rng.pick([2, 3, 4, 5, 6]);
    const n = rootN * rootN;
    r3 = {
      topic: "DS-1 · CLT Standard Error",
      labPath: "/lab/distribution-traps",
      prompt: `A skewed population has σ = ${sigma}. You draw an i.i.d. sample of size n = ${n}. Compute SE(X̄):`,
      tex: `\\text{SE}(\\bar{X}) = \\frac{${sigma}}{\\sqrt{${n}}}`,
      answer: sigma / rootN,
      placeholder: "SE...",
    };
  } else if (r3Mode === 1) {
    const [s1, s2] = rng.pick([
      [3, 1],
      [4, 2],
      [4, 3],
      [6, 2],
    ]);
    const pct = ((s1 * s1) / (s1 * s1 + s2 * s2)) * 100;
    r3 = {
      topic: "BR-2 · PCA Explained Variance",
      labPath: "/lab/svd-pca-studio",
      prompt: `A centered dataset has singular values σ₁ = ${s1} and σ₂ = ${s2}. What % of total variance is explained by PC1?`,
      tex: `\\sigma_1 = ${s1},\\quad \\sigma_2 = ${s2},\\quad \\text{EVR}_1 = \\frac{\\sigma_1^2}{\\sigma_1^2 + \\sigma_2^2}`,
      answer: pct,
      unit: "%",
      placeholder: "e.g. 80",
    };
  } else {
    const baseN = rng.pick([200, 400, 500, 1000]);
    const factor = rng.pick([2, 3]);
    r3 = {
      topic: "DS-4 · A/B Sample Size Scaling",
      labPath: "/lab/ab-testing-power",
      prompt: `An A/B test needs n = ${baseN} users/group for MDE Δ. How many users/group are needed for an MDE ${factor}× smaller?`,
      tex: `n \\propto \\frac{1}{\\text{MDE}^2}`,
      answer: baseN * factor * factor,
      placeholder: "n...",
    };
  }

  return {
    dateKey,
    dayNumber,
    r1,
    r2: {
      topic: "DS-2 · Bayes Calibration",
      labPath: "/lab/bayes-base-rate",
      scenario,
      exactPct,
    },
    r3,
  };
}

function DailyChallengeInner() {
  const [dayOffset, setDayOffset] = useState(0);
  const [todayKey, setTodayKey] = useState(BUILD_UTC_DATE);
  useEffect(() => {
    const now = getUtcDateKey(0);
    if (now !== BUILD_UTC_DATE) setTodayKey(now);
  }, []);
  const dateKey = useMemo(
    () => (dayOffset === 0 ? todayKey : getUtcDateKey(dayOffset)),
    [dayOffset, todayKey]
  );
  const puzzle = useMemo(() => buildDailyPuzzle(dateKey), [dateKey]);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [r1Input, setR1Input] = useState("");
  const [r2Slider, setR2Slider] = useState(50);
  const [r3Input, setR3Input] = useState("");
  const [scores, setScores] = useState<[number, number, number]>([0, 0, 0]);
  const [copied, setCopied] = useState(false);

  const { recordDailyResult, summary } = useArenaProgress();

  const resetForDay = (offset: number) => {
    setDayOffset(offset);
    setStep(1);
    setR1Input("");
    setR2Slider(50);
    setR3Input("");
    setScores([0, 0, 0]);
    setCopied(false);
  };

  const submitR1 = (e: React.FormEvent) => {
    e.preventDefault();
    const val = readDecimal(r1Input);
    if (val === null) return;
    const pts = dailyScore("exact", val, puzzle.r1.answer);
    setScores([pts, 0, 0]);
    setStep(2);
  };

  const submitR2 = () => {
    const pts = dailyScore("estimate", r2Slider, puzzle.r2.exactPct);
    setScores((prev) => [prev[0], pts, 0]);
    setStep(3);
  };

  const submitR3 = (e: React.FormEvent) => {
    e.preventDefault();
    const val = readDecimal(r3Input);
    if (val === null) return;
    const pts = dailyScore(puzzle.r3.topic.startsWith("DS-1") ? "se" : "exact", val, puzzle.r3.answer);
    const finalScores: [number, number, number] = [scores[0], scores[1], pts];
    setScores(finalScores);
    recordDailyResult(dateKey, finalScores);
    setStep(4);
  };

  const totalScore = scores[0] + scores[1] + scores[2];
  const shareText = `Ozzy Tutorials Daily Intuition #${puzzle.dayNumber} (${puzzle.dateKey})\n🟦 ${puzzle.r1.topic}: ${scores[0]}/100\n🟩 ${puzzle.r2.topic}: ${scores[1]}/100\n🟪 ${puzzle.r3.topic}: ${scores[2]}/100\nScore: ${totalScore}/300 🔥 | ${SITE_DISPLAY}/daily`;

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy your Daily Challenge score:", shareText);
    }
  };

  const renderMiniGrid = (cinema = false) => {
    if (!puzzle.r1.matrix) return null;
    const { a, b, c, d, det } = puzzle.r1.matrix;
    const SIZE = 220;
    const R = 4.5;
    const toSvg = (x: number, y: number) => ({
      sx: ((x + R) / (2 * R)) * SIZE,
      sy: ((R - y) / (2 * R)) * SIZE,
    });
    const o = toSvg(0, 0);
    const iTip = toSvg(a, c);
    const jTip = toSvg(b, d);
    const ijTip = toSvg(a + b, c + d);
    const svg = (
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role="img"
        aria-label={`Transformed unit square with columns (${a}, ${c}) and (${b}, ${d})`}
        className={cinema ? "daily-svg" : "w-full max-w-[220px] aspect-square mx-auto rounded-xl bg-black border border-ozzy-cyan/25"}
      >
        {[-4, -2, 0, 2, 4].map((k) => {
          const v1 = toSvg(k, -R);
          const v2 = toSvg(k, R);
          const h1 = toSvg(-R, k);
          const h2 = toSvg(R, k);
          return (
            <g key={k}>
              <line x1={v1.sx} y1={v1.sy} x2={v2.sx} y2={v2.sy} stroke={k === 0 ? (cinema ? "var(--axis)" : OZZY_COLORS.muted) : (cinema ? "var(--grid)" : "rgba(0,217,255,0.08)")} strokeWidth={k === 0 ? 1.5 : 1} />
              <line x1={h1.sx} y1={h1.sy} x2={h2.sx} y2={h2.sy} stroke={k === 0 ? (cinema ? "var(--axis)" : OZZY_COLORS.muted) : (cinema ? "var(--grid)" : "rgba(0,217,255,0.08)")} strokeWidth={k === 0 ? 1.5 : 1} />
            </g>
          );
        })}
        <polygon
          points={`${o.sx},${o.sy} ${iTip.sx},${iTip.sy} ${ijTip.sx},${ijTip.sy} ${jTip.sx},${jTip.sy}`}
          fill={det <= 0 ? "rgba(255,100,142,0.22)" : "rgba(25,211,243,0.22)"}
          stroke={det <= 0 ? (cinema ? "var(--ols)" : OZZY_COLORS.coral) : (cinema ? "var(--ridge)" : OZZY_COLORS.cyan)}
          strokeWidth={1.8}
        />
        <line x1={o.sx} y1={o.sy} x2={iTip.sx} y2={iTip.sy} stroke={cinema ? "var(--ridge)" : OZZY_COLORS.cyan} strokeWidth={2.8} />
        <line x1={o.sx} y1={o.sy} x2={jTip.sx} y2={jTip.sy} stroke={cinema ? "var(--lasso)" : OZZY_COLORS.green} strokeWidth={2.8} />
      </svg>
    );
    return cinema ? <figure className="frame daily-grid">{svg}</figure> : svg;
  };

  if (pilots) {
    return (
      <article className="lesson daily">
        <header className="daily-head">
          <div className="eyebrow">Daily challenge #{puzzle.dayNumber} · {puzzle.dateKey}</div>
          <div className="daily-bar">
            <h1>Three-round quantitative warm-up</h1>
            <div className="set">
              <button type="button" onClick={() => resetForDay(dayOffset - 1)}>← Previous day</button>
              {dayOffset < 0 && <button type="button" onClick={() => resetForDay(0)}>Today</button>}
            </div>
          </div>
        </header>

        <ol className="daily-steps" aria-label="Challenge rounds">
          {[
            { n: 1, label: `1. ${puzzle.r1.topic.split("·")[1]?.trim()}` },
            { n: 2, label: "2. Bayes & Odds" },
            { n: 3, label: `3. ${puzzle.r3.topic.split("·")[1]?.trim()}` },
          ].map((s) => (
            <li
              key={s.n}
              aria-current={step === s.n ? "step" : undefined}
              data-done={step > s.n ? "true" : undefined}
            >
              {s.label} {step > s.n ? `(${scores[s.n - 1]})` : ""}
            </li>
          ))}
        </ol>

        {step === 1 && (
          <section className="daily-round">
            <p className="fine">Round 1 of 3 · {puzzle.r1.topic}</p>
            <div className={puzzle.r1.matrix ? "daily-r1" : undefined}>
              <div className="daily-col">
                <p className="daily-prompt">{puzzle.r1.prompt}</p>
                <MathTex className="eq" tex={puzzle.r1.tex} display />
                <form onSubmit={submitR1} className="daily-form">
                  <input
                    type="number"
                    aria-label="Exact round one answer"
                    step="any"
                    required
                    value={r1Input}
                    aria-invalid={!!r1Input && readDecimal(r1Input) === null}
                    onChange={(e) => setR1Input(e.target.value)}
                    placeholder={puzzle.r1.placeholder}
                  />
                  <button type="submit" className="primary">Lock in Round 1 →</button>
                </form>
                {r1Input && readDecimal(r1Input) === null && <p role="alert">Check the number or use fewer digits.</p>}
              </div>
              {puzzle.r1.matrix && renderMiniGrid(true)}
            </div>
          </section>
        )}

        {step === 2 && (
          <section className="daily-round">
            <p className="fine">Round 2 of 3 · {puzzle.r2.topic}</p>
            <p className="daily-prompt">{puzzle.r2.scenario}</p>
            <label className="range">
              <span>Your estimate <b>{r2Slider}%</b></span>
              <input
                type="range"
                aria-label="Posterior estimate in whole percent"
                min={0}
                max={100}
                step={1}
                value={r2Slider}
                onChange={(e) => setR2Slider(Number(e.target.value))}
              />
            </label>
            <div className="set">
              <button type="button" className="primary" onClick={submitR2}>Lock in estimate →</button>
            </div>
          </section>
        )}

        {step === 3 && (
          <section className="daily-round">
            <p className="fine">Round 3 of 3 · {puzzle.r3.topic}</p>
            <p className="daily-prompt">{puzzle.r3.prompt}</p>
            <MathTex className="eq" tex={puzzle.r3.tex} display />
            <p className="note">
              {puzzle.r3.topic.startsWith("DS-1")
                ? "Round to two decimal places or enter more precision."
                : "Enter the exact number."}
            </p>
            <form onSubmit={submitR3} className="daily-form">
              <input
                type="number"
                aria-label="Round three answer"
                step="any"
                required
                value={r3Input}
                aria-invalid={!!r3Input && readDecimal(r3Input) === null}
                onChange={(e) => setR3Input(e.target.value)}
                placeholder={puzzle.r3.placeholder}
              />
              {puzzle.r3.unit && <span>{puzzle.r3.unit}</span>}
              <button type="submit" className="primary">Finish daily challenge →</button>
            </form>
            {r3Input && readDecimal(r3Input) === null && <p role="alert">Check the number or use fewer digits.</p>}
          </section>
        )}

        {step === 4 && (
          <section className="daily-round">
            <h2>Daily challenge #{puzzle.dayNumber} complete · {totalScore} / 300</h2>
            <p className="fine">Current daily streak on this device: {summary.dailyStreak}d</p>
            <div className="daily-cards">
              <div>
                <p className="fine">{puzzle.r1.topic}</p>
                <h3>{scores[0]}/100</h3>
                <p>Exact = {puzzle.r1.answer}</p>
                <Link href={puzzle.r1.labPath}>Explore in lab →</Link>
              </div>
              <div>
                <p className="fine">{puzzle.r2.topic}</p>
                <h3>{scores[1]}/100</h3>
                <p>Exact = {puzzle.r2.exactPct.toFixed(1)}% (You: {r2Slider}%)</p>
                <Link href={puzzle.r2.labPath}>Explore in lab →</Link>
              </div>
              <div>
                <p className="fine">{puzzle.r3.topic}</p>
                <h3>{scores[2]}/100</h3>
                <p>Exact = {puzzle.r3.answer}{puzzle.r3.unit ?? ""}</p>
                <Link href={puzzle.r3.labPath}>Explore in lab →</Link>
              </div>
            </div>
            <pre className="daily-share">{shareText}</pre>
            <div className="set">
              <button type="button" className="primary" onClick={handleCopyShare}>
                {copied ? "Share card copied!" : "Copy spoiler-free share card"}
              </button>
              <Link href="/videos">Video companions</Link>
              <a href={YOUTUBE_CHANNEL_URL} target="_blank" rel="noopener noreferrer">@OzzyTutorials on YouTube</a>
              <Link href="/">Back to Home</Link>
            </div>
          </section>
        )}
      </article>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-mono text-ozzy-coral mb-1">
            <Flame className="w-3.5 h-3.5" />
            <span>DAILY INTUITION CHALLENGE #{puzzle.dayNumber}</span>
            <span className="text-ozzy-dim/50">·</span>
            <span>{puzzle.dateKey}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            3-Round Quantitative Warm-Up
          </h1>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono">
          <Calendar className="w-3.5 h-3.5 text-ozzy-cyan" />
          <button
            type="button"
            onClick={() => resetForDay(dayOffset - 1)}
            className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-ozzy-dim hover:text-white"
          >
            ← Prev Day
          </button>
          {dayOffset < 0 && (
            <button
              type="button"
              onClick={() => resetForDay(0)}
              className="rounded-lg border border-ozzy-cyan/40 bg-ozzy-cyan/10 px-2.5 py-1 text-ozzy-cyan"
            >
              Today
            </button>
          )}
        </div>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-3 gap-2 text-xs font-mono">
        {[
          { n: 1, label: `1. ${puzzle.r1.topic.split("·")[1]?.trim()}` },
          { n: 2, label: "2. Bayes & Odds" },
          { n: 3, label: `3. ${puzzle.r3.topic.split("·")[1]?.trim()}` },
        ].map((s) => (
          <div
            key={s.n}
            className={`rounded-xl px-3 py-2 text-center border ${
              step === s.n
                ? "border-ozzy-cyan bg-ozzy-cyan/15 text-ozzy-cyan font-semibold"
                : step > s.n
                ? "border-ozzy-green/40 bg-ozzy-green/10 text-ozzy-green"
                : "border-white/10 bg-black/60 text-ozzy-dim/60"
            }`}
          >
            {s.label} {step > s.n ? `(${scores[s.n - 1]})` : ""}
          </div>
        ))}
      </div>

      {/* Round 1 */}
      {step === 1 && (
        <div className="ozzy-panel rounded-2xl p-6 space-y-5">
          <div className={`grid grid-cols-1 ${puzzle.r1.matrix ? "sm:grid-cols-12" : ""} gap-5 items-center`}>
            <div className={puzzle.r1.matrix ? "sm:col-span-7 space-y-4" : "space-y-4"}>
              <div className="text-xs font-mono text-ozzy-cyan uppercase">
                Round 1 of 3 · {puzzle.r1.topic}
              </div>
              <p className="text-white text-base font-medium">{puzzle.r1.prompt}</p>
              <div className="rounded-xl bg-black/80 border border-white/10 p-3">
                <MathTex tex={puzzle.r1.tex} display />
              </div>
              <form onSubmit={submitR1} className="flex flex-wrap items-center gap-3">
                <input
                type="number" aria-label="Exact round one answer"
                  step="any"
                  required
                  value={r1Input}
                  aria-invalid={!!r1Input && readDecimal(r1Input) === null}
                  onChange={(e) => setR1Input(e.target.value)}
                  placeholder={puzzle.r1.placeholder}
                  className="w-36 rounded-lg bg-black border border-ozzy-cyan/40 px-3 py-2 font-mono text-sm text-white tabular-nums"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-ozzy-cyan px-4 py-2 text-xs sm:text-sm font-semibold text-black hover:bg-white transition-colors"
                >
                  Lock In Round 1 →
                </button>
                {r1Input && readDecimal(r1Input) === null && <p role="alert">Check the number or use fewer digits.</p>}
              </form>
            </div>
            {puzzle.r1.matrix && <div className="sm:col-span-5">{renderMiniGrid()}</div>}
          </div>
        </div>
      )}

      {/* Round 2 */}
      {step === 2 && (
        <div className="ozzy-panel rounded-2xl p-6 space-y-5">
          <div className="text-xs font-mono text-ozzy-green uppercase">
            Round 2 of 3 · {puzzle.r2.topic}
          </div>
          <p className="text-white text-base font-medium leading-relaxed">
            {puzzle.r2.scenario}
          </p>
          <div className="rounded-xl bg-black/80 border border-white/10 p-4 space-y-3">
            <div className="flex justify-between font-mono text-sm">
              <span className="text-ozzy-dim">Your Estimate:</span>
              <span className="text-ozzy-green text-xl font-bold tabular-nums">{r2Slider}%</span>
            </div>
            <input
              type="range" aria-label="Posterior estimate in whole percent"
              min={0}
              max={100}
              step={1}
              value={r2Slider}
              onChange={(e) => setR2Slider(Number(e.target.value))}
              className="ozzy-slider ozzy-slider-green"
            />
          </div>
          <button
            type="button"
            onClick={submitR2}
            className="rounded-lg bg-ozzy-green px-5 py-2.5 text-sm font-semibold text-black hover:bg-white transition-colors"
          >
            Lock In Estimate →
          </button>
        </div>
      )}

      {/* Round 3 */}
      {step === 3 && (
        <div className="ozzy-panel rounded-2xl p-6 space-y-5">
          <div className="text-xs font-mono text-ozzy-coral uppercase">
            Round 3 of 3 · {puzzle.r3.topic}
          </div>
          <p className="text-white text-base font-medium leading-relaxed">
            {puzzle.r3.prompt}
          </p>
          <div className="rounded-xl bg-black/80 border border-white/10 p-3">
            <MathTex tex={puzzle.r3.tex} display />
          </div>
          <p className="text-ozzy-dim">{puzzle.r3.topic.startsWith("DS-1") ? "Round to two decimal places or enter more precision." : "Enter the exact number."}</p>
          <form onSubmit={submitR3} className="flex flex-wrap items-center gap-3">
            <input
                type="number" aria-label="Round three answer"
              step="any"
              required
              value={r3Input}
              aria-invalid={!!r3Input && readDecimal(r3Input) === null}
              onChange={(e) => setR3Input(e.target.value)}
              placeholder={puzzle.r3.placeholder}
              className="w-36 rounded-lg bg-black border border-ozzy-cyan/40 px-3 py-2 font-mono text-sm text-white tabular-nums"
            />
            {puzzle.r3.unit && <span className="font-mono text-sm text-ozzy-dim">{puzzle.r3.unit}</span>}
            <button
              type="submit"
              className="rounded-lg bg-ozzy-cyan px-5 py-2 text-sm font-semibold text-black hover:bg-white transition-colors"
            >
              Finish Daily Challenge →
            </button>
            {r3Input && readDecimal(r3Input) === null && <p role="alert">Check the number or use fewer digits.</p>}
          </form>
        </div>
      )}

      {/* Final Scorecard & Deep-Dive Lab Links */}
      {step === 4 && (
        <div className="ozzy-panel-green rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Trophy className="w-6 h-6 text-ozzy-green" />
              <div>
                <h2 className="font-display text-xl font-bold text-white">
                  Daily Challenge #{puzzle.dayNumber} Complete!
                </h2>
                <p className="text-xs text-ozzy-dim font-mono">
                  Current Daily Streak: {summary.dailyStreak}d
                </p>
              </div>
            </div>
            <div className="font-mono text-3xl font-bold text-ozzy-green tabular-nums">
              {totalScore} / 300
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
            <div className="rounded-xl bg-black/75 border border-ozzy-cyan/30 p-3 space-y-1.5">
              <div className="text-ozzy-cyan">🟦 {puzzle.r1.topic}</div>
              <div className="text-white text-lg font-bold tabular-nums">{scores[0]}/100</div>
              <div className="text-ozzy-dim">Exact = {puzzle.r1.answer}</div>
              <Link href={puzzle.r1.labPath} className="inline-flex items-center gap-1 text-ozzy-cyan hover:underline pt-1">
                Explore in Lab <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="rounded-xl bg-black/75 border border-ozzy-green/30 p-3 space-y-1.5">
              <div className="text-ozzy-green">🟩 {puzzle.r2.topic}</div>
              <div className="text-white text-lg font-bold tabular-nums">{scores[1]}/100</div>
              <div className="text-ozzy-dim">
                Exact = {puzzle.r2.exactPct.toFixed(1)}% (You: {r2Slider}%)
              </div>
              <Link href={puzzle.r2.labPath} className="inline-flex items-center gap-1 text-ozzy-green hover:underline pt-1">
                Explore in Lab <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="rounded-xl bg-black/75 border border-ozzy-coral/30 p-3 space-y-1.5">
              <div className="text-ozzy-coral">🟪 {puzzle.r3.topic}</div>
              <div className="text-white text-lg font-bold tabular-nums">{scores[2]}/100</div>
              <div className="text-ozzy-dim">
                Exact = {puzzle.r3.answer}{puzzle.r3.unit ?? ""}
              </div>
              <Link href={puzzle.r3.labPath} className="inline-flex items-center gap-1 text-ozzy-coral hover:underline pt-1">
                Explore in Lab <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>

          <pre className="rounded-xl bg-black/85 border border-white/10 p-3.5 text-xs font-mono text-ozzy-dim whitespace-pre-wrap">
            {shareText}
          </pre>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleCopyShare}
              className="inline-flex items-center gap-1.5 rounded-xl bg-ozzy-green px-4 py-2.5 text-xs sm:text-sm font-semibold text-black hover:bg-white transition-colors"
            >
              {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
              {copied ? "Share Card Copied!" : "Copy Spoiler-Free Share Card"}
            </button>

            <Link
              href="/videos"
              className="inline-flex items-center gap-1.5 rounded-xl border border-ozzy-cyan/40 bg-ozzy-cyan/10 px-4 py-2.5 text-xs sm:text-sm font-medium text-ozzy-cyan hover:bg-ozzy-cyan/20 transition-colors"
            >
              Video Labs
            </Link>

            <a
              href={YOUTUBE_CHANNEL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-ozzy-coral/40 bg-ozzy-coral/10 px-4 py-2.5 text-xs sm:text-sm font-medium text-ozzy-coral hover:bg-ozzy-coral/20 transition-colors"
            >
              <Sparkles className="w-4 h-4" /> Watch Explanations on @OzzyTutorials
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            <Link
              href="/"
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs sm:text-sm text-ozzy-dim hover:text-white"
            >
              Back to Arena Home
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DailyChallengePage() {
  return <DailyChallengeInner />;
}
