import type { MetadataRoute } from "next";
import { ARENA_MODULES } from "@/lib/catalog";

const BASE = "https://ozzytutorials.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    { url: BASE, lastModified: now, changeFrequency: "weekly", priority: 1.0 },
    { url: `${BASE}/daily`, lastModified: now, changeFrequency: "daily", priority: 0.95 },
  ];

  for (const mod of ARENA_MODULES) {
    if (mod.labPath) {
      entries.push({
        url: `${BASE}${mod.labPath}`,
        lastModified: now,
        changeFrequency: "monthly",
        priority: 0.9,
      });
    }
    if (mod.drillPath) {
      entries.push({
        url: `${BASE}${mod.drillPath}`,
        lastModified: now,
        changeFrequency: "monthly",
        priority: 0.85,
      });
    }
  }

  return entries;
}
