import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Daily Quantitative Intuition Challenge",
  "A reproducible 3-round daily challenge rotating across linear algebra, Bayesian probability, and statistical intuition with instant explanations and local streak tracking.",
  "/daily"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}