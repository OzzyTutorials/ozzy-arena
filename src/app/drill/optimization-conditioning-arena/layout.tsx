import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Optimization & Hessian Conditioning Drill",
  "Five-question seeded drill covering condition number κ = λ_max/λ_min, the 2/λ_max stability cliff, optimal step size 2/(λ_max+λ_min), and gradient-contour orthogonality.",
  "/drill/optimization-conditioning-arena"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
