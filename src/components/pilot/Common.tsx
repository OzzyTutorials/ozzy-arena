"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState, type ReactNode, type ComponentType } from "react";
import { useSearchParams } from "next/navigation";

import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";

export type QueryProps = { params:URLSearchParams };
function QueryBridge({apply}:{apply:(s:string)=>void}){
  const raw=useSearchParams()?.toString()??"";
  useEffect(()=>apply(raw),[apply,raw]);
  return null;
}
export function QueryStage({component:Stage}:{component:ComponentType<QueryProps>}){
  const [raw,setRaw]=useState("");
  return <><Suspense fallback={null}><QueryBridge apply={setRaw}/></Suspense>
    <Stage key={raw} params={new URLSearchParams(raw)}/></>;
}

export type ParamsLike = { get(name: string): string | null; toString(): string };
function LiveSearchParams({ render }: { render: (p: ParamsLike) => ReactNode }) {
  const searchParams = useSearchParams();
  return <>{render(searchParams)}</>;
}
export function SearchParamsStage({
  className = "wave2 drill-arena",
  render,
}: {
  className?: string;
  render: (searchParams: ParamsLike) => ReactNode;
}) {
  return (
    <div className={className}>
      <Suspense fallback={render(new URLSearchParams())}>
        <LiveSearchParams render={render} />
      </Suspense>
    </div>
  );
}

export function useBox<T extends SVGSVGElement|HTMLDivElement>(width=560,height=300){
  const ref=useRef<T>(null);
  const [box,set]=useState({width,height});
  useEffect(()=>{
    const el=ref.current;
    if(!el)return;
    const measure=()=>{const {width,height}=el.getBoundingClientRect();if(width&&height)set(b=>b.width===width&&b.height===height?b:{width,height})};
    measure();
    const ro=new ResizeObserver(measure);ro.observe(el);return ()=>ro.disconnect();
  },[]);
  return {ref,...box};
}
export function NumberField({label,value,min,max,onChange}:{label:string;value:number;min:number;max:number;onChange:(v:number)=>void}){
  const [draft,set]=useState<string|null>(null);
  return <input type="number" min={min} max={max} step="any" aria-label={label} value={draft??Number(value.toFixed(6))}
    onChange={e=>set(e.target.value)}
    onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();if(e.key==="Escape")set(null)}}
    onBlur={e=>{if(draft!==null&&Number.isFinite(e.currentTarget.valueAsNumber))onChange(Math.max(min,Math.min(max,e.currentTarget.valueAsNumber)));set(null)}}/>
}
export function Range({label,value,min,max,step,onChange,unit=""}:{label:string;value:number;min:number;max:number;step:number;unit?:string;onChange:(v:number)=>void}){
  return <label className="range"><span>{label} <b>{Number(value.toFixed(5))}{unit}</b></span>
    <input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={e=>onChange(+e.target.value)}/></label>
}
export function Actions({path,drill,embed,stage,toggle,reset,children}:{path:string;drill:string;embed:boolean;stage:boolean;toggle:()=>void;reset:()=>void;children?:ReactNode}){
  return <div className="actions"><ShareEmbedBar statePath={path} stageMode={stage} onToggleStageMode={toggle} onReset={reset}/>
    <Link href={drill+"?from="+encodeURIComponent(path.split("?")[1])+(embed?"&embed=1":"")}>Practice this idea →</Link>{children}</div>
}
