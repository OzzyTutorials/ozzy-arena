"use client";

import {useEffect,useState} from "react";
import Link from "next/link";
import {guides,paths,readBook,reviewKey,schedule,type Guide,type RecordBook} from "@/lib/guides";
import {readStorageItem,removeStorageItem,writeStorageItem} from "@/lib/progressStore";

const button="min-h-[44px] rounded-xl border border-white/12 bg-ozzy-elevated/60 px-4 py-3 text-ozzy-ink hover:border-ozzy-cyan/50 hover:bg-ozzy-elevated aria-pressed:border-ozzy-cyan aria-pressed:bg-ozzy-cyan/10 aria-pressed:text-ozzy-cyan transition-colors";

function useBook(){
  const [book,setBook]=useState<RecordBook>({});
  const [remember,setRemember]=useState(false);
  const [error,setError]=useState("");
  useEffect(()=>{
    let active=true;
    function refresh(){
      void readStorageItem(reviewKey)
        .then(saved=>{
          if(!active)return;
          setBook(readBook(saved));setRemember(saved!==null);
        })
        .catch(()=>{
          if(!active)return;
          setError("Device storage unavailable. Practice still works.");
        });
    }
    refresh();
    window.addEventListener("storage",refresh);
    return ()=>{active=false;window.removeEventListener("storage",refresh)};
  },[]);
  function save(next:RecordBook|null){
    const op=next
      ? writeStorageItem(reviewKey,JSON.stringify(next))
      : removeStorageItem(reviewKey);
    void op
      .then(()=>{
        setRemember(!!next);setBook(next??{});setError("");
      })
      .catch(()=>{
        setError("Could not change device storage. Practice still works.");
      });
  }
  const control=<div className="text-sm text-ozzy-dim space-y-2">
    <p>Optional review stores topic IDs, review intervals and due dates only on this device. A missed check is due now. Correct checks return after 1, 3 and then 7 days.</p>
    <button type="button" className={button} onClick={()=>save(remember?null:{})}>
      {remember?"Turn off review and clear saved checks":"Remember future checks on this device"}
    </button>
    <p role="status">{error}</p>
  </div>;
  return {book,remember,save,control};
}
export function Library(){
  const {book,remember,control}=useBook();
  const [query,search]=useState("");
  const [filter,select]=useState("All topics");
  const due=guides.filter(g=>book[g.slug]?.due<=Date.now());
  const matches=guides.filter(g=>(filter==="All topics"||paths.find(p=>p[0]===filter)?.includes(g.slug)) &&
    [g.title,g.topic,g.definition,g.objective,g.application,g.example,...g.steps].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <section aria-labelledby="find-topic" className="space-y-4">
      <h2 id="find-topic" className="text-2xl font-semibold">Find a topic</h2>
      <div className="flex gap-3 flex-wrap items-center">
        <label className="flex-1 min-w-0 basis-60">Search the guides
          <input type="search" placeholder="Try Gaussian elimination or rank" className="mt-2 w-full rounded-lg border border-white/15 bg-ozzy-stage px-3 py-2.5 text-ozzy-ink placeholder:text-ozzy-muted"
            value={query} onChange={e=>search(e.target.value)}/>
        </label>
        <label>Learning path
          <select className="mt-2 block max-w-full rounded-lg border border-white/15 bg-ozzy-stage px-3 py-2.5 text-ozzy-ink" value={filter} onChange={e=>select(e.target.value)}>
            {["All topics",...paths.map(row=>row[0])].map(t=><option key={t}>{t}</option>)}
          </select>
        </label>
      </div>
      <p role="status" className="text-ozzy-dim">{matches.length} of {guides.length} guides{matches.length===0?". Try another term or path.":""}</p>
      {filter!=="All topics"||query?<button className={button} onClick={()=>{search("");select("All topics")}}>Clear filters</button>:null}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {matches.map(g=><Link href={g.path} key={g.slug} className="ozzy-panel p-5 rounded-xl space-y-3 hover:border-ozzy-cyan">
          <p className="font-mono text-ozzy-green text-sm">0{g.index+1} / {g.topic}</p>
          <h3 className="font-bold text-xl">{g.title}</h3>
          <p className="text-ozzy-dim">{g.objective}</p>
          <p className="text-ozzy-cyan">{book[g.slug]?(due.includes(g)?"Review now →":"Revisit guide →"):"Read and experiment →"}</p>
        </Link>)}
      </div>
    </section>
    <section className="ozzy-panel p-5 rounded-xl space-y-3">
      <h2 className="text-xl font-semibold">Recall and review</h2>
      {remember && <p role="status">{Object.keys(book).length} {Object.keys(book).length===1?"topic":"topics"} attempted · {due.length} due for review</p>}
      {due.map(g=><Link className="block text-ozzy-cyan underline" key={g.slug} href={g.path+"#check"}>Review {g.topic}</Link>)}
      {control}
    </section>
  </>;
}
export function GuidePractice({guide:g}:{guide:Guide}){
  const {remember,save,book,control}=useBook();
  const [pick,setPick]=useState(-1);
  return <section id="check" className="ozzy-panel rounded-xl p-5 space-y-4 scroll-mt-32">
    <h2 className="font-bold text-2xl">Check your understanding</h2>
    <fieldset className="space-y-3">
      <legend className="font-semibold pb-2">{g.question}</legend>
      {g.options.map(([label],i)=><button key={label} type="button" aria-pressed={pick===i} className={button+" block w-full text-left"}
        onClick={()=>{
          if(pick===i)return;
          setPick(i);
          if(remember)save({...book,[g.slug]:schedule(book[g.slug],i===g.correct,Date.now())});
        }}>{label}</button>)}
    </fieldset>
    <p role="status" className={pick===g.correct?"text-ozzy-green":"text-[#ffca94]"}>
      {pick>=0 && (pick===g.correct?"Correct. ":"Try again. ")+g.options[pick][1]}
    </p>
    <details className="border-t border-white/20 pt-3"><summary className="cursor-pointer text-ozzy-dim">Device review settings</summary>
      {control}
    </details>
  </section>;
}
