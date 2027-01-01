import { LinearAlgebraHubClient } from "@/components/math/LinearAlgebraHubClient";
import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Linear Algebra Interactive Curriculum, Visual Labs & Worksheets",
  "Explore 19 interactive linear algebra topics across vectors, systems, transformations, determinants, factorizations, vector spaces, orthogonality, QR, least squares, eigenvalues, spectral theory, SVD, and PCA.",
  "/linear-algebra"
);

export default function LinearAlgebraPage() {
  return <LinearAlgebraHubClient />;
}