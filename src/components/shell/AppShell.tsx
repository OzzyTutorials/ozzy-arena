"use client";

import { pilots, isPilotRoute } from "@/lib/pilots";
import { Appearance } from "@/components/pilot/Appearance";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { createContext, Fragment, Suspense, useEffect, useState } from "react";
import { ExternalLink, Flame, Home, Menu, Play, Sparkles, X } from "lucide-react";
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
        style={{ backgroundColor: "rgba(159, 176, 199, 0.28)" }}
      />
      <span
        className="font-display font-medium tracking-[0.12em] text-xs sm:text-[13px]"
        style={{ color: "rgba(159, 176, 199, 0.78)" }}
      >
        @OzzyTutorials
      </span>
      <span
        className="h-[1.5px] w-10 sm:w-12 rounded-full"
        style={{ backgroundColor: "rgba(159, 176, 199, 0.28)" }}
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
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  if(pilots&&isPilotRoute(pathname)){
    const schema=getRouteStructuredData(pathname);
    const links=[["/","Home"],["/linear-algebra","Linear Algebra"],["/data-science","Data Science"],["/videos","Videos"],["/daily","Daily"]];
    return <div className="pilot">
      {schema&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,"\\u003c")}}/>}
      {!isEmbed&&<header className="topline"><div className="mast">
        <Link className="brand" href="/"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="16" cy="16" r="13"/><path d="M16 3 29 16 16 29 3 16Z"/><circle cx="16" cy="16" r="3" fill="currentColor"/></svg>Ozzy <span>Tutorials</span> Arena</Link>
        <nav className="navlinks" aria-label="Primary navigation">{links.map(([to,label])=><Link href={to} key={to} aria-current={pathname===to||(to!=="/"&&pathname.startsWith(to+"/"))?"page":undefined}>{label}</Link>)}</nav>
        <div className="theme"><Appearance/><button className="hamburger" aria-expanded={menuOpen} aria-controls="pilot-nav" aria-label="Menu" onClick={()=>setMenuOpen(!menuOpen)}>{menuOpen?<X/>:<Menu/>}</button></div>
      </div>
      {menuOpen&&<nav id="pilot-nav" aria-label="Mobile navigation">{links.map(([to,label])=><Link href={to} key={to} onClick={()=>setMenuOpen(false)}>{label}</Link>)}</nav>}</header>}
      <main id="main-content" tabIndex={-1}><EmbedPath.Provider value={setActivePath} key={routeKey}>{children}</EmbedPath.Provider></main>
      <footer><div className="flex"><strong>Ozzy Tutorials Arena</strong>{isEmbed?<a href={activePath||fullUrlWithoutEmbed} target="_blank" rel="noopener noreferrer">Open full page</a>:<a href={YOUTUBE_CHANNEL_URL} target="_blank" rel="noopener noreferrer">@OzzyTutorials</a>}</div></footer>
    </div>
  }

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
        <footer className="border-t border-white/10 bg-ozzy-bg/95 px-4 py-2 flex items-center justify-between text-xs text-ozzy-dim">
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
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-ozzy-bg/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-3 sm:px-6">
          <div className="h-14 flex items-center justify-between gap-3">
            <Link href="/" className="flex items-center gap-2 sm:gap-2.5 group min-w-0 shrink">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-ozzy-cyan/50 bg-ozzy-stage text-ozzy-cyan font-display font-bold text-sm group-hover:border-ozzy-green group-hover:text-ozzy-green transition-colors">
                O
              </span>
              <span className="font-display font-semibold text-sm sm:text-[15px] tracking-wide text-ozzy-ink leading-tight whitespace-nowrap truncate">
                Ozzy<span className="hidden min-[400px]:inline"> Tutorials</span>{" "}
                <span className="text-ozzy-cyan font-bold">Arena</span>
              </span>
              <span className="hidden xl:inline-block rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[10px] font-mono tracking-wider text-ozzy-dim shrink-0">
                @OzzyTutorials
              </span>
            </Link>

            <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs lg:text-sm font-medium transition-colors whitespace-nowrap ${
                      item.active
                        ? "bg-ozzy-elevated text-white border border-white/15"
                        : "text-ozzy-dim hover:text-white hover:bg-white/[0.04] border border-transparent"
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 ${item.active ? "text-ozzy-cyan" : "opacity-75"}`}
                      aria-hidden="true"
                    />
                    {item.label}
                  </Link>
                );
              })}
              <a
                href={YOUTUBE_CHANNEL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-1 inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/[0.03] px-2.5 py-1.5 text-xs font-medium text-ozzy-dim hover:text-white hover:border-white/25 transition-colors whitespace-nowrap"
              >
                YouTube <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            </nav>

            <div className="flex md:hidden items-center gap-1.5 shrink-0">
              <Link
                href="/daily"
                className={`inline-flex items-center gap-1 min-h-[40px] rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  pathname === "/daily"
                    ? "border-ozzy-cyan/45 bg-ozzy-elevated text-ozzy-cyan"
                    : "border-white/12 bg-ozzy-elevated/70 text-ozzy-dim hover:text-white"
                }`}
              >
                <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                Daily
              </Link>
              <button
                type="button"
                aria-expanded={menuOpen}
                aria-controls="ozzy-mobile-nav"
                aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
                onClick={() => setMenuOpen((prev) => !prev)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-white/12 bg-ozzy-elevated/70 text-ozzy-ink hover:bg-ozzy-elevated hover:text-white transition-colors"
              >
                {menuOpen ? (
                  <X className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Menu className="w-5 h-5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {menuOpen && (
            <nav
              id="ozzy-mobile-nav"
              aria-label="Mobile navigation"
              className="md:hidden border-t border-white/[0.08] py-2.5 space-y-1"
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className={`flex items-center gap-2.5 min-h-[44px] rounded-xl px-3 text-sm font-medium transition-colors ${
                      item.active
                        ? "bg-ozzy-elevated text-white border border-white/15"
                        : "text-ozzy-dim hover:text-white hover:bg-white/[0.04] border border-transparent"
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 ${item.active ? "text-ozzy-cyan" : "opacity-75"}`}
                      aria-hidden="true"
                    />
                    {item.label}
                  </Link>
                );
              })}
              <a
                href={YOUTUBE_CHANNEL_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-between min-h-[44px] rounded-xl border border-white/10 bg-white/[0.02] px-3 text-sm font-medium text-ozzy-dim hover:text-white transition-colors"
              >
                <span>@OzzyTutorials YouTube</span>
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            </nav>
          )}
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6"
      >
        <Fragment key={routeKey}>{children}</Fragment>
      </main>

      <footer className="border-t border-white/[0.08] bg-ozzy-bg/95 py-6 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ozzy-dim">
          <div>
            <span className="font-display text-ozzy-ink font-medium">Ozzy Tutorials Arena</span>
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
