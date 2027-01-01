import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Bayes & Base-Rate Reasoning Drill",
  "Five-question parameterized drill building precision/PPV intuition, natural frequencies, and sequential Bayesian updating.",
  "/drill/bayes-arena"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}