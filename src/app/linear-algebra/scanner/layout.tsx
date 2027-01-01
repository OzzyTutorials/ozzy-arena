import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "CT Scanner Linear Systems Reconstruction Workshop",
  "Select ray pair sums, inject signed measurement offsets, test reconstructions, and send exact augmented matrices to elimination.",
  "/linear-algebra/scanner"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}