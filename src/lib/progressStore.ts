"use client";

import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "ozzy_arena_v1";

export interface DrillRecord {
  attempts: number;
  correct: number;
  streak: number;
  bestStreak: number;
  lastPlayed?: string;
}

export interface DailyRecord {
  date: string;
  score: number;
  rounds: [number, number, number];
}

export interface ArenaProgress {
  drills: Record<string, DrillRecord>;
  dailyHistory: Record<string, DailyRecord>;
  dailyStreak: number;
}

const DEFAULT_PROGRESS: ArenaProgress = {
  drills: {},
  dailyHistory: {},
  dailyStreak: 0,
};

function computeDailyStreak(history: Record<string, DailyRecord>): number {
  const dates = Object.keys(history).sort().reverse();
  if (dates.length === 0) return 0;
  let streak = 0;
  const cursor = new Date();
  cursor.setUTCHours(0, 0, 0, 0);

  const fmt = (d: Date) =>
    `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;

  if (!history[fmt(cursor)]) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  while (history[fmt(cursor)]) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

export function readProgress(): ArenaProgress {
  if (typeof window === "undefined") return DEFAULT_PROGRESS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<ArenaProgress>;
    const dailyHistory = Object.fromEntries(Object.entries(parsed.dailyHistory ?? {}).filter(([key, d]) =>
      d && d.date === key && Array.isArray(d.rounds) && d.rounds.length === 3 &&
      d.rounds.every(x => Number.isInteger(x) && x >= 0 && x <= 100) &&
      d.score === d.rounds.reduce((sum,x) => sum+x, 0)));
    const drills = Object.fromEntries(Object.entries(parsed.drills ?? {}).filter(([,d]) =>
      d && [d.attempts,d.correct,d.bestStreak,d.streak].every(x => Number.isSafeInteger(x) && x >= 0) &&
      d.correct <= d.attempts && d.streak <= d.bestStreak && d.bestStreak <= d.correct));
    return {
      drills,
      dailyHistory,
      dailyStreak: computeDailyStreak(dailyHistory),
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function writeProgress(next: ArenaProgress): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors in embedded iframes
  }
}

export function useArenaProgress() {
  const [progress, setProgress] = useState<ArenaProgress>(DEFAULT_PROGRESS);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setProgress(readProgress());
    setHydrated(true);
  }, []);

  const recordDrillAttempt = useCallback((slug: string, isCorrect: boolean) => {
    setProgress((prev) => {
      const curr = prev.drills[slug] ?? {
        attempts: 0,
        correct: 0,
        streak: 0,
        bestStreak: 0,
      };
      const attempts = curr.attempts + 1;
      const correct = curr.correct + (isCorrect ? 1 : 0);
      const streak = isCorrect ? curr.streak + 1 : 0;
      const bestStreak = Math.max(curr.bestStreak, streak);
      const next: ArenaProgress = {
        ...prev,
        drills: {
          ...prev.drills,
          [slug]: {
            attempts,
            correct,
            streak,
            bestStreak,
            lastPlayed: new Date().toISOString(),
          },
        },
      };
      writeProgress(next);
      return next;
    });
  }, []);

  const recordDailyResult = useCallback((date: string, rounds: [number, number, number]) => {
    setProgress((prev) => {
      const score = rounds[0] + rounds[1] + rounds[2];
      const existing = prev.dailyHistory[date];
      const bestScore = existing ? Math.max(existing.score, score) : score;
      const dailyHistory = {
        ...prev.dailyHistory,
        [date]: {
          date,
          score: bestScore,
          rounds: existing && existing.score > score ? existing.rounds : rounds,
        },
      };
      const next: ArenaProgress = {
        ...prev,
        dailyHistory,
        dailyStreak: computeDailyStreak(dailyHistory),
      };
      writeProgress(next);
      return next;
    });
  }, []);

  const summary = (() => {
    const drillVals = Object.values(progress.drills);
    const totalAttempts = drillVals.reduce((acc, d) => acc + d.attempts, 0);
    const totalCorrect = drillVals.reduce((acc, d) => acc + d.correct, 0);
    const accuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;
    return {
      totalAttempts,
      totalCorrect,
      accuracy,
      dailyStreak: progress.dailyStreak,
      dailyCompleted: Object.keys(progress.dailyHistory).length,
    };
  })();

  return {
    progress,
    hydrated,
    summary,
    recordDrillAttempt,
    recordDailyResult,
  };
}
