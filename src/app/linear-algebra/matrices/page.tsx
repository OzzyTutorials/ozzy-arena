"use client";

import Link from "next/link";
import {Suspense,useState} from "react";
import {useSearchParams} from "next/navigation";
import {ShareEmbedBar} from "@/components/shell/ShareEmbedBar";
import {MatrixPractice} from "@/components/math/MatrixPractice";
import {MatrixTrace,Output,option,type Result} from "@/components/math/MatrixTrace";
import {type Grid} from "@/lib/linear";
import {calculate,grid,loadExample,matrixPath,operations,presets,predictCell,resize,same,shape,type Example,type Operation} from "@/lib/matrices";

const field="min-w-0 rounded-lg border border-white/25 bg-black p-2 text-center font-mono text-white focus:outline-2 focus:outline-ozzy-cyan";
const labels:Record<Operation,string>={
  product:"Multiply", reverse:"Reverse",vector:"Vector",add:"Add",subtract:"Subtract",
  scale:"Scale",transpose:"Transpose",rule:"Product transpose",compare:"Equality"
};
function Editor({name,matrix,onChange,mark,amber,split}:{name:string;matrix:Grid;onChange:(v:Grid)=>void;mark:(i:number,j:number)=>boolean;amber:boolean;split:boolean}){
  const rows=matrix.length,cols=matrix[0].length;
  const color=amber?"text-[#ffd495]":"text-ozzy-cyan";
  return <section className="min-w-0 rounded-xl border border-white/15 bg-black/40 p-3">
    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
      <h2 className={"font-mono text-xl font-bold "+color}>{name}</h2>
      <div className="flex items-center gap-2 text-sm">
        {["rows","columns"].map((dimension,h)=><span className="flex items-center gap-2" key={dimension}>
          {h===1 && "×"}
          <select className={field} aria-label={name+" "+dimension} value={h?cols:rows} disabled={name==="x" && h===1}
            onChange={e=>onChange(resize(matrix,h?rows:+e.target.value,h?+e.target.value:cols))}>
            {[1,2,3,4].map(n=><option key={n}>{n}</option>)}
          </select>
        </span>)}
      </div>
    </div>
    <table className="w-full table-fixed border-separate border-spacing-1" aria-label={name+" entries"}>
      <tbody>{matrix.map((row,i)=><tr key={i}>{row.map((v,j)=>
        <td key={j} className={split && j===Math.ceil(cols/2)?"border-l-2 border-dashed border-white/60 pl-1":""}>
          <input className={"w-full min-w-0 rounded-lg border py-3 px-1 text-center font-mono focus:outline-2 focus:outline-white "+
            (mark(i,j)?amber?"bg-amber-300/10 border-amber-300 text-[#ffd495]":"bg-ozzy-cyan/10 border-ozzy-cyan text-ozzy-cyan":"border-white/15 bg-black")}
            aria-label={name+" row "+(i+1)+" column "+(j+1)} value={v} maxLength={64}
            onChange={e=>onChange(matrix.map((r,k)=>i===k?r.map((x,l)=>l===j?e.target.value:x):r))}/>
        </td>)}</tr>)}</tbody>
    </table>
    <div className="mt-2 flex flex-wrap gap-3 text-sm">
      <button className={"underline "+color} onClick={()=>onChange(grid(rows,cols,()=>"0"))}>Zero {name}</button>
      {name!=="x" && <button className={"underline "+color} onClick={()=>onChange(grid(rows,rows,(i,j)=>i===j?"1":"0"))}>Identity {rows} × {rows}</button>}
    </div>
  </section>;
}

function Explore({initial,warning,stage,embed}:{initial:Example;warning:string;stage:boolean;embed:boolean}){
  const [example,setExample]=useState(initial);
  const [savedColumns,setSavedColumns]=useState<Grid|null>(null);
  const [selection,setSelection]=useState<[number,number]>([0,0]);
  const [message,setMessage]=useState(warning);
  const [split,setSplit]=useState(false);
  const [hidden,setHidden]=useState(false);
  const [guess,setGuess]=useState("");
  const [feedback,setFeedback]=useState("");
  const [practice,setPractice]=useState(false);
  const [large,setLarge]=useState(stage);
  const [reset,setReset]=useState(0);
  const {a,b,op,k}=example;
  const unary=op==="scale"||op==="transpose", reverse=op==="reverse";
  let data:Result|undefined;
  let error="";
  try{data=calculate(example);}catch(e){error=(e as Error).message;}
  const [i,j]=selection;
  const [r,c]=op==="rule"||op==="transpose"?[j,i]:selection;
  const unequal=op==="compare" && shape(a)!==shape(b);
  function change(next:Example,resetCell=true,note=""){
    setExample(next);setMessage(note);setFeedback("");setGuess("");
    if(resetCell)setSelection([0,0]);
  }
  function choose(next:Operation){
    if(next===op)return;
    if(next==="vector"){
      setSavedColumns(b);
      change({...example,op:next,b:resize(b,b.length,1)});
    }else if(op==="vector" && savedColumns){
      change({...example,op:next,b:grid(b.length,savedColumns[0].length,(i,j)=>j===0?b[i][0]:savedColumns[i]?.[j]??"0")});
      setSavedColumns(null);
    }else change({...example,op:next});
  }
  function mark(first:boolean,y:number,x:number){
    if(!data||unequal)return false;
    if(data.isProduct)return first!==reverse?y===r:x===c;
    return y===r&&x===c;
  }
  function predict(){
    if(!data)return;
    try{
      const verdict=predictCell(example,data,i,j,guess);
      if(verdict.ok)setHidden(false);
      setFeedback(verdict.text);
    }catch(e){setFeedback((e as Error).message);}
  }
  return <article className="mx-auto max-w-6xl space-y-5 pb-10" data-stage={large}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Link href={"/linear-algebra?topic=transformations"+(large?"&stage=1":"")+(embed?"&embed=1":"")} className="text-ozzy-cyan">← Matrices and transformations</Link>
      <ShareEmbedBar statePath={matrixPath(example,large)} stageMode={large} onToggleStageMode={()=>setLarge(!large)}
        onReset={()=>{change(presets.Rectangular);setSavedColumns(null);setSplit(false);setHidden(false);setReset(reset+1)}}/>
    </div>
    <div className="flex flex-wrap justify-between items-end gap-3">
      <div>
        <p className="text-sm font-mono text-ozzy-cyan mb-2">LINEAR ALGEBRA / MATRICES</p>
        <h1 className="font-display text-3xl font-bold sm:text-4xl">Matrix arithmetic and transpose</h1>
      </div>
      <div className="flex gap-2">{["Explore","Practice"].map((label,h)=><button key={label} className={option}
        aria-pressed={practice===!!h} onClick={()=>setPractice(!!h)}>{label}</button>)}</div>
    </div>
    <div hidden={!practice}><MatrixPractice key={reset}/></div>
    <div hidden={practice}>
      <div className="space-y-4">
        <p className="text-ozzy-dim">Change a dimension or entry. Select a result cell to trace its inputs. Use integers, decimals or fractions like −2/3.</p>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex flex-wrap items-center gap-2 text-sm">Load example
            <select className={field} value="" onChange={e=>{
              const title=e.target.value;
              setSavedColumns(null);
              change(presets[title],true,title==="Batch scores"?"Each row is one item with three features. The two columns of B give two scoring rules. Read one score per item and rule.":
                title==="Order matters"?"Try AB and BA. Both products exist. Compare the entry in the top left.":
                title==="Zero product"?"Both factors are nonzero. Which entries prevent any pair of nonzero terms from meeting?":
                title==="One order only"?"AB exists. Predict whether BA exists before switching order.":"");
            }}>
              <option value="" disabled>Choose a preset</option>
              {Object.keys(presets).map(title=><option key={title}>{title}</option>)}
            </select>
          </label>
          <label className="text-sm"><input type="checkbox" checked={split} onChange={e=>setSplit(e.target.checked)}/> Partition columns</label>
          <label className="text-sm"><input type="checkbox" checked={hidden} onChange={e=>{setHidden(e.target.checked);setGuess("");setFeedback("")}}/> Hide answers</label>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Matrix operation">
          {(Object.keys(operations) as Operation[]).map(key=><button key={key} className={option} aria-pressed={op===key} onClick={()=>choose(key)}>
            {labels[key]} · <span className="font-mono">{operations[key]}</span></button>)}
        </div>
        {message && <p role="status" className="text-ozzy-dim">{message}</p>}
        {split && <p className="text-sm text-ozzy-dim">The dashed line groups columns into blocks without changing any entries. Each output column needs just one column of the right factor and all columns of the left factor.</p>}
        <div className={"grid gap-3 "+(unary?"sm:grid-cols-2":"md:grid-cols-2 xl:grid-cols-3")}>
          <Editor name="A" matrix={a} amber={reverse} split={split} mark={(y,x)=>mark(true,y,x)}
            onChange={m=>change({...example,a:m},shape(m)!==shape(a))}/>
          {!unary && <Editor name={op==="vector"?"x":"B"} matrix={b} amber={!reverse} split={split} mark={(y,x)=>mark(false,y,x)}
            onChange={m=>change({...example,b:m},shape(m)!==shape(b))}/>}
          <section className={"min-w-0 rounded-xl border border-ozzy-green/30 bg-[#041412] p-4 "+(unary?"":"md:col-span-2 xl:col-span-1")}>
            {op==="scale" && <label className="block mb-3">Scalar k <input className={field+" w-28"} maxLength={64} value={k} onChange={e=>change({...example,k:e.target.value},false)}/></label>}
            {error && <p role="alert" className="text-[#ffadbc]">{error}</p>}
            {data && (unequal?<p role="status">A and B are unequal. Their sizes are {shape(a)} and {shape(b)}.</p>:<>
              <Output name={operations[op]} data={hidden?data.out.map(row=>row.map(()=>"?")):data.out}
                selected={selection} onSelect={(y,x)=>{setSelection([y,x]);setGuess("");setFeedback("")}}/>
              {op==="compare" && !hidden?<p role="status">{same(data.A,data.B)?"All corresponding entries match. A = B.":"At least one entry differs. A ≠ B."}</p>:
                <p className="mt-3 text-sm text-ozzy-dim">Selected · row {i+1}, column {j+1}</p>}
              {hidden && (op==="compare"?<button className={option} onClick={()=>setHidden(false)}>Reveal comparison</button>:
                <form onSubmit={e=>{e.preventDefault();predict()}} className="mt-3 flex flex-wrap gap-2">
                  <input className={field+" w-32"} maxLength={220} aria-label="Your prediction" placeholder="Your value" value={guess}
                    onChange={e=>{setGuess(e.target.value);setFeedback("")}}/>
                  <button className={option}>Check value</button>
                </form>)}
              <p className="mt-2 text-sm" role="status">{feedback}</p>
            </>)}
          </section>
        </div>
        {data && !unequal && !hidden && <MatrixTrace key={op+"-"+selection.join("-")+"-"+shape(a)+"-"+shape(b)} example={example} data={data} selected={selection}/>}
        <details className="rounded-xl border border-white/15 p-4">
          <summary className="cursor-pointer text-ozzy-cyan">What do the dimensions tell me?</summary>
          <p className="mt-3">Read rows first, then columns. For an m × n matrix A and an n × p matrix B, AB is m × p. Entry (i, j) sums A(i, k)B(k, j) across the n shared positions. AB and BA can have different sizes, different values or only one valid order.</p>
          <p className="mt-3">A + 0 = A for a zero matrix of the same shape. For an m × n matrix, IₘA = A = AIₙ. Transpose exchanges dimensions and distributes over addition. For a product it reverses the factors.</p>
          <p className="mt-3">For compatible sizes, A(B + C) = AB + AC and (AB)C = A(BC). Regrouping keeps the order. Swapping factors can change the answer. Scalar multiplication works entry by entry, so k(A + B) = kA + kB.</p>
          <details className="mt-3">
            <summary className="cursor-pointer text-ozzy-green">Try it · A is 2 × 3, B is 3 × 4 and C is 4 × 1. Which grouping uses fewer scalar multiplications?</summary>
            <p className="mt-2">Using ordinary row by column products, (AB)C takes 2 × 3 × 4 + 2 × 4 × 1 = 32 multiplications. A(BC) takes 3 × 4 × 1 + 2 × 3 × 1 = 18. Both produce the same 2 × 1 column.</p>
          </details>
          <p className="mt-3">Changing sizes keeps overlapping entries and fills new positions with zero. Switching to Ax keeps the first column of B. Copy link saves the starting inputs and operation for exploration.</p>
        </details>
      </div>
    </div>
  </article>;
}

function MatrixEntry(){
  const params=useSearchParams();
  let initial=presets.Rectangular,warning="";
  try{initial=loadExample(params);}catch(e){warning="Invalid shared example. Showing the rectangular example. "+(e as Error).message;}
  return <Explore key={params.toString()} initial={initial} warning={warning} embed={params.get("embed")==="1"} stage={params.get("stage")==="1"}/>;
}
export default function MatricesPage(){
  return <Suspense fallback={<p>Loading matrices…</p>}><MatrixEntry/></Suspense>;
}
