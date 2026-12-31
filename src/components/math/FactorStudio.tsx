"use client";

import {useMemo,useState} from "react";
import {ArrowRight} from "lucide-react";
import {describeMove,type Grid,type Move} from "@/lib/linear";
import {multiply,same} from "@/lib/matrices";
import {det} from "@/lib/determinants";
import {composeMoves,examples,factor,generated,solveFactors,unpermute,type Factorization} from "@/lib/factorization";
import {Activities,Table,TryNumber,action,field,panel,primary,tuple} from "@/components/math/WorkshopTools";

const base=[["2","1"],["4","3"]];
const secondMoves:Move[]=[
  {kind:"swap",to:0,from:1,factor:"1"},
  {kind:"add",to:0,from:1,factor:"1"},
  {kind:"scale",to:1,from:1,factor:"-1"}
];

function Elementary(){
  const [kind,pick]=useState<Move["kind"]>("add");
  const [to,target]=useState(1);
  const [k,scale]=useState("-2");
  const [second,choose]=useState(0);
  const first={kind,to,from:1-to,factor:k};
  const {one,two,after,final,reverse,combined,undo,right,labels}=composeMoves(base,first,secondMoves[second]);
  const explanation=kind==="swap"?"The two identity rows trade places. Applying the swap twice restores the original order.":
    kind==="scale"?"The diagonal entry scales its row. Undo a nonzero scale by multiplying by its reciprocal.":
    "The off-diagonal entry selects how much of the other row to add. Negate it to undo the addition.";
  return <section className={panel}>
    <h2 className="text-2xl font-semibold">Turn a row operation into a matrix</h2>
    <p>Apply one elementary row operation to the identity I to build E. Multiplication on the left by E performs that same operation on every column of A.</p>
    <div className="flex flex-wrap gap-2 items-center">
      {(["add","swap","scale"] as const).map((v,j)=><button key={v} aria-pressed={kind===v} className={action}
        onClick={()=>pick(v)}>{["Add a multiple","Swap rows","Scale a row"][j]}</button>)}
      {kind!=="swap" && <>
        <label>Target <select className={field} value={to} onChange={e=>target(Number(e.target.value))}>
          <option value={0}>Row 1</option><option value={1}>Row 2</option>
        </select></label>
        <label>Factor <select className={field} value={k} onChange={e=>scale(e.target.value)}>
          {["-3","-2","-1","-1/2","1/2","2","3"].map(v=><option key={v}>{v}</option>)}
        </select></label>
      </>}
    </div>
    <div className="flex items-center flex-wrap gap-5 rounded-xl bg-black/50 p-4">
      <Table a={base} name="A"/>
      <span className="font-mono text-ozzy-green">{labels[0]}</span>
      <Table a={one.e} name="E" mark={i=>kind==="swap"||i===to}/>
    </div>
    <TryNumber key={labels[0]} prompt={"Predict the first entry of row "+(to+1)+" in EA."} answer={after[to][0]}
      hint={"Use row "+(to+1)+" of E and column 1 of A. Multiply corresponding entries, then add."}
      reason={one.e[to].map((v,i)=>"("+v+")("+base[i][0]+")").join(" + ")+" gives the new entry."}/>
    <details key={"effect"+labels[0]}>
      <summary className="cursor-pointer text-ozzy-cyan">Compare EA with AE and undo the operation</summary>
      <div className="mt-3 space-y-4">
        <div className="flex gap-5 flex-wrap">
          <Table a={after} name="EA" mark={i=>kind==="swap"||i===to}/>
          <Table a={right} name="AE" mark={(_,j)=>kind==="swap"||j===(kind==="add"?1-to:to)}/>
          <Table a={one.inverse} name="E⁻¹"/>
        </div>
        <p>EA changes rows. AE changes columns. {kind==="add"?"On the right, column "+(2-to)+" receives "+k+" copies of column "+(to+1)+".":""} {explanation}</p>
        <p>Undo with {describeMove(one.undo)}. E⁻¹(EA) = A. The determinant multiplier is det E = {det(one.e)}.</p>
      </div>
    </details>
    <div className="space-y-3 border-t border-white/15 pt-4">
      <h3 className="text-xl font-semibold">Compose two operations</h3>
      <p>Keep E as the first move. Choose a second move F. Predict whether reversing them will change the result.</p>
      <div className="flex gap-2 flex-wrap">{secondMoves.map((m,i)=>
        <button key={i} className={action} aria-pressed={second===i} onClick={()=>choose(i)}>{describeMove(m)}</button>)}</div>
      <div className="flex flex-wrap gap-5 items-center">
        <Table a={two.e} name="F"/><Table a={combined} name="FE"/>
        <Table a={final} name="F(EA)"/><Table a={reverse} name="E(FA)"/>
      </div>
      <p role="status">{same(final,reverse)?"These moves give the same result here. Try a different pair.":"The results differ. The rightmost operation acts first."}</p>
      <details><summary className="cursor-pointer text-ozzy-green">Which product restores A?</summary>
        <p className="my-3">Undo F first and E second. The product E⁻¹F⁻¹ cancels FE in that order.</p>
        <Table a={undo} name="(FE)⁻¹"/>
      </details>
    </div>
  </section>;
}

function Trace({f}:{f:Factorization}){
  const [step,go]=useState(0);
  const frame=f.frames[step], next=f.frames[step+1];
  const {k,i,p,l,u,action:kind}=frame;
  const done=!next && f.complete;
  const changing=kind==="swap";
  const row=(r:number)=>r===k || r===i;
  const pa=multiply(p,f.a),lw=multiply(l,u);
  return <div className="space-y-4">
    <div className="flex flex-wrap gap-2 items-center">
      <button className={action} disabled={!step} onClick={()=>go(0)}>Start</button>
      <button className={action} disabled={!step} onClick={()=>go(step-1)}>Previous</button>
      <button className={primary} disabled={!next} onClick={()=>go(step+1)}>Next step →</button>
      <button className={action} disabled={!next} onClick={()=>go(f.frames.length-1)}>Last step</button>
      <span className="font-mono text-sm text-ozzy-dim">Step {step} of {f.frames.length-1}</span>
    </div>
    <div role="status" className="space-y-2">
      <p className="font-semibold text-lg text-ozzy-green">{frame.title}</p>
      <p>{frame.why}</p>
    </div>
    <div className="flex flex-wrap gap-6 rounded-xl bg-black/60 p-4">
      <Table name="P" a={p} mark={r=>changing&&row(r)}/>
      <Table name="L" a={l} mark={(r,c)=>changing?row(r)&&c<k:kind==="eliminate"&&r===i&&c===k}/>
      <Table name={done?"U":"W"} a={u} mark={(r,c)=>changing?row(r):kind!=="start"&&c===k&&row(r)}/>
    </div>
    <details>
      <summary className="cursor-pointer text-ozzy-cyan">Verify both sides · PA = L{done?"U":"W"}</summary>
      <div className="my-3 flex flex-wrap gap-4 items-center">
        <Table name="PA" a={pa}/><Table name={done?"LU":"LW"} a={lw}/>
      </div>
      <p>{same(pa,lw)?"Every entry agrees exactly.":"The products differ."} P records the row order. L reconstructs the rows before elimination from the current working rows.</p>
    </details>
    {next?.multiplier && <TryNumber key={step}
      prompt={"To clear row "+(next.i+1)+", column "+(next.k+1)+", which multiplier m belongs in L?"}
      answer={next.multiplier}
      hint={"Divide the entry in row "+(next.i+1)+" by the pivot in row "+(next.k+1)+", both in column "+(next.k+1)+"."}
      opposite="That is the coefficient you add to eliminate. L stores the multiplier you subtract."
      reason={next.why}/>}
    {next?.action==="swap" && <TryNumber key={step}
      prompt={"Which row number supplies the next pivot in column "+(next.k+1)+"?"} answer={String(next.i+1)}
      hint="Compare absolute values from the diagonal down. Keep the first row in a tie." reason={next.why}/>}
    {done && <div className="space-y-3 border-l-2 border-ozzy-green pl-4">
      <p className="font-semibold">{f.swaps?"PA = LU. Restore A using PᵀLU.":"No swaps were needed. A = LU."}</p>
      <p>det A = (−1)<sup>{f.swaps}</sup> × {u.map((r,j)=>"("+r[j]+")").join(" × ")} = {det(f.a)}. {det(f.a)==="0"?"A zero diagonal in U rules out a unique solution.":"Every diagonal entry in U is nonzero."}</p>
      <details><summary className="cursor-pointer text-ozzy-cyan">Reconstruct the original matrix</summary>
        <div className="mt-3"><Table a={unpermute(f)} name="PᵀLU"/></div>
      </details>
    </div>}
  </div>;
}

function Solve({f}:{f:Factorization}){
  const [b,edit]=useState(f.a.map((_,i)=>String(i+1)));
  const [index,select]=useState(0);
  const {pb,forward,back,check,singular}=solveFactors(f,b);
  const {p,l,u}=f.last;
  return <div className="space-y-4">
    <p>For Ax = b, apply the same row order to b, solve Ly = Pb from top to bottom, then solve Ux = y from bottom to top. Change b as often as you like. The factors stay fixed.</p>
    <div className="flex gap-3 items-center flex-wrap">
      {b.map((v,j)=><label key={j}>b{j+1} <select className={field} value={v} onChange={e=>{edit(b.map((s,k)=>j===k?e.target.value:s));select(0)}}>
        {Array.from({length:11},(_,k)=><option key={k}>{k-5}</option>)}</select></label>)}
      <button className={action} onClick={()=>{edit(b.map(()=>"0"));select(0)}}>Zero target</button>
      <button className={action} onClick={()=>{edit(b.map((_,i)=>String(i+1)));select(0)}}>Restore target</button>
    </div>
    <div className="flex flex-wrap items-center gap-5">
      <Table a={p} name="P"/><Table a={l} name="L"/><Table a={u} name="U"/>
    </div>
    <div className="flex flex-wrap gap-2">
      {["1 · Permute","2 · Forward","3 · Backward"].map((name,i)=>
        <button key={i} aria-pressed={i===index} className={action} onClick={()=>select(i)}>{name}</button>)}
    </div>
    {index===0 && <TryNumber key={b.join()} prompt="What is the first entry of Pb?" answer={pb[0]}
      hint="Find the 1 in row 1 of P. Its column selects the corresponding entry of b."
      reason={"Pb = "+tuple(pb)+". Apply P in the same direction as in PA = LU."}/>}
    {index>=1 && <div className="space-y-2 rounded-xl bg-black/50 p-4">
      <p>Ly = Pb, with Pb = {tuple(pb)}</p>
      {forward.steps.map(s=><p key={s} className="font-mono text-sm">{s}</p>)}
      <p className="text-ozzy-green">y = {tuple(forward.x)}</p>
    </div>}
    {index===2 && (back && check?<div className="space-y-2 rounded-xl bg-black/50 p-4">
      <p>Ux = y</p>
      {back.steps.map(s=><p key={s} className="font-mono text-sm">{s}</p>)}
      <p className="text-ozzy-green">x = {tuple(back.x)}. Verify Ax = {tuple(check)} = b.</p>
    </div>:singular && <div className="space-y-3">
      <p>U has a zero diagonal. Reduce [U | y] to check consistency before dividing.</p>
      <Table a={singular.rref} name="RREF [U | y]"/>
      <p className="text-ozzy-green">{singular.base?"Infinitely many solutions. One is "+tuple(singular.base)+". Add any linear combination of "+singular.directions.map(tuple).join(", ")+".":"No solution. A row reads 0 = 1."}</p>
    </div>)}
  </div>;
}

function FactorLab(){
  const [name,choose]=useState("LU");
  const [seed,advance]=useState(0);
  const [pivot,enable]=useState(true);
  const [solve,switchView]=useState(false);
  const f=useMemo(()=>factor(name==="Practice"?generated(seed):examples[name],pivot),[name,seed,pivot]);
  const key=name+seed+pivot;
  return <section className={panel}>
    <h2 className="text-2xl font-semibold">Factor once, solve many systems</h2>
    <p>Use PA = LU. P permutes rows, L is lower triangular with ones on its diagonal and U is upper triangular. While you work, W shows the unfinished U.</p>
    <div className="flex flex-wrap gap-2">
      {Object.keys(examples).map(label=><button key={label} className={action} aria-pressed={label===name}
        onClick={()=>{choose(label);switchView(false)}}>{label}</button>)}
      <button className={action} onClick={()=>{advance(seed+1);choose("Practice");switchView(false)}}>New practice matrix</button>
    </div>
    <div className="flex gap-6 flex-wrap items-center">
      <Table name="A" a={f.a}/>
      <div className="space-y-2 max-w-xl">
        <label className="flex gap-3 font-medium items-center"><input type="checkbox" className="w-5 h-5 accent-ozzy-cyan" checked={pivot}
          onChange={e=>{enable(e.target.checked);switchView(false)}}/>Partial pivoting</label>
        <p className="text-sm text-ozzy-dim">{pivot?"Use the largest remaining absolute entry in each pivot column. This keeps elimination multipliers at most 1 in magnitude.":"Keep the original row order. Compare the tiny pivot example with partial pivoting turned on."}</p>
      </div>
    </div>
    <div className="flex gap-2 flex-wrap">
      <button className={action} aria-pressed={!solve} onClick={()=>switchView(false)}>Trace elimination</button>
      <button className={action} aria-pressed={solve} onClick={()=>switchView(true)} disabled={!f.complete}>Reuse factors <ArrowRight className="inline" size={16} aria-hidden/></button>
    </div>
    <div key={key}>
      <div hidden={solve}><Trace f={f}/></div>
      {f.complete?<div hidden={!solve}><Solve f={f}/></div>:<p className="mt-4 text-[#ffcf88]">This order stalls at a zero pivot. Enable partial pivoting to solve.</p>}
    </div>
    <details className="border-t border-white/15 pt-4">
      <summary className="cursor-pointer text-ozzy-cyan">Why does L store m when elimination adds −m times a row?</summary>
      <p className="mt-2">If the multiplier is m, elimination adds −m times the pivot row. Reconstruction adds m times that row back. The sign of m itself can be either positive or negative. Without swaps, Eₖ⋯E₁A = U gives A = E₁⁻¹⋯Eₖ⁻¹U. The inverse elimination factors form L.</p>
      <p className="mt-2">Try Negative multiplier. Dividing −2 by 4 gives m = −1/2. Adding half of row 1 to row 2 clears the entry, and L stores −1/2 to undo that change.</p>
    </details>
    <details><summary className="cursor-pointer text-ozzy-cyan">Which permutation convention does PLU use?</summary>
      <p className="mt-2">Here PA = LU, so A = PᵀLU. A book that writes A = PLU uses our inverse permutation for its P. Try Two swaps. A permutation need not equal its transpose.</p>
    </details>
    <details><summary className="cursor-pointer text-ozzy-cyan">When does reuse help?</summary>
      <p className="mt-2">For a dense n × n matrix, standard elimination costs on the order of n³ arithmetic operations. Each new target needs only a permutation and two triangular solves, on the order of n². Partial pivoting helps control roundoff in floating point, but cannot cure ill-conditioning. The examples here use exact fractions.</p>
    </details>
  </section>;
}

export function FactorStudio(){
  return <Activities items={[
    {name:"Elementary matrices",body:<Elementary/>},
    {name:"LU & pivoting",body:<FactorLab/>}
  ]}/>;
}
