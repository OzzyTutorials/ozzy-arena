import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Least Squares: Residuals & Col(X) Projection Lab",
  "Synchronized dual canvas connecting scatter-plot residuals directly to orthogonal projection onto the column space in R³.",
  "/lab/least-squares-geometry"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}