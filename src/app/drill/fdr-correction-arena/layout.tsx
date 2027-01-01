import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "FDR & Multiple Testing Correction Arena",
  "Five-question seeded drill covering exact FWER 1-(1-α)^m, Bonferroni thresholds, Benjamini–Hochberg step-up largest-k rejections with gap traps, FDP vs total tests, and FDR vs FWER tradeoffs.",
  "/drill/fdr-correction-arena"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
