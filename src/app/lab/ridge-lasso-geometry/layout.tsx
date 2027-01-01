import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Ridge (L₂) vs. Lasso (L₁) Regularization Geometry Lab",
  "Drag the OLS optimum against the smooth L₂ Ridge disk and sharp L₁ Lasso diamond corners to see exact sparsity locking, collinear splitting, and shrinkage paths.",
  "/lab/ridge-lasso-geometry"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
