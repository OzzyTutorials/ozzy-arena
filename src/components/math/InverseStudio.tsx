import {useState} from "react";
import {canonical,describeMove,type Grid} from "@/lib/linear";
import {multiply} from "@/lib/matrices";
import {analyzeMap,checkInverse,imageOf,inverseStart,inverseStep,shifted,suggestInverse,tuple} from "@/lib/transformations";

export const action="rounded-lg border border-white/25 px-3 py-2 text-sm hover:border-ozzy-cyan aria-pressed:text-ozzy-cyan aria-pressed:bg-ozzy-cyan/10 aria-pressed:border-ozzy-cyan";
export const inputStyle="w-full min-w-0 rounded-lg border border-white/25 bg-black p-2 font-mono text-center focus:outline-ozzy-cyan";
export function MatrixReadout({matrix,label}:{matrix:Grid;label:string}){
  return <div className="inline-flex max-w-full items-center gap-2 overflow-x-auto align-middle py-1">
    <span className="shrink-0">{label} =</span>
    <table aria-label={label} className="border-x-2 border-ozzy-cyan/60 font-mono">
      <tbody>{matrix.map((r,i)=><tr key={i}>{r.map((v,j)=>
        <td key={j} className={"px-2 py-1 text-center "+(j===2?"border-l border-ozzy-green ":"")+(j>=2?"text-ozzy-green":"")}>{v}</td>)}</tr>)}</tbody>
    </table>
  </div>;
}
export function MatrixInput({matrix,label,edit}:{matrix:Grid;label:string;edit:(m:Grid)=>void}){
  return <div className="grid grid-cols-2 gap-2">{matrix.map((r,i)=>r.map((v,j)=>
    <input key={2*i+j} className={inputStyle} aria-label={label+" row "+(i+1)+" column "+(j+1)}
      maxLength={64} value={v} onChange={e=>edit(matrix.map((row,k)=>i===k?row.map((s,h)=>h===j?e.target.value:s):row))}/>))}</div>;
}

export function InverseStudio({a,x}:{a:Grid;x:string[]}){
  const info=analyzeMap(a);
  const [history,setHistory]=useState(()=>[inverseStart(a)]);
  const [guess,setGuess]=useState<Grid>([["",""],["",""]]);
  const [message,setMessage]=useState("");
  const [solved,setSolved]=useState(false);
  const [answer,setAnswer]=useState(["",""]);
  const [reveal,setReveal]=useState(false);
  const [error,setError]=useState("");
  const rows=history[history.length-1];
  const step=suggestInverse(rows);
  const y=imageOf(a,x);
  const inv=info.inverse;
  const [axis,setAxis]=useState(1);
  const delta=axis===1?["0","1/1000000"]:["1/1000000","0"];
  if(!inv){
    const other=shifted(x,info.kernel);
    return <section className="ozzy-panel rounded-2xl p-5 space-y-4">
      <h2 className="text-xl font-semibold">Can you find a collision?</h2>
      <p>det(A) = 0 · Rank {info.rank}. {info.rank?"All outputs lie on a single line.":"Every input maps to the origin."} A single inverse would need to recover two different inputs from the same output.</p>
      <p>Find another input z ≠ {tuple(x)} with Az = Ax = {tuple(y)}.</p>
      <div className="flex flex-wrap items-center gap-2">
        {answer.map((s,i)=><label key={i} className="w-28">z{i+1}<input value={s} maxLength={64} className={inputStyle}
          onChange={e=>{setAnswer(answer.map((v,j)=>i===j?e.target.value:v));setMessage("")}}/></label>)}
        <button className={action} onClick={()=>{
          try{
            const z=answer.map(canonical);
            const result=imageOf(a,z);
            setMessage(tuple(z)===tuple(x)?"That is the original input. Try adding a nonzero vector from the kernel.":
              tuple(result)===tuple(y)?"Correct. Your two distinct inputs have identical images. Their difference maps to zero.":
              "Your input maps to "+tuple(result)+". Keep both output coordinates equal to "+tuple(y)+".");
          }catch(e){setMessage((e as Error).message)}
        }}>Check collision</button>
      </div>
      <p role="status" className="text-ozzy-cyan">{message}</p>
      <details><summary className="cursor-pointer text-ozzy-green">Show a witness</summary>
        <p>Take d = {tuple(info.kernel)}. Since Ad = (0, 0), A(x + d) = Ax. For example, A{tuple(other)} = {tuple(imageOf(a,other))}.</p>
      </details>
    </section>;
  }
  const verify=solved||!step.move;
  return <div className="grid gap-4 lg:grid-cols-2">
    <section className="ozzy-panel rounded-2xl p-5 space-y-4">
      <h2 className="text-xl font-semibold">Build [I | A⁻¹]</h2>
      <p>Start with [A | I]. Apply each operation to both halves. Once the left side is I, the right side contains the operations that undo A.</p>
      <MatrixReadout label={"Step "+(history.length-1)} matrix={rows}/>
      {step.move?<><p>{step.why}</p><p className="text-ozzy-cyan font-mono">{describeMove(step.move)}</p></>:
        <p className="text-ozzy-green">The left side is the identity. Read A⁻¹ in green.</p>}
      <div className="flex flex-wrap gap-2">
        {step.move && <button className={action} onClick={()=>{
          try{setHistory([...history,inverseStep(rows,step.move!)]);setError("")}
          catch(e){setError((e as Error).message)}
        }}>Apply next operation</button>}
        <button disabled={history.length===1} className={action+" disabled:opacity-40"} onClick={()=>{setHistory(history.slice(0,-1));setError("")}}>Undo</button>
        <button className={action} onClick={()=>{setHistory([inverseStart(a)]);setError("")}}>Restart reduction</button>
      </div>
      {error && <p role="alert">{error}</p>}
      <p className="text-sm text-ozzy-dim">det(A) = {info.determinant} · κ∞(A) ≈ {Number(info.condition.toPrecision(5))}</p>
      <p className="text-sm">{info.condition>10000?"The inverse exists, but small relative changes in the output can cause much larger relative changes in the recovered input.":"The condition number measures worst-case relative sensitivity. A small determinant alone does not establish poor conditioning."} Here κ∞ = ‖A‖∞ ‖A⁻¹‖∞, using the largest absolute row sum.</p>
    </section>
    <section className="ozzy-panel rounded-2xl p-5 space-y-4">
      <h2 className="text-xl font-semibold">Test your inverse C</h2>
      <p>Can you make both AC and CA equal the identity? Enter exact fractions if needed.</p>
      <MatrixInput label="C" matrix={guess} edit={v=>{setGuess(v);setMessage("");setSolved(false)}}/>
      <button className={action} onClick={()=>{
        try{const result=checkInverse(a,guess);setSolved(result.ok);setMessage(result.text)}
        catch(e){setMessage((e as Error).message)}
      }}>Check inverse</button>
      <p className="text-ozzy-cyan" role="status">{message}</p>
      <button className="text-ozzy-green underline" aria-expanded={verify||reveal} hidden={verify} onClick={()=>setReveal(!reveal)}>{reveal?"Hide":"Show"} verification</button>
      {(verify||reveal) && <div className="space-y-3">
        <p>For A with rows (a, b) and (c, d), swap a and d, negate b and c, then divide every entry by ad − bc. The products below verify this formula for your matrix.</p>
        <MatrixReadout label="A⁻¹" matrix={inv}/>
        <div className="flex flex-wrap gap-4"><MatrixReadout label="AA⁻¹" matrix={multiply(a,inv)}/><MatrixReadout label="A⁻¹A" matrix={multiply(inv,a)}/></div>
        <p>Forward · A{tuple(x)} = {tuple(y)}</p>
        <p>Recovered · A⁻¹{tuple(y)} = {tuple(imageOf(inv,y))}</p>
        <details>
          <summary className="cursor-pointer text-ozzy-green">Perturb the output</summary>
          <p>Try Nearly parallel. Add one millionth to one coordinate of Ax. How much will the recovered input change?</p>
          <div className="my-2 flex gap-2">{[0,1].map(i=><button key={i} className={action} aria-pressed={i===axis} onClick={()=>setAxis(i)}>Change y{i+1}</button>)}</div>
          <p>New input estimate · A⁻¹{tuple(shifted(y,delta))} = {tuple(imageOf(inv,shifted(y,delta)))}</p>
          <p>Change in input · A⁻¹Δy = {tuple(imageOf(inv,delta))}</p>
        </details>
      </div>}
    </section>
  </div>;
}
