"use client";

import {useState} from "react";
import {Activities,Table,TryNumber,action,field,panel,primary} from "@/components/math/WorkshopTools";
import {BasisPlot,FramePlot} from "@/components/math/BasisPlot";
import {analyze,changeOfBasis,coordinates,checkCoordinates,checkRelation,dimensionTask,frames,kits,lists,selection,tuple} from "@/lib/bases";
import {matrix} from "@/lib/spaces";
import {column} from "@/lib/matrices";
import type {Grid} from "@/lib/linear";

const legend=["●","■","◆"];
const ink=["text-ozzy-cyan","text-ozzy-green","text-[#ffb969]"];
const title="text-xl font-semibold";

function Answer({prompt,count,check}:{prompt:string;count:number;check:(c:string[])=>{ok:boolean;message:string}}){
  const [values,edit]=useState(()=>Array.from({length:count},()=>""));
  const [response,report]=useState<ReturnType<typeof check>|null>(null);
  return <form className="rounded-xl border border-ozzy-cyan/25 bg-ozzy-cyan/5 space-y-3 p-4"
    onSubmit={e=>{e.preventDefault();report(check(values))}}>
    <p className="font-semibold">{prompt}</p>
    <p className="text-sm text-ozzy-dim">Use integers, exact decimals or fractions.</p>
    <div className="flex flex-wrap gap-3">
      {values.map((s,i)=><label className="flex items-center gap-2" key={i}>c{i+1}
        <input className={field+" w-24"} maxLength={18} autoComplete="off" aria-label={"Coefficient "+(i+1)} value={s}
          onChange={e=>{report(null);edit(values.map((v,j)=>i===j?e.target.value:v))}}/>
      </label>)}
    </div>
    <button className={primary}>Check coefficients</button>
    <div role="status" className={"[overflow-wrap:anywhere] "+(response?.ok?"text-ozzy-green":"text-[#ffcf88]")}>{response?.message}</div>
  </form>;
}

function Sliders({value,name,change,limit}:{value:string[];name:string;change:(v:string[])=>void;limit:number}){
  return <div className="grid grid-cols-2 gap-4">{value.map((s,j)=>
    <label className="flex items-center gap-2 text-sm" key={j}>{"xy"[j]}
      <input className="ozzy-slider min-w-0" type="range" min={-limit} max={limit}
        aria-label={name+" coordinate "+"xy"[j]} value={s}
        onChange={e=>change(value.map((v,i)=>i===j?e.target.value:v))}/>
    </label>)}</div>;
}

function RowSteps({steps}:{steps:string[]}){
  return steps.length?<ol className="list-decimal pl-6 space-y-1 font-mono text-sm my-3">
    {steps.map((step,i)=><li key={i}>{step}</li>)}
  </ol>:<p>The matrix is already in reduced row echelon form.</p>;
}

function Investigation({list}:{list:Grid}){
  const [guess,choose]=useState<boolean|null>(null);
  const {independent,relation,reduced}=analyze(list,2);
  const zeroIndex=list.findIndex(v=>v.every(x=>x==="0"));
  const explanation=independent?"Each coefficient is forced to zero. The two columns span different lines through the origin.":
    zeroIndex>=0?"The zero vector v"+(zeroIndex+1)+" alone gives a nontrivial relation. Give it coefficient 1 and all others 0.":
    list.length>2?"Three vectors in ℝ² cannot be independent. Even when no pair is parallel, a combination of all three can vanish.":
    "The vectors lie on the same line through zero. One is a scalar multiple of the other.";
  return <div className="space-y-4">
    <h3 className={title}>Can a nontrivial combination give zero?</h3>
    <div className="flex gap-2 flex-wrap">
      {[true,false].map(v=><button className={action} key={String(v)} aria-pressed={guess===v}
        onClick={()=>choose(v)}>{v?"Independent":"Dependent"}</button>)}
    </div>
    <div role="status">{guess!==null&&<p>
      <strong className={guess===independent?"text-ozzy-green":"text-[#ffcf88]"}>{guess===independent?"Correct. ":independent?"Independent. ":"Dependent. "}</strong>
      {explanation}</p>}</div>
    {!independent && guess!==null && <Answer prompt={"Make "+list.map((_,i)=>"c"+(i+1)+"v"+(i+1)).join(" + ")+" = 0 with at least one nonzero coefficient."}
      count={list.length} check={raw=>checkRelation(list,raw,2)}/>}
    <details>
      <summary className="cursor-pointer text-ozzy-cyan">Show the exact elimination argument</summary>
      <p className="mt-3">Put the vectors in columns. Solve A c = 0. The last column below is the zero right-hand side.</p>
      <RowSteps steps={reduced.steps}/>
      <div className="flex flex-wrap gap-5 my-4">
        <Table name="[A | 0]" a={[0,1].map(i=>[...list.map(v=>v[i]),"0"])}/>
        <Table name="RREF" a={reduced.rref} mark={(_,j)=>reduced.free.includes(j)}/>
      </div>
      <p>{relation?"Set c"+(reduced.free[0]+1)+" = 1 and any other free coefficients to zero. The resulting relation has coefficients "+tuple(relation)+". This proves dependence.":
        "Both coefficient columns have pivots. Only the zero pair solves the homogeneous system, proving independence."}</p>
    </details>
  </div>;
}

function Independence(){
  const [list,set]=useState(lists["Three directions"]);
  const move=(j:number,v:string[])=>set(list.map((old,i)=>i===j?v:old));
  return <section className={panel}>
    <h2 className="text-2xl font-semibold">Can the vectors cancel?</h2>
    <p>Start with three arrows. Try to reach zero without setting every coefficient to zero. Then remove the third arrow and try again.</p>
    <div className="flex flex-wrap gap-2">{Object.keys(lists).map(name=>
      <button className={action} key={name} onClick={()=>set(lists[name])}>{name}</button>)}</div>
    <div className="grid items-center gap-5 lg:grid-cols-2">
      <figure className="space-y-2">
        <BasisPlot list={list} move={move}/>
        <figcaption className="text-center text-ozzy-dim text-sm">Drag an endpoint to an integer grid point. Use the sliders to separate overlapping arrows.</figcaption>
      </figure>
      <div className="space-y-3">
        {list.map((v,i)=><fieldset key={i}>
          <legend className={ink[i]+" font-mono"}>{legend[i]} v{i+1} = {tuple(v)}</legend>
          <Sliders value={v} name={"v"+(i+1)} limit={3} change={s=>move(i,s)}/>
        </fieldset>)}
        <button className={action} onClick={()=>set(list.length===3?list.slice(0,2):[...list,["1","3"]])}>
          {list.length===3?"Remove v3":"Add v3 = (1, 3)"}
        </button>
        <Investigation list={list} key={JSON.stringify(list)}/>
      </div>
    </div>
    <details><summary className="cursor-pointer text-ozzy-green">Why can a redundant vector be removed?</summary>
      <p className="mt-2">In a nontrivial zero combination, choose any coefficient cⱼ ≠ 0. Move the other terms to the right and divide by cⱼ. This expresses vⱼ using the others. Substitute that expression wherever vⱼ appears to preserve every reachable vector.</p>
    </details>
  </section>;
}

export function PivotTables({list,reduced}:Pick<ReturnType<typeof selection>,"list"|"reduced">){
  // A card collection can exceed the 4-column limit of the matrix editor.
  const original=reduced.rref.map((_,i)=>list.map(v=>v[i]));
  return <div className="flex flex-wrap gap-4 overflow-x-auto">
    <Table name="Original" a={original} mark={(_,j)=>reduced.pivotCols.includes(j)}/>
    <Table name="RREF" a={reduced.rref.map(row=>row.slice(0,-1))} mark={(i,j)=>reduced.pivotCols[i]===j}/>
  </div>;
}

function Builder(){
  const [index,choose]=useState(0);
  const [picked,set]=useState<number[]>([]);
  const kit=kits[index];
  const {dimension,independent,missing,basis,feedback,outside,names,list,keep,reduced}=selection(kit,picked);
  return <section className={panel}>
    <h2 className="text-2xl font-semibold">Build a basis</h2>
    <p>Choose cards in order. Click again to remove one. Any independent selection that spans exactly the target space is accepted.</p>
    <div className="flex flex-wrap gap-2">{kits.map((item,i)=>
      <button className={action} key={item.name} aria-pressed={index===i} onClick={()=>{choose(i);set([])}}>{item.name}</button>)}</div>
    <p className="text-lg">{kit.description}</p>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {kit.pool.map((v,i)=>{
        const letter=String.fromCharCode(65+i);
        const order=picked.indexOf(i);
        return <button key={i} className={action+" text-left space-y-2"} aria-pressed={order!==-1}
          aria-label={"Card "+letter+" "+(kit.size===4?"with rows "+matrix(v).map(tuple).join(", "):kit.labels?.[i]??tuple(v))}
          onClick={()=>set(order!==-1?picked.filter(j=>i!==j):[...picked,i])}>
          <span className="font-semibold block">{letter}{order<0?"":" · pick "+(order+1)}</span>
          {kit.size===4?<Table name={letter} a={matrix(v)}/>:<span className="block font-mono">{kit.labels?.[i]??tuple(v)}</span>}
          {kit.labels && <span className="block text-ozzy-dim">{tuple(v)}</span>}
        </button>;
      })}
    </div>
    <div className="flex flex-wrap gap-3 items-center">
      <button className={action} onClick={()=>set([])}>Clear selection</button>
      <span>Ordered list · {tuple(names)}</span>
    </div>
    <div role="status" className="rounded-xl bg-black/60 p-4 space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <div><p className="text-ozzy-dim text-sm">Independent</p><strong>{independent?"Yes":"No"}</strong></div>
        <div><p className="text-ozzy-dim text-sm">Span equals W</p><strong>{outside<0&&!missing?"Yes":"No"}</strong></div>
        <div><p className="text-ozzy-dim text-sm">Dimension of your span</p><strong>{dimension}</strong></div>
      </div>
      {feedback.map(line=><p key={line} className={basis?"text-ozzy-green":"text-[#ffcf88]"}>{line}</p>)}
    </div>
    <details key={"pivots"+index} className="space-y-3">
      <summary className="cursor-pointer text-ozzy-cyan">Which original cards form a basis of my span?</summary>
      {list.length===0?<p>With no cards the span is {"{0}"}. Its basis is the empty list. Pick some cards to compare their columns.</p>:<>
        <p>Read the columns in order {tuple(names)}. Predict which cards you can remove without changing the span.</p>
        <PivotTables list={list} reduced={reduced}/>
        <RowSteps steps={reduced.steps}/>
        <p>{keep.length?"The pivot positions select the original cards "+tuple(reduced.pivotCols.map(j=>names[j]))+".":"There are no pivots. Keep the empty list."} This gives a basis of your span. {outside>=0||missing?"Your span still differs from W.":"Your span equals W."}</p>
        <p>In the reduced matrix, pivot columns are independent unit vectors and generate all the columns. Each row operation is reversible, so a combination gives zero after reduction exactly when it did before. This preserves column relations even though the actual column vectors can change.</p>
        {!independent&&<button className={action} onClick={()=>set(keep)}>Keep only the pivot cards</button>}
      </>}
    </details>
    <details key={index}><summary className="cursor-pointer text-ozzy-cyan">How is spanning checked?</summary>
      <p className="mt-2">{kit.generators.length?"A reference basis in entry order is "+kit.generators.map(tuple).join(", ")+". The checker tests membership in both directions. Can these reference vectors generate your choices, and can your choices generate every reference vector?":"The empty sum gives zero. The empty list spans the zero space, while adding even one zero vector creates dependence."}</p>
    </details>
  </section>;
}

function FrameView({name,id,choose,x,move}:{name:string;id:string;choose:(s:string)=>void;x:string[];move:(v:string[])=>void}){
  const m=frames[id];
  const source=coordinates(m,x);
  return <div className="space-y-3 rounded-xl bg-black/40 p-3">
    <label className="flex flex-wrap gap-3 items-center">Frame {name}
      <select className={field} value={id} onChange={e=>choose(e.target.value)}>
        {Object.keys(frames).map(label=><option key={label}>{label}</option>)}
      </select>
    </label>
    <div className="flex flex-wrap gap-x-4 font-mono text-sm"><span className={ink[0]}>1 · {tuple(column(m,0))}</span>
      <span className={ink[1]}>2 · {tuple(column(m,1))}</span></div>
    <FramePlot m={m} x={x} c={source.values} name={name} move={move}/>
    <div role="status">{source.inverse?<p className="text-ozzy-green font-mono">[x] in {name} = {tuple(source.values!)}ᵀ</p>:
      <p className="text-[#ffcf88]">Dependent columns. {source.values?"Infinitely many representations. Use "+tuple(source.values)+" + s"+tuple(source.ambiguity!)+" for any real s.":"This x is outside their span. No representation exists."} This frame is not a basis.</p>}</div>
  </div>;
}

function Coordinates(){
  const [b,setB]=useState("Standard"),[c,setC]=useState("Diagonals"),[x,move]=useState(["2","1"]);
  const {source,target,map}=changeOfBasis(frames[b],frames[c],x);
  return <section className={panel}>
    <h2 className="text-2xl font-semibold">One vector, two coordinate systems</h2>
    <p>Drag the orange diamond in either view. Both plots show the same x in ordinary Cartesian axes. The coloured grids follow the chosen columns. Dotted segments show the first scaled column followed by the second.</p>
    <div className="flex flex-wrap items-center gap-4">
      <div className="w-full max-w-sm">
        <p className="font-mono text-[#ffb969]">◆ x = {tuple(x)}ᵀ</p>
        <Sliders name="Target" value={x} limit={2} change={move}/>
      </div>
      <button className={action} onClick={()=>{setB(c);setC(b)}}>Exchange B and C</button>
      <button className={action} onClick={()=>setC("Collapsed")}>Collapse C to a line</button>
    </div>
    <div className="grid gap-4 md:grid-cols-2">
      <FrameView name="B" id={b} choose={setB} x={x} move={move}/>
      <FrameView name="C" id={c} choose={setC} x={x} move={move}/>
    </div>
    {map?<div className="space-y-3">
      <h3 className={title}>Change coordinates from B to C</h3>
      <p>Use B and C for the matrices of ordered basis columns. Since x = B[x]<sub>B</sub> = C[x]<sub>C</sub>, multiply on the left by C⁻¹ to obtain [x]<sub>C</sub> = C⁻¹B[x]<sub>B</sub>. Each column of C⁻¹B gives one B vector in C coordinates.</p>
      <div className="flex flex-wrap gap-4 items-center">
        <Table name="C⁻¹" a={target.inverse!}/><Table name="B" a={frames[b]}/><Table name="C⁻¹B" a={map}/>
      </div>
      <p className="font-mono text-ozzy-green">(C⁻¹B) {tuple(source.values!)}ᵀ = {tuple(target.values!)}ᵀ</p>
      <p>Try Reversed against Standard. The coefficients exchange positions. The vector itself stays fixed.</p>
    </div>:<p>Change of basis requires two bases. A collapsed frame cannot assign unique coordinates throughout the plane. Try x = (1, 1) and then x = (1, 0).</p>}
    <details><summary className="cursor-pointer text-ozzy-cyan">Why does independence give uniqueness?</summary>
      <p className="mt-2">If two coefficient vectors represent the same x, subtract their expansions. The coefficient differences give a zero combination. Independence forces every difference to be zero. Spanning supplies existence, and independence supplies uniqueness.</p>
    </details>
  </section>;
}

function Practice(){
  const [id,set]=useState(0);
  const [coords,choose]=useState(false);
  const task=dimensionTask(id);
  const options=["Shear","Oblique","Diagonals","Reversed"];
  const label=options[id%options.length];
  const m=frames[label];
  const x=[String((id+4)%5-2),String((Math.floor(id/5)+id+3)%5-2)];
  const {values:pair,reduced}=coordinates(m,x);
  const values=pair!;
  return <section className={panel}>
    <h2 className="text-2xl font-semibold">Practice with explanations</h2>
    <div className="flex gap-2">
      <button className={action} aria-pressed={!coords} onClick={()=>{choose(false);set(0)}}>Dimension</button>
      <button className={action} aria-pressed={coords} onClick={()=>{choose(true);set(0)}}>Coordinates</button>
    </div>
    <div key={String(coords)+id} className="space-y-3">
      {coords?<><p>Question {id+1} · The columns of B are the ordered basis. The target in standard coordinates is x = {tuple(x)}ᵀ.</p>
        <Table name="B" a={m}/>
        <Answer count={2} prompt="Find the coefficients of x in this basis." check={raw=>checkCoordinates(m,x,raw)}/>
        <details><summary className="cursor-pointer text-ozzy-cyan">Worked solution</summary>
          <p className="mt-2">Solve Bc = x by applying each row operation to both sides.</p>
          <RowSteps steps={reduced.steps}/>
          <div className="my-3 flex flex-wrap gap-4">
            <Table name="[B | x]" a={m.map((r,i)=>[...r,x[i]])}/>
            <Table name="RREF" a={reduced.rref}/>
          </div>
          <p>The last column gives c = {tuple(values)}ᵀ. Verify ({values[0]}){tuple(column(m,0))} + ({values[1]}){tuple(column(m,1))} = {tuple(x)}.</p>
        </details>
      </>:<>
        <p>Set {1+Math.floor(id/task.count)} · Question {id%task.count+1} of {task.count}</p>
        <TryNumber {...task}/>
      </>}
    </div>
    <div className="flex gap-3 flex-wrap">
      <button className={action} disabled={!id} onClick={()=>set(id-1)}>Previous</button>
      <button className={primary} onClick={()=>set(id+1)}>Next question</button>
    </div>
  </section>;
}

export function BasisStudio(){
  return <Activities items={[
    {name:"Independence",body:<Independence/>},
    {name:"Basis builder",body:<Builder/>},
    {name:"Change coordinates",body:<Coordinates/>},
    {name:"Practice",body:<Practice/>}
  ]}/>;
}
