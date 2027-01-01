import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Linear Algebra Python Notebooks & JupyterLab Setup",
  "Download 13 clean, reproducible Jupyter notebooks spanning introductory linear algebra, Phase II structural applications, and Phase III spectral and data-science experiments.",
  "/linear-algebra/python"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}