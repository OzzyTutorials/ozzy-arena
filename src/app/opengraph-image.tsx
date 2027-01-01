import { ImageResponse } from "next/og";
import { ARENA_MODULES } from "@/lib/catalog";

export const dynamic = "force-static";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          backgroundColor: "#000000",
          backgroundImage:
            "linear-gradient(to right, rgba(0,217,255,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,217,255,0.12) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 56, height: 2, backgroundColor: "rgba(173,190,217,0.45)" }} />
          <span style={{ color: "#ADBED9", fontSize: 22, letterSpacing: 4 }}>
            @OZZYTUTORIALS
          </span>
          <div style={{ width: 56, height: 2, backgroundColor: "rgba(173,190,217,0.45)" }} />
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.08, display: "flex", flexWrap: "wrap" }}>
            <span>Ozzy Tutorials&nbsp;</span>
            <span style={{ color: "#00D9FF" }}>Arena</span>
          </div>
          <div style={{ fontSize: 30, color: "#ADBED9", maxWidth: 960, lineHeight: 1.35 }}>
            Interactive Linear Algebra, Probability &amp; Data Science Labs · Infinite Seeded Drills · Daily Intuition Challenge
          </div>
        </div>

        <div style={{ display: "flex", gap: 18, fontSize: 20 }}>
          <div
            style={{
              padding: "10px 20px",
              borderRadius: 12,
              border: "1px solid rgba(0,217,255,0.5)",
              backgroundColor: "rgba(0,217,255,0.12)",
              color: "#00D9FF",
            }}
          >
            {`19 Topics & ${ARENA_MODULES.length} Visual Labs`}
          </div>
          <div
            style={{
              padding: "10px 20px",
              borderRadius: 12,
              border: "1px solid rgba(0,255,136,0.5)",
              backgroundColor: "rgba(0,255,136,0.12)",
              color: "#00FF88",
            }}
          >
            {`${ARENA_MODULES.length} Seeded Drills & 13 Notebooks`}
          </div>
          <div
            style={{
              padding: "10px 20px",
              borderRadius: 12,
              border: "1px solid rgba(255,92,138,0.5)",
              backgroundColor: "rgba(255,92,138,0.12)",
              color: "#FF5C8A",
            }}
          >
            Free · Zero Login
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
