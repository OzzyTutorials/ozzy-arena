import {useState} from "react";
import {calculate,column,dot,operations,same,shape,type Example} from "@/lib/matrices";
import type {Grid} from "@/lib/linear";

export type Result=ReturnType<typeof calculate>;
export const option="rounded-lg border border-white/20 px-3 py-2 text-sm hover:border-ozzy-cyan aria-pressed:border-ozzy-cyan aria-pressed:bg-ozzy-cyan/10 aria-pressed:text-ozzy-cyan disabled:opacity-40";
const vector=(v:string[])=>"("+v.join(", ")+")ᵀ";

export function Output({name,data,selected,onSelect}:{name:string;data:Grid;selected:[number,number];onSelect?:(i:number,j:number)=>void}){
  return <div className="min-w-0">
    <div className="mb-3 flex items-center justify-between gap-2">
      <h3 className="font-mono text-xl font-bold text-ozzy-green">{name}</h3><span className="text-sm text-ozzy-dim">{shape(data)}</span>
    </div>
    <div className="overflow-auto">
      <table className="w-full table-fixed border-separate border-spacing-1" aria-label={name+" result"}>
        <tbody>{data.map((r,i)=><tr key={i}>{r.map((v,j)=>{
          const active=i===selected[0] && j===selected[1];
          const style="block w-full rounded-lg border py-3 px-1 font-mono text-base [overflow-wrap:anywhere] "+(active?"bg-ozzy-green/15 border-ozzy-green text-ozzy-green":"border-white/10 bg-black/60");
          return <td key={j}>{onSelect?<button className={style+" hover:border-ozzy-green"} aria-pressed={active}
            aria-label={name+" row "+(i+1)+" column "+(j+1)+" equals "+v} onClick={()=>onSelect(i,j)}>{v}</button>:<span className={style}>{v}</span>}</td>;
        })}</tr>)}</tbody>
      </table>
    </div>
  </div>;
}

export function MatrixTrace({data,example,selected}:{data:Result;example:Example;selected:[number,number]}){
  const {op,k}=example;
  const {A,B,out,left,right,isProduct,intermediate,alternate}=data;
  const [i,j]=selected;
  const [r,c]=op==="rule"?[j,i]:[i,j];
  const [term,setTerm]=useState(0);
  const result=out[i][j];
  const leftName=op==="reverse"?"B":"A",rightName=op==="reverse"?"A":op==="vector"?"x":"B";
  const row=left[r], col=isProduct?column(right,c):[];
  const trace=isProduct?dot(row,col):null;
  const dimensions=shape(left)+"  ·  "+(isProduct?shape(right):"");
  const a=A[r]?.[c],b=B[r]?.[c];
  const single=op==="transpose"?"Aᵀ("+ (i+1)+", "+(j+1)+") = A("+(j+1)+", "+(i+1)+") = "+result:
    op==="scale"?"("+k+") × ("+a+") = "+result:
    op==="compare"?a+" "+result+" "+b:
    a+(op==="add"?" + ":" − ")+"("+b+") = "+result;
  return <section className="ozzy-panel rounded-2xl p-5 space-y-4">
    <div className="flex flex-wrap gap-2 items-baseline justify-between">
      <h2 className="text-lg font-semibold">Trace row {i+1}, column {j+1} of {operations[op]}</h2>
      <span className="font-mono text-sm text-ozzy-dim">{isProduct?dimensions+" → "+shape(intermediate)+(op==="rule"?" → "+shape(out):""):shape(A)+" → "+shape(out)}</span>
    </div>
    {trace?<><p>{op==="rule"?"Transpose swaps the indices. Start with AB at row "+(r+1)+", column "+(c+1)+". ":""}
      Pair row {r+1} of {leftName} with column {c+1} of {rightName}. Each has {row.length} {row.length===1?"entry":"entries"}.</p>
      <div className="flex flex-wrap gap-2 items-center font-mono">
        {row.map((v,h)=><div key={h} className="flex gap-2 items-center">{h>0 && <span>+</span>}
          <button className={option+" font-mono"} aria-label={"Term "+(h+1)} aria-pressed={term===h} onClick={()=>setTerm(h)}>
            <span className="text-ozzy-cyan">({v})</span> × <span className="text-[#ffd495]">({col[h]})</span>
          </button></div>)}
        <span className="font-bold text-ozzy-green">= {trace.value}</span>
      </div>
      <div className="flex flex-wrap items-center gap-4 rounded-xl bg-black/60 p-3">
        <button className={option} disabled={term===0} onClick={()=>setTerm(term-1)}>Previous term</button>
        <p role="status" className="font-mono text-sm">Term {term+1} = {trace.terms[term]} · Running sum = {trace.partial[term]}</p>
        <button className={option} disabled={term===row.length-1} onClick={()=>setTerm(term+1)}>Next term</button>
      </div>
      <h3 className="font-semibold">The same product by columns</h3>
      <p>Column {c+1} of {rightName} supplies the weights for the columns of {leftName}.</p>
      <p className="font-mono text-ozzy-cyan">{col.map((v,h)=>"("+v+")·"+vector(column(left,h))).join(" + ")} = {vector(column(intermediate,c))}</p>
      {op==="vector" && <div className="space-y-2"><h3 className="font-semibold">From Ax = b to equations</h3>
        <p>Each row gives one equation. Here b = {vector(column(out,0))}.</p>
        {A.map((line,h)=><p className="font-mono" key={h}>{line.map((v,l)=>"("+v+")x"+(l+1)).join(" + ")} = {out[h][0]}</p>)}
      </div>}
      {op==="rule" && <>
        <p>Column {c+1} of B becomes row {c+1} of Bᵀ. Row {r+1} of A becomes column {r+1} of Aᵀ. This reverses the factors and preserves each scalar product.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Output name="AB" data={intermediate} selected={[r,c]}/>
          <Output name="BᵀAᵀ" data={alternate} selected={[i,j]}/>
        </div>
        <p className="text-ozzy-green">{same(out,alternate)?"All entries agree. (AB)ᵀ = BᵀAᵀ.":"The two computations disagree."}</p>
      </>}
    </>:<>
      <p className="font-mono text-lg text-ozzy-green">{single}</p>
      <p>{op==="transpose"?"Every row becomes a column. The entry keeps its value and sign. Transposing again restores A.":
        op==="scale"?"Multiply every entry by the same scalar. A negative factor reverses signs of nonzero entries.":
        op==="compare"?"Two matrices are equal exactly when their dimensions match and all corresponding entries agree.":
        op==="subtract"?"Subtract the corresponding entry of B. Subtracting a negative adds its opposite.":"Add only the two entries in the same position. Both dimensions must agree."}</p>
    </>}
  </section>;
}
