import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Orthogonality, Projections & High-Dim Angles Lab",
  "Manipulate target and direction vectors to minimize residual error, verify e orthogonal to u, and simulate random vector angles in high dimensions.",
  "/lab/orthogonality-projections"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}