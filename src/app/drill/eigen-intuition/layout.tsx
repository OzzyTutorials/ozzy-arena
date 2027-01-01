import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Eigenvalue & Eigenvector Intuition Drill",
  "Five-question seeded drill covering invariant directions, trace-determinant recovery, multiplicity, and matrix powers with feedback.",
  "/drill/eigen-intuition"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}