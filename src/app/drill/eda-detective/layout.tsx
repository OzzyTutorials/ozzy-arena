import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "EDA & Summary-Stat Traps Drill",
  "Five-question seeded drill diagnosing skewness, mean vs median sensitivity, standard error, and distribution shape traps.",
  "/drill/eda-detective"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}