import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Transformation Detective — Seeded Linear Algebra Drill",
  "Five-question seeded drill testing basis images, determinants, shears, rotations, composition order, and singularity with exact explanations.",
  "/drill/transformation-detective"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}