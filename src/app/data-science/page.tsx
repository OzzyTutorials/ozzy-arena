import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Download, Flame, Play, Sliders } from "lucide-react";
import { pilots } from "@/lib/pilots";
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

const DS_NOTEBOOKS = [
  {
    id: "bayesian-ab-fdr",
    title: "Bayesian Base-Rate, A/A Peeking, Wilson CIs & FDR",
    desc: "Verify the 9.0% posterior trap, peeking false-positive inflation, Wald vs. Wilson 0/20 bounds, FWER, and Benjamini–Hochberg gap rescue.",
    tools: "NumPy · SciPy · Matplotlib",
  },
  {
    id: "logistic-roc-pr",
    title: "Logistic Sigmoid, ROC vs. PR & Cost-Optimal Thresholds",
    desc: "Check overflow-safe sigmoid at z = ±1000, ROC-AUC invariance vs. PR-AUC collapse at 1% prevalence, and Bayes cutoff C_FP / (C_FP + C_FN).",
    tools: "NumPy · SciPy · scikit-learn",
  },
  {
    id: "optimization-conditioning",
    title: "Optimization Conditioning & Heavy-Ball Momentum",
    desc: "Inspect rotated quadratic Hessians, the η > 2/λ₁ divergence cliff, optimal contraction (κ−1)/(κ+1), and momentum speedup.",
    tools: "NumPy · Matplotlib",
  },
  {
    id: "regularization-bias-variance",
    title: "Bias–Variance, Ridge vs. Lasso & CV Leakage",
    desc: "Verify QR polynomial Bias² + Variance + σ², 2D Ridge/Lasso soft-threshold KKT checks, and clean Pipeline vs. leaky SelectKBest CV.",
    tools: "NumPy · SciPy · scikit-learn",
  },
];

const DS_NOTEBOOKS_DIR = "/data-science/notebooks/";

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

  if (pilots) {
    return (
      <article className="catalog ds-hub">
        <header className="ds-intro">
          <div className="eyebrow">Probability · Statistics · Machine Learning</div>
          <h1>Data Science &amp; Statistical Intuition</h1>
          <p>
            Test base-rate traps, sampling variability, leverage outliers, confidence intervals,
            false-discovery control, and generalization error directly in your browser.
          </p>
          <div className="set">
            <Link className="cta" href="/lab/bayes-base-rate">Start with Bayes Lab →</Link>
            <Link href="/lab/ridge-lasso-geometry">Ridge vs. Lasso</Link>
            <Link href="/lab/bias-variance-cv">Bias–Variance &amp; CV</Link>
            <Link href="/videos">Video companions</Link>
            <Link href="/daily">Daily challenge</Link>
          </div>
        </header>

        <section className="ds-section">
          <h2>Probability &amp; statistical inference</h2>
          <p className="note">
            Paired visual laboratories and 5-question parameterized drills covering EDA, Bayesian
            reasoning, correlation vs. leverage, A/B testing decisions, confidence intervals,
            classification curves, and multiple testing.
          </p>
          {dsModules.map((mod) => (
            <article key={mod.id} id={mod.id}>
              <div>
                <p className="fine">{mod.id} · {mod.skills.slice(0, 3).join(" · ")}</p>
                <h3>{mod.title}</h3>
                <p>{mod.subtitle}</p>
              </div>
              <div className="set">
                {mod.labPath && <Link href={mod.labPath}>Explore →</Link>}
                {mod.drillPath && <Link href={mod.drillPath}>Practice</Link>}
              </div>
            </article>
          ))}
        </section>

        <section className="ds-section">
          <h2>Linear Algebra ↔ Data Science bridge</h2>
          <p className="note">
            See how scatter residuals become orthogonal projections and how maximum variance aligns
            with eigenvectors, singular vectors, conditioning, and regularization.
          </p>
          {bridgeModules.map((mod) => (
            <article key={mod.id} id={mod.id}>
              <div>
                <p className="fine">{mod.id} · {mod.skills.slice(0, 3).join(" · ")}</p>
                <h3>{mod.title}</h3>
                <p>{mod.subtitle}</p>
              </div>
              <div className="set">
                {mod.labPath && <Link href={mod.labPath}>Explore →</Link>}
                {mod.drillPath && <Link href={mod.drillPath}>Practice</Link>}
              </div>
            </article>
          ))}
        </section>

        <section className="ds-section" id="notebooks">
          <h2>Reproducible Python notebooks</h2>
          <p className="note">
            Four deterministic Jupyter notebooks (nbformat 4, zero precomputed outputs, Python 3.13
            verification assertions) mirroring the interactive labs. Desktop Python asset (.ipynb) —
            download on a computer with JupyterLab.
          </p>
          {DS_NOTEBOOKS.map((nb) => (
            <article key={nb.id}>
              <div>
                <p className="fine">{nb.tools}</p>
                <h3>{nb.title}</h3>
                <p>{nb.desc}</p>
              </div>
              <div className="set">
                <a download href={`${DS_NOTEBOOKS_DIR}${nb.id}.ipynb`}>{nb.id}.ipynb ↓</a>
              </div>
            </article>
          ))}
          <div className="set ds-nb-foot">
            <a download href={`${DS_NOTEBOOKS_DIR}requirements.txt`}>Download requirements.txt ↓</a>
            <Link href="/linear-algebra/python">Linear Algebra Python notebooks →</Link>
          </div>
        </section>

        <section className="pathways">
          <h2>Mathematical foundations</h2>
          <div className="pathwayGrid">
            {FOUNDATION_LINKS.map((item) => (
              <div key={item.href}>
                <h3><Link href={item.href}>{item.title} →</Link></h3>
                <p>{item.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </article>
    );
  }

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

      <section className="ozzy-panel rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
            Reproducible Data Science &amp; ML Math Python Notebooks ({DS_NOTEBOOKS.length})
          </h2>
          <p className="text-sm text-ozzy-dim/85">
            Four clean, deterministic Jupyter notebooks (<code>nbformat: 4</code>, zero precomputed
            outputs, Python 3.13 verification assertions) mirroring the math behind the interactive labs.
          </p>
          <p className="sm:hidden text-xs font-mono text-ozzy-dim">
            Desktop Python asset (.ipynb) — download on a computer with JupyterLab.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {DS_NOTEBOOKS.map((nb) => (
            <a
              key={nb.id}
              download
              href={`${DS_NOTEBOOKS_DIR}${nb.id}.ipynb`}
              className="group min-h-[44px] rounded-xl border border-white/15 bg-black/40 p-4 flex flex-col justify-between gap-3 hover:border-ozzy-cyan/60 transition-colors"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-sm sm:text-base font-semibold text-white group-hover:text-ozzy-cyan transition-colors">
                    {nb.title}
                  </h3>
                  <Download className="w-4 h-4 shrink-0 text-ozzy-cyan mt-0.5" aria-hidden="true" />
                </div>
                <p className="text-xs text-ozzy-dim/85 leading-relaxed">{nb.desc}</p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                <span className="text-[11px] font-mono text-ozzy-green">{nb.tools}</span>
                <span className="text-[11px] font-mono text-ozzy-cyan break-all">
                  {nb.id}.ipynb
                </span>
              </div>
            </a>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10 text-xs sm:text-sm text-ozzy-dim/90">
          <p className="max-w-2xl">
            Run locally in a dedicated Python 3.13 environment with{" "}
            <code className="text-ozzy-cyan">python -m pip install -r requirements.txt</code> and{" "}
            <code className="text-ozzy-cyan">python -m jupyter lab</code>.
          </p>
          <a
            download
            href={`${DS_NOTEBOOKS_DIR}requirements.txt`}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-ozzy-cyan/45 bg-ozzy-cyan/10 px-3.5 py-2 text-xs font-mono font-semibold text-ozzy-cyan hover:bg-ozzy-cyan hover:text-black transition-colors"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            requirements.txt
          </a>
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
