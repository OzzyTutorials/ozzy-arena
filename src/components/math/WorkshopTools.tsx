"use client";

import {useState,type ReactNode} from "react";
import {canonical,type Grid} from "@/lib/linear";
import {RotateCcw} from "lucide-react";

export const action="min-h-11 rounded-lg border border-white/20 bg-black/30 px-3 py-2 text-sm hover:border-ozzy-cyan aria-pressed:bg-ozzy-cyan/10 aria-pressed:text-ozzy-cyan aria-pressed:border-ozzy-cyan disabled:opacity-50";
export const primary="min-h-11 rounded-lg bg-ozzy-cyan px-4 py-2 font-semibold text-black hover:bg-white disabled:opacity-50";
export const panel="ozzy-panel rounded-2xl p-4 sm:p-6 space-y-4";
export const field="min-h-11 rounded-lg border border-white/30 bg-black px-2 py-2 font-mono text-white";
export const tuple=(x:string[])=>"("+x.join(", ")+")";

export function Table({a,name,mark}:{a:Grid;name:string;mark?:(i:number,j:number)=>boolean}){
  return <div className="inline-flex max-w-full flex-wrap items-center gap-2 align-middle font-mono" role="img"
    aria-label={name+" with rows "+a.map(tuple).join(", ")}>
    <span>{name} =</span>
    <span className="max-w-full grid gap-1 rounded-md border-x-2 border-white/60 px-1" style={{gridTemplateColumns:"repeat("+a[0].length+",minmax(0,auto))"}}>
      {a.flatMap((row,i)=>row.map((v,j)=><span key={i+"-"+j} className={"rounded text-center min-w-7 px-1 py-1 "+(mark?.(i,j)?"bg-ozzy-cyan/20 text-ozzy-cyan":"")}>{v}</span>))}
    </span>
  </div>;
}

export function TryNumber({prompt,answer,hint,reason,opposite}:{prompt:string;answer:string;hint:string;reason:string;opposite?:string}){
  const [value,set]=useState("");
  const [mode,change]=useState<"edit"|"check"|"reveal">("edit");
  let message="",ok=false;
  if(mode==="check"){
    try{
      const guess=canonical(value);
      ok=guess===answer;
      const oppositeSign=guess===(answer.startsWith("-")?answer.slice(1):"-"+answer);
      message=ok?"Correct. ":opposite && oppositeSign?opposite:hint;
    } catch(e){message=(e as Error).message}
  }
  return <form className="rounded-xl border border-ozzy-cyan/25 bg-ozzy-cyan/5 p-4 space-y-3"
    onSubmit={e=>{e.preventDefault();change("check")}}>
    <label className="block font-medium">{prompt}
      <input className={field+" mt-2 block w-full max-w-xs"} value={value} maxLength={48} autoComplete="off"
        placeholder="Integer, fraction or decimal" onChange={e=>{set(e.target.value);change("edit")}}/>
    </label>
    <div className="flex flex-wrap gap-2">
      <button className={primary}>Check answer</button>
      <button type="button" className={action} onClick={()=>change(mode==="reveal"?"edit":"reveal")}>{mode==="reveal"?"Hide explanation":"Explain"}</button>
    </div>
    <div role="status" className={ok||mode==="reveal"?"text-ozzy-green":"text-[#ffcf88]"}>
      {message}{(ok||mode==="reveal") && <span>Answer = {answer}. {reason}</span>}
    </div>
  </form>;
}

export function Activities({items}:{items:{name:string;body:ReactNode}[]}){
  const [index,select]=useState(0);
  const [large,toggle]=useState(false);
  const [keys,reset]=useState(items.map(()=>0));
  return <div data-stage={large} className="space-y-4">
    <div className="flex flex-wrap justify-between gap-2">
      <nav aria-label="Choose an activity" className="flex gap-2 flex-wrap">
        {items.map(({name},i)=><button key={name} className={action} aria-pressed={index===i} onClick={()=>select(i)}>{name}</button>)}
      </nav>
      <div className="flex gap-2 flex-wrap">
        <button className={action} aria-pressed={large} onClick={()=>toggle(!large)}>Large text</button>
        <button className={action+" inline-flex items-center gap-2"} onClick={()=>reset(keys.map((v,i)=>i===index?v+1:v))}>
          <RotateCcw size={16} aria-hidden/>Reset activity
        </button>
      </div>
    </div>
    {items.map(({name,body},i)=><div key={name+keys[i]} hidden={i!==index}>{body}</div>)}
  </div>;
}
