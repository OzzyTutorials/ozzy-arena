import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Hypothesis Testing & A/B Decision Drill",
  "Five-question parameterized drill covering Type I/II errors, statistical power, sample size, and peeking fallacies.",
  "/drill/hypothesis-decision-arena"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}