import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Generalization & CV Leakage Arena Drill",
  "Five-question seeded drill testing exact Test MSE = Bias² + Variance + σ², irreducible noise floors, exact polynomial interpolation degree, Ridge effects, and K-Fold CV data leakage.",
  "/drill/generalization-arena"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
