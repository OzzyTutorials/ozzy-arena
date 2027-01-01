import type { MetadataRoute } from "next";
import { ARENA_MODULES } from "@/lib/catalog";
import {guides,library} from "@/lib/guides";
import {foundationsPath} from "@/lib/foundations";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    ...[library,foundationsPath,...guides.map(g=>g.path)].map(path=>({url:SITE_URL+path,priority:0.9})),
    { url: SITE_URL, lastModified: now, changeFrequency: "weekly", priority: 1.0 },
    { url: `${SITE_URL}/data-science`, lastModified: now, changeFrequency: "weekly", priority: 0.95 },
    { url: `${SITE_URL}/videos`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/linear-algebra`, lastModified: now, priority: 0.95 },
    { url: `${SITE_URL}/linear-algebra/vectors`, lastModified: now, priority: 0.95 },
    { url: `${SITE_URL}/linear-algebra/systems`, lastModified: now, priority: 0.95 },
    { url: `${SITE_URL}/linear-algebra/matrices`, lastModified: now, priority: 0.95 },
    { url: `${SITE_URL}/linear-algebra/determinants`, lastModified: now, priority: 0.95 },
    { url: `${SITE_URL}/linear-algebra/factorization`, lastModified: now, priority: 0.95 },
    { url: `${SITE_URL}/linear-algebra/markov-chains`, lastModified: now, priority: 0.95 },
    { url: `${SITE_URL}/linear-algebra/vector-spaces`, lastModified: now, priority: 0.95 },
    { url: `${SITE_URL}/linear-algebra/bases`, lastModified: now, priority: 0.95 },
    { url: `${SITE_URL}/linear-algebra/fundamental-subspaces`, lastModified: now, priority: 0.95 },
    { url: `${SITE_URL}/linear-algebra/applications`, lastModified: now, priority: 0.95 },
    { url: `${SITE_URL}/linear-algebra/inner-products`, lastModified: now, priority: 0.95 },
    { url: `${SITE_URL}/linear-algebra/orthogonality`, lastModified: now, priority: 0.95 },
    { url: `${SITE_URL}/linear-algebra/qr-factorization`, lastModified: now, priority: 0.95 },
    { url: `${SITE_URL}/linear-algebra/least-squares`, lastModified: now, priority: 0.95 },
    { url: `${SITE_URL}/linear-algebra/eigenvalues`, lastModified: now, priority: 0.95 },
    { url: `${SITE_URL}/linear-algebra/spectral-theorem`, lastModified: now, priority: 0.95 },
    { url: `${SITE_URL}/linear-algebra/svd`, lastModified: now, priority: 0.95 },
    { url: `${SITE_URL}/linear-algebra/pca`, lastModified: now, priority: 0.95 },
    { url: `${SITE_URL}/linear-algebra/transformations`, lastModified: now, priority: 0.95 },
    { url: `${SITE_URL}/linear-algebra/scanner`, lastModified: now, priority: 0.9 },
    { url: `${SITE_URL}/linear-algebra/python`, lastModified: now, priority: 0.9 },
    { url: `${SITE_URL}/linear-algebra/challenges`, lastModified: now, priority: 0.9 },
    { url: `${SITE_URL}/daily`, lastModified: now, changeFrequency: "daily", priority: 0.95 },
  ];

  for (const mod of ARENA_MODULES) {
    if (mod.labPath) {
      entries.push({
        url: `${SITE_URL}${mod.labPath}`,
        lastModified: now,
        changeFrequency: "monthly",
        priority: 0.9,
      });
    }
    if (mod.drillPath) {
      entries.push({
        url: `${SITE_URL}${mod.drillPath}`,
        lastModified: now,
        changeFrequency: "monthly",
        priority: 0.85,
      });
    }
  }

  return entries;
}
