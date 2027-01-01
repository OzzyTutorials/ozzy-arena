"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { createContext, Fragment, Suspense, useState } from "react";
import { ExternalLink, Flame, Home, Play, Sparkles } from "lucide-react";
import { YOUTUBE_CHANNEL_URL } from "@/lib/catalog";
import { getRouteStructuredData } from "@/lib/structuredData";

export const EmbedPath = createContext<((path: string) => void) | null>(null);

function EyebrowMasthead({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`flex items-center justify-center gap-3.5 select-none ${
        compact ? "py-1" : "py-2"
      }`}
    >
      <span
        className="h-[1.5px] w-10 sm:w-12 rounded-full"
        style={{ backgroundColor: "rgba(173, 190, 217, 0.34)" }}
      />
      <span
        className="font-display font-medium tracking-[0.12em] text-xs sm:text-[13px]"
        style={{ color: "rgba(173, 190, 217, 0.78)" }}
      >
        @OzzyTutorials
      </span>
      <span
        className="h-[1.5px] w-10 sm:w-12 rounded-full"
        style={{ backgroundColor: "rgba(173, 190, 217, 0.34)" }}
      />
    </div>
  );
}

interface ShellChromeProps {
  pathname: string;
  isEmbed: boolean;
  routeKey: string;
  activePath: string;
  setActivePath: (path: string) => void;
  fullUrlWithoutEmbed: string;
  children: React.ReactNode;
}

function ShellChrome({
  pathname,
  isEmbed,
  routeKey,
  activePath,
  setActivePath,
  fullUrlWithoutEmbed,
  children,
}: ShellChromeProps) {
  if (isEmbed) {
    return (
      <div className="min-h-screen ozzy-grid-bg flex flex-col">
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 w-full max-w-6xl mx-auto px-3 py-3 sm:px-4 sm:py-4"
        >
          <EmbedPath.Provider value={setActivePath} key={routeKey}>
            {children}
          </EmbedPath.Provider>
        </main>
        <footer className="border-t border-ozzy-cyan/15 bg-black/90 px-4 py-2 flex items-center justify-between text-xs text-ozzy-dim/80">
          <span className="font-display tracking-wider">@OzzyTutorials · Interactive Lab</span>
          <a
            href={activePath || fullUrlWithoutEmbed}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-ozzy-cyan hover:underline"
          >
            Open full page <ExternalLink className="w-3 h-3" />
          </a>
        </footer>
      </div>
    );
  }

  const navItems = [
    { href: "/", label: "Arena Home", icon: Home, active: pathname === "/" },
    {
      href: "/linear-algebra",
      label: "Linear Algebra",
      icon: Sparkles,
      active: pathname.startsWith("/linear-algebra"),
    },
    {
      href: "/data-science",
      label: "Data Science",
      icon: Sparkles,
      active: pathname.startsWith("/data-science"),
    },
    {
      href: "/videos",
      label: "Video Labs",
      icon: Play,
      active: pathname === "/videos",
    },
    {
      href: "/daily",
      label: "Daily Challenge",
      icon: Flame,
      active: pathname === "/daily",
    },
  ];

  const routeSchema = getRouteStructuredData(pathname);

  return (
    <div className="min-h-screen ozzy-grid-bg flex flex-col">
      {routeSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(routeSchema).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <header className="sticky top-0 z-40 border-b border-ozzy-cyan/15 bg-black/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="pt-2 pb-1">
            <EyebrowMasthead compact />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
            <Link href="/" className="flex items-center gap-2.5 group">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-ozzy-cyan/60 bg-black text-ozzy-cyan font-display font-bold text-sm shadow-glow-cyan group-hover:border-ozzy-green group-hover:text-ozzy-green transition-colors">
                O
              </span>
              <div>
                <div className="font-display font-semibold text-sm sm:text-base tracking-wide text-white leading-tight">
                  Ozzy Tutorials{" "}
                  <span className="text-ozzy-cyan font-bold">Arena</span>
                </div>
                <div className="text-[11px] text-ozzy-dim/70 hidden sm:block">
                  Visual Quantitative, Linear Algebra &amp; Data Science Labs
                </div>
              </div>
            </Link>

            <nav className="flex items-center gap-1 sm:gap-2 overflow-x-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                      item.active
                        ? "bg-ozzy-cyan/15 text-ozzy-cyan border border-ozzy-cyan/40"
                        : "text-ozzy-dim/85 hover:text-white hover:bg-white/5 border border-transparent"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {item.label}
                  </Link>
                );
              })}
              <a
                href={YOUTUBE_CHANNEL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden md:inline-flex items-center gap-1 rounded-lg border border-ozzy-coral/40 bg-ozzy-coral/10 px-2.5 py-1.5 text-xs font-medium text-ozzy-coral hover:bg-ozzy-coral/20 transition-colors"
              >
                YouTube <ExternalLink className="w-3 h-3" />
              </a>
            </nav>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8"
      >
        <Fragment key={routeKey}>{children}</Fragment>
      </main>

      <footer className="border-t border-ozzy-cyan/15 bg-black/90 py-6 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ozzy-dim/70">
          <div>
            <span className="font-display text-white font-medium">Ozzy Tutorials Arena</span>
            {" · "}
            <em>&ldquo;Mathematics wasn&apos;t meant to be memorized—it was meant to be seen.&rdquo;</em>
          </div>
          <div className="flex items-center gap-4">
            <span>Independent practice · No login</span>
            <a
              href={YOUTUBE_CHANNEL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-ozzy-cyan hover:underline inline-flex items-center gap-1"
            >
              @OzzyTutorials <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

function AppShellSearchParams({
  pathname,
  children,
}: {
  pathname: string;
  children: React.ReactNode;
}) {
  const searchParams = useSearchParams();
  const isEmbed = searchParams.get("embed") === "1";
  const routeKey = `${pathname}?${searchParams.toString()}`;
  const [activePath, setActivePath] = useState("");

  const fullUrlWithoutEmbed = (() => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("embed");
    const qs = params.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  })();

  return (
    <ShellChrome
      pathname={pathname}
      isEmbed={isEmbed}
      routeKey={routeKey}
      activePath={activePath}
      setActivePath={setActivePath}
      fullUrlWithoutEmbed={fullUrlWithoutEmbed}
    >
      {children}
    </ShellChrome>
  );
}

const noop = () => {};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:bg-white focus:text-black focus:p-3"
      >
        Skip to content
      </a>
      <Suspense
        fallback={
          <ShellChrome
            pathname={pathname}
            isEmbed={false}
            routeKey={pathname}
            activePath=""
            setActivePath={noop}
            fullUrlWithoutEmbed={pathname}
          >
            {children}
          </ShellChrome>
        }
      >
        <AppShellSearchParams pathname={pathname}>{children}</AppShellSearchParams>
      </Suspense>
    </>
  );
}

export { EyebrowMasthead };
