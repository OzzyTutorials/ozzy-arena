// Estimates use whole percentage points. Standard errors allow rounding to
// two decimals. An incorrect exact answer must never round up to full credit.
export function dailyScore(kind: "estimate" | "exact" | "se", value: number, answer: number) {
  if (!Number.isFinite(value) || !Number.isFinite(answer)) return 0;
  const error = Math.abs(value - answer);
  const tolerance = kind === "estimate" ? 0.5 : kind === "se" ? 0.005 : 0;
  if (error <= tolerance + (tolerance ? 1e-12 : 0)) return 100;
  const penalty = kind === "estimate" ? error * 2.5 : error * 100 / Math.max(1, Math.abs(answer));
  return Math.max(0, Math.min(99, Math.round(100 - penalty)));
}
