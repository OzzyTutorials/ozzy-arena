import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Least Squares & Normal Equations Drill",
  "Five-question seeded drill connecting residuals, orthogonal normal equations, projections, and coefficient uniqueness.",
  "/drill/least-squares-arena"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}