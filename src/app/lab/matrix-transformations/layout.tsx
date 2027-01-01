import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "2D Matrix Transformations & Determinants Lab",
  "Drag basis vectors on the coordinate plane, watch area scale by |det(A)|, spot orientation flips, and compare rotation versus entrywise interpolation.",
  "/lab/matrix-transformations"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}