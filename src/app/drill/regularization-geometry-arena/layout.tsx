import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Regularization Geometry Drill (Ridge vs. Lasso)",
  "Five-question seeded drill testing exact soft-thresholding, Ridge shrinkage z/(1+λ), all-zero threshold λ_max, and L₁ diamond corner sparsity.",
  "/drill/regularization-geometry-arena"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
