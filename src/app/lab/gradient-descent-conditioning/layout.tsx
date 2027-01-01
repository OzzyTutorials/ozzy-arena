import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Gradient Descent, Hessian Conditioning & Momentum Lab",
  "Drag starting weights on a 2D rotated quadratic loss landscape, cross the 2/λ_max stability cliff, and compare Vanilla GD against Heavy-Ball Momentum.",
  "/lab/gradient-descent-conditioning"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
