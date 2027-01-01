import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Linear Transformations, Composition & Inverses Workshop",
  "Compare planar map compositions, reconstruct matrices from basis images, test collisions, and invert matrices via exact row operations.",
  "/linear-algebra/transformations"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}