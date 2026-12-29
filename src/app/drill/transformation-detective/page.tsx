"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { createRng, randomSeedTag } from "@/lib/prng";
import { useArenaProgress } from "@/lib/progressStore";
import { OZZY_COLORS } from "@/lib/theme";

interface DrillQuestion {
  id: number;
  kind: "det-visual" | "singularity-k" | "apply-vector";
  prompt: string;
  tex: string;
  matrix: { a: number; b: number; c: number; d: number };
  probe?: { x: number; y: number };
  answerLabel: string;
  correctValue: number;
  explanationTex: string;
  explanationText: string;
}

function generateQuestions(seed: string): DrillQuestion[] {
  const rng = createRng(`la1-${seed}`);
  const questions: DrillQuestion[] = [];

  for (let i = 0; i < 5; i++) {
    const kindIndex = i % 3;
    if (kindIndex === 0) {
      // Visual signed determinant from basis vectors
      const a = rng.pick([-3, -2, -1, 1, 2, 3]);
      const b = rng.pick([-2, -1, 0, 1, 2]);
      const c = rng.pick([-2, -1, 0, 1, 2]);
      const d = rng.pick([-3, -2, -1, 1, 2, 3]);
      const det = a * d - b * c;
      questions.push({
        id: i + 1,
        kind: "det-visual",
        prompt:
          "Look at the transformed basis vectors î' (cyan) and ĵ' (green) below. Compute the signed determinant det(A).",
        tex: `\\hat{\\imath}' = \\begin{bmatrix} ${a} \\\\ ${c} \\end{bmatrix}, \\quad \\hat{\\jmath}' = \\begin{bmatrix} ${b} \\\\ ${d} \\end{bmatrix}`,
        matrix: { a, b, c, d },
        answerLabel: "det(A) =",
        correctValue: det,
        explanationTex: `\\det(A) = (${a})(${d}) - (${b})(${c}) = ${det}`,
        explanationText:
          det === 0
            ? "The columns are collinear, collapsing 2D space onto a 1D line (area = 0)."
            : det < 0
            ? `Area scales by |${det}| = ${Math.abs(det)}, and orientation reverses because det(A) < 0.`
            : `Area scales by ${det}× with orientation preserved.`,
      });
    } else if (kindIndex === 1) {
      // Find k so matrix is singular (det = 0)
      const scale = rng.pick([-2, 2, 3]);
      const a = rng.pick([1, 2, -1, -2]);
      const c = rng.pick([1, 2, 3, -1, -2]);
      const b = a * scale;
      const k = c * scale;
      questions.push({
        id: i + 1,
        kind: "singularity-k",
        prompt:
          "Find the exact value of k that causes rank collapse (det(A) = 0, making A non-invertible).",
        tex: `A = \\begin{bmatrix} ${a} & ${b} \\\\ ${c} & k \\end{bmatrix}`,
        matrix: { a, b, c, d: k },
        answerLabel: "k =",
        correctValue: k,
        explanationTex: `(${a})k - (${b})(${c}) = 0 \\implies k = ${k}`,
        explanationText: `When k = ${k}, column 2 equals ${scale} × column 1, collapsing the plane into a single line.`,
      });
    } else {
      // Compute first coordinate of Ax
      const a = rng.pick([-2, -1, 1, 2, 3]);
      const b = rng.pick([-2, -1, 1, 2]);
      const c = rng.pick([-1, 0, 1, 2]);
      const d = rng.pick([-2, 1, 2]);
      const x = rng.pick([-2, -1, 1, 2, 3]);
      const y = rng.pick([-2, -1, 1, 2]);
      const outX = a * x + b * y;
      questions.push({
        id: i + 1,
        kind: "apply-vector",
        prompt:
          "Compute the x-coordinate (first entry) of the transformed vector Ax.",
        tex: `A = \\begin{bmatrix} ${a} & ${b} \\\\ ${c} & ${d} \\end{bmatrix}, \\quad \\mathbf{x} = \\begin{bmatrix} ${x} \\\\ ${y} \\end{bmatrix}`,
        matrix: { a, b, c, d },
        probe: { x, y },
        answerLabel: "(Ax)₁ =",
        correctValue: outX,
        explanationTex: `A\\mathbf{x} = ${x}\\begin{bmatrix}${a}\\\\${c}\\end{bmatrix} + ${y}\\begin{bmatrix}${b}\\\\${d}\\end{bmatrix} = \\begin{bmatrix}${outX}\\\\${
          c * x + d * y
        }\\end{bmatrix}`,
        explanationText: `The first entry is a·x + b·y = (${a})(${x}) + (${b})(${y}) = ${outX}.`,
      });
    }
  }
  return questions;
}

function MiniPlane({
  m,
  probe,
}: {
  m: { a: number; b: number; c: number; d: number };
  probe?: { x: number; y: number };
}) {
  const SIZE = 260;
  const R = 4.5;
  const toSvg = (x: number, y: number) => ({
    sx: ((x + R) / (2 * R)) * SIZE,
    sy: ((R - y) / (2 * R)) * SIZE,
  });
  const o = toSvg(0, 0);
  const iTip = toSvg(m.a, m.c);
  const jTip = toSvg(m.b, m.d);
  const ijTip = toSvg(m.a + m.b, m.c + m.d);
  const det = m.a * m.d - m.b * m.c;
  const ax = probe ? toSvg(m.a * probe.x + m.b * probe.y, m.c * probe.x + m.d * probe.y) : null;

  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className="w-full max-w-[260px] aspect-square mx-auto rounded-xl bg-black border border-ozzy-cyan/25"
    >
      {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((k) => {
        const v1 = toSvg(k, -R);
        const v2 = toSvg(k, R);
        const h1 = toSvg(-R, k);
        const h2 = toSvg(R, k);
        return (
          <g key={k}>
            <line
              x1={v1.sx}
              y1={v1.sy}
              x2={v2.sx}
              y2={v2.sy}
              stroke={k === 0 ? OZZY_COLORS.muted : "rgba(0,217,255,0.08)"}
              strokeWidth={k === 0 ? 1.4 : 1}
            />
            <line
              x1={h1.sx}
              y1={h1.sy}
              x2={h2.sx}
              y2={h2.sy}
              stroke={k === 0 ? OZZY_COLORS.muted : "rgba(0,217,255,0.08)"}
              strokeWidth={k === 0 ? 1.4 : 1}
            />
          </g>
        );
      })}
      <polygon
        points={`${o.sx},${o.sy} ${iTip.sx},${iTip.sy} ${ijTip.sx},${ijTip.sy} ${jTip.sx},${jTip.sy}`}
        fill={det <= 0 ? "rgba(255,92,138,0.22)" : "rgba(0,217,255,0.22)"}
        stroke={det <= 0 ? OZZY_COLORS.coral : OZZY_COLORS.cyan}
        strokeWidth={1.6}
      />
      <line x1={o.sx} y1={o.sy} x2={iTip.sx} y2={iTip.sy} stroke={OZZY_COLORS.cyan} strokeWidth={2.8} />
      <circle cx={iTip.sx} cy={iTip.sy} r={4.5} fill={OZZY_COLORS.cyan} />
      <line x1={o.sx} y1={o.sy} x2={jTip.sx} y2={jTip.sy} stroke={OZZY_COLORS.green} strokeWidth={2.8} />
      <circle cx={jTip.sx} cy={jTip.sy} r={4.5} fill={OZZY_COLORS.green} />
      {ax && (
        <>
          <line x1={o.sx} y1={o.sy} x2={ax.sx} y2={ax.sy} stroke={OZZY_COLORS.coral} strokeWidth={2.4} />
          <circle cx={ax.sx} cy={ax.sy} r={4.5} fill={OZZY_COLORS.coral} />
        </>
      )}
    </svg>
  );
}

function TransformationDetectiveInner() {
  const searchParams = useSearchParams();
  const initialSeed = searchParams.get("seed") || "week1";
  const [seed, setSeed] = useState(initialSeed);
  const [idx, setIdx] = useState(0);
  const [inputVal, setInputVal] = useState("");
  const [submitted, setSubmitted] = useState<null | { correct: boolean }>(null);
  const [sessionScore, setSessionScore] = useState(0);
  const [stageMode, setStageMode] = useState(false);

  const { recordDrillAttempt, progress } = useArenaProgress();
  const questions = useMemo(() => generateQuestions(seed), [seed]);
  const current = questions[idx];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitted || inputVal.trim() === "") return;
    const numeric = Number(inputVal);
    const isCorrect = Number.isFinite(numeric) && Math.abs(numeric - current.correctValue) < 1e-6;
    setSubmitted({ correct: isCorrect });
    if (isCorrect) setSessionScore((s) => s + 1);
    recordDrillAttempt("transformation-detective", isCorrect);
  };

  const handleNext = () => {
    if (idx < questions.length - 1) {
      setIdx((i) => i + 1);
      setInputVal("");
      setSubmitted(null);
    } else {
      handleNewSeed();
    }
  };

  const handleNewSeed = () => {
    setSeed(randomSeedTag());
    setIdx(0);
    setInputVal("");
    setSubmitted(null);
    setSessionScore(0);
  };

  const rec = progress.drills["transformation-detective"];

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-ozzy-green mb-1">
            <Link
              href="/lab/matrix-transformations"
              className="text-ozzy-cyan hover:underline inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3 h-3" /> Back to LA-1 Lab
            </Link>
            <span className="text-ozzy-dim/50">|</span>
            <span>SEED: {seed}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Transformation Detective Drill
          </h1>
        </div>
        <ShareEmbedBar
          statePath={`/drill/transformation-detective?seed=${encodeURIComponent(seed)}`}
          stageMode={stageMode}
          onToggleStageMode={() => setStageMode((v) => !v)}
          onReset={handleNewSeed}
        />
      </div>

      {/* Progress bar */}
      <div className="ozzy-panel rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <span className="text-ozzy-dim tabular-nums">
          Question {idx + 1} / {questions.length} · Set Score: {sessionScore}/{questions.length}
        </span>
        <div className="flex items-center gap-3">
          {rec && (
            <span className="text-ozzy-cyan tabular-nums">
              Streak: {rec.streak} · Lifetime: {rec.correct}/{rec.attempts}
            </span>
          )}
          <button
            type="button"
            onClick={handleNewSeed}
            className="inline-flex items-center gap-1 rounded-md border border-ozzy-cyan/35 bg-ozzy-cyan/10 px-2.5 py-1 text-ozzy-cyan hover:bg-ozzy-cyan hover:text-black transition-colors"
          >
            <RefreshCw className="w-3 h-3" /> New Variant
          </button>
        </div>
      </div>

      {/* Question Card */}
      <div className="ozzy-panel rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          <div className="md:col-span-7 space-y-4">
            <p className={`text-white font-medium leading-relaxed ${stageMode ? "text-lg" : "text-sm sm:text-base"}`}>
              {current.prompt}
            </p>
            <div className={`rounded-xl bg-black/80 border border-white/10 p-4 ${stageMode ? "text-xl" : "text-base"}`}>
              <MathTex tex={current.tex} display />
            </div>

            <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-3">
              <label className="font-mono text-sm text-ozzy-cyan">{current.answerLabel}</label>
              <input
                type="number"
                step="any"
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                disabled={submitted !== null}
                placeholder="Enter number..."
                className="w-36 rounded-lg bg-black border border-ozzy-cyan/40 px-3 py-2 font-mono text-sm text-white focus:outline-none focus:border-ozzy-cyan tabular-nums"
              />
              {submitted === null ? (
                <button
                  type="submit"
                  className="rounded-lg bg-ozzy-green px-4 py-2 text-xs sm:text-sm font-semibold text-black hover:bg-white transition-colors"
                >
                  Check Answer
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleNext}
                  className="rounded-lg bg-ozzy-cyan px-4 py-2 text-xs sm:text-sm font-semibold text-black hover:bg-white transition-colors"
                >
                  {idx < questions.length - 1 ? "Next Question →" : "Generate Fresh 5-Set →"}
                </button>
              )}
            </form>
          </div>

          <div className="md:col-span-5">
            {(current.kind === "det-visual" || submitted !== null) ? (
              <div className="space-y-2 text-center">
                <MiniPlane m={current.matrix} probe={current.probe} />
                <div className="text-[11px] font-mono text-ozzy-dim">
                  Cyan = î&apos; · Green = ĵ&apos; {current.probe ? "· Coral = Ax" : ""}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-ozzy-cyan/25 bg-black/50 p-6 text-center text-xs text-ozzy-dim/75">
                Submit your answer to reveal the live geometric transformation proof.
              </div>
            )}
          </div>
        </div>

        {/* Visual Proof Reveal */}
        {submitted && (
          <div
            className={`rounded-xl p-4 space-y-2 ${
              submitted.correct ? "ozzy-panel-green" : "ozzy-panel-coral"
            }`}
          >
            <div className="flex items-center gap-2 font-display font-semibold text-sm">
              {submitted.correct ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-ozzy-green" />
                  <span className="text-ozzy-green">Exact Match!</span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 text-ozzy-coral" />
                  <span className="text-ozzy-coral">
                    Not quite — exact answer is {current.correctValue}.
                  </span>
                </>
              )}
            </div>
            <MathTex tex={current.explanationTex} display />
            <p className="text-xs sm:text-sm text-ozzy-dim">{current.explanationText}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function TransformationDetectivePage() {
  return (
    <Suspense
      fallback={
        <div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">
          Loading Transformation Detective Drill...
        </div>
      }
    >
      <TransformationDetectiveInner />
    </Suspense>
  );
}
