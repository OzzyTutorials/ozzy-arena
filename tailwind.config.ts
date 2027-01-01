import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ozzy: {
          stage: "#030509",
          bg: "#070A10",
          panel: "#0D121C",
          elevated: "#141C2B",
          ink: "#ECF2FA",
          cyan: "#00D9FF",
          coral: "#FF5C8A",
          green: "#00FF88",
          amber: "#FFCD72",
          muted: "#64748B",
          dim: "#9FB0C7",
        },
      },
      fontFamily: {
        display: ["var(--font-montserrat)", "sans-serif"],
        sans: ["var(--font-inter)", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "monospace"],
      },
      boxShadow: {
        "glow-cyan": "0 0 18px rgba(0, 217, 255, 0.18)",
        "glow-green": "0 0 18px rgba(0, 255, 136, 0.18)",
        "glow-coral": "0 0 18px rgba(255, 92, 138, 0.18)",
      },
    },
  },
  plugins: [],
};

export default config;
