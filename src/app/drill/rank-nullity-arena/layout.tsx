import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Rank-Nullity & Solution Count Drill",
  "Five-question parameterized drill practicing pivots, rank, nullity, consistency, and 0/1/infinite solution classifications.",
  "/drill/rank-nullity-arena"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}