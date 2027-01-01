import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "EDA, Distributions, Skewness & CLT Lab",
  "Drag an outlier to separate mean from median, uncover identical-mean shape traps, and run a 5,000-sample Central Limit Theorem simulation.",
  "/lab/distribution-traps"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}