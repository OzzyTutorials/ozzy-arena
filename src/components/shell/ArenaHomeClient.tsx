"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  Flame,
  Layers,
  Play,
  Sliders,
  Target,
} from "lucide-react";
import { ARENA_MODULES, type TrackId } from "@/lib/catalog";
import { useArenaProgress } from "@/lib/progressStore";

type FilterTab = "all" | TrackId;

const LA_PATHWAYS = [
  {
    phase: "Phase I · Foundations & Systems",
    accent: "text-ozzy-cyan border-ozzy-cyan/30 bg-ozzy-cyan/5",
    description: "Build geometric intuition for vectors, elimination, matrix arithmetic, and planar maps.",
    links: [
      { label: "Start diagnostic", href: "/linear-algebra/start" },
      { label: "Study guides (9)", href: "/linear-algebra/learn" },
      { label: "Vectors & span", href: "/linear-algebra/vectors" },
      { label: "Systems & RREF", href: "/linear-algebra/systems" },
      { label: "Matrix arithmetic", href: "/linear-algebra/matrices" },
      { label: "Transformations", href: "/linear-algebra/transformations" },
      { label: "CT scanner", href: "/linear-algebra/scanner" },
    ],
  },
  {
    phase: "Phase II · Structural Linear Algebra",
    accent: "text-ozzy-green border-ozzy-green/30 bg-ozzy-green/5",
    description: "Move from concrete grids to determinants, factorizations, subspaces, bases, and rank-nullity.",
    links: [
      { label: "Determinants", href: "/linear-algebra/determinants" },
      { label: "LU factorization", href: "/linear-algebra/factorization" },
      { label: "Markov chains", href: "/linear-algebra/markov-chains" },
      { label: "Vector spaces", href: "/linear-algebra/vector-spaces" },
      { label: "Bases & dimension", href: "/linear-algebra/bases" },
      { label: "Fundamental subspaces", href: "/linear-algebra/fundamental-subspaces" },
      { label: "Reasoning challenges (24)", href: "/linear-algebra/challenges" },
    ],
  },
  {
    phase: "Phase III · Geometry, Spectral & Data",
    accent: "text-ozzy-coral border-ozzy-coral/30 bg-ozzy-coral/5",
    description: "Connect inner products, QR, least squares, spectral theory, SVD, and PCA to real computation.",
    links: [
      { label: "Inner products", href: "/linear-algebra/inner-products" },
      { label: "Orthogonality", href: "/linear-algebra/orthogonality" },
      { label: "Gram–Schmidt & QR", href: "/linear-algebra/qr-factorization" },
      { label: "Least squares", href: "/linear-algebra/least-squares" },
      { label: "Eigenvalues", href: "/linear-algebra/eigenvalues" },
      { label: "Spectral theorem", href: "/linear-algebra/spectral-theorem" },
      { label: "SVD & pseudoinverse", href: "/linear-algebra/svd" },
      { label: "PCA", href: "/linear-algebra/pca" },
      { label: "Applications (16)", href: "/linear-algebra/applications" },
      { label: "Python notebooks (13)", href: "/linear-algebra/python" },
    ],
  },
];

export function ArenaHomeClient() {
  const [filter, setFilter] = useState<FilterTab>("all");
  const { progress, hydrated, summary } = useArenaProgress();

  const filteredModules =
    filter === "all"
      ? ARENA_MODULES
      : ARENA_MODULES.filter((m) => m.track === filter);

  const laCount = ARENA_MODULES.filter((m) => m.track === "linear-algebra").length;
  const dsCount = ARENA_MODULES.filter((m) => m.track === "data-science").length;
  const bridgeCount = ARENA_MODULES.filter((m) => m.track === "bridge").length;

  const tabs: { id: FilterTab; label: string }[] = [
    { id: "all", label: `All Modules (${ARENA_MODULES.length})` },
    { id: "linear-algebra", label: `Linear Algebra (${laCount})` },
    { id: "data-science", label: `Data Science (${dsCount})` },
    { id: "bridge", label: `LA ↔ DS Bridge (${bridgeCount})` },
  ];

  return (
    <div className="space-y-8">
      {/* Hero Section */}
      <section className="ozzy-panel rounded-2xl p-6 sm:p-8 relative overflow-hidden">
        <div
          className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full blur-3xl opacity-20"
          style={{ background: "radial-gradient(circle, #00D9FF 0%, transparent 70%)" }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full blur-3xl opacity-15"
          style={{ background: "radial-gradient(circle, #00FF88 0%, transparent 70%)" }}
        />

        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex flex-wrap items-center gap-2 text-xs font-mono">
            <span className="rounded-full border border-ozzy-green/40 bg-ozzy-green/10 px-2.5 py-0.5 text-ozzy-green">
              19-topic curriculum · {ARENA_MODULES.length} interactive labs · 17 notebooks
            </span>
            <span className="rounded-full border border-ozzy-cyan/30 bg-ozzy-cyan/10 px-2.5 py-0.5 text-ozzy-cyan">
              No login required
            </span>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-tight">
            Visual Quantitative,{" "}
            <span className="text-ozzy-cyan">Linear Algebra</span> &amp;{" "}
            <span className="text-ozzy-green">Data Science</span> Arena
          </h1>

          <p className="text-sm sm:text-base text-ozzy-dim/90 leading-relaxed">
            <em>&ldquo;Mathematics wasn&apos;t meant to be memorized—it was meant to be seen.&rdquo;</em>{" "}
            Drag basis vectors, inspect SVD and PCA geometry, expose base-rate fallacies across
            1,000 simulated people, and sharpen your intuition with exact solvers, reproducible
            Python notebooks, and seeded practice built for independent study.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/linear-algebra"
              className="inline-flex items-center gap-2 rounded-xl bg-ozzy-green px-4 py-2.5 text-sm font-semibold text-black hover:bg-white transition-colors"
            >
              Explore Linear Algebra <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/linear-algebra/learn"
              className="inline-flex items-center gap-2 rounded-xl border border-ozzy-cyan px-4 py-2.5 text-sm font-semibold text-ozzy-cyan hover:bg-ozzy-cyan/10 transition-colors"
            >
              <BookOpen className="w-4 h-4" />
              Study Guides
            </Link>
            <Link
              href="/data-science"
              className="inline-flex items-center gap-2 rounded-xl border border-ozzy-green/45 bg-ozzy-green/10 px-4 py-2.5 text-sm font-semibold text-ozzy-green hover:bg-ozzy-green/20 transition-colors"
            >
              <Compass className="w-4 h-4" />
              Data Science Hub
            </Link>
            <Link
              href="/videos"
              className="inline-flex items-center gap-2 rounded-xl border border-ozzy-coral/45 bg-ozzy-coral/10 px-4 py-2.5 text-sm font-semibold text-ozzy-coral hover:bg-ozzy-coral/20 transition-colors"
            >
              <Play className="w-4 h-4" />
              Video Labs
            </Link>
            <Link
              href="/daily"
              className="inline-flex items-center gap-2 rounded-xl bg-ozzy-cyan px-4 py-2.5 text-sm font-semibold text-black shadow-glow-cyan hover:bg-white transition-colors"
            >
              <Flame className="w-4 h-4" />
              Daily Challenge
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Local Progress & Classroom Utility Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="ozzy-panel rounded-xl p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-ozzy-coral/15 border border-ozzy-coral/35 flex items-center justify-center text-ozzy-coral">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-ozzy-dim/70">
              Daily Streak
            </div>
            <div className="font-mono text-xl font-bold text-white tabular-nums">
              {hydrated ? `${summary.dailyStreak}d` : "—"}
            </div>
          </div>
        </div>

        <div className="ozzy-panel rounded-xl p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-ozzy-cyan/15 border border-ozzy-cyan/35 flex items-center justify-center text-ozzy-cyan">
            <Target className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-ozzy-dim/70">
              Practice answers correct
            </div>
            <div className="font-mono text-xl font-bold text-white tabular-nums">
              {hydrated ? `${summary.totalCorrect}/${summary.totalAttempts}` : "—"}
            </div>
          </div>
        </div>

        <div className="ozzy-panel rounded-xl p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-ozzy-green/15 border border-ozzy-green/35 flex items-center justify-center text-ozzy-green">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-ozzy-dim/70">
              Overall Accuracy
            </div>
            <div className="font-mono text-xl font-bold text-white tabular-nums">
              {hydrated && summary.totalAttempts > 0 ? `${summary.accuracy}%` : "Ready"}
            </div>
          </div>
        </div>

        <div className="ozzy-panel rounded-xl p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-white/10 border border-white/20 flex items-center justify-center text-white">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-ozzy-dim/70">
              Explore together
            </div>
            <div className="text-xs font-medium text-ozzy-cyan mt-0.5">
              Share links and stage mode
            </div>
          </div>
        </div>
      </section>

      {/* Complete Learning Pathways (Linear Algebra Phases I–III + Data Science Hub) */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-semibold text-white">
              Complete Learning Pathways
            </h2>
            <p className="text-xs sm:text-sm text-ozzy-dim/85 mt-1">
              Full Linear Algebra curriculum from vectors to SVD and PCA, paired with 16 integrated
              applications, 24 reasoning challenges, and 13 clean Python notebooks.
            </p>
          </div>
          <Link
            href="/linear-algebra/learn"
            className="text-xs sm:text-sm text-ozzy-cyan hover:underline whitespace-nowrap"
          >
            Browse all study guides →
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {LA_PATHWAYS.map((pathway) => (
            <div key={pathway.phase} className="ozzy-panel rounded-2xl p-5 space-y-3 flex flex-col">
              <div className="space-y-1.5">
                <span className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-mono font-semibold ${pathway.accent}`}>
                  {pathway.phase}
                </span>
                <p className="text-xs sm:text-sm text-ozzy-dim/85 leading-relaxed">
                  {pathway.description}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {pathway.links.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-white hover:border-ozzy-cyan hover:text-ozzy-cyan transition-colors"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="ozzy-panel-green rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-wider text-ozzy-green">
              Data Science · Probability · LA ↔ DS Bridge
            </div>
            <h3 className="font-display text-base sm:text-lg font-semibold text-white">
              Statistical Intuition &amp; Machine Learning Foundations
            </h3>
            <p className="text-xs sm:text-sm text-ozzy-dim/90">
              Explore Bayes&apos; theorem, Central Limit Theorem, high-leverage outliers, A/B peeking
              traps, Least Squares projections, and PCA in one focused hub.
            </p>
          </div>
          <Link
            href="/data-science"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-ozzy-green px-4 py-2.5 text-sm font-semibold text-black hover:bg-white transition-colors whitespace-nowrap shrink-0"
          >
            Explore Data Science Hub <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* Filter Tabs + Module Catalog */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-lg sm:text-xl font-semibold text-white">
            Interactive Labs &amp; Parameterized Drill Arenas
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  filter === tab.id
                    ? "bg-ozzy-cyan text-black font-semibold"
                    : "border border-white/15 bg-white/5 text-ozzy-dim hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredModules.map((mod) => {
            const isLive = mod.status === "live";
            const drillRec = mod.drillSlug ? progress.drills[mod.drillSlug] : undefined;
            const trackBadgeColor =
              mod.track === "linear-algebra"
                ? "border-ozzy-cyan/35 bg-ozzy-cyan/10 text-ozzy-cyan"
                : mod.track === "data-science"
                ? "border-ozzy-green/35 bg-ozzy-green/10 text-ozzy-green"
                : "border-ozzy-coral/35 bg-ozzy-coral/10 text-ozzy-coral";

            return (
              <div
                key={mod.id}
                className={`ozzy-panel rounded-2xl p-5 flex flex-col justify-between gap-4 transition-all ${
                  isLive
                    ? "hover:border-ozzy-cyan/45 hover:shadow-glow-cyan"
                    : "opacity-65 border-white/10"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-mono font-semibold ${trackBadgeColor}`}
                      >
                        {mod.id} · {mod.trackLabel}
                      </span>
                      {hydrated && drillRec && drillRec.attempts > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-ozzy-green/40 bg-ozzy-green/15 px-2 py-0.5 text-[11px] text-ozzy-green font-medium">
                          <CheckCircle2 className="w-3 h-3" /> Practiced
                        </span>
                      )}
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-mono ${
                        isLive ? "text-ozzy-green" : "text-ozzy-dim/60"
                      }`}
                    >
                      {!isLive && <Clock className="w-3 h-3" />}
                      {mod.phaseLabel}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display text-lg font-semibold text-white">
                      {mod.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-ozzy-dim/85 mt-1 leading-relaxed">
                      {mod.subtitle}
                    </p>
                  </div>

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
                  {mod.videoTieIn && (
                    <div>
                      <a
                        href={mod.youtubeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-md border border-ozzy-coral/35 bg-ozzy-coral/10 px-2.5 py-1 text-[11px] font-medium text-ozzy-coral hover:bg-ozzy-coral/20 transition-colors"
                      >
                        {mod.videoTieIn} <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                  {isLive && mod.labPath && mod.drillPath ? (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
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
                      {hydrated && drillRec && drillRec.attempts > 0 && (
                        <span className="font-mono text-[11px] text-ozzy-dim tabular-nums">
                          {drillRec.correct}/{drillRec.attempts} correct
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-xs text-ozzy-dim/60 italic">
                      In development
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
