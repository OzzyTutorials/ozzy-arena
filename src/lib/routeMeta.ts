import type { Metadata } from "next";

export function buildRouteMetadata(
  title: string,
  description: string,
  canonicalPath: string
): Metadata {
  return {
    title,
    description,
    alternates: { canonical: canonicalPath },
    openGraph: {
      title: `${title} | Ozzy Tutorials Arena`,
      description,
      url: canonicalPath,
    },
  };
}
