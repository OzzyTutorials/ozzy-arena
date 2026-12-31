"use client";

import Link from "next/link";
import {Suspense, useState} from "react";
import {useSearchParams} from "next/navigation";
import {ShareEmbedBar} from "@/components/shell/ShareEmbedBar";
import {classroomPath} from "@/lib/classroom";
import {scanPlans, type Ray} from "@/lib/systems";
import {checkReconstruction, explainPrediction, pairNames, reconstruct, restoreScan,
  scanPath, startScan, systemPath, variables, type Scan} from "@/lib/scanner";
import type {Grid} from "@/lib/linear";

const button="rounded-lg border border-white/25 px-3 py-2 text-sm hover:border-ozzy-cyan aria-pressed:bg-ozzy-cyan/10 aria-pressed:text-ozzy-cyan aria-pressed:border-ozzy-cyan disabled:opacity-40";
const primary="rounded-lg bg-ozzy-cyan text-black font-semibold px-4 py-2";
const panel="ozzy-panel rounded-2xl p-4 sm:p-5 space-y-4";
const field="rounded-lg border border-white/25 bg-black p-2 text-center font-mono min-w-0";
type Analysis=ReturnType<typeof reconstruct>;
const tuple=(xs:string[])=>"("+xs.join(", ")+")";
// Every reading comes from an integer number of tenths.
function asDecimal(q:string){
  const [n,d="1"]=q.split("/");
  return Number(n)/Number(d);
}
const plans=["Independent","Two readings","Repeat","Conflict","Noisy repeat","Noisy third"];

function Diagram({scan,groups,visible}:{scan:Scan;groups:Analysis["groups"];visible:boolean}){
  const nodes=[[180,43],[70,207],[290,207]];
  const ends:Record<Ray,number[]>={xy:[0,1],yz:[1,2],xz:[0,2]};
  const colors=["#58dcff","#78efae","#f5bc74"];
  return <svg viewBox="0 0 360 264" className="mx-auto max-w-md w-full rounded-xl bg-[#040c16] border border-white/10"
    role="img" aria-label={"Pairs measured. "+groups.map(g=>pairNames[g.dir]+" gives "+g.readings.join(" and ")).join(". ")}>
    <defs><pattern id="scan-dots" width="16" height="16" patternUnits="userSpaceOnUse">
      <circle cx="8" cy="8" r="1" fill="#233850"/></pattern></defs>
    <rect width="360" height="264" fill="url(#scan-dots)"/>
    {(Object.keys(ends) as Ray[]).map((dir,i)=>{
      const [a,b]=ends[dir].map(n=>nodes[n]);
      const group=groups.find(g=>g.dir===dir);
      const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;
      return <g key={dir}>
        <path d={"M"+a+"L"+b} stroke={group?colors[i]:"#516578"} strokeWidth={group?3:1.5} strokeDasharray={group?undefined:"4 5"}/>
        {group && <g transform={"translate("+x+" "+y+")"}>
          <rect x="-42" y={-6-10*group.indices.length} width="84" height={12+20*group.indices.length} rx="9" fill="#071421" stroke={colors[i]}/>
          {group.indices.map((index,j)=><text key={index} textAnchor="middle" y={5+20*j-10*(group.indices.length-1)}
            fontSize="14" fill={colors[i]}>R{index+1} · {asDecimal(group.readings[j])}</text>)}
        </g>}
      </g>;
    })}
    {nodes.map(([x,y],i)=><g key={i} transform={"translate("+x+" "+y+")"}>
      <circle r="28" fill="#102032" stroke="#b4cde6" strokeWidth="2"/>
      <text textAnchor="middle" y="6" fontSize="17" fill="white">{variables[i]}{visible?"="+scan.source[i]:""}</text>
    </g>)}
  </svg>;
}

function Rows({rows,label,pivots=[]}:{rows:Grid;label:string;pivots?:number[]}){
  return <table aria-label={label} className="w-full text-center font-mono">
    <thead><tr>{["","x","y","z","b"].map(h=><th key={h} className="py-1 text-ozzy-dim">{h}</th>)}</tr></thead>
    <tbody>{rows.map((row,i)=><tr key={i} className="border-t border-white/10">
      <th className="text-ozzy-dim font-normal">R{i+1}</th>
      {row.map((v,j)=><td key={j} className={"py-2 "+(j===3?"border-l border-white/40 text-ozzy-cyan ":"")+
        (pivots[i]===j?"bg-ozzy-green/15 font-bold underline":"")}>{v}</td>)}
    </tr>)}</tbody>
  </table>;
}

function Investigation({scan,analysis,stage,embed}:{scan:Scan;analysis:Analysis;stage:boolean;embed:boolean}){
  const {grid,result,conflict,fitted,residuals,squaredError}=analysis;
  const [prediction,predict]=useState("");
  const [answer,setAnswer]=useState(["","",""]);
  const [feedback,setFeedback]=useState("");
  const [reveal,setReveal]=useState(false);
  return <div className="space-y-4">
    <section className={panel}>
      <h2 className="text-xl font-bold">How many real triples fit every row?</h2>
      <p>Each row of [A | b] uses 1 for a measured quantity and 0 for the one left out. The final column gives the observed sum as an exact number.</p>
      <Rows rows={grid} label="Measured system"/>
      <div className="flex flex-wrap gap-2">{["None","Exactly one","Infinitely many"].map((name,i)=>{
        const value=["0","1","∞"][i];
        return <button key={name} className={button} aria-pressed={prediction===value} onClick={()=>predict(value)}>{name}</button>;
      })}</div>
      <p className="text-ozzy-cyan" role="status">{prediction && explainPrediction(scan,prediction)}</p>
      <div className="flex flex-wrap gap-4 items-center">
        <Link href={classroomPath(systemPath(grid,stage),embed)} className="text-ozzy-green underline">Row reduce these readings →</Link>
        <button className={button} aria-expanded={reveal} onClick={()=>setReveal(!reveal)}>{reveal?"Hide":"Show"} reduction</button>
      </div>
      {reveal && <div className="space-y-3">
        <h3 className="font-semibold">Reduced form · pivots underlined</h3>
        <Rows rows={result.rref} label="Reduced system" pivots={result.pivotCols}/>
        <p>rank(A) = {result.rank} · rank([A | b]) = {result.pivotCols.length} · nullity(A) = {result.nullity}</p>
        <p>{!result.base?"The last column has a pivot, giving 0 = 1. No triple works.":
          result.nullity?"All solutions come from "+tuple(result.base)+" plus arbitrary real multiples of "+result.directions.map(tuple).join(" and ")+". Each direction leaves the measurements unchanged.":
          "Recovered triple · "+tuple(result.base)+". Each unknown has its own pivot."}</p>
        {result.steps.length>0 && <ol className="list-decimal pl-6 text-sm space-y-1">{result.steps.map((s,i)=><li key={i}>{s}</li>)}</ol>}
      </div>}
    </section>
    {(!conflict||(!prediction && !reveal)) && <form className={panel} onSubmit={e=>{
      e.preventDefault();
      try{setFeedback(checkReconstruction(scan,answer))}catch(err){setFeedback((err as Error).message)}
    }}>
      <h2 className="text-xl font-bold">Try a reconstruction</h2>
      <p>Use exact fractions or decimals. If a row fails, check which pair it measures.</p>
      <div className="flex gap-3">{variables.map((v,i)=><label key={v} className="min-w-0">{v}
        <input className={field+" w-full"} value={answer[i]} maxLength={32} aria-label={"Estimate "+v}
          onChange={e=>{setAnswer(answer.map((s,j)=>i===j?e.target.value:s));setFeedback("")}}/></label>)}</div>
      <button className={primary}>Check triple</button>
      <p role="status" className="text-ozzy-green">{feedback}</p>
    </form>}
    {(prediction||reveal) && conflict && <details className={panel}>
      <summary className="cursor-pointer text-lg font-bold text-ozzy-green">What would a least-squares fit do?</summary>
      <p>Give each row equal weight. For {pairNames[conflict.dir]}, the mean of {conflict.readings.join(", ")} is {conflict.mean}. This minimizes the sum of squared discrepancies for that pair.</p>
      <p>The three possible pair rows form an invertible matrix (determinant 2 in the order x + y, y + z, x + z). Any subset of distinct pairs can therefore attain its means simultaneously.</p>
      <p>{fitted.nullity?"One best fit":"Unique best fit"} · {tuple(fitted.base!)}. {fitted.nullity?"A free direction still remains.":""}</p>
      <p>Predicted minus observed · {tuple(residuals)}. Sum of squared errors · {squaredError}.</p>
      <p>The error is positive. This fit compromises between conflicting observations and cannot satisfy them all.</p>
    </details>}
  </div>;
}


function Scanner(){
  const params=useSearchParams();
  const [stage,setStage]=useState(params.get("stage")==="1");
  const embed=params.get("embed")==="1";
  const [state,setState]=useState(()=>{
    try{return {scan:restoreScan(params),warning:""}}
    catch{return {scan:startScan,warning:"Invalid scanner link. Showing the three independent readings."}}
  });
  const [visible,setVisible]=useState(false);
  const [revision,setRevision]=useState(0);
  const {scan,warning}=state;
  const analysis=reconstruct(scan);
  const {rays,source,offset}=scan;
  function update(patch:Partial<Scan>){
    setState({scan:{...scan,...patch},warning:""});
    setRevision(n=>n+1);
  }
  function navigate(path:string){
    return classroomPath(path+(stage?(path.includes("?")?"&":"?")+"stage=1":""),embed);
  }
  return <article className="mx-auto max-w-6xl pb-10 space-y-5" data-stage={stage}>
    <div className="flex items-center justify-between flex-wrap gap-3">
      <Link href={navigate("/linear-algebra?topic=systems")} className="text-ozzy-cyan">← Systems and elimination</Link>
      <ShareEmbedBar statePath={scanPath(scan,stage)} stageMode={stage} onToggleStageMode={()=>setStage(!stage)}
        onReset={()=>{update(startScan);setVisible(false)}}/>
    </div>
    <header className="space-y-2">
      <p className="font-mono text-sm text-ozzy-cyan">LINEAR ALGEBRA / INVERSE PROBLEMS</p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold">Scanner reconstruction</h1>
      <p>Three hidden quantities. Each sensor adds a pair. Can you recover the object from its readings?</p>
      <p className="text-ozzy-dim text-sm">This simplified model uses synthetic data. The controls generate whole numbers, but the equations allow all real solutions.</p>
    </header>
    {warning && <p role="alert">{warning}</p>}
    <nav className="flex gap-2 flex-wrap" aria-label="Scanner examples">
      {plans.map(name=>{
        const plan=scanPlans[name];
        return <button key={name} className={button} aria-pressed={plan.rays.join()===rays.join() && plan.offset===offset}
          onClick={()=>update(plan)}>{name}</button>;
      })}
    </nav>
    <div className="grid gap-5 items-start lg:grid-cols-2">
      <section className={panel}>
        <div className="flex justify-between items-center gap-2">
          <h2 className="text-xl font-bold">Sensor layout</h2>
          <button className={button} aria-expanded={visible} onClick={()=>setVisible(!visible)}>{visible?"Hide":"Reveal"} source</button>
        </div>
        <Diagram scan={scan} groups={analysis.groups} visible={visible}/>
        {visible && <div className="grid grid-cols-3 gap-4">{source.map((v,i)=><label key={i}>{variables[i]} = {v}
          <input className="ozzy-slider w-full" type="range" min={0} max={9} value={v} aria-label={"Source "+variables[i]}
            onChange={e=>update({source:source.map((s,j)=>i===j?Number(e.target.value):s)})}/></label>)}</div>}
        <p className="text-sm text-ozzy-dim">Change a pair, remove a row or repeat a reading. A dashed edge has no measurement. Edits restart your prediction.</p>
        {rays.map((dir,i)=><div key={i} className="flex flex-wrap gap-2 items-center">
          <label className="flex items-center gap-2">R{i+1}
            <select className={field} aria-label={"Pair "+(i+1)} value={dir}
              onChange={e=>update({rays:rays.map((r,j)=>i===j?e.target.value as Ray:r)})}>
              {Object.entries(pairNames).map(([v,name])=><option key={v} value={v}>{name}</option>)}
            </select>
          </label>
          <span className="text-ozzy-cyan font-mono">= {asDecimal(analysis.grid[i][3])}</span>
          <button className={button+" ml-auto"} disabled={rays.length===1} aria-label={"Remove row "+(i+1)}
            onClick={()=>update({rays:rays.filter((_,j)=>j!==i)})}>Remove</button>
        </div>)}
        <div className="flex flex-wrap gap-2">
          <button className={button} disabled={rays.length===4}
            onClick={()=>update({rays:[...rays,(Object.keys(pairNames) as Ray[]).find(d=>!rays.includes(d))??rays[0]]})}>Add reading</button>
          <button className={button} disabled={rays.length===4} onClick={()=>update({rays:[...rays,rays[0]]})}>Repeat first</button>
        </div>
        <label className="block">Offset on last reading (R{rays.length}) · {offset>0?"+":""}{offset/10}
          <input className="ozzy-slider w-full" aria-label="Offset in tenths" type="range" min={-10} max={10} value={offset}
            aria-valuetext={String(offset/10)} onChange={e=>update({offset:Number(e.target.value)})}/>
        </label>
        <p className="text-sm text-ozzy-dim">The offset simulates measurement error and always follows the last row. The solver sees only the measured sums.</p>
      </section>
      <Investigation key={revision} scan={scan} analysis={analysis} stage={stage} embed={embed}/>
    </div>
    <footer className={panel}>
      <h2 className="text-lg font-semibold">Try a controlled comparison</h2>
      <p>Start with Two readings. Repeat the first, then change R3 to x + z. Which edit fixes the free variable? Compare Noisy third with Noisy repeat. Why can only one detect the error from the equations alone?</p>
      <Link href={navigate("/linear-algebra/python?lab=scanner")} className="inline-block text-ozzy-cyan underline">Check these experiments in Python →</Link>
    </footer>
  </article>;
}

export default function ScannerPage(){
  return <Suspense fallback={<p>Loading scanner…</p>}><Scanner/></Suspense>;
}
