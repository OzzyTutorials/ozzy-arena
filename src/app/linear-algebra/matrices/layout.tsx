import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Matrix Arithmetic, Products & Transpose Workshop",
  "Explore exact fractional matrix addition, multiplication, row-column cell traces, order sensitivity, and transpose from 1x1 to 4x4.",
  "/linear-algebra/matrices"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}