"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import { MathTex } from "@/components/math/MathTex";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { createRng, randomSeedTag } from "@/lib/prng";
import { useArenaProgress } from "@/lib/progressStore";
import { integerAnswer, labReturnPath, lessonLink, readDecimal } from "@/lib/classroom";

import { generateRankQuestions } from "@/lib/introDrills";

function RankNullityArenaInner() {
  const searchParams = useSearchParams();
  const [seed, setSeed] = useState(searchParams.get("seed") || "week2");
  const [idx, setIdx] = useState(0);
  const [inputVal, setInputVal] = useState("");
  const [submitted, setSubmitted] = useState<null | { correct: boolean; picked: string }>(null);
  const [score, setScore] = useState(0);
  const [stageMode, setStageMode] = useState(searchParams.get("stage") === "1");

  const { recordDrillAttempt, progress } = useArenaProgress();
  const questions = useMemo(() => generateRankQuestions(createRng(`la2-${seed}`)), [seed]);
  const current = questions[idx];

  const checkAnswer = (ans: string) => {
    if (submitted || (current.kind === "critical-k" && readDecimal(ans) === null)) return;
    const isCorrect =
      current.kind === "classify"
        ? ans === current.correctAnswer
        : integerAnswer(ans, Number(current.correctAnswer));
    setSubmitted({ correct: isCorrect, picked: ans });
    if (isCorrect) setScore((s) => s + 1);
    recordDrillAttempt("rank-nullity-arena", isCorrect);
  };

  const nextQuestion = () => {
    if (idx < questions.length - 1) {
      setIdx((i) => i + 1);
      setInputVal("");
      setSubmitted(null);
    } else {
      newVariant();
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
  const labPath = labReturnPath("/lab/rank-and-systems", from, stageMode, searchParams.get("embed") === "1");
  const restart = () => {
    setIdx(0);
    setInputVal("");
    setSubmitted(null);
    setScore(0);
  };
  const newVariant = () => {
    setSeed(randomSeedTag());
    restart();
  };

  const rec = progress.drills["rank-nullity-arena"];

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
              <ArrowLeft className="w-3 h-3" /> Back to LA-2 Lab
            </Link>
            <span className="text-ozzy-dim/50">|</span>
            <span>SEED: {seed}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Rank &amp; Nullity Arena
          </h1>
        </div>
        <ShareEmbedBar
          statePath={`/drill/rank-nullity-arena?${query}`}
          stageMode={stageMode}
          onToggleStageMode={() => setStageMode((v) => !v)}
            onReset={restart}
            resetLabel="Restart set"
        />
      </div>

      <div className="ozzy-panel rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <span className="text-ozzy-dim tabular-nums">
          Question {idx + 1} / {questions.length} · Set Score: {score}/{questions.length}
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

      <div className="ozzy-panel rounded-2xl p-6 space-y-5">
        <p className={`text-white font-medium ${stageMode ? "text-lg" : "text-base"}`}>
          {current.prompt}
        </p>

        <div className={`rounded-xl bg-black/80 border border-white/10 p-5 ${stageMode ? "text-xl" : "text-lg"}`}>
          <MathTex tex={current.tex} display />
        </div>

        {current.kind === "classify" && current.options ? (
          <div className="flex flex-wrap gap-3">
            {current.options.map((opt) => (
              <button
                key={opt}
                type="button"
                disabled={submitted !== null}
                onClick={() => checkAnswer(opt)}
                className={`rounded-xl px-5 py-3 font-mono text-sm font-semibold border transition-colors ${
                  submitted?.picked === opt
                    ? submitted.correct
                      ? "bg-ozzy-green/20 border-ozzy-green text-ozzy-green"
                      : "bg-ozzy-coral/20 border-ozzy-coral text-ozzy-coral"
                    : "bg-black border-ozzy-cyan/35 text-white hover:bg-ozzy-cyan/15"
                }`}
              >
                {opt === "0"
                  ? "0 Solutions (Inconsistent)"
                  : opt === "1"
                  ? "1 Unique Solution"
                  : "∞ Solutions (Free Variable)"}
              </button>
            ))}
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (inputVal.trim() !== "") checkAnswer(inputVal.trim());
            }}
            className="flex flex-wrap items-center gap-3"
          >
            <label htmlFor="rank-answer" className="font-mono text-sm text-ozzy-cyan">k =</label>
            <input
                  id="rank-answer" type="number"
              step="any"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              disabled={submitted !== null}
              placeholder="Enter k..."
              aria-invalid={!!inputVal && readDecimal(inputVal) === null}
              className="w-36 rounded-lg bg-black border border-ozzy-cyan/40 px-3 py-2 font-mono text-sm text-white focus:outline-none focus:border-ozzy-cyan tabular-nums"
            />
            {inputVal && readDecimal(inputVal) === null && <p role="alert">Check the number or use fewer digits.</p>}
            {submitted === null && (
              <button
                type="submit"
                className="rounded-lg bg-ozzy-green px-4 py-2 text-xs sm:text-sm font-semibold text-black hover:bg-white transition-colors"
              >
                Check Answer
              </button>
            )}
          </form>
        )}

        {submitted && (
          <div
            className={`rounded-xl p-4 space-y-3 ${
              submitted.correct ? "ozzy-panel-green" : "ozzy-panel-coral"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display font-semibold text-sm">
                {submitted.correct ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-ozzy-green" />
                    <span className="text-ozzy-green">Correct!</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-ozzy-coral" />
                    <span className="text-ozzy-coral">
                      Answer: {current.correctAnswer}
                    </span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={nextQuestion}
                className="rounded-lg bg-ozzy-cyan px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-white transition-colors"
              >
                {idx < questions.length - 1 ? "Next Question →" : "Fresh 5-Set →"}
              </button>
            </div>
            <MathTex tex={current.rrefTex} display />
            <p className="text-xs sm:text-sm text-ozzy-dim">{current.explanation}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function RankNullityArenaPage() {
  return (
    <Suspense
      fallback={
        <div className="ozzy-panel rounded-2xl p-8 text-center text-ozzy-dim text-sm">
          Loading Rank &amp; Nullity Arena...
        </div>
      }
    >
      <RankNullityArenaInner />
    </Suspense>
  );
}
