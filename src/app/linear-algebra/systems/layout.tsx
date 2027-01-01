import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Linear Systems & Exact Row Reduction (RREF) Workshop",
  "Practice exact row operations, back-substitution, free variables, solution families, and error-finding on systems up to 4x3.",
  "/linear-algebra/systems"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}