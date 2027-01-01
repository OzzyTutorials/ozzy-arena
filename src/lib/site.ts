export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
  "https://www.ozzytutorials.com";

export const SITE_DISPLAY = SITE_URL.replace(/^https?:\/\//, "");
