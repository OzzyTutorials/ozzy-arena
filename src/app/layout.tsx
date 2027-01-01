import type { Metadata } from "next";
import localFont from "next/font/local";
import "katex/dist/katex.min.css";
import "./globals.css";
import "./pilots.css";
import { ThemeBoot } from "@/components/pilot/Appearance";
import { pilots } from "@/lib/pilots";

const sourceSans=localFont({
  src:[{path:"./fonts/source-sans-3-regular.woff2",weight:"400"},{path:"./fonts/source-sans-3-bold.woff2",weight:"700"}],
  variable:"--font-source",display:"swap",preload:false,adjustFontFallback:false
});
import { AppShell } from "@/components/shell/AppShell";
import { ArenaTelemetry } from "@/components/shell/ArenaTelemetry";
import { SITE_URL } from "@/lib/site";

const montserrat = localFont({
  src: "./fonts/montserrat-latin.woff2",
  weight: "500 700",
  style: "normal",
  display: "swap",
  variable: "--font-montserrat",
  fallback: ["system-ui", "-apple-system", "Segoe UI", "Roboto", "Arial", "sans-serif"],
});

const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  weight: "400 700",
  style: "normal",
  display: "swap",
  variable: "--font-inter",
  fallback: ["system-ui", "-apple-system", "Segoe UI", "Roboto", "Arial", "sans-serif"],
});

const jetbrainsMono = localFont({
  src: "./fonts/jetbrains-mono-latin.woff2",
  weight: "400 600",
  style: "normal",
  display: "swap",
  adjustFontFallback: false,
  variable: "--font-jetbrains-mono",
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "Liberation Mono", "monospace"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "32x32", type: "image/x-icon" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  title: {
    default: "Ozzy Tutorials Arena — Interactive Linear Algebra & Data Science Labs",
    template: "%s | Ozzy Tutorials Arena",
  },
  description:
    "Mathematics wasn't meant to be memorized—it was meant to be seen. Zero-login interactive Linear Algebra, Probability, Statistics, and Data Science visual labs, seeded parameterized drills, and daily intuition challenges.",
  keywords: [
    "linear algebra visualizer",
    "matrix transformation interactive",
    "eigenvalues visualizer",
    "bayes theorem base rate fallacy simulator",
    "central limit theorem monte carlo",
    "ab testing peeking simulator",
    "svd pca interactive",
    "least squares orthogonal projection",
    "quant interview probability practice",
    "data science statistics drills",
    "Ozzy Tutorials",
  ],
  openGraph: {
    type: "website",
    siteName: "Ozzy Tutorials Arena",
    title: "Ozzy Tutorials Arena — Interactive Linear Algebra & Data Science Labs",
    description:
      "Interactive visual labs and reproducible practice for Linear Algebra, Probability, Statistics, and Data Science. No login required.",
    url: SITE_URL,
  },
  twitter: {
    card: "summary_large_image",
    creator: "@OzzyTutorials",
    title: "Ozzy Tutorials Arena — Visual Linear Algebra & Data Science",
    description:
      "Drag basis vectors, expose base-rate fallacies, simulate A/B peeking traps, and sharpen your quantitative intuition daily.",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Ozzy Tutorials Arena",
  url: SITE_URL,
  applicationCategory: "EducationalApplication",
  operatingSystem: "Any",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
  creator: {
    "@type": "Organization",
    name: "Ozzy Tutorials",
    sameAs: ["https://www.youtube.com/@OzzyTutorials"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en" suppressHydrationWarning
      className={`dark ${sourceSans.variable} ${montserrat.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <head>{pilots&&<ThemeBoot/>}</head>
      <body className="font-sans antialiased bg-ozzy-bg text-ozzy-ink selection:bg-ozzy-cyan/30 selection:text-white">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <AppShell>{children}</AppShell>
        <ArenaTelemetry />
      </body>
    </html>
  );
}
