"use client";

import Link from "next/link";
import {Suspense,useState} from "react";
import {useSearchParams} from "next/navigation";
import {ShareEmbedBar} from "@/components/shell/ShareEmbedBar";
import {action,inputStyle,MatrixInput,MatrixReadout,InverseStudio} from "@/components/math/InverseStudio";
import {geometry,TransformPlot} from "@/components/math/TransformPlot";
import {canonical,type Grid} from "@/lib/linear";
import {column,multiply,same} from "@/lib/matrices";
import {analyzeMap,checkImage,composition,imageOf,initial,maps,modes,numeric,pathFor,readModel,restore,tuple,type Model} from "@/lib/transformations";

function Control({label,m,update}:{label:string;m:Grid;update:(g:Grid)=>void}){
  const selected=Object.keys(maps).find(name=>maps[name].flat().join(",")===m.flat().join(","));
  return <div className="space-y-2">
    <label className="flex gap-3 items-center font-mono text-ozzy-cyan">{label}
      <select aria-label={label+" preset"} className={inputStyle+" text-sm text-white"} value={selected??""} onChange={e=>update(maps[e.target.value])}>
        <option value="" disabled>Custom</option>{Object.keys(maps).map(n=><option key={n}>{n}</option>)}
      </select>
    </label>
    <MatrixInput matrix={m} label={label} edit={update}/>
  </div>;
}
function Predict({expected,other}:{expected:string[];other?:string[]}){
  const [guess,setGuess]=useState(["",""]);
  const [message,setMessage]=useState("");
  return <form className="flex flex-wrap items-center gap-2" onSubmit={e=>{
    e.preventDefault();
    try{setMessage(checkImage(guess,expected,other))}catch(err){setMessage((err as Error).message)}
  }}>
    <strong>Predict {other?"BAx":"Ax"}</strong>
    {guess.map((v,i)=><input key={i} className={inputStyle+" max-w-24"} aria-label={"Prediction "+(i+1)} maxLength={144} value={v} placeholder={i?"y":"x"}
      onChange={e=>{setGuess(guess.map((a,j)=>i===j?e.target.value:a));setMessage("")}}/>)}
    <button className={action}>Check prediction</button>
    <p role="status" className="text-ozzy-green">{message}</p>
  </form>;
}
function Reconstruction(){
  const [guess,setGuess]=useState<Grid>([["",""],["",""]]);
  const [result,setResult]=useState("");
  return <section className="ozzy-panel rounded-xl p-5 space-y-3">
    <h2 className="text-lg font-bold">Reconstruct a map from two arrows</h2>
    <p>A different map T sends e₁ to (2, −1) and e₂ to (3, 0). Build its matrix.</p>
    <div className="max-w-sm"><MatrixInput label="T" matrix={guess} edit={m=>{setGuess(m);setResult("")}}/></div>
    <button className={action} onClick={()=>{
      try{
        const g=guess.map(r=>r.map(canonical));
        setResult(same(g,[["2","3"],["-1","0"]])?"Correct. Every input is a combination of these two basis vectors, so the two columns determine the entire linear map.":
          same(g,[["2","-1"],["3","0"]])?"You wrote the images as rows. Multiply by e₁ to see which column must contain (2, −1).":
          "Your columns send e₁ to "+tuple(column(g,0))+" and e₂ to "+tuple(column(g,1))+". Compare with the requested images.");
      }catch(e){setResult((e as Error).message)}
    }}>Check matrix</button>
    <p role="status" className="text-ozzy-cyan">{result}</p>
  </section>;
}

function Compare({a,b,x}:Model){
  const [phase,setPhase]=useState(1);
  const {ab,ba,firstA,firstB,afterAB,afterBA,commute}=composition(a,b,x);
  const left=[maps.Identity,a,ba],right=[maps.Identity,b,ab];
  const panels=[left,right].map(seq=>seq.map(m=>geometry(m,x)));
  const bound=Math.max(...panels.flat().map(p=>p.size));
  const invA=analyzeMap(a).inverse,invB=analyzeMap(b).inverse;
  const equalHere=tuple(afterAB)===tuple(afterBA);
  const witness=same([column(ab,0)],[column(ba,0)])?"e₂":"e₁";
  return <>
    <section className="space-y-4">
      <div className="flex flex-wrap gap-2">{["1 · Input","2 · First map","3 · Final image"].map((name,i)=>
        <button key={name} className={action} aria-pressed={i===phase} onClick={()=>setPhase(i)}>{name}</button>)}</div>
      <Predict expected={afterBA} other={afterAB}/>
      <div className="grid gap-4 md:grid-cols-2">
        {panels.map((p,i)=><div key={i} className="min-w-0 space-y-2">
          <h2 className="text-xl font-semibold">{i?"B then A · AB":"A then B · BA"}</h2>
          <TransformPlot title={(i?["x","Bx","ABx"]:["x","Ax","BAx"])[phase]} scene={p[phase]} bound={bound} x={x}/>
          <p className="font-mono text-sm">{tuple(x)}{phase>0?" → "+tuple(i?firstB:firstA):""}{phase===2?" → "+tuple(i?afterAB:afterBA):""}</p>
          {phase===2 && <MatrixReadout label={i?"AB":"BA"} matrix={i?ab:ba}/>}
        </div>)}
      </div>
      {phase===2?<div className="ozzy-panel p-4 rounded-xl space-y-3">
        <h2 className="font-bold text-xl">{commute?"These maps commute":"The order matters"}</h2>
        <p>{commute?"Both columns agree, so ABx = BAx for every x.":(equalHere?"The outputs coincide for this input. One match cannot prove equality. ":"The outputs differ for this input. ")+"Compare the images of "+witness+" to see a different column."}</p>
        {invA && invB?<details><summary className="cursor-pointer text-ozzy-green">Undo the left sequence</summary>
          <p className="my-3">Undo B first, then A. The rightmost matrix acts first, so (BA)⁻¹ = A⁻¹B⁻¹.</p>
          <p>(A⁻¹B⁻¹)(BA) = A⁻¹(B⁻¹B)A = I. In the other order, B(AA⁻¹)B⁻¹ = I. Swapping the names gives (AB)⁻¹ = B⁻¹A⁻¹.</p>
          <p className="font-mono">{tuple(afterBA)} → B⁻¹ → {tuple(imageOf(invB,afterBA))} → A⁻¹ → {tuple(imageOf(invA,imageOf(invB,afterBA)))}</p>
          <MatrixReadout label="A⁻¹B⁻¹" matrix={multiply(invA,invB)}/>
        </details>:<p>At least one factor is singular. Neither product can recover every input.</p>}
      </div>:<p className="text-ozzy-dim">Both views use the same scale. Predict the final point on the left, then select Final image to compare the two products. Then try the origin. Does agreement there prove the maps commute?</p>}
    </section>
  </>;
}

function Basis({a,x}:Model){
  const [reveal,setReveal]=useState(false);
  const [translate,setTranslate]=useState(false);
  const [verdict,setVerdict]=useState("");
  const scene=geometry(a,x);
  const u=column(a,0),v=column(a,1);
  return <>
    <div className="grid items-start gap-5 md:grid-cols-2">
      <TransformPlot scene={scene} bound={scene.size} title="Ax" x={x} conceal={!reveal}/>
      <section className="ozzy-panel rounded-xl p-5 space-y-4">
        <h2 className="text-xl font-bold">Read the columns</h2>
        <p>Write x = x₁e₁ + x₂e₂. A linear map preserves sums and scalar multiples, so Ax = x₁u + x₂v.</p>
        <p className="font-mono text-ozzy-cyan">u = Ae₁ = {tuple(u)}</p>
        <p className="font-mono text-ozzy-green">v = Ae₂ = {tuple(v)}</p>
        <Predict expected={scene.probe}/>
        <button className={action} aria-expanded={reveal} onClick={()=>setReveal(!reveal)}>{reveal?"Hide":"Show"} calculation</button>
        {reveal && <p className="font-mono">({x[0]}){tuple(u)} + ({x[1]}){tuple(v)} = {tuple(scene.probe)}</p>}
      </section>
    </div>
    <Reconstruction/>
    <section className="ozzy-panel rounded-xl p-5 space-y-3">
      <h2 className="text-lg font-semibold">Test linearity</h2>
      <p>Consider F(x) = Ax{translate?" + (1, −2)":""}. Is F linear?</p>
      <label className="block"><input type="checkbox" checked={translate} onChange={()=>{setTranslate(!translate);setVerdict("")}}/> Add a translation to this test</label>
      <div className="flex gap-2">{["Linear","Not linear"].map((label,i)=><button key={label} className={action}
        onClick={()=>setVerdict((!!i===translate?"Correct. ":"Try again. ")+(translate?"F(0) = (1, −2). Every linear map sends zero to zero.":"Matrix multiplication preserves both addition and scalar multiplication. Sending zero to zero alone would not prove linearity."))}>{label}</button>)}</div>
      <p role="status" className="text-ozzy-cyan">{verdict}</p>
    </section>
  </>;
}

function Studio(){
  const params=useSearchParams();
  const [stage,setStage]=useState(params.get("stage")==="1");
  const [state,setState]=useState(()=>{
    try{return {model:restore(params),warning:""}}
    catch(e){return {model:initial,warning:"Invalid link. "+(e as Error).message+" Showing the opening example."}}
  });
  const {model,warning}=state;
  const [version,setVersion]=useState(0);
  function change(patch:Partial<Model>){
    setState({model:{...model,...patch},warning:""});
    setVersion(version+1);
  }
  const comparing=model.mode==="Composition";
  let data:Model|undefined,error="";
  try{data=readModel(comparing?model:{...model,b:initial.b});}catch(e){error=(e as Error).message;}
  let share=model;
  if(!comparing){
    try{readModel(model)}catch{share={...model,b:initial.b}}
  }
  const info=data?analyzeMap(data.a):null;
  const flags=(stage?"&stage=1":"")+(params.get("embed")==="1"?"&embed=1":"");
  return <article data-stage={stage} className="mx-auto max-w-6xl [overflow-wrap:anywhere] space-y-5 pb-10">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Link className="text-ozzy-cyan" href={"/linear-algebra?topic=transformations"+flags}>← Matrices and transformations</Link>
      <ShareEmbedBar statePath={pathFor(share,stage)} stageMode={stage} onToggleStageMode={()=>setStage(!stage)}
        onReset={()=>change({...initial,mode:model.mode})}/>
    </div>
    <div>
      <p className="text-sm font-mono text-ozzy-cyan">LINEAR ALGEBRA / TRANSFORMATIONS</p>
      <h1 className="text-3xl font-bold font-display sm:text-4xl">Transformations and inverses</h1>
    </div>
    <nav className="flex flex-wrap gap-2" aria-label="Studio activities">{modes.map(mode=>
      <button key={mode} className={action} aria-pressed={model.mode===mode} onClick={()=>{if(mode!==model.mode)change({mode})}}>{mode}</button>)}</nav>
    {warning && <p role="alert">{warning}</p>}
    <div className={"ozzy-panel grid items-start gap-5 rounded-2xl p-4 "+(comparing?"sm:grid-cols-3":"sm:grid-cols-2")}>
      <Control label="A" m={model.a} update={a=>change({a})}/>
      {comparing && <Control label="B" m={model.b} update={b=>change({b})}/>}
      <div className="space-y-2">
        <p className="text-sm text-ozzy-dim">Input x · select or edit</p>
        <div className="flex gap-2 flex-wrap">{["e₁","e₂","Origin"].map((label,i)=>
          <button key={label} className={action} onClick={()=>change({x:[i===0?"1":"0",i===1?"1":"0"]})}>{label}</button>)}</div>
        <div className="flex gap-2">{model.x.map((v,i)=><input key={i} className={inputStyle} maxLength={20} value={v}
          aria-label={"Input x"+(i+1)} onChange={e=>change({x:model.x.map((s,h)=>i===h?e.target.value:s)})}/>)}</div>
      </div>
    </div>
    <p className="text-sm text-ozzy-dim">Enter integers, decimals or fractions like −1/2. Up to 8 characters per value and magnitude 1,000. Edits restart the activity.</p>
    {error && <p role="alert" className="text-[#ff97b0]">{error}</p>}
    {data && info && <>
      <p className="text-sm">A · Rank {info.rank} · det(A) = {info.determinant} · {info.rank===2?"Plane onto plane":info.rank?"Plane onto a line":"Plane onto the origin"}</p>
      {model.mode!=="Inverses" && <p className="text-sm text-ozzy-dim">Dashed glider and ring · original shape and input. Solid glider and pink point · current images. u and v mark the images of e₁ and e₂. The plot is approximate.</p>}
      {model.mode==="Composition"?<Compare key={version} {...data}/>:model.mode==="Basis images"?<Basis key={version} {...data}/>:<InverseStudio key={version} a={data.a} x={data.x}/>}
      <div className="flex flex-wrap gap-5 text-ozzy-cyan underline">
        {[...data.a.flat(),...data.x].every(v=>Math.abs(numeric(v))<=4 && !/e/i.test(String(numeric(v))) && canonical(String(numeric(v)))===v) &&
          <Link href={"/lab/matrix-transformations?m="+data.a.flat().map(numeric).join(",")+"&x="+data.x.map(numeric).join(",")+flags}>Drag the basis and animate A →</Link>}
        <Link href={"/linear-algebra/matrices?op=product"+flags}>Review matrix products →</Link>
        {params.get("embed")!=="1" && <Link href="/linear-algebra/determinants">Explore signed area and volume →</Link>}
      </div>
    </>}
  </article>;
}
export default function TransformationsPage(){
  return <Suspense fallback={<p>Loading transformations…</p>}><Studio/></Suspense>;
}
