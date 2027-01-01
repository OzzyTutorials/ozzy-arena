"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { SearchParamsStage, type ParamsLike } from "@/components/pilot/Common";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { createRng, randomSeedTag } from "@/lib/prng";
import { useArenaProgress } from "@/lib/progressStore";
import { integerAnswer, labReturnPath, lessonLink, readDecimal } from "@/lib/classroom";
import { OZZY_COLORS } from "@/lib/theme";

import { generateQuestions } from "@/lib/introDrills";

function MiniPlane({
  m,
  probe,
}: {
  m: { a: number; b: number; c: number; d: number };
  probe?: { x: number; y: number };
}) {
  const SIZE = 260;
  const R = Math.max(4.5, Math.abs(m.a+m.b)+1, Math.abs(m.c+m.d)+1, Math.abs(m.b)+1, Math.abs(m.d)+1,
    probe ? Math.abs(m.a*probe.x + m.b*probe.y)+1 : 0, probe ? Math.abs(m.c*probe.x + m.d*probe.y)+1 : 0);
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
    <div className="frame p-2 w-full max-w-[276px] mx-auto">
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role="img"
        aria-label={`Transformed unit square for columns (${m.a}, ${m.c}) and (${m.b}, ${m.d})`}
        className="w-full aspect-square block"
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
                stroke={k === 0 ? "var(--axis)" : "var(--grid)"}
                strokeWidth={k === 0 ? 1.5 : 1}
              />
              <line
                x1={h1.sx}
                y1={h1.sy}
                x2={h2.sx}
                y2={h2.sy}
                stroke={k === 0 ? "var(--axis)" : "var(--grid)"}
                strokeWidth={k === 0 ? 1.5 : 1}
              />
            </g>
          );
        })}
        <polygon
          points={`${o.sx},${o.sy} ${iTip.sx},${iTip.sy} ${ijTip.sx},${ijTip.sy} ${jTip.sx},${jTip.sy}`}
          fill={det <= 0 ? "rgba(255,100,142,0.22)" : "rgba(25,211,243,0.22)"}
          stroke={det <= 0 ? "var(--ols)" : "var(--ridge)"}
          strokeWidth={1.8}
        />
        <line x1={o.sx} y1={o.sy} x2={iTip.sx} y2={iTip.sy} stroke="var(--ridge)" strokeWidth={2.8} />
        <circle cx={iTip.sx} cy={iTip.sy} r={4.5} fill="var(--ridge)" />
        <line x1={o.sx} y1={o.sy} x2={jTip.sx} y2={jTip.sy} stroke="var(--lasso)" strokeWidth={2.8} />
        <circle cx={jTip.sx} cy={jTip.sy} r={4.5} fill="var(--lasso)" />
        {ax && (
          <>
            <line x1={o.sx} y1={o.sy} x2={ax.sx} y2={ax.sy} stroke="var(--ols)" strokeWidth={2.4} />
            <circle cx={ax.sx} cy={ax.sy} r={4.5} fill="var(--ols)" />
          </>
        )}
      </svg>
    </div>
  );
}

function TransformationDetectiveInner({ searchParams }: { searchParams: ParamsLike }) {
  const initialSeed = searchParams.get("seed") || "week1";
  const [seed, setSeed] = useState(initialSeed);
  const [idx, setIdx] = useState(0);
  const [inputVal, setInputVal] = useState("");
  const [submitted, setSubmitted] = useState<null | { correct: boolean }>(null);
  const [sessionScore, setSessionScore] = useState(0);
  const [stageMode, setStageMode] = useState(searchParams.get("stage") === "1");

  const { recordDrillAttempt, progress } = useArenaProgress();
  const questions = useMemo(() => generateQuestions(createRng(`la1-${seed}`)), [seed]);
  const current = questions[idx];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitted || readDecimal(inputVal) === null) return;
    const isCorrect = integerAnswer(inputVal, current.correctValue);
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

  const origin = new URLSearchParams(searchParams.get("from")?.slice(0, 1024));
  const lesson = searchParams.get("lesson") ?? origin.get("lesson");
  const back = lessonLink(lesson, stageMode, searchParams.get("embed") === "1");
  if (back && lesson) origin.set("lesson",lesson);
  const from = origin.toString();
  const query = new URLSearchParams({seed});
  if (from) query.set("from",from);
  if (stageMode) query.set("stage","1");
  const labPath = labReturnPath("/lab/matrix-transformations", from, stageMode, searchParams.get("embed") === "1");
  const restart = () => {
    setIdx(0);
    setInputVal("");
    setSubmitted(null);
    setSessionScore(0);
  };
  const handleNewSeed = () => {
    setSeed(randomSeedTag());
    restart();
  };

  const rec = progress.drills["transformation-detective"];

  return (
    <div data-stage={stageMode} className="space-y-5 max-w-4xl mx-auto">
      {back && <Link href={back.href} className="inline-block text-ozzy-cyan underline">← Back to {back.title}</Link>}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-ozzy-green mb-1">
            <Link
              href={labPath}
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
          statePath={`/drill/transformation-detective?${query}`}
          stageMode={stageMode}
          onToggleStageMode={() => setStageMode((v) => !v)}
            onReset={restart}
            resetLabel="Restart set"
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
              <label htmlFor="transform-answer" className="font-mono text-sm text-ozzy-cyan">{current.answerLabel}</label>
              <input
                  id="transform-answer" type="number"
                step="any"
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                disabled={submitted !== null}
                placeholder="Enter number..."
              aria-invalid={!!inputVal && readDecimal(inputVal) === null}
                className="w-36 rounded-lg bg-black border border-ozzy-cyan/40 px-3 py-2 font-mono text-sm text-white focus:outline-none focus:border-ozzy-cyan tabular-nums"
              />
            {inputVal && readDecimal(inputVal) === null && <p role="alert">Check the number or use fewer digits.</p>}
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
    <SearchParamsStage
      render={(searchParams) => (
        <TransformationDetectiveInner key={searchParams.toString()} searchParams={searchParams} />
      )}
    />
  );
}
