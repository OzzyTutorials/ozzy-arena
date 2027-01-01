import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Linear Systems, Column Space & Rank Collapse Lab",
  "Inspect the row and column pictures of Ax = b, verify rank-nullity, trace 2x2 and 3x3 RREF pivots, and test 0, 1, or infinitely many solutions.",
  "/lab/rank-and-systems"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}