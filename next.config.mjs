import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const isCapacitor = process.env.NEXT_BUILD_TARGET === "capacitor";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: __dirname,
  ...(isCapacitor
    ? {
        output: "export",
        images: { unoptimized: true },
        env: { NEXT_PUBLIC_BUILD_TARGET: "capacitor" },
      }
    : {}),
};

export default nextConfig;
