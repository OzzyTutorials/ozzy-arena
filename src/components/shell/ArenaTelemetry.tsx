"use client";

import { Analytics } from "@vercel/analytics/react";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import { trackLabPresetLoaded, trackNotebookDownloaded } from "@/lib/telemetry";

function LabPresetObserver() {
  const pathname = usePathname() || "";
  const searchParams = useSearchParams();
  const lastTrackedRef = useRef<string>("");

  useEffect(() => {
    if (!pathname.startsWith("/lab/")) return;
    const labSlug = pathname.slice("/lab/".length).split("/")[0];
    if (!labSlug) return;

    const presetKeys = Array.from(new Set(Array.from(searchParams.keys())))
      .filter((k) => k !== "stage" && k !== "embed")
      .sort();

    if (presetKeys.length === 0) return;

    const presetKeyStr = presetKeys.join(",");
    const signature = `${labSlug}?${presetKeyStr}`;
    if (lastTrackedRef.current === signature) return;

    lastTrackedRef.current = signature;
    trackLabPresetLoaded(labSlug, presetKeyStr);
  }, [pathname, searchParams]);

  return null;
}

export function ArenaTelemetry() {
  const isCapacitor = process.env.NEXT_PUBLIC_BUILD_TARGET === "capacitor";

  useEffect(() => {
    if (isCapacitor) return;

    const handleDocumentClick = (event: MouseEvent) => {
      const target = event.target as Element | null;
      const anchor = target?.closest?.('a[download][href$=".ipynb"]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href") || "";
      const filename = href.split("/").pop() || "";
      const notebookId = filename.replace(/\.ipynb$/i, "");
      if (notebookId) {
        trackNotebookDownloaded(notebookId);
      }
    };

    document.addEventListener("click", handleDocumentClick, { passive: true });
    return () => {
      document.removeEventListener("click", handleDocumentClick);
    };
  }, [isCapacitor]);

  if (isCapacitor) {
    return null;
  }

  return (
    <>
      <Analytics />
      <Suspense fallback={null}>
        <LabPresetObserver />
      </Suspense>
    </>
  );
}
