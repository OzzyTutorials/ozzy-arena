"use client";

import { useContext, useEffect, useState } from "react";
import { EmbedPath } from "./AppShell";
import { Check, Link2, Maximize2, Minimize2, RotateCcw } from "lucide-react";
import { SITE_URL } from "@/lib/site";

interface ShareEmbedBarProps {
  /** Path + serialized query string representing current lab/drill state (without origin) */
  statePath: string;
  stageMode: boolean;
  onToggleStageMode: () => void;
  onReset?: () => void;
  resetLabel?: string;
}

export function ShareEmbedBar({
  statePath,
  stageMode,
  onToggleStageMode,
  onReset,
  resetLabel = "Reset",
}: ShareEmbedBarProps) {
  const [copiedType, setCopiedType] = useState<"link" | null>(null);
  const setPath = useContext(EmbedPath);
  useEffect(() => {
    setPath?.(statePath);
    return () => setPath?.("");
  }, [setPath, statePath]);

  const buildFullUrl = () => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : SITE_URL;
    const url = new URL(statePath, origin);
    url.searchParams.delete("embed");
    return url.toString();
  };

  const handleCopyLink = async () => {
    const full = buildFullUrl();
    try {
      await navigator.clipboard.writeText(full);
      setCopiedType("link");
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      // Fallback for restricted iframe clipboards
      window.prompt("Copy link:", full);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={handleCopyLink}
        className={`inline-flex items-center gap-1.5 min-h-[36px] rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
          copiedType === "link"
            ? "border-ozzy-green/45 bg-ozzy-green/10 text-ozzy-green"
            : "border-white/12 bg-ozzy-elevated/80 text-ozzy-dim hover:text-white hover:border-white/25"
        }`}
      >
        {copiedType === "link" ? (
          <>
            <Check className="w-3.5 h-3.5 text-ozzy-green" aria-hidden="true" />
            <span className="text-ozzy-green">Link Copied!</span>
          </>
        ) : (
          <>
            <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
            Copy link
          </>
        )}
      </button>

      <button
        type="button"
        onClick={onToggleStageMode}
        className={`inline-flex items-center gap-1.5 min-h-[36px] rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
          stageMode
            ? "border-ozzy-green/45 bg-ozzy-green/15 text-ozzy-green"
            : "border-white/12 bg-ozzy-elevated/80 text-ozzy-dim hover:text-white hover:border-white/25"
        }`}
        title="Enlarge diagrams and formulas for presentation"
      >
        {stageMode ? (
          <>
            <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
            Exit Stage Mode
          </>
        ) : (
          <>
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            Stage Mode
          </>
        )}
      </button>

      {onReset && (
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 min-h-[36px] rounded-lg border border-white/12 bg-ozzy-elevated/80 px-2.5 py-1.5 text-xs font-medium text-ozzy-dim hover:text-white hover:border-white/25 transition-colors"
          title={resetLabel}
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          {resetLabel}
        </button>
      )}
    </div>
  );
}
