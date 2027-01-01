import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Multiple Testing, p-Hacking & False Discovery Rate Lab",
  "Run 20 pure-noise tests to expose the 64.2% FWER jellybean trap, then compare flat Bonferroni correction against Benjamini–Hochberg step-up FDR control on an interactive rank plot.",
  "/lab/multiple-testing-fdr"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
