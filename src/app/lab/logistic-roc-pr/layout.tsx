import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Logistic Regression, Decision Thresholds & ROC vs. PR Lab",
  "Drag the decision threshold across overlapping class score distributions to see live confusion counts, prevalence-invariant ROC-AUC, collapsing Precision–Recall curves, and asymmetric Bayes cost optimization.",
  "/lab/logistic-roc-pr"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
