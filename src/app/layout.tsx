import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Montserrat } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";
import { AppShell } from "@/components/shell/AppShell";

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-montserrat",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://ozzytutorials.com"),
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
      "10 interactive dark-mode visual labs + 10 infinite seeded drills for Linear Algebra, Probability, Statistics, and Data Science. Zero-login & Canvas LMS embeddable.",
    url: "https://ozzytutorials.com",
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
  url: "https://ozzytutorials.com",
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
      lang="en"
      className={`dark ${montserrat.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="font-sans antialiased bg-black text-white selection:bg-ozzy-cyan/30 selection:text-white">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
