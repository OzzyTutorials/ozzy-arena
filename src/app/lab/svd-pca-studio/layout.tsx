import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "SVD & PCA: Principal Directions & Variance Lab",
  "Rotate a projection axis to compare empirical sample variance with population covariance eigenvalues and trace principal components.",
  "/lab/svd-pca-studio"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}