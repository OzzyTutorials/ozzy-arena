import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Bayes' Theorem & Base-Rate Fallacy Lab",
  "Visualize conditional probability on a 1,000-person population grid, test sequential Bayesian updating, and run 10,000-trial simulations.",
  "/lab/bayes-base-rate"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}