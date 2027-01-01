// Set NEXT_PUBLIC_ARENA_PILOTS=off at build time to restore the original routes.
export const pilots = process.env.NEXT_PUBLIC_ARENA_PILOTS !== "off";
export const pilotRoutes = [
  "/",
  "/linear-algebra",
  "/data-science",
  "/videos",
  "/daily",
  "/lab/ridge-lasso-geometry",
  "/lab/bias-variance-cv",
  "/lab/bayes-base-rate",
  "/linear-algebra/learn/vectors",
  "/linear-algebra/systems",
  "/linear-algebra/start",
  "/linear-algebra/challenges",
  "/linear-algebra/python",
  "/linear-algebra/applications",
];
export function isPilotRoute(pathname: string): boolean {
  return (
    pilotRoutes.includes(pathname) ||
    pathname === "/linear-algebra/learn" ||
    pathname.startsWith("/linear-algebra/learn/") ||
    pathname.startsWith("/drill/")
  );
}
