import {pilots} from "@/lib/pilots";
import {Displacement} from "@/components/pilot/Displacement";
import Link from "next/link";
import {notFound} from "next/navigation";
import {GuidePractice} from "@/components/math/GuidePractice";
import {bySlug,library,guides} from "@/lib/guides";
import {SITE_URL} from "@/lib/site";

type Props={params:Promise<{slug:string}>};
export const dynamicParams=false;
export const generateStaticParams=()=>guides.map(({slug})=>({slug}));
export async function generateMetadata({params}:Props){
  const g=bySlug((await params).slug);
  if(!g)notFound();
  const title=g.title,description=g.objective+" Work through an example and test it in an interactive lab.";
  return {title,description,alternates:{canonical:g.path},
    openGraph:{title,description,url:g.path,type:"article"},twitter:{card:"summary_large_image",title,description}};
}
export default async function GuidePage({params}:Props){
  const g=bySlug((await params).slug);
  if(!g)notFound();
  const previous=guides[g.index-1],next=guides[g.index+1];
  const schema={"@context":"https://schema.org","@type":"LearningResource",name:g.title,
    description:g.objective,url:SITE_URL+g.path,teaches:g.topic,inLanguage:"en",isAccessibleForFree:true,
    learningResourceType:"Tutorial",isPartOf:{"@type":"CollectionPage",url:SITE_URL+library}};
  return <article className="guide mx-auto max-w-3xl space-y-8 pb-12 leading-relaxed text-ozzy-ink">
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,"\\u003c")}}/>
    <Link href={library} className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-ozzy-elevated/70 px-3 py-1.5 text-xs font-medium text-ozzy-dim hover:text-ozzy-ink hover:border-white/25 transition-colors">← All study guides</Link>
    <header className="space-y-3 border-b border-white/[0.08] pb-6">
      <p className="inline-flex items-center rounded-md border border-white/10 bg-ozzy-panel px-2.5 py-0.5 font-mono text-xs text-ozzy-green">0{g.index+1} / {g.topic}</p>
      <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-tight text-ozzy-ink">{g.title}</h1>
      <p className="text-base sm:text-lg text-ozzy-ink/90 leading-relaxed">{g.objective}</p>
      <p className="text-xs sm:text-sm text-ozzy-dim font-mono">Prerequisite · {g.prior}</p>
    </header>
    {pilots&&g.slug==="vectors"&&<Displacement/>}
    <section className="space-y-3">
      <h2 className="font-display font-bold text-xl sm:text-2xl text-ozzy-ink tracking-tight">The idea</h2>
      <p className="text-sm sm:text-base text-ozzy-ink/90 leading-[1.75]">{g.definition}</p>
    </section>
    <section className="ozzy-panel rounded-2xl p-5 sm:p-6 space-y-4">
      <h2 className="font-display font-bold text-xl sm:text-2xl text-ozzy-ink tracking-tight">Worked example</h2>
      <p className="border-l-2 border-ozzy-cyan bg-ozzy-stage/90 rounded-r-lg px-4 py-3 text-base sm:text-lg text-ozzy-ink">{g.example}</p>
      <ol className="pl-6 list-decimal space-y-3 marker:text-ozzy-cyan marker:font-mono text-sm sm:text-base leading-[1.75] text-ozzy-ink/90">{g.steps.map(p=><li key={p} className="pl-2">{p}</li>)}</ol>
    </section>
    <section id="experiment" className="ozzy-panel-green rounded-2xl p-5 sm:p-6 space-y-3 scroll-mt-24">
      <h2 className="font-display font-bold text-xl sm:text-2xl text-ozzy-ink tracking-tight">Try the experiment</h2>
      <p className="text-sm sm:text-base text-ozzy-dim leading-[1.7]">{g.experiment}</p>
      <Link href={g.activity} className="inline-flex items-center gap-1.5 min-h-[44px] bg-ozzy-green text-slate-950 font-semibold rounded-xl px-4 py-2.5 text-sm hover:bg-white transition-colors">Open this example in the lab →</Link>
    </section>
    {!pilots&&<GuidePractice key={g.slug} guide={g}/>}
    <section className="ozzy-panel rounded-2xl p-5 sm:p-6 space-y-3">
      <h2 className="font-display font-bold text-xl sm:text-2xl text-ozzy-ink tracking-tight">Apply the idea</h2>
      <p className="text-sm sm:text-base text-ozzy-ink/90 leading-[1.75]">{g.application}</p>
      <p className="text-sm sm:text-base font-semibold text-ozzy-ink">{g.transfer}</p>
      <details className="pt-1"><summary className="cursor-pointer text-sm font-medium text-ozzy-green py-2 min-h-[44px]">Compare your reasoning</summary><p className="text-sm sm:text-base text-ozzy-dim leading-[1.7] pb-1">{g.solution}</p></details>
      <div className="flex gap-3 flex-wrap pt-2 border-t border-white/[0.07]">
        <Link href={g.python} className="inline-flex items-center rounded-lg border border-white/12 bg-ozzy-elevated/80 px-3 py-1.5 text-xs sm:text-sm font-medium text-ozzy-cyan hover:border-ozzy-cyan/50 transition-colors">Explore in Python</Link>
        <Link href={g.challenge} className="inline-flex items-center rounded-lg border border-white/12 bg-ozzy-elevated/80 px-3 py-1.5 text-xs sm:text-sm font-medium text-ozzy-ink hover:border-white/30 transition-colors">Try a reasoning challenge</Link>
      </div>
    </section>
    {pilots&&<GuidePractice key={g.slug} guide={g}/>}
    <nav aria-label="Adjacent topics" className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
      {previous ? (
        <Link href={previous.path} className="ozzy-panel rounded-xl px-4 py-3 text-sm text-ozzy-ink hover:border-white/25 transition-colors">
          <span className="block text-[11px] font-mono text-ozzy-muted">Previous</span>
          <span className="text-ozzy-cyan font-medium">← {previous.topic}</span>
        </Link>
      ) : <div className="hidden sm:block" />}
      <Link href={next?.path??library} className="ozzy-panel rounded-xl px-4 py-3 text-sm text-ozzy-ink hover:border-white/25 transition-colors sm:text-right">
        <span className="block text-[11px] font-mono text-ozzy-muted">{next ? "Next" : "Overview"}</span>
        <span className="text-ozzy-cyan font-medium">{next?.topic??"All study guides"} →</span>
      </Link>
    </nav>
  </article>;
}
