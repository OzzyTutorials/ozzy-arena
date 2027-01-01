import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Orthogonality & Projection Challenge Drill",
  "Five-question parameterized drill testing orthogonal vectors, projections, residuals, and projection matrix properties.",
  "/drill/projection-challenge"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}