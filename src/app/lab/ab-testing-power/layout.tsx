import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Hypothesis Testing, Power & A/B Peeking Lab",
  "Adjust significance level, minimum detectable effect, and sample size curves, then simulate 1,500 A/A peeking runs to observe false-positive inflation.",
  "/lab/ab-testing-power"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}