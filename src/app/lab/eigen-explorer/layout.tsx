import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Eigenvalues, Eigenvectors & Matrix Powers Lab",
  "Rotate candidate vectors until Av locks collinear with v, compare trace and determinant, explore complex rotations, and inspect Markov dynamics.",
  "/lab/eigen-explorer"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}