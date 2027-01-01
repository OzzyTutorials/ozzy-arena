import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";

interface LabHeaderProps {
  trackLabel: string;
  drillHref: string;
  drillLabel: string;
  title: string;
  subtitle: React.ReactNode;
  statePath: string;
  stageMode: boolean;
  onToggleStageMode: () => void;
  onReset?: () => void;
  resetLabel?: string;
}

export function LabHeader({
  trackLabel,
  drillHref,
  drillLabel,
  title,
  subtitle,
  statePath,
  stageMode,
  onToggleStageMode,
  onReset,
  resetLabel,
}: LabHeaderProps) {
  return (
    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-2.5">
      <div className="min-w-0 space-y-0.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono text-ozzy-dim">
          <span className="uppercase tracking-wider">{trackLabel}</span>
          <span className="text-white/25" aria-hidden="true">
            /
          </span>
          <Link
            href={drillHref}
            className="text-ozzy-green hover:underline inline-flex items-center gap-1 min-h-[24px]"
          >
            {drillLabel} <ArrowRight className="w-3 h-3" aria-hidden="true" />
          </Link>
        </div>
        <h1 className="font-display text-xl sm:text-2xl lg:text-[26px] font-bold text-ozzy-ink leading-tight tracking-tight">
          {title}
        </h1>
        <p className="text-xs sm:text-sm text-ozzy-dim max-w-3xl leading-snug">
          {subtitle}
        </p>
      </div>
      <div className="shrink-0 lg:pt-1">
        <ShareEmbedBar
          statePath={statePath}
          stageMode={stageMode}
          onToggleStageMode={onToggleStageMode}
          onReset={onReset}
          resetLabel={resetLabel}
        />
      </div>
    </div>
  );
}

interface LabProofDrawerProps {
  title: string;
  badge?: string;
  badgeTone?: "green" | "coral" | "neutral";
  children: React.ReactNode;
}

/**
 * Progressive-disclosure native <details> drawer: stays collapsed by default
 * to keep primary plots and controls uncluttered above the fold. In client-side
 * lab pages wrapped in <Suspense> around useSearchParams(), the drawer renders
 * post-hydration (while SSR unit tests render it directly).
 */
export function LabProofDrawer({
  title,
  badge,
  badgeTone = "green",
  children,
}: LabProofDrawerProps) {
  const badgeClass =
    badgeTone === "green"
      ? "border-ozzy-green/40 bg-ozzy-green/10 text-ozzy-green"
      : badgeTone === "coral"
      ? "border-ozzy-coral/40 bg-ozzy-coral/10 text-ozzy-coral"
      : "border-white/15 bg-ozzy-elevated text-ozzy-dim";

  return (
    <details className="ozzy-panel rounded-2xl group min-w-0">
      <summary className="cursor-pointer list-none select-none px-4 py-3 flex flex-wrap items-center justify-between gap-2 min-h-[44px] [&::-webkit-details-marker]:hidden">
        <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-display font-semibold text-ozzy-ink">
          <ChevronDown
            className="w-4 h-4 text-ozzy-dim transition-transform group-open:rotate-180 motion-reduce:transition-none shrink-0"
            aria-hidden="true"
          />
          {title}
        </span>
        {badge && (
          <span
            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-mono font-semibold tabular-nums ${badgeClass}`}
          >
            {badge}
          </span>
        )}
      </summary>
      <div className="px-4 pb-4 pt-3 border-t border-white/[0.07] space-y-4 min-w-0">
        {children}
      </div>
    </details>
  );
}
