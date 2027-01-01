import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Correlation & Leverage Calibration Drill",
  "Five-question seeded drill sharpening visual estimation of Pearson r, outliers, and leverage effects on regression.",
  "/drill/correlation-calibration"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}