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
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleCopyLink}
        className="inline-flex items-center gap-1.5 rounded-lg border border-ozzy-cyan/35 bg-ozzy-cyan/10 px-3 py-1.5 text-xs font-medium text-ozzy-cyan hover:bg-ozzy-cyan/20 transition-colors"
      >
        {copiedType === "link" ? (
          <>
            <Check className="w-3.5 h-3.5 text-ozzy-green" />
            <span className="text-ozzy-green">Link Copied!</span>
          </>
        ) : (
          <>
            <Link2 className="w-3.5 h-3.5" />
            Copy link
          </>
        )}
      </button>

      <button
        type="button"
        onClick={onToggleStageMode}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
          stageMode
            ? "border-ozzy-green/50 bg-ozzy-green/15 text-ozzy-green"
            : "border-white/15 bg-white/5 text-ozzy-dim hover:text-white hover:border-white/30"
        }`}
        title="Enlarge diagrams and formulas for presentation"
      >
        {stageMode ? (
          <>
            <Minimize2 className="w-3.5 h-3.5" />
            Exit Stage Mode
          </>
        ) : (
          <>
            <Maximize2 className="w-3.5 h-3.5" />
            Stage Mode
          </>
        )}
      </button>

      {onReset && (
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-ozzy-dim hover:text-white hover:border-white/30 transition-colors"
          title={resetLabel}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {resetLabel}
        </button>
      )}
    </div>
  );
}
