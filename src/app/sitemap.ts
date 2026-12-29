import type { MetadataRoute } from "next";
import { ARENA_MODULES } from "@/lib/catalog";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    { url: SITE_URL, lastModified: now, changeFrequency: "weekly", priority: 1.0 },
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
