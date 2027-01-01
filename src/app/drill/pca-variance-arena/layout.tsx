import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "PCA & Explained Variance Drill",
  "Five-question parameterized drill practicing principal directions, eigenvalue variance shares, centering, and reconstruction error.",
  "/drill/pca-variance-arena"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}