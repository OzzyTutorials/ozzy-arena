import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ozzy Tutorials Arena — Interactive Linear Algebra & Data Science Labs",
    short_name: "Ozzy Arena",
    description:
      "Zero-login interactive Linear Algebra, Probability, Statistics, and Data Science visual labs, seeded drills, Python notebooks, and daily intuition challenges.",
    start_url: "/",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    icons: [
      { src: "/favicon.ico", sizes: "32x32", type: "image/x-icon" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
