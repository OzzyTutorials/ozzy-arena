import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Bias–Variance Tradeoff, QR Polynomials & CV Data Leakage Lab",
  "Explore Householder QR polynomial overfitting, exact Bias² + Variance + σ² decomposition, Ridge stabilization, and how pre-split feature screening fakes high R² on pure noise.",
  "/lab/bias-variance-cv"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
