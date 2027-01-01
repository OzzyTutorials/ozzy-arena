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
  Play,
  Sliders,
  Target,
} from "lucide-react";
import { HeroInteractiveStage } from "@/components/math/HeroInteractiveStage";
import { ARENA_MODULES, type TrackId } from "@/lib/catalog";
import { useArenaProgress } from "@/lib/progressStore";

type FilterTab = "all" | TrackId;

const LA_PATHWAYS = [
  {
    phase: "Phase I · Foundations & Systems",
    dot: "bg-ozzy-cyan",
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
    dot: "bg-ozzy-green",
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
    dot: "bg-ozzy-coral",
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

  const hasProgress = hydrated && (summary.totalAttempts > 0 || summary.dailyStreak > 0);

  const filteredModules =
    filter === "all"
      ? ARENA_MODULES
      : ARENA_MODULES.filter((m) => m.track === filter);

  const laCount = ARENA_MODULES.filter((m) => m.track === "linear-algebra").length;
  const dsCount = ARENA_MODULES.filter((m) => m.track === "data-science").length;
  const bridgeCount = ARENA_MODULES.filter((m) => m.track === "bridge").length;

  const tabs: { id: FilterTab; label: string }[] = [
    { id: "all", label: `All (${ARENA_MODULES.length})` },
    { id: "linear-algebra", label: `Linear Algebra (${laCount})` },
    { id: "data-science", label: `Data Science (${dsCount})` },
    { id: "bridge", label: `LA ↔ DS Bridge (${bridgeCount})` },
  ];

  return (
    <div className="space-y-10">
      {/* Asymmetric Interactive Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center pt-1">
        <div className="lg:col-span-6 space-y-5 min-w-0">
          <div className="inline-flex flex-wrap items-center gap-2 text-[11px] font-mono text-ozzy-dim">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-ozzy-panel px-2.5 py-1">
              <span className="h-1.5 w-1.5 rounded-full bg-ozzy-green" aria-hidden="true" />
              19 topics · {ARENA_MODULES.length} visual labs · 17 notebooks · Zero login
            </span>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl xl:text-[44px] font-bold tracking-tight text-ozzy-ink leading-[1.12]">
            Visual Quantitative,{" "}
            <span className="text-ozzy-cyan">Linear Algebra &amp; Data Science</span>{" "}
            Arena
          </h1>

          <p className="text-sm sm:text-[15px] text-ozzy-dim leading-relaxed max-w-xl">
            <em className="text-ozzy-ink/90">&ldquo;Mathematics wasn&apos;t meant to be memorized—it was meant to be seen.&rdquo;</em>{" "}
            Drag live geometry, prove every claim with exact solvers and seeded drills, and run
            clean companion Python notebooks at your own pace.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href="#arena-catalog"
              className="inline-flex items-center gap-2 min-h-[44px] rounded-xl bg-ozzy-cyan px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-white transition-colors"
            >
              Explore Visual Labs <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </a>
            <Link
              href="/linear-algebra"
              className="inline-flex items-center gap-2 min-h-[44px] rounded-xl border border-white/15 bg-ozzy-elevated/80 px-4 py-2.5 text-sm font-semibold text-ozzy-ink hover:border-white/30 hover:bg-ozzy-elevated transition-colors"
            >
              Linear Algebra Curriculum
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-xs font-medium text-ozzy-dim">
            <Link
              href="/linear-algebra/learn"
              className="inline-flex items-center gap-1.5 hover:text-ozzy-ink transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5 text-ozzy-dim" aria-hidden="true" />
              Study Guides
            </Link>
            <Link
              href="/data-science"
              className="inline-flex items-center gap-1.5 hover:text-ozzy-ink transition-colors"
            >
              <Compass className="w-3.5 h-3.5 text-ozzy-green" aria-hidden="true" />
              Data Science Hub
            </Link>
            <Link
              href="/videos"
              className="inline-flex items-center gap-1.5 hover:text-ozzy-ink transition-colors"
            >
              <Play className="w-3.5 h-3.5 text-ozzy-coral" aria-hidden="true" />
              Video Labs
            </Link>
            <Link
              href="/daily"
              className="inline-flex items-center gap-1.5 hover:text-ozzy-ink transition-colors"
            >
              <Flame className="w-3.5 h-3.5 text-ozzy-cyan" aria-hidden="true" />
              Daily Challenge
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6 min-w-0">
          <HeroInteractiveStage />
        </div>
      </section>

      {/* Returning-learner progress strip (hidden for fresh visitors) */}
      {hasProgress && (
        <section
          aria-label="Your local practice progress"
          className="ozzy-panel rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm font-mono tabular-nums">
            <span className="inline-flex items-center gap-2 text-ozzy-ink">
              <Flame className="w-4 h-4 text-ozzy-coral" aria-hidden="true" />
              <span className="text-ozzy-dim">Streak</span>
              <strong>{summary.dailyStreak}d</strong>
            </span>
            <span className="inline-flex items-center gap-2 text-ozzy-ink">
              <Target className="w-4 h-4 text-ozzy-cyan" aria-hidden="true" />
              <span className="text-ozzy-dim">Solved</span>
              <strong>
                {summary.totalCorrect}/{summary.totalAttempts}
              </strong>
            </span>
            <span className="inline-flex items-center gap-2 text-ozzy-ink">
              <Award className="w-4 h-4 text-ozzy-green" aria-hidden="true" />
              <span className="text-ozzy-dim">Accuracy</span>
              <strong>{summary.totalAttempts > 0 ? `${summary.accuracy}%` : "—"}</strong>
            </span>
          </div>
          <Link
            href="/daily"
            className="text-xs font-medium text-ozzy-cyan hover:underline whitespace-nowrap"
          >
            Continue daily challenge →
          </Link>
        </section>
      )}

      {/* Interactive Module Catalog */}
      <section id="arena-catalog" className="space-y-5 scroll-mt-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-ozzy-ink tracking-tight">
              Interactive Labs &amp; Seeded Drill Arenas
            </h2>
            <p className="text-xs sm:text-sm text-ozzy-dim mt-1">
              Manipulate live geometry first, then verify intuition in a deterministic practice drill.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter modules by track">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={`min-h-[36px] rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  filter === tab.id
                    ? "border-white/20 bg-ozzy-elevated text-white"
                    : "border-white/[0.08] bg-transparent text-ozzy-dim hover:text-white hover:bg-white/[0.03]"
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
            const dotClass =
              mod.track === "linear-algebra"
                ? "bg-ozzy-cyan"
                : mod.track === "data-science"
                ? "bg-ozzy-green"
                : "bg-ozzy-coral";
            const visibleSkills = mod.skills.slice(0, 3);
            const extraSkills = Math.max(0, mod.skills.length - visibleSkills.length);

            return (
              <div
                key={mod.id}
                className={`ozzy-panel rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isLive
                    ? "hover:border-white/25 hover:bg-ozzy-panel"
                    : "opacity-65"
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-ozzy-dim">
                      <span className="inline-flex items-center gap-1.5">
                        <span className={`h-2 w-2 rounded-full ${dotClass}`} aria-hidden="true" />
                        <span className="text-ozzy-ink/90 font-semibold">{mod.id}</span>
                        <span aria-hidden="true" className="text-white/25">·</span>
                        <span>{mod.trackLabel}</span>
                      </span>
                      {hydrated && drillRec && drillRec.attempts > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-ozzy-green/35 bg-ozzy-green/10 px-1.5 py-0.5 text-[10px] text-ozzy-green font-medium">
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" /> Practiced
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-ozzy-muted shrink-0">
                      {!isLive && <Clock className="w-3 h-3" aria-hidden="true" />}
                      {mod.phaseLabel}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display text-[17px] font-semibold text-ozzy-ink leading-snug">
                      {mod.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-ozzy-dim mt-1 leading-relaxed">
                      {mod.subtitle}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {visibleSkills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-md bg-white/[0.03] border border-white/[0.08] px-2 py-0.5 text-[11px] text-ozzy-dim"
                      >
                        {skill}
                      </span>
                    ))}
                    {extraSkills > 0 && (
                      <span className="text-[11px] font-mono text-ozzy-muted px-1">
                        +{extraSkills}
                      </span>
                    )}
                    {mod.videoTieIn && (
                      <a
                        href={mod.youtubeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-ozzy-coral/30 bg-ozzy-coral/[0.07] px-2 py-0.5 text-[11px] font-medium text-ozzy-coral hover:bg-ozzy-coral/15 transition-colors"
                      >
                        {mod.videoTieIn} <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
                  {isLive && mod.labPath && mod.drillPath ? (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={mod.labPath}
                          className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg border border-ozzy-cyan/35 bg-ozzy-cyan/10 px-3 py-1.5 text-xs font-semibold text-ozzy-cyan hover:bg-ozzy-cyan hover:text-slate-950 transition-colors"
                        >
                          <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
                          Visual Lab
                        </Link>
                        <Link
                          href={mod.drillPath}
                          className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg border border-white/12 bg-ozzy-elevated/80 px-3 py-1.5 text-xs font-medium text-ozzy-ink hover:border-ozzy-green/45 hover:text-ozzy-green transition-colors"
                        >
                          <Play className="w-3.5 h-3.5" aria-hidden="true" />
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
                    <span className="text-xs text-ozzy-muted italic">
                      In development
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Complete Learning Pathways (Full Curriculum Index) */}
      <section className="space-y-4 pt-2 border-t border-white/[0.07]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-semibold text-ozzy-ink">
              Complete Learning Pathways
            </h2>
            <p className="text-xs sm:text-sm text-ozzy-dim mt-1">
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
                <span className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold text-ozzy-ink">
                  <span className={`h-2 w-2 rounded-full ${pathway.dot}`} aria-hidden="true" />
                  {pathway.phase}
                </span>
                <p className="text-xs sm:text-sm text-ozzy-dim leading-relaxed">
                  {pathway.description}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {pathway.links.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-xs text-ozzy-ink/90 hover:border-ozzy-cyan/50 hover:text-ozzy-cyan transition-colors"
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
            <h3 className="font-display text-base sm:text-lg font-semibold text-ozzy-ink">
              Statistical Intuition &amp; Machine Learning Foundations
            </h3>
            <p className="text-xs sm:text-sm text-ozzy-dim">
              Explore Bayes&apos; theorem, Central Limit Theorem, high-leverage outliers, A/B peeking
              traps, confidence intervals, ROC/PR, regularization, and bias–variance in one focused hub.
            </p>
          </div>
          <Link
            href="/data-science"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-ozzy-green px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-white transition-colors whitespace-nowrap shrink-0"
          >
            Explore Data Science Hub <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
