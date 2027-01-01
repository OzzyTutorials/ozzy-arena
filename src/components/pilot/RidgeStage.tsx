"use client";
import {useEffect,useMemo,useRef,useState,type PointerEvent,type ReactNode} from "react";
import Link from "next/link";
import {NumberField,useBox,type QueryProps} from "@/components/pilot/Common";
import {geometry,drawPath} from "@/components/pilot/drawing";
import {clamp,trace,tidy,modelURL,readModel,type Model} from "@/lib/pilotMath";
import {verifyLassoKKT,type Vec2} from "@/lib/regularization";

export const NAMES = ["β₁","β₂","Both together"] as const;
export const num = (x:number) => +x.toFixed(6);
const pair = (a:Vec2) => "("+a.map(x=>Math.abs(x)<1e-10?"0.00":Math.abs(x)<.005?x.toPrecision(2):x.toFixed(2)).join(", ")+")";

export type RidgeReadingContext = {
  state: Model;
  cap: number;
  task: boolean;
  stage: boolean;
  toggleStage: () => void;
  choice: number;
  predict: (i: number) => void;
  verdict: string;
  clearVerdict: () => void;
  penalty: (v: number) => void;
  reveal: () => void;
  load: (id: string) => void;
  replace: (s: Model) => void;
  warning: string;
  warn: (s: string) => void;
  kkt: number;
  url: string;
  spotlight: (id: string, label: string) => ReactNode;
  inlineRef: React.MutableRefObject<Vec2 | null>;
  isEmbed: boolean;
};

function useStage(enabled:boolean){
  const ref=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const grid=ref.current!;
    const stage=grid.querySelector<HTMLElement>(".experiment")!;
    const plane=grid.querySelector<SVGElement>("#plane")!;
    function measure(){
      const vh=Math.min(innerHeight,window.visualViewport?.height??innerHeight);
      const candidate=enabled&&innerWidth>=1180&&vh>=800;
      grid.classList.toggle("candidate",candidate);
      const fits=candidate&&stage.offsetHeight<=.82*vh&&plane.getBoundingClientRect().width>=500&&stage.scrollWidth<=stage.clientWidth;
      grid.classList.toggle("sticky",fits);
      if(!fits)grid.classList.remove("candidate");
    }
    const ro=new ResizeObserver(measure);
    measure();ro.observe(stage);ro.observe(grid);
    window.addEventListener("resize",measure);window.visualViewport?.addEventListener("resize",measure);
    return ()=>{ro.disconnect();window.removeEventListener("resize",measure);window.visualViewport?.removeEventListener("resize",measure)}
  },[enabled]);
  return ref;
}

export function RidgeStage({
  params,
  home=false,
  renderReading,
}:QueryProps&{home?:boolean;renderReading?:(ctx:RidgeReadingContext)=>ReactNode}){
 const [state,set]=useState(()=>readModel(params));
 const {a,q,l,full,preset}=state,task=preset==="task";
 const [stage,enlarge]=useState(params.get("stage")==="1");
 const [pin,setPin]=useState(""),[peek,preview]=useState("");
 const [choice,predict]=useState(-1),[verdict,score]=useState(""),[checked,check]=useState(false);
 const [locked,lock]=useState<number[]|null>(null);
 const [warning,warn]=useState("");
 const inline=useRef<Vec2|null>(null),scrub=useRef<Vec2|null>(null);
 const plane=useBox<SVGSVGElement>(),path=useBox<SVGSVGElement>(560,86);
 const layout=useStage(!home&&!stage&&!full&&!task);
 const base=useMemo(()=>trace(a,q),[a,q]);
 const m={...base,cap:Math.max(base.cap,Math.ceil(l*100)/100)};
 const r=m.ridge(l),b=m.lasso(l),spot=peek||pin;
 const off=b.map(x=>Math.abs(x)<1e-10),count=off.filter(Boolean).length;
 const g=geometry(m,r,b,plane.width,plane.height,q,a,l,spot,locked);
 const chart=drawPath(m,r,b,path.width,path.height,full,l);
 const start=m.off.map(ranges=>ranges[0][0]);
 const first=Math.abs(start[0]-start[1])<1e-9?2:start[0]<start[1]?0:1;
 const knot=Math.min(...start);
 const jump=()=>document.getElementById("penalty")?.focus({preventScroll:true});
 function reveal(){
   requestAnimationFrame(()=>{jump();if(!layout.current?.classList.contains("sticky"))document.querySelector(".experiment")?.scrollIntoView({block:"start"})});
 }
 function replace(s:Model){
   set(s);check(false);predict(-1);score("");warn("");
 }
 function load(id:string){
   replace(readModel(new URLSearchParams(id?"preset="+id:"")));setPin("");preview("");reveal();
 }
 function penalty(v:number){
   const next=clamp(v,0,m.cap);
   set({...state,l:next});check(false);
   if(choice>=0&&!verdict&&next>=knot)score((choice===first?"Correct. ":"Look again. ")+NAMES[first]+(first===2?" vanish":" vanishes")+" at λ = "+num(knot)+".");
 }
 function move(i:number,v:number){
   if(task)return;
   const next:Vec2=[...a];next[i]=clamp(tidy(v),-4,4);replace({...state,a:next});
 }
 function pathMove(e:PointerEvent<SVGSVGElement>){
   const x=e.clientX-e.currentTarget.getBoundingClientRect().left;
   penalty(Math.round((x-chart.left)/chart.wid*m.cap*100)/100);
 }
 function spotlight(id:string,label:string){
   return <button className="spot" aria-pressed={pin===id} onPointerEnter={e=>{if(e.pointerType==="mouse")preview(id)}} onPointerLeave={()=>preview("")}
     onFocus={()=>preview(id)} onBlur={()=>preview("")} onClick={()=>{set({...state,full:false});setPin(pin===id?"":id);preview("");if(!layout.current?.classList.contains("sticky"))requestAnimationFrame(()=>plane.ref.current?.scrollIntoView({block:"center"}))}}>{label}</button>
 }
 const explanation=!l?"At zero penalty the loss alone determines the fit.":count===2?"Both Lasso coefficients are zero. Lower λ to find where the last feature returns.":count===1?NAMES[off[0]?0:1]+" = 0 — keep raising λ to see how long it stays switched off.":"Both Lasso coefficients are active. Raise λ until a diamond point reaches an axis.";
 const kkt=verifyLassoKKT(a,...q,l,b).maxViolation;
 const url=modelURL(state,stage);
 return <div data-stage={stage} onKeyDown={e=>{if(e.key==="Escape"){setPin("");preview("")}}}>
 <div id="layout" ref={layout}>
 <div className="intro">
 <div className="eyebrow">{home?"Interactive mathematics":"Machine learning   /   Ridge & Lasso"}</div>
 <h1>{home?"Mathematics you can move.":"Why Lasso Can Switch Features Off"}</h1>
 <p>{home?"Raise λ. Can you switch off exactly one Lasso coefficient?":"Can increasing one penalty make a coefficient disappear completely?"}</p>
 </div>
 <section className="experiment" aria-label="Regularization experiment">
 <div className="panel">
 {!home&&<div className="tabs">{["Explore the geometry","Compare the paths"].map((title,i)=><button key={title} aria-pressed={full===!!i} onClick={()=>set({...state,full:!!i})}>{title}</button>)}</div>}
 <div className="frame">
 <svg id="plane" ref={plane.ref} style={{display:full?"none":"block"}} aria-label="Coefficient plane with a circular Ridge constraint and a Lasso diamond. Drag OLS to move the loss contours.">
 <g dangerouslySetInnerHTML={{__html:g.html}}/>
 <g id="handle" transform={"translate("+g.o.join(" ")+")"} className={locked?"moving":""}
 role="slider" tabIndex={task?-1:0} aria-disabled={task} aria-label="OLS point. Left and right change beta one, up and down change beta two." aria-valuemin={-4} aria-valuemax={4} aria-valuenow={a[0]} aria-valuetext={"Beta one "+a[0]+", beta two "+a[1]}
 onKeyDown={e=>{
   const i=Number(["ArrowUp","ArrowDown"].includes(e.key));
   if(!["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Home","End"].includes(e.key))return;
   e.preventDefault();move(i,e.key==="Home"?-4:e.key==="End"?4:a[i]+(["ArrowUp","ArrowRight"].includes(e.key)?.05:-.05))
 }}
 onPointerDown={e=>{if(!task){e.currentTarget.setPointerCapture(e.pointerId);lock(g.map)}}}
 onLostPointerCapture={()=>lock(null)}
 onPointerMove={e=>{
   if(!locked||!e.currentTarget.hasPointerCapture(e.pointerId))return;
   const rect=plane.ref.current!.getBoundingClientRect(),[x,y,s]=locked;
   const snap=(n:number)=>clamp(Math.round(n/s*20)/20,-4,4);
   replace({...state,a:[snap(e.clientX-rect.left-x),snap(rect.top+y-e.clientY)]});
 }}>
 <circle r="11" className="halo" fill="none" stroke="var(--ols)" strokeWidth="6"/>
 <circle r="7" className="ring" fill="var(--stage)" stroke="var(--ols)" strokeWidth="2"/>
 <circle r="3.5" fill="var(--ols)"/><rect x="-22" y="-22" width="44" height="44" fill="transparent"/>
 </g></svg>
 <svg id="path" className={full?"full":""} ref={path.ref} role="img" aria-label="Coefficient paths against penalty. Ridge circles, Lasso diamonds. Solid beta one and dashed beta two."
 onPointerDown={e=>{scrub.current=[e.clientX,e.clientY];e.currentTarget.setPointerCapture(e.pointerId)}}
 onPointerMove={e=>{const p=scrub.current;if(p&&Math.abs(e.clientX-p[0])>Math.abs(e.clientY-p[1]))pathMove(e)}}
 onPointerUp={e=>{if(scrub.current)pathMove(e);scrub.current=null}} onPointerCancel={()=>scrub.current=null}
 dangerouslySetInnerHTML={{__html:chart.html}}/>
 </div>
 </div>
 <div className="deck">
 <div className="controls"><label htmlFor="penalty">λ</label>
 <input type="range" id="penalty" min="0" max={m.cap} step="any" value={l} aria-valuenow={l} aria-valuetext={"Penalty "+num(l)} onChange={e=>penalty(+Number(e.target.value).toFixed(3))} onKeyDown={e=>{if(e.key.startsWith("Arrow")){e.preventDefault();penalty(tidy(l+(["ArrowRight","ArrowUp"].includes(e.key)?.01:-.01)))}}}/>
 <NumberField label="Penalty λ" value={l} min={0} max={m.cap} onChange={penalty}/></div>
 <div className="nums"><div><span>○ Ridge</span><output>{pair(r)}</output></div><div><span>◇ Lasso</span><output>{pair(b)}</output></div></div>
 <p id="insight" aria-live="polite">{home&&count===1?"One feature remains. Open the lab to see why the other stays at zero.":explanation}</p>
 {!task&&<div className="row">{a.map((v,i)=><label key={i}>OLS {NAMES[i]}<NumberField label={"OLS "+NAMES[i]} value={v} min={-4} max={4} onChange={v=>move(i,v)}/></label>)}<button id="reset" onClick={()=>load("")}>Reset</button></div>}
 {home?<div className="set"><Link className="cta" href={url}>Open the full lab →</Link><a href="#arena-catalog">Explore the labs</a><Link href="/linear-algebra">Linear Algebra</Link></div>:<>
 <p id="context">Q = [{q[0]}, {q[1]} | {q[1]}, {q[2]}] · λ max = {num(m.end)}</p>
 {full&&<div id="events">Hatching marks zero intervals. Diamonds mark Lasso transitions. Rings mark isolated Ridge crossings.<br/>
 {[...m.knots,m.end].map(t=><button key={t} onClick={()=>penalty(t)}>{t===m.end?"λ max":"Kink"} {num(t)}</button>)}
 {m.roots.map((t,i)=>t>0&&<button key={i} disabled={t>1000} onClick={()=>penalty(t)}>Ridge {NAMES[i]} = 0 at {num(t)}</button>)}</div>}
 {spot&&!full&&<p className="note" role="status">{!l?"Raise λ to see an outward normal.":spot==="normal"?"The negative loss gradient points away from the center of the circle.":count===1?"The ray lies in the vertex normal cone. The crossbar is a scaled subgradient segment.":count===2?"At zero the subdifferential is a square. The ball has radius zero.":"The fit is on an edge. Its outward normal has a single direction."}</p>}
 {task&&<div id="challenge">Keep only a positive β₂. <button onClick={()=>check(true)}>Check solution</button> <button onClick={()=>load("")}>Exit</button>
 {checked&&<p role="status">{off[0]&&b[1]>0&&kkt<1e-7?"Solved. β₁ is zero and β₂ is positive.":off[1]?"Lower λ to bring β₂ back.":"Raise λ until β₁ reaches zero."}</p>}</div>}
 </>}
 </div></section>
{!home&&renderReading?.({
  state,
  cap:m.cap,
  task,
  stage,
  toggleStage:()=>enlarge(!stage),
  choice,
  predict,
  verdict,
  clearVerdict:()=>score(""),
  penalty,
  reveal,
  load,
  replace,
  warning,
  warn,
  kkt,
  url,
  spotlight,
  inlineRef:inline,
  isEmbed:params.get("embed")==="1",
})}</div></div>
}
