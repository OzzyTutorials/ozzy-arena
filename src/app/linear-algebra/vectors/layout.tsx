import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Vectors, Linear Combinations & Span Workshop",
  "Drag vectors and adjust exact rational coefficients to explore scaling, subtraction, translation, span, and parallel-vector limits.",
  "/linear-algebra/vectors"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}