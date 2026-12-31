"use client";

import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {Suspense,useState} from "react";
import {ShareEmbedBar} from "@/components/shell/ShareEmbedBar";
import {VectorPlot} from "@/components/math/VectorPlot";
import {analyze,challenge,coefficient,combine,coordinate,examples,pair,show,value,type Problem,type V} from "@/lib/vectors";

const button="rounded-lg border border-white/20 px-3 py-2 text-sm hover:border-ozzy-cyan aria-pressed:border-ozzy-cyan aria-pressed:bg-ozzy-cyan/10 aria-pressed:text-ozzy-cyan";
const field="w-full min-w-0 rounded-lg border border-white/20 bg-black p-2 text-center font-mono text-white aria-[invalid=true]:border-red-400";
const zero:V=[0,0];
const names=["u","v","b","start"];
const join=(p:Problem,start:V=zero)=>[...p.u,...p.v,...p.b,...start].map(String);
const inputPair=(a:string[],i:number):V=>[Number(a[i]),Number(a[i+1])];
const predictions=["Impossible","One pair","Infinitely many"];
const coordinates=["x","y"];

function Studio(){
  const params=useSearchParams();
  const span=params.get("mode")==="span";
  const embed=params.get("embed")==="1";
  const [stage,setStage]=useState(params.get("stage")==="1");
  const [integer,setInteger]=useState(span && params.get("domain")==="integer");
  const [overlay,setOverlay]=useState(span && params.get("overlay")==="1");
  const [prediction,setPrediction]=useState("");
  const [round,setRound]=useState(0);
  const [entries,setEntries]=useState(()=>params.get("points")?.split(",").length===8 ? params.get("points")!.split(",") : join(examples.Robot));
  const [coeff,setCoeff]=useState([params.get("s")??"1",params.get("t")??"1"]);
  const [guess,setGuess]=useState(["",""]);
  const [checked,setChecked]=useState(false);
  const [context,setContext]=useState(!span && params.get("view")==="data");
  const [explain,setExplain]=useState(false);
  function clear(){
    setPrediction("");setChecked(false);setExplain(false);setOverlay(false);
  }
  function load(problem:Problem){
    setEntries(join(problem)); setCoeff(["1","1"]);setGuess(["",""]);clear();
  }
  function update(i:number,n:string){
    setEntries(entries.map((e,j)=>j===i?n:e));clear();
  }
  function setScale(i:number,n:string){
    setCoeff(coeff.map((e,j)=>j===i?n:e));setChecked(false);
  }
  const valid=entries.every((a,i)=> (i>=6 ? span || context : i>=4 && !span) || coordinate(a)!==null);
  const [s,t]=coeff.map(coefficient);
  const legal=(q:ReturnType<typeof coefficient>)=>!!q && (!integer || q.d===1);
  const problem={u:inputPair(entries,0),v:inputPair(entries,2),b:inputPair(entries,4)};
  const {u,v,b}=problem;
  const start=span || context ? zero : inputPair(entries,6);
  const result=valid && s && t && legal(s) && legal(t) ? combine(u,v,s,t) : null;
  const info=valid?analyze(problem):null;
  const possible=integer ? info?.integer : info?.real;
  const answer=predictions[!possible?0:info?.dimension===2?1:2];
  const witness=integer?info?.integer:info?.real?.map(show);
  const query=new URLSearchParams({mode:span?"span":"foundations",points:entries.join(","),s:coeff[0],t:coeff[1]});
  if(context)query.set("view","data");
  if(overlay)query.set("overlay","1");
  if(integer)query.set("domain","integer");
  if(stage)query.set("stage","1");
  const path="/linear-algebra/vectors?"+query;
  const flags=(stage?"&stage=1":"")+(embed?"&embed=1":"");
  const samples:V[]=integer && overlay && valid?Array.from({length:49},(_,i)=>{
    const a=Math.floor(i/7)-3,c=i%7-3;
    return [a*u[0]+c*v[0],a*u[1]+c*v[1]];
  }):[];
  const attempted=guess.map(coefficient);
  const correct=valid && attempted.every((q,i)=>q && q.n===(2*u[i]-v[i])*q.d);
  return <article className="mx-auto max-w-6xl space-y-5 pb-10" data-stage={stage}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Link href={"/linear-algebra?topic=vectors"+flags} className="text-ozzy-cyan">← Linear Algebra</Link>
      <ShareEmbedBar statePath={path} stageMode={stage} onToggleStageMode={()=>setStage(!stage)}
        onReset={()=>{load(examples.Robot);setInteger(false);setRound(0);setContext(false)}}/>
    </div>
    <nav aria-label="Vector activities" className="flex flex-wrap gap-2">
      {["foundations","span"].map((mode,i)=><Link key={mode} className={button+" aria-[current=page]:border-ozzy-cyan aria-[current=page]:text-ozzy-cyan"}
        aria-current={span===!!i?"page":undefined} href={"/linear-algebra/vectors?mode="+mode+flags}>{i?"02 · Span and reachability":"01 · Vector playground"}</Link>)}
    </nav>
    <div>
      <h1 className="font-display text-3xl font-bold sm:text-4xl">{span?"Can you reach the target?":context?"Combine data vectors":"Build a displacement"}</h1>
      <p className="mt-2 max-w-3xl text-ozzy-dim">{span?"Choose a prediction before moving the controls. Find s and t so that s·u + t·v = b, or explain why no pair works.":context?"Each vector records a change in two performance measurements. Combine the changes or subtract them to compare optimizations.":"An arrow represents a change. Follow s copies of u, then t copies of v. Move the start and see what stays the same."}</p>
    </div>
    {span ? <div className="flex flex-wrap gap-2">
      {Object.keys(examples).map(name=><button key={name} className={button} onClick={()=>load(examples[name])}>{name}</button>)}
      <button className="rounded-lg bg-ozzy-cyan px-4 py-2 text-sm font-bold text-black" onClick={()=>{load(challenge(round));setRound(round+1)}}>New challenge →</button>
    </div> : <div className="flex gap-2">
      {["Movement","Data vectors"].map((label,i)=><button key={label} className={button} aria-pressed={context===!!i}
        onClick={()=>{setContext(!!i);clear()}}>{label}</button>)}
    </div>}
    <div className="grid items-start gap-5 lg:grid-cols-[1.1fr_1fr]">
      <div className="space-y-3">
        {result && info && s && t ? <>
          <VectorPlot start={start} elbow={[start[0]+value(s)*u[0],start[1]+value(s)*u[1]]}
            end={[start[0]+result.point[0],start[1]+result.point[1]]}
            target={span?b:undefined} dimension={info.dimension} direction={info.direction}
            overlay={overlay && span && !integer} samples={samples} caption={"Combined vector "+result.text+"."}
            onMove={span||context?undefined:a=>{setEntries([...entries.slice(0,6),...a.map(String)])}}/>
          <div role="status" className="rounded-xl border border-white/15 bg-black p-4">
            <p className="font-mono text-lg">{show(s)}·{pair(u)} + {show(t)}·{pair(v)} = <span className="text-ozzy-cyan">{result.text}</span></p>
            {span?<p className={result.matches(b)?"text-ozzy-green":"text-ozzy-dim"}>{result.matches(b)?"Target reached. Can another pair work?":"Target "+pair(b)+" · Try changing s or t."}</p>
              :context?<p>Net change (CPU seconds, traffic in MB) = {result.text}. A negative component means a reduction.</p>
              :<p>From {pair(start)} to {combine(u,v,s,t,start).text}. The displacement is {result.text}.</p>}
          </div>
        </>:<p role="alert" className="rounded-xl border border-red-400 p-5">Plot paused. Use whole coordinates from −20 to 20 and {integer?"integer coefficients.":"valid coefficients such as −2, 0.5 or 1/3."}</p>}
        {span && <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={overlay} onChange={e=>setOverlay(e.target.checked)}/>
          {integer?"Show sample dots for s,t from −3 to 3":"Highlight the real span (point, line or plane)"}
        </label>}
      </div>
      <div className="ozzy-panel space-y-4 rounded-2xl p-4 sm:p-5">
        {span && <div className="flex gap-2">{["Real coefficients","Integer moves"].map((label,i)=>
          <button key={label} className={button} aria-pressed={integer===!!i} onClick={()=>{
            setInteger(!!i);clear();if(i) setCoeff(coeff.map(r=>coefficient(r)?.d===1?r:"0"));
          }}>{label}</button>)}</div>}
        <div className="grid grid-cols-[4rem_1fr_1fr] items-center gap-2">
          <span/><span className="text-center text-sm text-ozzy-dim">{context?"CPU · s":"x"}</span><span className="text-center text-sm text-ozzy-dim">{context?"Traffic · MB":"y"}</span>
          {names.map((name,i)=>i===2&&!span || i===3&&(span||context) ? null :
            <div key={name} className="contents">
              <span className={["text-ozzy-cyan","text-ozzy-green","text-[#ff829c]","text-white"][i]}>{name}</span>
              {coordinates.map((axis,j)=><input key={axis} className={field} maxLength={3} aria-label={name+" "+axis} value={entries[2*i+j]}
                aria-invalid={coordinate(entries[2*i+j])===null} onChange={e=>update(2*i+j,e.target.value)}/>)}
            </div>)}
        </div>
        <p className="text-sm text-ozzy-dim">Whole coordinates from −20 to 20.{context?" Try adding two optimizations. Does improving one measure come at a cost to the other?":""}</p>
        {span && <fieldset className="space-y-2">
          <legend className="font-semibold">How many coefficient pairs can reach b?</legend>
          <div className="flex flex-wrap gap-2">{predictions.map(p=><button key={p} className={button} disabled={!valid} aria-pressed={prediction===p} onClick={()=>setPrediction(p)}>{p}</button>)}</div>
          {prediction && info && <p role="status" className="text-sm">{prediction===answer?"Correct. ":"Try again. "}{info.reason}</p>}
        </fieldset>}
        {!span && <p className="text-sm text-ozzy-dim">Multiply both components by the same scalar. A negative scalar reverses direction and zero removes that move. Subtraction adds the reversed second vector.</p>}
        {!span && <div className="flex flex-wrap gap-2">{["Add","Subtract","Reverse u","Zero"].map((label,i)=>
          <button key={label} className={button} onClick={()=>{setCoeff([["1","1"],["1","-1"],["-1","0"],["0","0"]][i]);setChecked(false)}}>{label}</button>)}</div>}
        {["s","t"].map((name,i)=>{
          const q=coefficient(coeff[i]);
          const exact=q?value(q):0;
          const limit=Math.max(4,Math.ceil(Math.abs(exact)));
          const approximate=q && !integer && 20%q.d!==0;
          return <div key={name} className="grid grid-cols-[1rem_1fr_5.5rem] items-center gap-3">
            <span>{name}</span>
            <input type="range" aria-label={name+" slider"} className="ozzy-slider" min={-limit} max={limit} step={integer?1:0.05}
              aria-valuetext={q?(approximate?"Near ":"")+show(q):"Edit the coefficient"}
              value={exact} onChange={e=>setScale(i,e.target.value)}/>
            <input className={field} aria-label={"Coefficient "+name} maxLength={14} value={coeff[i]} aria-invalid={!legal(q)}
              onChange={e=>setScale(i,e.target.value)}/>
          </div>
        })}
        <p className="text-sm text-ozzy-dim">Sliders start at ±4 and expand for larger entries. Type {integer?"integers":"values, fractions like 1/3 or up to four decimal places"}. The text fields set the exact values. Slider positions may be rounded.</p>
        {span && info && <div>
          <button className="text-ozzy-cyan underline" aria-expanded={explain} onClick={()=>setExplain(!explain)}>{explain?"Hide reasoning":"Explain reachability"}</button>
          {explain && <div className="mt-3 space-y-2">
            <p className="font-mono">{u[0]}s + ({v[0]})t = {b[0]}<br/>{u[1]}s + ({v[1]})t = {b[1]}</p>
            <p>{info.reason}</p>
            {info.dimension===2 && <p>Eliminate t by multiplying the first equation by {v[1]} and subtracting the second times {v[0]}. This gives {u[0]*v[1]-u[1]*v[0]}s = {b[0]*v[1]-b[1]*v[0]}. Substitute back to find t.</p>}
            <p className="text-ozzy-green">{answer}{witness?" · Try s = "+witness[0]+", t = "+witness[1]:""}</p>
            {possible && info.dimension<2 && <p>If a vector is zero, its coefficient can vary freely. Otherwise both directions lie on one line. Trade a whole number of moves in one direction for an equivalent number in the other.</p>}
          </div>}
        </div>}
      </div>
    </div>
    <section className="ozzy-panel rounded-2xl p-5 space-y-3">
      <h2 className="text-xl font-bold">{span?"Why the sliders cannot prove impossibility":"Predict a new combination"}</h2>
      {span?<><p>The span is the set of all s·u + t·v with real s and t. Two independent directions cover the plane. Parallel directions with at least one nonzero vector give a line through the origin. Two zero vectors give just the origin.</p>
        <p>Try the fractional example in both modes. With u = (2, 0) and v = (0, 3), reaching (1, 1) requires exactly 1/2 and 1/3. Rounding either coefficient changes the answer.</p>
        <p className="text-ozzy-dim">Challenge · Try Nearly parallel. Show why 10u − 9v reaches (1, 0) even though both coefficients lie outside the initial slider range.</p></>:
        <><p>Keep your current u and v. What is 2u − v? Work one coordinate at a time. The starting position does not affect the answer.</p>
        <div className="flex flex-wrap gap-2">
          {coordinates.map((axis,i)=><input className={field+" max-w-24"} key={axis} aria-label={"Prediction "+axis} value={guess[i]} onChange={e=>{setGuess(guess.map((g,j)=>i===j?e.target.value:g));setChecked(false)}}/>)}
          <button className={button} disabled={!valid} onClick={()=>setChecked(true)}>Check prediction</button></div>
        {checked && <p role="status">{correct?"Correct. Set s = 2 and t = −1 to see it on the grid.":attempted.some(q=>!q)?"Enter both coordinates.":"Check the "+(value(attempted[0]!)!==2*u[0]-v[0]?"x":"y")+" coordinate. Double the component of u, then subtract the matching component of v. Subtracting a negative adds its opposite."}</p>}
        <details><summary className="cursor-pointer text-ozzy-cyan">Worked example · Why does subtraction reverse an arrow?</summary>
          <p className="mt-2">For u = (3, 2) and v = (1, −2), the opposite of v is (−1, 2). Adding it to u gives (2, 4). Check by adding v back to recover u.</p>
        </details>
        <Link className="inline-block text-ozzy-cyan underline" href={"/linear-algebra/vectors?mode=span"+flags}>Next · Investigate span →</Link></>}
    </section>
  </article>;
}

export default function VectorsPage(){
  return <Suspense fallback={<p>Loading vectors…</p>}><KeyedStudio/></Suspense>;
}
function KeyedStudio(){
  return <Studio key={useSearchParams().toString()}/>;
}
