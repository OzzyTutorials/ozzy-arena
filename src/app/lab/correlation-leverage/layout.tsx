import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Correlation, Leverage Outliers & Regression Lab",
  "Drop high-leverage points to compare OLS against robust Theil-Sen regression, visualize SSE squares, and examine Pearson versus Spearman correlation.",
  "/lab/correlation-leverage"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}