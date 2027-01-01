"use client";

import { useCallback, useEffect, useState } from "react";
import { trackDailyCompleted, trackDrillCompleted } from "@/lib/telemetry";

const STORAGE_KEY = "ozzy_arena_v1";

export interface StorageDriver {
  getItem(key: string): string | null | Promise<string | null>;
  setItem(key: string, value: string): void | Promise<void>;
  removeItem(key: string): void | Promise<void>;
}

const browserStorageDriver: StorageDriver = {
  getItem(key: string) {
    if (typeof window === "undefined") {
      throw new Error("Device storage unavailable");
    }
    return window.localStorage.getItem(key);
  },
  setItem(key: string, value: string) {
    if (typeof window === "undefined") {
      throw new Error("Device storage unavailable");
    }
    window.localStorage.setItem(key, value);
  },
  removeItem(key: string) {
    if (typeof window === "undefined") {
      throw new Error("Device storage unavailable");
    }
    window.localStorage.removeItem(key);
  },
};

let activeDriver: StorageDriver = browserStorageDriver;

export function configureStorageDriver(driver: StorageDriver): void {
  activeDriver = driver;
}

export function resetStorageDriver(): void {
  activeDriver = browserStorageDriver;
}

export async function readStorageItem(key: string): Promise<string | null> {
  return await activeDriver.getItem(key);
}

export async function writeStorageItem(key: string, value: string): Promise<void> {
  await activeDriver.setItem(key, value);
}

export async function removeStorageItem(key: string): Promise<void> {
  await activeDriver.removeItem(key);
}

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

function parseProgress(raw: string | null): ArenaProgress {
  if (!raw) return DEFAULT_PROGRESS;
  try {
    const parsed = JSON.parse(raw) as Partial<ArenaProgress>;
    const dailyHistory = Object.fromEntries(
      Object.entries(parsed.dailyHistory ?? {}).filter(
        ([key, d]) =>
          d &&
          d.date === key &&
          Array.isArray(d.rounds) &&
          d.rounds.length === 3 &&
          d.rounds.every((x) => Number.isInteger(x) && x >= 0 && x <= 100) &&
          d.score === d.rounds.reduce((sum, x) => sum + x, 0)
      )
    );
    const drills = Object.fromEntries(
      Object.entries(parsed.drills ?? {}).filter(
        ([, d]) =>
          d &&
          [d.attempts, d.correct, d.bestStreak, d.streak].every(
            (x) => Number.isSafeInteger(x) && x >= 0
          ) &&
          d.correct <= d.attempts &&
          d.streak <= d.bestStreak &&
          d.bestStreak <= d.correct
      )
    );
    return {
      drills,
      dailyHistory,
      dailyStreak: computeDailyStreak(dailyHistory),
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function readProgress(): ArenaProgress {
  if (typeof window === "undefined") return DEFAULT_PROGRESS;
  try {
    const raw = browserStorageDriver.getItem(STORAGE_KEY);
    return typeof raw === "string" || raw === null ? parseProgress(raw) : DEFAULT_PROGRESS;
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function writeProgress(next: ArenaProgress): void {
  if (typeof window === "undefined") return;
  try {
    void Promise.resolve(activeDriver.setItem(STORAGE_KEY, JSON.stringify(next))).catch(() => {});
  } catch {
    // Ignore storage quota errors in embedded iframes
  }
}

export function useArenaProgress() {
  const [progress, setProgress] = useState<ArenaProgress>(DEFAULT_PROGRESS);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    void readStorageItem(STORAGE_KEY)
      .then((raw) => {
        if (active) {
          setProgress(parseProgress(raw));
          setHydrated(true);
        }
      })
      .catch(() => {
        if (active) {
          setProgress(DEFAULT_PROGRESS);
          setHydrated(true);
        }
      });
    return () => {
      active = false;
    };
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
      void writeStorageItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      if (attempts % 5 === 0) {
        trackDrillCompleted(slug, attempts, streak);
      }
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
      void writeStorageItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      trackDailyCompleted(score);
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

// Pre-paint theme resolution is synchronous so the first render matches the saved preference.
export const appearanceKey="ozzy.appearance.v3";
export const themeScript = `(()=>{let m="system";try{m=localStorage.getItem("${appearanceKey}")||m}catch{}document.documentElement.dataset.ozTheme=m==="dark"||m!=="light"&&window.matchMedia?.("(prefers-color-scheme:dark)").matches?"dark":"light"})()`;
