export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
  "https://ozzy-arena.vercel.app";

export const SITE_DISPLAY = SITE_URL.replace(/^https?:\/\//, "");
