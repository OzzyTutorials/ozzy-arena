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
  return <article className="mx-auto max-w-4xl space-y-7 pb-10 leading-relaxed">
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,"\\u003c")}}/>
    <Link href={library} className="text-ozzy-cyan underline">← All study guides</Link>
    <header className="space-y-3">
      <p className="font-mono text-sm text-ozzy-green">0{g.index+1} / {g.topic}</p>
      <h1 className="font-display text-3xl sm:text-5xl font-bold">{g.title}</h1>
      <p className="text-lg">{g.objective}</p>
      <p className="text-ozzy-dim">Prerequisite · {g.prior}</p>
    </header>
    <section className="space-y-3">
      <h2 className="font-bold text-2xl">The idea</h2>
      <p>{g.definition}</p>
    </section>
    <section className="space-y-4">
      <h2 className="font-bold text-2xl">Worked example</h2>
      <p className="border-l-2 border-ozzy-cyan bg-ozzy-cyan/5 px-4 py-3 text-lg">{g.example}</p>
      <ol className="pl-6 list-decimal space-y-3 marker:text-ozzy-cyan">{g.steps.map(p=><li key={p} className="pl-2">{p}</li>)}</ol>
    </section>
    <section id="experiment" className="p-5 border border-ozzy-green/40 bg-ozzy-green/5 rounded-xl space-y-3 scroll-mt-32">
      <h2 className="font-bold text-2xl">Try the experiment</h2>
      <p>{g.experiment}</p>
      <Link href={g.activity} className="inline-block bg-ozzy-green text-black font-semibold rounded-lg px-4 py-3">Open this example in the lab →</Link>
    </section>
    <GuidePractice key={g.slug} guide={g}/>
    <section className="space-y-3">
      <h2 className="font-bold text-2xl">Apply the idea</h2>
      <p>{g.application}</p>
      <p className="font-semibold">{g.transfer}</p>
      <details><summary className="cursor-pointer text-ozzy-green py-2">Compare your reasoning</summary><p>{g.solution}</p></details>
      <div className="flex gap-5 flex-wrap text-ozzy-cyan underline">
        <Link href={g.python}>Explore in Python</Link><Link href={g.challenge}>Try a reasoning challenge</Link>
      </div>
    </section>
    <nav aria-label="Adjacent topics" className="flex flex-wrap justify-between gap-4 border-t border-white/20 pt-4 text-ozzy-cyan">
      {previous && <Link href={previous.path}>← {previous.topic}</Link>}
      <Link href={next?.path??library}>{next?.topic??"All study guides"} →</Link>
    </nav>
  </article>;
}
