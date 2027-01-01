import { buildRouteMetadata } from "@/lib/routeMeta";

export const metadata = buildRouteMetadata(
  "Linear Algebra Reasoning Challenges & Counterexamples",
  "Explore 24 structured reasoning cases across eight mathematical activities with exact arithmetic checking, counterexamples, and self-review rubrics.",
  "/linear-algebra/challenges"
);

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}