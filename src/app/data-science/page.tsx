import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Flame, Play, Sliders } from "lucide-react";
import { ARENA_MODULES, type ArenaModule } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Data Science, Probability & Statistical Intuition Labs",
  description:
    "Interactive visual laboratories and seeded drills for exploratory data analysis, Central Limit Theorem, Bayes' theorem, leverage outliers, statistical power, A/B peeking, least squares, and PCA.",
  alternates: { canonical: "/data-science" },
  openGraph: {
    title: "Data Science, Probability & Statistical Intuition Labs | Ozzy Tutorials Arena",
    description:
      "Simulate Bayes' base-rate traps, CLT sampling, A/B peeking inflation, OLS leverage outliers, least squares geometry, and PCA variance.",
    url: "/data-science",
  },
};

function ModuleCard({ mod }: { mod: ArenaModule }) {
  const badgeStyle =
    mod.track === "data-science"
      ? "border-ozzy-green/35 bg-ozzy-green/10 text-ozzy-green"
      : "border-ozzy-coral/35 bg-ozzy-coral/10 text-ozzy-coral";
  return (
    <div className="ozzy-panel rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-ozzy-cyan/45 transition-colors">
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className={`rounded-md border px-2 py-0.5 text-[11px] font-mono font-semibold ${badgeStyle}`}>
            {mod.id} · {mod.trackLabel}
          </span>
          <span className="text-[11px] font-mono text-ozzy-green">{mod.phaseLabel}</span>
        </div>
        <h3 className="font-display text-lg font-semibold text-white">{mod.title}</h3>
        <p className="text-xs sm:text-sm text-ozzy-dim/85 leading-relaxed">{mod.subtitle}</p>
        <div className="flex flex-wrap gap-1.5">
          {mod.skills.map((skill) => (
            <span
              key={skill}
              className="rounded-md bg-white/5 border border-white/10 px-2 py-0.5 text-[11px] text-ozzy-dim"
            >
              {skill}
            </span>
          ))}
        </div>
      </div>
      {mod.labPath && mod.drillPath && (
        <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-2">
          <Link
            href={mod.labPath}
            className="inline-flex items-center gap-1.5 rounded-lg bg-ozzy-cyan/15 border border-ozzy-cyan/45 px-3 py-1.5 text-xs font-semibold text-ozzy-cyan hover:bg-ozzy-cyan hover:text-black transition-colors"
          >
            <Sliders className="w-3.5 h-3.5" />
            Open Visual Lab
          </Link>
          <Link
            href={mod.drillPath}
            className="inline-flex items-center gap-1.5 rounded-lg bg-ozzy-green/15 border border-ozzy-green/45 px-3 py-1.5 text-xs font-semibold text-ozzy-green hover:bg-ozzy-green hover:text-black transition-colors"
          >
            <Play className="w-3.5 h-3.5" />
            Start Drill
          </Link>
        </div>
      )}
    </div>
  );
}

const FOUNDATION_LINKS = [
  {
    title: "Least Squares & Regression Geometry",
    desc: "Compare normal equations vs QR conditioning, polynomial fitting, and weighted residuals.",
    href: "/linear-algebra/least-squares",
  },
  {
    title: "SVD & Pseudoinverses",
    desc: "Connect low-rank approximation, Eckart–Young error, and minimum-norm least squares.",
    href: "/linear-algebra/svd",
  },
  {
    title: "Principal Component Analysis (PCA)",
    desc: "Compare centering vs standardization, covariance vs SVD agreement, and scree plots.",
    href: "/linear-algebra/pca",
  },
  {
    title: "PCA Reduction Case Study",
    desc: "Walk through an integrated synthetic dimensionality-reduction example with prediction checks.",
    href: "/linear-algebra/applications#pca-reduction",
  },
  {
    title: "Reproducible Python Notebooks",
    desc: "Download clean Jupyter notebooks for least squares, SVD, PCA, and numerical linear algebra.",
    href: "/linear-algebra/python",
  },
  {
    title: "Daily Intuition Challenge",
    desc: "Test your cross-topic intuition in a 3-round daily quantitative challenge.",
    href: "/daily",
  },
];

export default function DataScienceHubPage() {
  const dsModules = ARENA_MODULES.filter((m) => m.track === "data-science");
  const bridgeModules = ARENA_MODULES.filter((m) => m.track === "bridge");

  return (
    <article className="space-y-8 pb-10">
      <header className="ozzy-panel rounded-2xl p-6 sm:p-8 space-y-4">
        <div className="inline-flex items-center gap-2 rounded-full border border-ozzy-green/40 bg-ozzy-green/10 px-2.5 py-0.5 text-xs font-mono text-ozzy-green">
          Probability · Statistics · Linear Algebra Bridge
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-white leading-tight">
          Data Science, Probability &amp; Statistical Intuition Hub
        </h1>
        <p className="max-w-3xl text-sm sm:text-base text-ozzy-dim/90 leading-relaxed">
          Build intuition for uncertainty, sampling noise, outliers, hypothesis testing, and the
          linear algebra engine behind regression and dimensionality reduction. Every lab runs
          locally in your browser with no login or tracking.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link
            href="/lab/bayes-base-rate"
            className="inline-flex items-center gap-2 rounded-xl bg-ozzy-green px-4 py-2.5 text-sm font-semibold text-black hover:bg-white transition-colors"
          >
            Start with Bayes Lab <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/daily"
            className="inline-flex items-center gap-2 rounded-xl border border-ozzy-cyan/40 bg-ozzy-cyan/10 px-4 py-2.5 text-sm font-semibold text-ozzy-cyan hover:bg-ozzy-cyan/20 transition-colors"
          >
            <Flame className="w-4 h-4" />
            Daily Challenge
          </Link>
          <Link
            href="/videos"
            className="inline-flex items-center gap-2 rounded-xl border border-ozzy-coral/40 bg-ozzy-coral/10 px-4 py-2.5 text-sm font-semibold text-ozzy-coral hover:bg-ozzy-coral/20 transition-colors"
          >
            <Play className="w-4 h-4" />
            Video Labs
          </Link>
          <Link
            href="/linear-algebra"
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-white hover:border-ozzy-cyan transition-colors"
          >
            <BookOpen className="w-4 h-4" />
            Linear Algebra Hub
          </Link>
        </div>
      </header>

      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
            Core Data Science Labs &amp; Seeded Drills ({dsModules.length})
          </h2>
          <p className="text-sm text-ozzy-dim/85">
            Paired interactive sandboxes and 5-question parameterized drills covering EDA,
            Bayesian reasoning, correlation vs. leverage, A/B testing decisions, confidence
            intervals, and ROC vs. Precision–Recall curves.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {dsModules.map((mod) => (
            <ModuleCard key={mod.id} mod={mod} />
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
            Linear Algebra ↔ Data Science Bridge ({bridgeModules.length})
          </h2>
          <p className="text-sm text-ozzy-dim/85">
            See directly how scatter residuals become orthogonal projections and how maximum
            variance aligns with eigenvectors and singular vectors.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {bridgeModules.map((mod) => (
            <ModuleCard key={mod.id} mod={mod} />
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
          Mathematical Foundations &amp; Python Experiments
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {FOUNDATION_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="ozzy-panel rounded-2xl p-5 space-y-2 hover:border-ozzy-cyan/50 transition-colors"
            >
              <h3 className="font-display text-base font-semibold text-ozzy-cyan">
                {item.title} →
              </h3>
              <p className="text-xs sm:text-sm text-ozzy-dim/85 leading-relaxed">{item.desc}</p>
            </Link>
          ))}
        </div>
      </section>
    </article>
  );
}
