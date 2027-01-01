"use client";

import { track } from "@vercel/analytics";

function canEmit(): boolean {
  return typeof window !== "undefined" && process.env.NEXT_PUBLIC_BUILD_TARGET !== "capacitor";
}

export function trackLabPresetLoaded(lab: string, presetKeys: string): void {
  if (!canEmit()) return;
  try {
    track("lab_preset_loaded", { lab, preset: presetKeys });
  } catch {
    // Ignore client network or blocker errors
  }
}

export function trackDrillCompleted(drill: string, attempts: number, streak: number): void {
  if (!canEmit()) return;
  try {
    track("drill_completed", { drill, attempts, streak });
  } catch {
    // Ignore client network or blocker errors
  }
}

export function trackDailyCompleted(score: number): void {
  if (!canEmit()) return;
  try {
    track("daily_completed", { score });
  } catch {
    // Ignore client network or blocker errors
  }
}

export function trackNotebookDownloaded(notebook: string): void {
  if (!canEmit()) return;
  try {
    track("notebook_downloaded", { notebook });
  } catch {
    // Ignore client network or blocker errors
  }
}
