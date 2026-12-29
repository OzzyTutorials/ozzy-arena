"use client";

import { useState } from "react";
import { Check, Code2, Link2, Maximize2, Minimize2, RotateCcw } from "lucide-react";
import { SITE_URL } from "@/lib/site";

interface ShareEmbedBarProps {
  /** Path + serialized query string representing current lab/drill state (without origin) */
  statePath: string;
  stageMode: boolean;
  onToggleStageMode: () => void;
  onReset?: () => void;
  embedHeight?: number;
}

export function ShareEmbedBar({
  statePath,
  stageMode,
  onToggleStageMode,
  onReset,
  embedHeight = 680,
}: ShareEmbedBarProps) {
  const [copiedType, setCopiedType] = useState<"link" | "iframe" | null>(null);

  const buildFullUrl = (withEmbed: boolean) => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : SITE_URL;
    const url = new URL(statePath, origin);
    if (withEmbed) {
      url.searchParams.set("embed", "1");
    } else {
      url.searchParams.delete("embed");
    }
    return url.toString();
  };

  const handleCopyLink = async () => {
    const full = buildFullUrl(false);
    try {
      await navigator.clipboard.writeText(full);
      setCopiedType("link");
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      // Fallback for restricted iframe clipboards
      window.prompt("Copy classroom link:", full);
    }
  };

  const handleCopyIframe = async () => {
    const embedUrl = buildFullUrl(true);
    const snippet = `<iframe src="${embedUrl}" width="100%" height="${embedHeight}" style="border:1px solid rgba(0,217,255,0.25);border-radius:12px;background:#000000;" allowfullscreen></iframe>`;
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedType("iframe");
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      window.prompt("Copy Canvas LMS iframe embed:", snippet);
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
            Copy Classroom Link
          </>
        )}
      </button>

      <button
        type="button"
        onClick={handleCopyIframe}
        className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-ozzy-dim hover:text-white hover:border-ozzy-cyan/40 transition-colors"
      >
        {copiedType === "iframe" ? (
          <>
            <Check className="w-3.5 h-3.5 text-ozzy-green" />
            <span className="text-ozzy-green">Canvas Embed Copied!</span>
          </>
        ) : (
          <>
            <Code2 className="w-3.5 h-3.5" />
            Copy Canvas &lt;iframe&gt;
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
        title="Enlarge canvas and math formulas for classroom projection"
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
          title="Reset to defaults"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      )}
    </div>
  );
}
