"use client";
import {pilots} from "@/lib/pilots";
import {QueryStage} from "@/components/pilot/Common";
const opening=pilots?"Three unknowns":"First steps";

import {Suspense,useState} from "react";
import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {ShareEmbedBar} from "@/components/shell/ShareEmbedBar";
import {SolutionSet} from "@/components/math/SolutionSet";
import {checkRow,describeMove,nextMove,perform,readSystem,type Grid,type Move} from "@/lib/linear";
import {scanPath} from "@/lib/scanner";
import {classroomPath} from "@/lib/classroom";
import {systems,scanPlans,scanner,scannerModes,exercise} from "@/lib/systems";

const btn="rounded-lg border border-white/20 px-3 py-2 text-sm hover:border-ozzy-cyan aria-pressed:border-ozzy-cyan aria-pressed:bg-ozzy-cyan/10 aria-pressed:text-ozzy-cyan disabled:opacity-40";
const primary="rounded-lg bg-ozzy-cyan px-4 py-2 font-semibold text-black disabled:opacity-40";
const field="min-w-0 w-full rounded-lg border border-white/25 bg-black p-2 font-mono text-center text-white";
const modes=["Guided","Independent","Demonstration","Find the error"];
const types=[["add","Add a multiple"],["swap","Swap rows"],["scale","Scale a row"]];
const errorGrid=systems.Contradiction;
const rowNames=(grid:Grid)=>grid.map((_,i)=><option key={i} value={i}>R{i+1}</option>);
const heading=(n:number,j:number)=>j===n?"b":"x"+(j+1);
const serialize=(m:Grid)=>m.map(r=>r.join(",")).join(";");
function decode(raw:string|null){
  if(!raw || raw.length>560)return null;
  try{return readSystem(raw.split(";").map(r=>r.split(",")));}catch{return null}
}
function Matrix({grid,active}:{grid:Grid;active?:number}){
  const n=grid[0].length-1;
  return <div className="overflow-x-auto rounded-xl bg-black p-2">
    <table className="w-full text-center font-mono" aria-label="Augmented matrix">
      <thead className="text-sm text-ozzy-dim"><tr><th>Row</th>{grid[0].map((_,j)=><th className="py-2" key={j}>{heading(n,j)}</th>)}</tr></thead>
      <tbody>{grid.map((row,i)=>{
        const lead=row.findIndex(s=>s!=="0");
        return <tr key={i} className={i===active?"bg-ozzy-cyan/10":""}>
          <th className="text-xs text-ozzy-dim">R{i+1}</th>
          {row.map((s,j)=><td key={j} className={"px-2 py-3 text-xl whitespace-nowrap "+(j===n?"border-l-2 border-white/40 ":"")+(j===lead?j===n?"text-[#ff829c] underline":"text-ozzy-cyan underline":"")}>{s}</td>)}
        </tr>})}</tbody>
    </table>
  </div>;
}

function Debug({flags}:{flags:string}){
  const [choice,setChoice]=useState(-1);
  return <section className="ozzy-panel rounded-2xl p-5 space-y-4">
    <h2 className="text-xl font-bold">Which step first changes the solution set?</h2>
    <Matrix grid={errorGrid}/>
    {["R1 stays unchanged.","R2 ← R2 − 2R1 gives [0, 0 | 0].","The second equation adds no information."].map((label,i)=>
      <button key={label} className={btn+" block"} aria-pressed={choice===i} onClick={()=>setChoice(i)}>{i+1}. {label}</button>)}
    {choice>=0 && <p role="status">{["Only R2 changes. Check the final entry of that row.","Exactly. 7 − 2(3) = 1, so the row says 0 = 1. The operation is legal but the calculation erased a contradiction.","That conclusion follows from the displayed zero row. Look earlier for the first arithmetic error."][choice]}</p>}
    <Link className="inline-block text-ozzy-cyan underline" href={"/linear-algebra/challenges?task=repair&case=1"+flags}>Repair another reduction →</Link>
    <p className="text-ozzy-dim">Try the Contradiction example in Guided mode to correct this reduction.</p>
  </section>;
}

type Frame={grid:Grid;label:string};
function Bench({original,mode}:{original:Grid;mode:string}){
  const [frames,setFrames]=useState<Frame[]>([{grid:original,label:"Original system"}]);
  const [index,setIndex]=useState(0);
  const [previous,compare]=useState(false);
  const grid=frames[index].grid;
  const n=grid[0].length-1;
  const step=nextMove(grid);
  const initial:Move=original.length===1?{kind:"scale",to:0,from:0,factor:"1"}:{kind:"add",to:1,from:0,factor:"-2"};
  const [move,setMove]=useState<Move>(mode==="Guided" && step.move?step.move:initial);
  const [answer,setAnswer]=useState<string[]>([]);
  const [prediction,setPrediction]=useState("");
  const [message,setMessage]=useState("");
  const [hint,setHint]=useState(false);
  const [manual,setManual]=useState(false);
  const demo=mode==="Demonstration";
  function change(m:Move){
    setMove(m);setAnswer([]);setMessage("");setHint(false);
  }
  function jump(i:number,rows=frames){
    compare(false);setIndex(i);
    const suggested=nextMove(rows[i].grid).move;
    change(mode==="Guided" && suggested?suggested:initial);
  }
  function apply(m:Move,verify:boolean){
    if(previous)return;
    try{
      const updated=perform(grid,m);
      if(verify){
        const issue=checkRow(grid,m,updated,answer);
        if(issue){setMessage(issue);return;}
      }
      const history=[...frames.slice(0,index+1),{grid:updated,label:describeMove(m)}];
      setFrames(history);jump(index+1,history);
      setMessage((verify?"Correct. ":"")+describeMove(m)+". "+(m.kind==="swap"?"Reordering equations preserves all solutions.":m.kind==="add"?"Subtracting the same multiple reverses this move.":"Dividing by the nonzero multiplier reverses this move."));
    }catch(e){setMessage((e as Error).message);}
  }
  const predictionControls=(
    <div className="flex flex-wrap items-center gap-2">
      <span>Prediction</span>
      {["No solution","One solution","Infinitely many"].map(p=><button key={p} className={btn}
        aria-pressed={prediction===p} onClick={()=>setPrediction(p)}>{p}</button>)}
      {prediction && <span className="text-sm text-ozzy-dim">Check against the pivots at REF.</span>}
    </div>
  );
  return <>
    {!pilots&&predictionControls}
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <section className="ozzy-panel rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex justify-between gap-2"><h2 className="font-bold text-xl">Step {index}</h2>
          <span className="font-mono text-ozzy-green">{!step.move?"RREF reached":step.ref?"REF reached":"Eliminating"}</span></div>
        {pilots&&index>0&&<div className="tabs"><button aria-pressed={previous} onClick={()=>compare(true)}>Previous</button><button aria-pressed={!previous} onClick={()=>compare(false)}>Current</button></div>}
        {previous&&<p role="status">Before {frames[index].label}. Return to Current to apply another operation.</p>}
        <Matrix grid={previous?frames[index-1].grid:grid} active={!previous&&step.move?(demo?step.move.to:move.to):undefined}/>
        <p className="text-sm text-ozzy-dim">Underlines mark leading entries. The vertical bar separates the right-hand side. A leading entry after the bar signals a contradiction.</p>
        <div className="flex flex-wrap gap-2">
          <button className={btn} disabled={!index} onClick={()=>jump(index-1)}>Undo</button>
          <button className={btn} disabled={index+1>=frames.length} onClick={()=>jump(index+1)}>Redo</button>
          <button className={btn} onClick={()=>{setFrames(frames.slice(0,1));jump(0)}}>Start over</button>
        </div>
        {index>0 && <details><summary className="text-ozzy-cyan cursor-pointer">Operation history ({index})</summary>
          <ol>{frames.slice(0,index+1).map((f,i)=><li key={i}><button className="py-1 text-left font-mono text-sm" onClick={()=>jump(i)}>{i} · {f.label}</button></li>)}</ol>
        </details>}
        <details><summary className="text-ozzy-cyan cursor-pointer">Original equations and columns</summary>
          <div className="mt-3 space-y-1 text-sm">
            {original.map((r,i)=><p key={i}>{r.slice(0,-1).map((a,j)=>"("+a+")x"+(j+1)).join(" + ")} = {r[n]}</p>)}
            <p className="pt-2">The same equations ask which combination of columns gives b.</p>
            <p>{original[0].slice(0,-1).map((_,j)=>"x"+(j+1)+"·("+original.map(r=>r[j]).join(", ")+")").join(" + ")} = ({original.map(r=>r[n]).join(", ")})</p>
          </div>
        </details>
      </section>
      <section inert={previous} className="ozzy-panel rounded-2xl p-4 sm:p-5 space-y-4"><h2 className="font-bold text-xl">{!step.move?"Reduction complete":step.ref?"Continue to reduced form":"Choose a row operation"}</h2>
        {step.ref && <p>Leading entries move right as you go down. Zero rows are last. You can now solve below or inspect the reduced form.</p>}
        {!step.move?<p>{step.why}</p>:demo?<>
          <p>{step.why}</p><p className="font-mono text-ozzy-cyan">{describeMove(step.move)}</p>
          <button className={primary} onClick={()=>apply(step.move!,false)}>Show next step</button>
        </>:<>
          {mode==="Guided" && <p className="text-ozzy-dim">One possible move is selected. {step.why} You may choose another legal move.</p>}
          <div className="flex flex-wrap gap-2">{types.map(([kind,label])=><button key={kind} disabled={grid.length===1 && kind!=="scale"} className={btn} aria-pressed={move.kind===kind}
            onClick={()=>change({...move,kind:kind as Move["kind"],from:move.to===move.from?(move.to||grid.length===1?0:1):move.from})}>{label}</button>)}</div>
          <div className="grid grid-cols-3 gap-2 text-sm">
            <label>Target<select className={field} value={move.to} onChange={e=>change({...move,to:+e.target.value})}>{rowNames(grid)}</select></label>
            {move.kind!=="scale" && <label>Source<select className={field} value={move.from} onChange={e=>change({...move,from:+e.target.value})}>{rowNames(grid)}</select></label>}
            {move.kind!=="swap" && <label>Factor<input className={field} value={move.factor} maxLength={96} onChange={e=>change({...move,factor:e.target.value})}/></label>}
          </div>
          <p className="font-mono text-ozzy-cyan">{describeMove(move)}</p>
          <label className="flex items-center gap-2"><input type="checkbox" checked={manual} onChange={()=>{setManual(!manual);setMessage("")}}/>Calculate the new row myself</label>
          {manual && <div className="flex gap-2">{grid[0].map((_,j)=><label key={j} className="min-w-0">{heading(n,j)}
            <input className={field} aria-label={"New row "+heading(n,j)} value={answer[j]??""} maxLength={96}
              onChange={e=>setAnswer(grid[0].map((_,k)=>j===k?e.target.value:answer[k]??""))}/></label>)}</div>}
          <div className="flex flex-wrap gap-2"><button className={primary} onClick={()=>apply(move,manual)}>{manual?"Check and apply":"Apply operation"}</button>
            <button className={btn} onClick={()=>setHint(!hint)}>{hint?"Hide hint":"Hint"}</button></div>
          {hint && <p>{step.why} Try {describeMove(step.move)}. Include the right-hand side.</p>}
        </>}
        <p role="status" className="text-sm text-ozzy-dim">{message}</p>
      </section>
    </div>
    {pilots&&predictionControls}
    {step.ref && <SolutionSet key={index+serialize(grid)} original={original} echelon={grid} prediction={prediction}/>}
  </>;
}

function Workshop({params}:{params:URLSearchParams}){
  const raw=params.get("matrix");
  const loaded=decode(raw);
  const [stage,setStage]=useState(params.get("stage")==="1");
  const [mode,setMode]=useState(modes.includes(params.get("mode")??"")?params.get("mode")!:modes[0]);
  const [original,setOriginal]=useState(loaded??systems[opening]);
  const [draft,setDraft]=useState(original);
  const [revision,setRevision]=useState(0);
  const [seed,setSeed]=useState(0);
  const [name,setName]=useState(loaded?"Shared system":opening);
  const [issue,setIssue]=useState(raw&&!loaded?"Invalid shared matrix. Showing "+opening+".":"");
  const [scan,setScan]=useState("Independent");
  const [values,setValues]=useState([4,3,2]);
  const [hidden,setHidden]=useState(true);
  const [custom,setCustom]=useState(false);
  const geometric=original.length===2 && original[0].length===3 && original.flat().every(a=>Number.isSafeInteger(Number(a)) && Math.abs(Number(a))<=1e6);
  const flags=(stage?"&stage=1":"")+(params.get("embed")==="1"?"&embed=1":"");
  const query=new URLSearchParams({matrix:serialize(original),mode});
  if(stage)query.set("stage","1");
  function load(grid:Grid,title:string){
    try{
      const data=readSystem(grid);
      setOriginal(data);setDraft(data);setName(title);setIssue("");setCustom(false);setRevision(r=>r+1);
      if(mode===modes[3])setMode(modes[0]);
    }catch(e){setIssue((e as Error).message)}
  }
  function resize(h:number,n:number){
    setDraft(Array.from({length:h},(_,i)=>Array.from({length:n+1},(_,j)=>
      j===n?draft[i]?.at(-1)??"0":j<draft[0].length-1?draft[i]?.[j]??"0":"0")));
  }
  return <article className="systems mx-auto max-w-6xl space-y-5 pb-10" data-stage={stage}>
    {pilots?<div className="sysHeading"><h1>Gaussian elimination workshop</h1>
      <p>Clear the entries below each pivot. Which rows still add information?</p>
      <label>Mode <select value={mode} onChange={e=>setMode(e.target.value)}>{modes.map(m=><option key={m}>{m}</option>)}</select></label>
    </div>:<>
    <div className="flex flex-wrap justify-between items-center gap-3">
      <Link className="text-ozzy-cyan" href={"/linear-algebra?topic=systems"+flags}>← Systems and elimination</Link>
      <ShareEmbedBar statePath={"/linear-algebra/systems?"+query} stageMode={stage} onToggleStageMode={()=>setStage(!stage)}
        onReset={()=>{setMode(modes[0]);setSeed(0);load(systems[opening],opening)}}/>
    </div>
    <div className="space-y-2">
      <p className="text-sm font-mono text-ozzy-cyan">LINEAR ALGEBRA / SYSTEMS</p>
      <h1 className="font-display font-bold text-3xl sm:text-4xl">Gaussian elimination workshop</h1>
      <details className="rounded-xl border border-white/20 p-4 space-y-3">
        <summary className="cursor-pointer text-ozzy-cyan">Before elimination · From equations to rows</summary>
        <p>A linear equation in x, y and z has the form ax + by + cz = d with fixed real coefficients. A missing variable has coefficient zero. Products of unknowns, such as xy, and powers such as x² are nonlinear.</p>
        <p>Which of these can you enter as a row? Use the order x, y, z.</p>
        <ol className="list-decimal pl-6"><li>3z − x = 4</li><li>xy + 3z = 4</li></ol>
        <details>
          <summary className="cursor-pointer text-ozzy-green">Check the rows</summary>
          <p className="mt-2">Only the first. Its coefficients are [−1, 0, 3]. Append the constant for the augmented row [−1, 0, 3 | 4]. The second would need a variable coefficient, so it cannot be entered in this system.</p>
        </details>
        <p>A system is homogeneous when every right side is zero. The zero vector always solves it. Try the Homogeneous preset and find a second solution using its free variable.</p>
      </details>
      <p className="max-w-3xl text-ozzy-dim">Predict the solution count. Clear entries below each pivot to reach row echelon form (REF). Then solve upward or clear above each unit pivot for reduced row echelon form (RREF).</p>
    </div>
    <div className="flex flex-wrap gap-2">{modes.map(m=><button key={m} className={btn} aria-pressed={mode===m}
      onClick={()=>setMode(m)}>{m}</button>)}</div>
    </>}
    {mode===modes[3]?<Debug flags={flags}/>:<>
      <details open={!pilots||undefined} className="sysOptions">
        <summary>Change system · {name}</summary>
        <div className="flex flex-wrap gap-2">
        {Object.entries(systems).map(([title,grid])=><button className={btn} key={title} aria-pressed={name===title} onClick={()=>load(grid,title)}>{title}</button>)}
        <button className={btn} aria-pressed={name==="Scanner"} onClick={()=>{load(scanner(scan,values),"Scanner");setHidden(true)}}>Scanner</button>
        <button className={btn} aria-expanded={custom} onClick={()=>{setDraft(original);setCustom(!custom);setIssue("")}}>Edit system</button>
        <button className={primary} onClick={()=>{load(exercise(seed),"Challenge "+(seed+1));setSeed(seed+1);setMode("Independent")}}>New challenge →</button>
      </div>
      {name==="Scanner" && !custom && <section className="rounded-xl border border-ozzy-cyan/30 p-4 space-y-3">
        <h2 className="font-bold">Reconstruct three hidden values</h2>
        <p>A simplified scanner reads x₁ + x₂ and x₂ + x₃. Compare repeating the first reading with measuring x₁ + x₃. Which adds information?</p>
        <div className="flex flex-wrap gap-2">{scannerModes.map(m=><button key={m} className={btn} aria-pressed={scan===m}
          onClick={()=>{setScan(m);load(scanner(m,values),"Scanner")}}>{m}</button>)}</div>
        <p className="font-mono text-ozzy-cyan">Readings · {original.map(r=>r.at(-1)).join(" / ")}</p>
        {scan==="Noisy repeat" && <p>The repeated reading differs by 0.1. Exact equations may conflict even if the underlying object is unchanged. Approximate fitting asks a different question.</p>}
        <Link className="block text-ozzy-cyan underline" href={classroomPath(scanPath({source:values,...scanPlans[scan]},stage),params.get("embed")==="1")}>Open these readings in the scanner lab →</Link>
        <button className={btn} aria-expanded={!hidden} onClick={()=>setHidden(!hidden)}>{hidden?"Reveal source":"Hide source"}</button>
        {!hidden && values.map((v,i)=><label className="block" key={i}>x{i+1} = {v}
          <input className="ozzy-slider" type="range" min="0" max="9" value={v} aria-label={"Source "+(i+1)}
            onChange={e=>{const a=values.map((x,j)=>j===i?+e.target.value:x);setValues(a);load(scanner(scan,a),"Scanner")}}/></label>)}
      </section>}
      {custom && <section className="ozzy-panel rounded-xl p-4 space-y-3">
        <p>Enter integers, decimals or fractions such as −2/3. The last column is b.</p>
        <div className="flex flex-wrap gap-4">
          <label>Equations<select className={field} value={draft.length} onChange={e=>resize(+e.target.value,draft[0].length-1)}>{[1,2,3,4].map(i=><option key={i}>{i}</option>)}</select></label>
          <label>Unknowns<select className={field} value={draft[0].length-1} onChange={e=>resize(draft.length,+e.target.value)}>{[1,2,3].map(i=><option key={i}>{i}</option>)}</select></label>
        </div>
        {draft.map((row,i)=><div key={i} className="flex gap-2">{row.map((a,j)=><label key={j} className="min-w-0">{heading(row.length-1,j)}
          <input className={field} value={a} maxLength={16} aria-label={"R"+(i+1)+" "+heading(row.length-1,j)}
            onChange={e=>setDraft(draft.map((r,k)=>k===i?r.map((b,l)=>l===j?e.target.value:b):r))}/></label>)}</div>)}
        <button className={primary} onClick={()=>load(draft,"Custom system")}>Use this system</button>
      </section>}
      {issue && <p role="alert">{issue}</p>}
      <p className="text-sm text-ozzy-dim">{name} · Changing the system or mode restarts the steps. Copy link shares the starting problem.</p>
      {geometric && <Link className="inline-block text-ozzy-cyan underline" href={"/lab/rank-and-systems?a="+original.flatMap(r=>r.slice(0,2)).join(",")+"&b="+original.map(r=>r[2]).join(",")+flags}>Compare row and column geometry →</Link>}
      </details>
      <Bench key={revision+mode} original={original} mode={mode}/>
      <details className="rounded-xl border border-white/15 p-4">
        <summary className="text-ozzy-cyan cursor-pointer">Why do row operations preserve solutions?</summary>
        <p className="mt-3">Every solution of the original equations also satisfies their scaled sums. Swapping twice, dividing by the same nonzero factor, or adding the opposite multiple recovers the original equations. Reversibility proves the solution sets agree in both directions.</p>
        <p className="mt-3">An equation 0 = 0 adds no constraint. An equation 0 = c with c nonzero is impossible. The same coefficient rows can therefore lead to very different solution sets.</p>
      </details>
    </>}
    {pilots&&<>
      <details className="rounded-xl border border-white/20 p-4 space-y-3">
        <summary className="cursor-pointer text-ozzy-cyan">Before elimination · From equations to rows</summary>
        <p>A linear equation in x, y and z has the form ax + by + cz = d with fixed real coefficients. A missing variable has coefficient zero. Products of unknowns, such as xy, and powers such as x² are nonlinear.</p>
        <p>Which of these can you enter as a row? Use the order x, y, z.</p>
        <ol className="list-decimal pl-6"><li>3z − x = 4</li><li>xy + 3z = 4</li></ol>
        <details>
          <summary className="cursor-pointer text-ozzy-green">Check the rows</summary>
          <p className="mt-2">Only the first. Its coefficients are [−1, 0, 3]. Append the constant for the augmented row [−1, 0, 3 | 4]. The second would need a variable coefficient, so it cannot be entered in this system.</p>
        </details>
        <p>A system is homogeneous when every right side is zero. The zero vector always solves it. Try the Homogeneous preset and find a second solution using its free variable.</p>
      </details>
      <p className="max-w-3xl text-ozzy-dim">Predict the solution count. Clear entries below each pivot to reach row echelon form (REF). Then solve upward or clear above each unit pivot for reduced row echelon form (RREF).</p>

    <div className="flex flex-wrap justify-between items-center gap-3">
      <Link className="text-ozzy-cyan" href={"/linear-algebra?topic=systems"+flags}>← Systems and elimination</Link>
      <ShareEmbedBar statePath={"/linear-algebra/systems?"+query} stageMode={stage} onToggleStageMode={()=>setStage(!stage)}
        onReset={()=>{setMode(modes[0]);setSeed(0);load(systems[opening],opening)}}/>
    </div>
    </>}
  </article>;
}

function Entry(){
  const params=useSearchParams();
  return <Workshop key={params.toString()} params={params}/>;
}
export default function SystemsPage(){
  if(pilots)return <QueryStage component={Workshop}/>;
  return <Suspense fallback={<p>Loading systems…</p>}><Entry/></Suspense>;
}
