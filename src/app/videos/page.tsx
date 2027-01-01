import {pilots} from "@/lib/pilots";
import {companion,companionPath} from "@/lib/videos";
import Link from "next/link";
import { ArrowRight, ExternalLink, Flame, Play } from "lucide-react";
import { YOUTUBE_CHANNEL_URL } from "@/lib/catalog";
import { buildRouteMetadata } from "@/lib/routeMeta";
import { VERIFIED_VIDEOS } from "@/lib/videos";

export const metadata = buildRouteMetadata(
  "YouTube Companion Labs & Interactive Experiments",
  "Jump straight from @OzzyTutorials YouTube Shorts and videos into matching interactive linear algebra, probability, and data science sandboxes.",
  "/videos"
);

export default function VideosPage() {
  if(pilots)return <div className="catalog videos">
    <div className="eyebrow">@OzzyTutorials / Video companions</div>
    <h1>Continue the experiment</h1>
    {VERIFIED_VIDEOS.map(v=>{
      const link=companion(v),exact=link.kind==="exact";
      return <article key={v.id}><div><p className="note">{v.topicTag} · {exact?"Matching preset":"Related exploration"}</p>
        <h2>{exact?link.question:v.title}</h2><p>{exact?link.challenge:v.hook}</p>
        <div className="set"><Link className="cta" href={companionPath(link)}>{exact?"Try this experiment":"Related exploration"} →</Link><a href={v.youtubeUrl} target="_blank" rel="noopener noreferrer">Watch {v.format==="short"?"Short":"video"}</a><Link href={v.secondaryPath}>{v.secondaryLabel}</Link></div>
      </div></article>
    })}
    <div className="set"><Link href="/daily">Daily challenge</Link><a href={YOUTUBE_CHANNEL_URL} target="_blank" rel="noopener noreferrer">@OzzyTutorials</a></div>
  </div>
  return (
    <article className="space-y-8 pb-10">
      <header className="ozzy-panel rounded-2xl p-6 sm:p-8 space-y-4">
        <div className="inline-flex flex-wrap items-center gap-2 text-xs font-mono">
          <span className="rounded-full border border-ozzy-coral/40 bg-ozzy-coral/10 px-2.5 py-0.5 text-ozzy-coral">
            @OzzyTutorials · Video ↔ Lab Flywheel
          </span>
          <span className="rounded-full border border-ozzy-cyan/30 bg-ozzy-cyan/10 px-2.5 py-0.5 text-ozzy-cyan">
            Exact pre-loaded presets · No login
          </span>
        </div>

        <h1 className="font-display text-3xl sm:text-4xl font-bold text-white leading-tight">
          YouTube Companion Labs &amp; Interactive Experiments
        </h1>

        <p className="max-w-3xl text-sm sm:text-base text-ozzy-dim/90 leading-relaxed">
          Pause a video, predict what breaks or aligns, and jump straight into the exact
          matching simulation. Every link below opens the pre-configured numbers from a live{" "}
          <span className="text-white font-medium">@OzzyTutorials</span> video or Short.
        </p>

        <div className="flex flex-wrap gap-3 pt-1">
          <Link
            href="/daily"
            className="inline-flex items-center gap-2 rounded-xl bg-ozzy-cyan px-4 py-2.5 text-sm font-semibold text-black shadow-glow-cyan hover:bg-white transition-colors"
          >
            <Flame className="w-4 h-4" />
            Try Today&apos;s 60-Second Daily Challenge
          </Link>
          <a
            href={YOUTUBE_CHANNEL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-ozzy-coral/45 bg-ozzy-coral/10 px-4 py-2.5 text-sm font-semibold text-ozzy-coral hover:bg-ozzy-coral/20 transition-colors"
          >
            <Play className="w-4 h-4" />
            Visit @OzzyTutorials on YouTube <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </header>

      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
            Live Videos &amp; Matching Labs ({VERIFIED_VIDEOS.length})
          </h2>
          <p className="text-sm text-ozzy-dim/85">
            Watch the visual explanation on YouTube, then manipulate the exact parameters yourself
            and test your intuition in the companion drill or workshop.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {VERIFIED_VIDEOS.map((video) => (
            <section
              key={video.id}
              className="ozzy-panel rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-ozzy-cyan/45 transition-colors"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-mono font-semibold ${
                      video.format === "short"
                        ? "border-ozzy-coral/35 bg-ozzy-coral/10 text-ozzy-coral"
                        : "border-ozzy-cyan/35 bg-ozzy-cyan/10 text-ozzy-cyan"
                    }`}
                  >
                    {video.format === "short" ? "Short" : "Full Video"} · {video.topicTag}
                  </span>
                  <a
                    href={video.youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-ozzy-coral hover:underline"
                  >
                    Watch on YouTube <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <h3 className="font-display text-lg font-semibold text-white leading-snug">
                  {video.title}
                </h3>

                <p className="text-xs sm:text-sm text-ozzy-dim/85 leading-relaxed">
                  {video.hook}
                </p>
              </div>

              <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-2">
                <Link
                  href={video.experimentPath}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-ozzy-cyan/15 border border-ozzy-cyan/45 px-3 py-1.5 text-xs font-semibold text-ozzy-cyan hover:bg-ozzy-cyan hover:text-black transition-colors"
                >
                  {video.experimentLabel} <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  href={video.secondaryPath}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-ozzy-green/15 border border-ozzy-green/45 px-3 py-1.5 text-xs font-semibold text-ozzy-green hover:bg-ozzy-green hover:text-black transition-colors"
                >
                  {video.secondaryLabel}
                </Link>
              </div>
            </section>
          ))}
        </div>
      </section>
    </article>
  );
}
