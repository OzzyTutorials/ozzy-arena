import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Confidence Intervals, Coverage & Bayesian Shrinkage Lab",
  "Simulate 100 repeated 95% confidence intervals to see true frequentist coverage, expose Wald zero-count collapse versus Wilson score intervals, and compare conjugate Normal-Normal Bayesian shrinkage.",
  "/lab/confidence-intervals"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
