"use client";

import Link from "next/link";
import {useEffect,useState} from "react";
import {cases,trial} from "@/lib/applications";
import {phase3Cases} from "@/lib/phase3Applications";
import {action,primary,panel} from "@/components/math/WorkshopTools";

function Diagram({slug,k}:{slug:string;k:number}){
  const {values,labels}=trial(slug,k);
  if(slug==="graphics"){
    const top=135-34*k;
    return <div className="frame p-3"><svg viewBox="0 0 280 268" className="w-full max-w-xs mx-auto" role="img"
      aria-label={"Original triangle at (0,0), (2,0), (0,1). Mapped third vertex (1,"+k+")."}>
      <path d="M18 135H250 M75 8V260" stroke="var(--axis)" strokeWidth="1.5"/>
      <path d="M75 135H143L75 101Z" stroke="var(--reference)" fill="#E8E3D918" strokeDasharray="4 3" strokeWidth="2"/>
      <path d={"M75 135H143L109 "+top+"Z"} stroke="var(--ridge)" fill="#19D3F328" strokeWidth="2.25"/>
      <circle cx="109" cy={top} r="4.5" fill="var(--ridge)"/>
      <g fill="var(--math)" fontSize="14"><text x="26" y="154">(0, 0)</text><text x="150" y="141">(2, 0)</text>
        <text x="119" y={top+(k===0?-14:5)} fill="var(--ridge)">(1, {k})</text><text x="24" y="99" fill="var(--reference)">(0, 1)</text></g>
    </svg></div>;
  }
  if(!values.length)return null;
  const max:Record<string,number>={compression:7,flow:7,sensors:11,recommendations:10,redundancy:14,ranking:1,sensitivity:2};
  const signed=slug==="compression"||slug==="flow";
  return <div className="frame p-4 space-y-3">{values.map((value,i)=>
    <div key={i}>
      <p className="flex justify-between text-sm"><span>{labels[i]}</span>
        <span className="font-mono">{slug==="ranking"?(100*value).toFixed(2)+"%":Number(value.toFixed(4))}</span></p>
      <div className="h-3 mt-1 relative bg-[#1C2635] rounded-sm" aria-hidden="true">
        {signed&&<span className="absolute left-1/2 h-full border-l border-[#E8E3D9]"/>}
        <span className={"absolute h-full rounded-sm "+(value<0?"bg-[#FF648E]":i===0?"bg-[#19D3F3]":"bg-[#2EE59D]")}
          style={{width:Math.abs(value)/max[slug]*(signed?50:100)+"%",[value<0?"right":"left"]:signed?"50%":"0%"}}/>
      </div>
    </div>)}</div>;
}

function CaseStudy({item}:{item:typeof cases[number]}){
  const {model,book,slug}=item;
  const [k,set]=useState(model.start),[choice,answer]=useState(-1);
  const result=trial(slug,k);
  return <section className={panel}>
    <p className="text-sm font-mono text-ozzy-cyan">{item.prior}</p>
    <h2 className="text-2xl font-bold">{item.title}</h2>
    <p>{item.definition}</p>
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="space-y-4">
        <p className="font-semibold">{item.example}</p>
        <p className="border-l-2 border-ozzy-cyan pl-3">{model.pause}</p>
        <label className="block">{model.label} = {k}
          <input type="range" aria-label={model.label} value={k} min={model.min} max={model.max} onChange={e=>set(Number(e.target.value))} className="ozzy-slider w-full block"/>
        </label>
        <button className={action} onClick={()=>set(model.start)}>Reset setting</button>
        <details>
          <summary className="cursor-pointer text-ozzy-cyan">Work through the original example</summary>
          <ol className="list-decimal pl-6 mt-3 space-y-2">{item.steps.map(step=><li key={step}>{step}</li>)}</ol>
        </details>
      </div>
      <div className="space-y-3 rounded-xl bg-black/50 p-4">
        <Diagram slug={slug} k={k}/>
        <div role="status" className="space-y-2"><p className="text-ozzy-green text-lg font-semibold">{result.value}</p><p>{result.reason}</p></div>
        {(slug==="sensitivity"||slug==="ranking")&&<p className="text-sm text-ozzy-dim">Chart labels are rounded. The calculation uses exact fractions.</p>}
      </div>
    </div>
    <p>{item.application}</p>
    <div className="border-t border-white/20 pt-4 space-y-3">
      <h3 className="font-semibold text-xl">Check your reasoning</h3>
      <p>{item.question}</p>
      <div className="flex flex-wrap gap-2">{item.options.map(([name],i)=>
        <button className={action} key={name} aria-pressed={choice===i} onClick={()=>answer(i)}>{name}</button>)}</div>
      <div role="status" className={choice===item.correct?"text-ozzy-green":"text-[#ffcf88]"}>{choice>=0&&
        (choice===item.correct?"Correct. ":"Try again. ")+item.options[choice][1]}</div>
    </div>
    <div className="space-y-2">
      <h3 className="text-xl font-semibold">Interview challenge</h3>
      <p>{item.transfer}</p>
      <details><summary className="cursor-pointer text-ozzy-cyan">Compare your argument</summary><p className="mt-2">{item.solution}</p></details>
    </div>
    <div className="border-t border-white/20 pt-4 space-y-3">
      <h3 className="font-semibold">Python experiment · {book.title}</h3>
      <p>Run the notebook in order, then change a setting. Compare your prediction with the calculated result.</p>
      <div className="flex flex-wrap gap-4 items-center">
        <a className={primary} download href={"/linear-algebra/notebooks/"+book.id+".ipynb"}>Download {book.id}.ipynb</a>
        <span className="sm:hidden text-xs font-mono text-ozzy-dim">Desktop Python (.ipynb)</span>
        <Link className="underline text-ozzy-cyan" href="/linear-algebra/python">JupyterLab setup</Link>
        <Link className="underline text-ozzy-cyan" href={"/linear-algebra/"+model.lab}>Explore the related lab →</Link>
      </div>
    </div>
  </section>;
}

function Phase3CaseStudy({item}:{item:typeof phase3Cases[number]}){
  const [choice,answer]=useState(-1);
  return <section className={panel}>
    <p className="text-sm font-mono text-ozzy-green">{item.prior}</p>
    <h2 className="text-2xl font-bold">{item.title}</h2>
    <p>{item.definition}</p>
    <p className="font-semibold">{item.example}</p>
    <details>
      <summary className="cursor-pointer text-ozzy-cyan">Work through the example steps</summary>
      <ol className="list-decimal pl-6 mt-3 space-y-2">{item.steps.map(step=><li key={step}>{step}</li>)}</ol>
    </details>
    <p>{item.application}</p>
    <div className="border-t border-white/20 pt-4 space-y-3">
      <h3 className="font-semibold text-xl">Check your reasoning</h3>
      <p>{item.question}</p>
      <div className="flex flex-wrap gap-2">{item.options.map(([name],i)=>
        <button className={action} key={name} aria-pressed={choice===i} onClick={()=>answer(i)}>{name}</button>)}</div>
      <div role="status" className={choice===item.correct?"text-ozzy-green":"text-[#ffcf88]"}>{choice>=0&&
        (choice===item.correct?"Correct. ":"Try again. ")+item.options[choice][1]}</div>
    </div>
    <div className="space-y-2">
      <h3 className="text-xl font-semibold">Transfer challenge</h3>
      <p>{item.transfer}</p>
      <details><summary className="cursor-pointer text-ozzy-cyan">Compare your argument</summary><p className="mt-2">{item.solution}</p></details>
    </div>
    <div className="border-t border-white/20 pt-4 flex flex-wrap gap-4 items-center">
      <a className={primary} download href={"/linear-algebra/notebooks/"+item.notebook+".ipynb"}>Download {item.notebook}.ipynb</a>
      <span className="sm:hidden text-xs font-mono text-ozzy-dim">Desktop Python (.ipynb)</span>
      <Link className="underline text-ozzy-cyan" href={item.workshop}>Open matching interactive workshop →</Link>
      <Link className="underline text-ozzy-cyan" href="/linear-algebra/python">JupyterLab setup</Link>
    </div>
  </section>;
}

export function ApplicationStudio(){
  const [track,setTrack]=useState<"phase2"|"phase3">("phase2");
  const [index,select]=useState(0),[large,toggle]=useState(false);
  useEffect(()=>{
    const follow=()=>{
      const hash=window.location.hash;
      const p3=phase3Cases.findIndex(c=>"#"+c.slug===hash);
      if(p3>=0){setTrack("phase3");select(p3);return;}
      const p2=cases.findIndex(c=>"#"+c.slug===hash);
      if(p2>=0){setTrack("phase2");select(p2);}
    };
    follow();
    window.addEventListener("hashchange",follow);
    return ()=>window.removeEventListener("hashchange",follow);
  },[]);
  return <div data-stage={large} className="space-y-4">
    <div className="flex flex-wrap gap-2">
      <button className={action} aria-pressed={track==="phase2"} onClick={()=>{setTrack("phase2");select(0)}}>Phase II · Structural Applications (8)</button>
      <button className={action} aria-pressed={track==="phase3"} onClick={()=>{setTrack("phase3");select(0)}}>Phase III · Geometry, Spectral &amp; Data Science (8)</button>
    </div>
    {track==="phase2"?<>
      <nav className="grid grid-cols-2 lg:grid-cols-4 gap-2" aria-label="Application cases">
        {cases.map((c,i)=><a key={c.slug} href={"#"+c.slug} aria-current={i===index?"location":undefined}
          onClick={()=>select(i)} className={action+" flex items-center aria-[current=location]:text-ozzy-cyan aria-[current=location]:border-ozzy-cyan"}>{c.topic}</a>)}
      </nav>
      <div className="flex flex-wrap justify-between gap-2 items-center">
        <span>Case {index+1} of {cases.length}</span>
        <button className={action} aria-pressed={large} onClick={()=>toggle(!large)}>Large text</button>
      </div>
      <CaseStudy key={index} item={cases[index]}/>
    </>:<>
      <nav className="grid grid-cols-2 lg:grid-cols-4 gap-2" aria-label="Phase III application cases">
        {phase3Cases.map((c,i)=><a key={c.slug} href={"#"+c.slug} aria-current={i===index?"location":undefined}
          onClick={()=>select(i)} className={action+" flex items-center aria-[current=location]:text-ozzy-green aria-[current=location]:border-ozzy-green"}>{c.topic}</a>)}
      </nav>
      <div className="flex flex-wrap justify-between gap-2 items-center">
        <span>Phase III case {index+1} of {phase3Cases.length}</span>
        <button className={action} aria-pressed={large} onClick={()=>toggle(!large)}>Large text</button>
      </div>
      <Phase3CaseStudy key={phase3Cases[index].slug} item={phase3Cases[index]}/>
    </>}
  </div>;
}
