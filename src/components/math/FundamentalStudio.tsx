"use client";

import {useState} from "react";
import {Activities,TryNumber,action,field,panel,primary,tuple} from "@/components/math/WorkshopTools";
import {OutputExperiment} from "@/components/math/OutputExperiment";
import {canonical,type Grid} from "@/lib/linear";
import {column,resize,transpose} from "@/lib/matrices";
import {columnChoice,examples,fourSpaces,membership,operationEffect,partner,rankQuestion,readMatrix,spaces,type Space,type Study} from "@/lib/fundamental";

const power=(n:number)=>"ℝ"+"⁰¹²³⁴"[n];
const label="text-ozzy-cyan cursor-pointer";
const names:Record<Space,string>={row:"Row(A)",kernel:"N(A)",image:"Col(A)",left:"N(Aᵀ)"};
const explanation:Record<Space,string>={
  row:"The rows act on the input by dot products. Reversible row operations preserve their span. The nonzero reduced rows are independent because each has its own pivot.",
  kernel:"These inputs map to zero. Solve Ax = 0 by setting one free variable to 1 and the other free variables to 0 in turn. Each free variable creates one independent direction.",
  image:"Every output Ax is a combination of the columns of A. The pivots of RREF(A) tell you which original columns form a basis. Reversible row operations preserve the relations between columns.",
  left:"These output-space vectors y satisfy Aᵀy = 0, equivalently yᵀA = 0. Use one basis vector per free variable of Aᵀy = 0. Each gives a compatibility condition yᵀb = 0 on a reachable target."
};

function Matrix({name,rows,mark}:{name:string;rows:Grid;mark?:(i:number,j:number)=>boolean}){
  return <div className="max-w-full space-y-1">
    <p className="text-sm text-ozzy-dim">{name}</p>
    <div className="overflow-x-auto pb-1" role="region" tabIndex={0} aria-label={name}>
      <table className="font-mono border-x-2 border-white/50">
        <tbody>{rows.map((row,i)=><tr key={i}>{row.map((entry,j)=>
          <td key={j} className={"px-3 py-1 text-center whitespace-nowrap "+(mark?.(i,j)?"bg-ozzy-cyan/15 text-ozzy-cyan font-bold":"")}>{entry}</td>)}</tr>)}</tbody>
      </table>
    </div>
  </div>;
}

function MatrixInput({a,apply}:{a:Grid;apply:(g:Grid)=>void}){
  const [draft,edit]=useState(a),[error,report]=useState("");
  const m=draft.length,n=draft[0].length;
  const update=(g:Grid)=>{report("");edit(g)};
  return <details>
    <summary className={label}>Enter a custom matrix</summary>
    <form className="space-y-3 py-3" onSubmit={e=>{
      e.preventDefault();
      try{readMatrix(draft);apply(draft)}catch(err){report((err as Error).message)}
    }}>
      <p>Use integers, decimals or fractions up to 8 characters. The results below use the last applied matrix.</p>
      <div className="flex flex-wrap gap-3">{["Rows","Columns"].map((name,i)=>
        <label key={name}>{name} <select className={field} aria-label={name} value={i?n:m}
          onChange={e=>update(resize(draft,i?m:Number(e.target.value),i?Number(e.target.value):n))}>
          {[1,2,3,4].map(k=><option key={k}>{k}</option>)}</select></label>)}</div>
      <div className="grid gap-2 max-w-md" style={{gridTemplateColumns:"repeat("+n+",minmax(0,1fr))"}}>
        {draft.map((row,i)=>row.map((value,j)=><input key={i+"-"+j} autoComplete="off" className={field+" w-full"} value={value}
          aria-label={"Row "+(i+1)+" column "+(j+1)} onChange={e=>update(draft.map((r,k)=>k===i?r.map((v,l)=>j===l?e.target.value:v):r))}/>))}
      </div>
      <button className={primary}>Apply matrix</button>
      <p role="alert" className="text-[#ffcf88]">{error}</p>
    </form>
  </details>;
}

function DimensionBar({size,rank,input}:{size:number;rank:number;input:boolean}){
  return <div className="rounded-xl bg-black/50 p-4 space-y-2">
    <h3 className="text-lg font-semibold">{input?"Domain":"Codomain"} · {power(size)}</h3>
    <div aria-hidden="true" className="flex gap-1">
      {Array.from({length:size},(_,i)=><span key={i} className={"h-3 flex-1 rounded-sm "+(i<rank?"bg-ozzy-cyan":"bg-[#d4aaff]")}/>)}
    </div>
    <p><span className="text-ozzy-cyan">{input?"Row space":"Column space"} {rank}</span> + <span className="text-[#d4aaff]">{input?"nullity":"left nullity"} {size-rank}</span> = {size}</p>
  </div>;
}

function Probe({study,space}:{study:Study;space:Space}){
  const {m,n,bases}=study;
  const size=space==="kernel"||space==="row"?n:m;
  const [values,edit]=useState(()=>Array.from({length:size},(_,i)=>String(i===0?1:0)));
  const [result,set]=useState<{ok:boolean;message:string}|null>(null);
  const fill=(v:string[])=>{edit(v);set(null)};
  return <form className="space-y-3" onSubmit={e=>{
    e.preventDefault();
    try{
      const v=values.map((s,i)=>{
        if(s.length>80)throw new Error("Entry "+(i+1)+" is too long.");
        try{return canonical(s)}catch(err){throw new Error("Entry "+(i+1)+". "+(err as Error).message)}
      });
      set(membership(study,space,v));
    }catch(err){set({ok:false,message:(err as Error).message})}
  }}>
    <h4 className="font-semibold">Does this vector belong to {names[space]}?</h4>
    <div className="flex flex-wrap gap-2">
      {values.map((v,i)=><label key={i} className="text-sm">Entry {i+1}
        <input className={field+" block w-28"} value={v} autoComplete="off" onChange={e=>fill(values.map((x,j)=>j===i?e.target.value:x))}/>
      </label>)}
    </div>
    <div className="flex flex-wrap gap-2">
      <button className={primary}>Check membership</button>
      <button type="button" className={action} onClick={()=>fill(values.map(()=>"0"))}>Try zero</button>
      {[space,partner[space]].map(k=>bases[k].length>0&&<button key={k} type="button" className={action}
        onClick={()=>fill(bases[k][0])}>Use first vector of {names[k]}</button>)}
    </div>
    <div role="status" className={result?.ok?"text-ozzy-green":"text-[#ffcf88]"}>{result?.message}</div>
  </form>;
}

function Explorer({study}:{study:Study}){
  const [space,choose]=useState<Space>("image");
  const {m,n,rank,bases,forward,backward}=study;
  const info=space==="left"?backward:forward;
  const nullSpace=space==="kernel"||space==="left";
  return <>
    <div className="grid sm:grid-cols-2 gap-3">
      <DimensionBar size={n} rank={rank} input/>
      <DimensionBar size={m} rank={rank} input={false}/>
    </div>
    <p>Rank is {rank}. Each pivot needs its own row and column, so the maximum here is {Math.min(m,n)}. {rank===n?"Distinct inputs always have distinct outputs.":"Different inputs can have the same output."} {rank===m?"Every target is reachable.":"Some targets are unreachable."}</p>
    <div className="flex flex-wrap gap-2">
      {(["row","kernel","image","left"] as Space[]).map(k=><button className={action} key={k} aria-pressed={k===space} onClick={()=>choose(k)}>{spaces[k]} · {bases[k].length}</button>)}
    </div>
    <div key={space} className="rounded-xl bg-black/50 p-4 space-y-3">
      <h3 className="font-semibold text-xl">{names[space]} in {power(space==="row"||space==="kernel"?n:m)} · dimension {bases[space].length}</h3>
      <p>{explanation[space]}</p>
      <div className="flex flex-wrap gap-5">
        <Matrix name={space==="left"?"RREF(Aᵀ)":"RREF(A)"} rows={info.rref} mark={(i,j)=>nullSpace?info.free.includes(j):info.pivotCols[i]===j}/>
        <div className="min-w-0">
          <p className="text-ozzy-dim text-sm">{nullSpace?"Free variables":"Pivot columns"} · {(nullSpace?info.free:info.pivotCols).map(j=>j+1).join(", ")||"none"}</p>
          <p className="font-semibold">One basis</p>
          {bases[space].length?bases[space].map((v,i)=><p className="font-mono text-ozzy-green" key={i}>{tuple(v)}</p>):<p>∅ · The empty list spans only zero.</p>}
        </div>
      </div>
      <details><summary className={label}>Trace the row operations</summary>
        {space==="left"&&<Matrix name="Aᵀ" rows={transpose(study.a)}/>}
        {info.steps.length?<ol className="pl-6 list-decimal">{info.steps.map((step,i)=><li key={i}>{step}</li>)}</ol>:<p>Already reduced.</p>}
      </details>
      <Probe study={study} space={space}/>
    </div>
  </>;
}

function PivotChallenge({study}:{study:Study}){
  const [picked,pick]=useState<number[]>([]),[reduced,toggle]=useState(false);
  const [checked,check]=useState(false),[rows,mode]=useState(true);
  const {forward,a}=study;
  const effect=operationEffect(study,rows);
  const feedback=checked?columnChoice(study,picked,reduced):null;
  return <>
    <Matrix name="R = RREF(A)" rows={forward.rref} mark={(i,j)=>forward.pivotCols[i]===j}/>
    <p>Build a basis for the <strong>original</strong> column space. Try the pivot columns from R first. Then try the same positions in A. You can also choose a different valid basis.</p>
    <div className="flex flex-wrap gap-2">{[false,true].map(r=>
      <button key={String(r)} className={action} aria-pressed={r===reduced} onClick={()=>{toggle(r);check(false)}}>{r?"Use reduced columns":"Use original columns"}</button>)}</div>
    <div className="flex flex-wrap gap-2">{a[0].map((_,j)=>
      <button className={action+" max-w-full"} key={j} aria-pressed={picked.includes(j)}
        onClick={()=>{pick(picked.includes(j)?picked.filter(k=>k!==j):[...picked,j]);check(false)}}>
        {(reduced?"R":"A")+(j+1)} · {tuple(column(reduced?forward.rref:a,j))}
      </button>)}</div>
    <button className={primary} onClick={()=>check(true)}>Check basis</button>
    <div role="status" className={feedback?.ok?"text-ozzy-green":"text-[#ffcf88]"}>{feedback?.message}</div>
    <h3 className="font-semibold text-xl">Which spaces survive elimination?</h3>
    <div className="flex flex-wrap gap-2">{[true,false].map(r=>
      <button className={action} key={String(r)} aria-pressed={rows===r} onClick={()=>mode(r)}>{r?"Reduce by rows":"Reduce by columns"}</button>)}</div>
    <p>{rows?"Invertible row operations preserve the row space and null space. They can change the column space and left null space.":"Transpose, row reduce and transpose back. These invertible column operations preserve the column space and left null space. They can change the row space and null space."}</p>
    <Matrix name={rows?"RREF(A)":"RREF(Aᵀ)ᵀ"} rows={effect.changed}/>
    <p role="status">{effect.explanation}</p>
  </>;
}

function MatrixLab({challenge=false}:{challenge?:boolean}){
  const [a,apply]=useState(examples.Wide);
  const study=fourSpaces(readMatrix(a));
  const key=JSON.stringify(a);
  return <section className={panel}>
    <h2 className="text-2xl font-semibold">{challenge?"Where should the pivot columns come from?":"Where do the dimensions go?"}</h2>
    <p>{challenge?"A pivot is a position. The vector you take from that position matters.":"Choose a matrix. Predict the number of free inputs before reading the bars. Transpose it and watch which dimensions exchange places."}</p>
    <div className="flex flex-wrap gap-2">
      {Object.entries(examples).map(([name,g])=><button className={action} aria-pressed={key===JSON.stringify(g)} key={name} onClick={()=>apply(g)}>{name}</button>)}
      <button className={action} onClick={()=>apply(transpose(a))}>Transpose A</button>
    </div>
    <MatrixInput a={a} apply={apply} key={"input"+key}/>
    <div className="flex flex-wrap gap-5 items-center">
      <Matrix name="A" rows={study.a}/>
      <div role="status" className="text-lg font-semibold">A maps {power(study.n)} → {power(study.m)} · rank {study.rank}</div>
    </div>
    {challenge?<PivotChallenge key={key} study={study}/>:<Explorer key={key} study={study}/>}
  </section>;
}

function Practice(){
  const [index,change]=useState(0);
  const item=rankQuestion(index);
  return <section className={panel}>
    <h2 className="text-2xl font-semibold">Rank and nullity practice</h2>
    <p>Set {1+Math.floor(index/item.count)} · Question {index%item.count+1} of {item.count}</p>
    <TryNumber {...item} key={index}/>
    <div className="flex flex-wrap gap-2">
      <button className={action} disabled={!index} onClick={()=>change(index-1)}>Previous</button>
      <button className={primary} onClick={()=>change(index+1)}>Next question</button>
    </div>
  </section>;
}

export function FundamentalStudio(){
  return <Activities items={[
    {name:"Four spaces",body:<MatrixLab/>},
    {name:"Same output",body:<OutputExperiment/>},
    {name:"Pivot challenge",body:<MatrixLab challenge/>},
    {name:"Practice",body:<Practice/>}
  ]}/>;
}
