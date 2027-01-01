import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Confidence Intervals & Bayesian Credible Arena",
  "Five-question seeded drill covering 95% coverage interpretation, 4x sample-size scaling, Wald zero-count collapse vs Wilson intervals, and Normal-Normal shrinkage weights.",
  "/drill/confidence-interval-arena"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
