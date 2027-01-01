import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Classification Metrics & Threshold Arena",
  "Five-question seeded drill covering rare base-rate precision collapse, ROC-AUC prevalence invariance, F1 harmonic mean traps, and Bayes cost-optimal thresholds.",
  "/drill/classification-metrics-arena"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
