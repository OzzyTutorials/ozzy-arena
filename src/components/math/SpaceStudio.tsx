"use client";

import {useState} from "react";
import type {Pair} from "@/lib/linear";
import {combine,contains,evaluateTrial,example,families,familyKeys,grade,inFamily,inputLabels,
  matrix,moveLine,polynomial,puzzle,puzzleCount,sets,shapeKeys,type Family,type Shape,type Trial} from "@/lib/spaces";
import {argumentsForSpaces} from "@/lib/spaceProofs";
import {Activities,action,field,panel,primary,Table,tuple} from "@/components/math/WorkshopTools";
import {ClosurePlot} from "@/components/math/ClosurePlot";
import {det} from "@/lib/determinants";

const pair=(p:Pair)=>"("+p.join(", ")+")";
const subtitle="font-semibold text-xl";
function Verdict({yes,proof}:{yes:boolean;proof:string}){
  const [guess,choose]=useState<boolean|null>(null);
  return <div className="border-t border-white/15 pt-4 space-y-3">
    <h3 className={subtitle}>Is the entire set a subspace?</h3>
    <div className="flex gap-2 flex-wrap">{[true,false].map(answer=>
      <button key={String(answer)} className={action} aria-pressed={guess===answer} onClick={()=>choose(answer)}>{answer?"Yes":"No"}</button>)}</div>
    <div role="status">{guess!==null && <p><strong className={guess===yes?"text-ozzy-green":"text-[#ffcf88]"}>
      {guess===yes?"Correct. ":yes?"It is a subspace. ":"It fails the subspace test. "}</strong>{proof}</p>}</div>
  </div>;
}

const start:Trial={op:"add",u:[1,0],v:[2,0],k:-1};
function Closure(){
  const [shape,choose]=useState<Shape>("axes");
  const [shift,offset]=useState(0);
  const [trial,set]=useState(start);
  const [prediction,predict]=useState<string|null>(null);
  const {op,u,v,k}=trial;
  const info=example(shape,shift);
  const {out,result,reason,inside}=evaluateTrial(shape,shift,trial);
  const edit=(patch:Partial<Trial>)=>{set({...trial,...patch});predict(null)};
  function update(name:"u"|"v",p:Pair){edit({[name]:p})}
  function load(id:Shape){
    choose(id);offset(0);predict(null);
    set(id==="axes"?start:sets[id].sample);
  }
  const operation=op==="zero"?"0":op==="add"?"u + v":k+"u";
  const names:("u"|"v")[]=op==="zero"?[]:op==="add"?["u","v"]:["u"];
  const labels={passes:"This test passes",counterexample:"Counterexample",invalid:"Invalid input"};
  return <section className={panel}>
    <h2 className="text-2xl font-semibold">Can you break closure?</h2>
    <p>The blue set is W in the real plane. Try moving v to the other axis in the opening example. A valid counterexample starts with members of W and produces a result outside W.</p>
    <div className="flex flex-wrap gap-2">{shapeKeys.map(id=>
      <button key={id} aria-pressed={id===shape} className={action} onClick={()=>load(id)}>{sets[id].label}</button>)}</div>
    <div className="grid gap-5 lg:grid-cols-2 items-center">
      <figure className="space-y-3">
        <figcaption className="text-center font-mono text-lg text-[#8bc7ff]">W · {info.rule}</figcaption>
        <ClosurePlot shape={shape} shift={shift} trial={trial} out={out} update={update}
          description={info.rule+". "+names.map(n=>n+" = "+pair(trial[n])+". ").join("")+operation+" = "+pair(out)+"."}/>
        <div className="flex flex-wrap justify-center gap-4 text-sm">
          {op!=="zero"&&<span className="text-[#59f1be]">● u · solid</span>}
          {op==="add"&&<span className="text-[#ffbc68]">■ v · dashed</span>}
          <span className="text-[#ff8eb3]">◇ {operation} = {pair(out)}</span>
        </div>
      </figure>
      <div className="space-y-4">
        {shape==="line"&&<label className="block text-ozzy-cyan">Line offset = {shift}
          <input className="ozzy-slider" aria-label="Line offset" type="range" min="-2" max="2" value={shift}
            onChange={e=>{const c=Number(e.target.value);offset(c);edit(moveLine(trial,c))}}/>
          <span className="text-sm text-ozzy-dim">The inputs follow the line and stay within the slider range.</span>
        </label>}
        <div className="flex flex-wrap gap-2">{(["zero","add","scale"] as const).map((mode,i)=>
          <button className={action} key={mode} aria-pressed={mode===op} onClick={()=>edit({op:mode})}>
            {["Check zero","Add vectors","Scale u"][i]}
          </button>)}</div>
        {op==="zero"?<p>Does the diamond at the origin belong to W? A single missing zero rules out a subspace.</p>:
          <p className="text-sm text-ozzy-dim">Drag a tip or use the sliders. Inputs move by halves. If tips coincide, adjust either vector with its sliders.</p>}
        {names.map(n=><fieldset key={n}>
          <legend className={n==="u"?"text-[#59f1be]":"text-[#ffbc68]"}>{n} = {pair(trial[n])} · {contains(shape,shift,trial[n])?"in W":"outside W"}</legend>
          <div className="grid grid-cols-2 gap-4">{trial[n].map((value,i)=>
            <label key={i} className="flex gap-2 items-center text-sm">{"xy"[i]}
              <input type="range" className={"ozzy-slider min-w-0 "+(n==="u"?"ozzy-slider-green":"")}
                min="-2" max="2" step="0.5" aria-label={n+" coordinate "+"xy"[i]} value={value}
                onChange={e=>update(n,i?[trial[n][0],Number(e.target.value)]:[Number(e.target.value),trial[n][1]])}/>
            </label>)}</div>
        </fieldset>)}
        {op==="scale" && <label className="block">Real scalar k = {k}
          <input className="ozzy-slider" aria-label="Scalar k" type="range" min="-2" max="2" step="0.5" value={k}
            onChange={e=>edit({k:Number(e.target.value)})}/>
        </label>}
        <div className="space-y-3 rounded-xl bg-black/60 p-4">
          <h3 className="font-semibold">What does this trial show?</h3>
          <div className="flex gap-2 flex-wrap">
            {(["passes","counterexample","invalid"] as const).map(id=>
              (op!=="zero"||id!=="invalid")&&<button className={action} key={id} aria-pressed={prediction===id}
                onClick={()=>predict(id)}>{labels[id]}</button>)}
          </div>
          <div role="status">{prediction && <p>
            <strong className={prediction===result?"text-ozzy-green":"text-[#ffcf88]"}>{prediction===result?"Correct. ":labels[result]+". "}</strong>
            {result!=="invalid"&&operation+" = "+pair(out)+(inside?" belongs to W. ":" lies outside W. ")}{reason}
          </p>}</div>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <button className={action} onClick={()=>edit(info.sample)}>Load a worked trial</button>
          <details key={shape+shift}><summary className="cursor-pointer text-ozzy-cyan">Hint</summary><p>{info.hint}</p></details>
        </div>
      </div>
    </div>
    <Verdict key={shape+shift} yes={info.subspace} proof={info.proof}/>
  </section>;
}

function Beyond(){
  const [id,choose]=useState<Family>("root");
  const [a,first]=useState("1"),[b,second]=useState("1");
  const f=families[id];
  const out=combine(f.u,f.v,a,b);
  const poly=f.u.length===3;
  const inside=inFamily(id,out);
  const diagnostic={
    root:"Evaluate at t = 1 by summing the coefficients. The result is zero.",
    degree:"The coefficient of t² is "+out[2]+". It must be nonzero for degree exactly two.",
    symmetric:"Compare the two off-diagonal entries, "+out[1]+" and "+out[2]+". They match.",
    trace:"The diagonal sum is ("+out[0]+") + ("+out[3]+") = 0.",
    singular:poly?"":"The determinant of the result is "+det(matrix(out))+". A singular matrix must have determinant zero."
  }[id];
  return <section className={panel}>
    <h2 className="text-2xl font-semibold">Polynomials and matrices are vectors too</h2>
    <p>Vector addition and scalar multiplication work coefficient by coefficient or entry by entry. Choose a condition and combine two members satisfying it.</p>
    <div className="flex flex-wrap gap-2">{familyKeys.map(key=><button key={key} className={action} aria-pressed={id===key}
      onClick={()=>{choose(key);first("1");second("1")}}>{families[key].name}</button>)}</div>
    <p>{poly?"Ambient space P₂ consists of polynomials of degree at most two, including the zero polynomial.":"Ambient space M₂×₂(ℝ) contains all real 2 × 2 matrices."}</p>
    <p className="text-lg font-semibold text-ozzy-cyan">Condition · {f.rule}</p>
    <div className="flex flex-wrap gap-6 rounded-xl bg-black/60 p-4 items-center">
      {[f.u,f.v,out].map((v,i)=>{
        const label=["U","V","αU + βV"][i];
        return poly?<span className="font-mono" key={label}>{label} = {polynomial(v)}</span>:<Table name={label} key={label} a={matrix(v)}/>;
      })}
    </div>
    <div className="flex gap-5 flex-wrap">
      {[a,b].map((value,i)=><label key={i}>{i?"β":"α"} <select className={field} value={value} onChange={e=>(i?second:first)(e.target.value)}>
        {["-2","-1","-1/2","0","1/2","1","2"].map(s=><option key={s}>{s}</option>)}
      </select></label>)}
      <button className={action} onClick={()=>{first("0");second("0")}}>Test the zero vector</button>
    </div>
    <div role="status" className="space-y-2">
      <p>{diagnostic}</p>
      <p className={inside?"text-ozzy-green":"text-[#ffcf88]"}>{inside?"This combination stays in the set. Can you justify it for arbitrary members and coefficients?":"The combination leaves the set. These two members and scalars disprove closure under linear combinations."}</p>
    </div>
    <Verdict key={id} yes={f.subspace} proof={f.proof}/>
    <details><summary className="cursor-pointer text-ozzy-cyan">What about functions and signals?</summary>
      <p className="mt-3">Real-valued functions on ℝ form a vector space under pointwise operations. The zero vector is the function that is zero at every input. Even functions form a subspace because αf(−t) + βg(−t) = αf(t) + βg(t) for all t when f and g are even. Signals constrained to have value 1 at t = 0 exclude the zero signal.</p>
    </details>
  </section>;
}

function Proof({index}:{index:number}){
  const {claim,steps,conclusion}=argumentsForSpaces[index];
  const [step,go]=useState(0);
  const [selected,pick]=useState<number|null>(null);
  const current=steps[step];
  return <div className="space-y-4">
    <p className="border-l-2 border-ozzy-cyan pl-4 font-medium text-lg">{claim}</p>
    {step>0 && <ol className="list-decimal space-y-2 pl-5 text-ozzy-dim">
      {steps.slice(0,step).map(s=><li key={s.question}>{s.choices[s.correct][1]}</li>)}
    </ol>}
    {current?<div className="space-y-3" key={step}>
      <p className="text-ozzy-green text-sm">Step {step+1} of {steps.length}</p>
      <h3 className={subtitle}>{current.question}</h3>
      {current.choices.map(([text],i)=><button className={action+" block w-full text-left"} key={i}
        aria-pressed={selected===i} onClick={()=>pick(i)}>{text}</button>)}
      <div role="status">{selected!==null && <p className={selected===current.correct?"text-ozzy-green":"text-[#ffcf88]"}>
        {selected===current.correct?"Correct. ":"Try again. "}{current.choices[selected][1]}</p>}</div>
      <button className={primary} disabled={selected!==current.correct} onClick={()=>{go(step+1);pick(null)}}>
        {step===steps.length-1?"Finish proof":"Next step"}
      </button>
    </div>:<div role="status" className="space-y-3">
      <h3 className="text-ozzy-green font-semibold">Proof complete</h3><p>{conclusion}</p>
      <button className={action} onClick={()=>go(0)}>Try again</button>
    </div>}
  </div>;
}
function Proofs(){
  const [id,choose]=useState(0);
  return <section className={panel}>
    <h2 className="text-2xl font-semibold">Build a proof</h2>
    <p>Choose a claim. Each step asks for the reason that moves the argument forward.</p>
    <div className="flex flex-wrap gap-2">{argumentsForSpaces.map(({name},i)=>
      <button className={action} aria-pressed={id===i} key={name} onClick={()=>choose(i)}>{name}</button>)}</div>
    <Proof key={id} index={id}/>
  </section>;
}

function Witness({index}:{index:number}){
  const labels=inputLabels[index%puzzleCount];
  const q=puzzle(index);
  const [values,edit]=useState(labels.map(()=>""));
  const [answer,report]=useState<ReturnType<typeof grade>|null>(null);
  return <form className="space-y-4" onSubmit={e=>{e.preventDefault();report(grade(index,values))}}>
    <p className="text-lg font-medium">{q.prompt}</p>
    <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
      {labels.map((label,i)=><label key={label}>{label}
        <input className={field+" mt-1 w-full block"} maxLength={16} autoComplete="off" value={values[i]}
          onChange={e=>{report(null);edit(values.map((s,j)=>i===j?e.target.value:s))}}/>
      </label>)}
    </div>
    <button className={primary}>Check counterexample</button>
    <div role="status">{answer && <p className={answer.ok?"text-ozzy-green":"text-[#ffcf88]"}>{answer.ok?"Valid counterexample. ":""}{answer.message}</p>}</div>
    <details><summary className="cursor-pointer text-ozzy-cyan">Hint</summary><p>{q.hint}</p></details>
    <details><summary className="cursor-pointer text-ozzy-cyan">One worked example</summary>
      <p>{tuple(labels)} = {tuple(q.example)}. {q.explain}</p>
    </details>
  </form>;
}
function Counterexamples(){
  const [index,go]=useState(0);
  return <section className={panel}>
    <h2 className="text-2xl font-semibold">Construct a counterexample</h2>
    <p>Give any values satisfying the challenge. Enter integers, exact decimals or fractions such as −2/3. The checker tests your inputs and the resulting vector.</p>
    <p className="text-sm font-mono text-ozzy-green">Set {Math.floor(index/puzzleCount)+1} · Challenge {index%puzzleCount+1} of {puzzleCount}</p>
    <Witness key={index} index={index}/>
    <div className="flex flex-wrap gap-2 border-t pt-4 border-white/15">
      <button disabled={!index} className={action} onClick={()=>go(index-1)}>Previous</button>
      <button className={action} onClick={()=>go(index+1)}>{index%puzzleCount===puzzleCount-1?"New set":"Next challenge"}</button>
    </div>
  </section>;
}

export function SpaceStudio(){
  return <Activities items={[
    {name:"Closure lab",body:<Closure/>},
    {name:"Beyond arrows",body:<Beyond/>},
    {name:"Proof builder",body:<Proofs/>},
    {name:"Counterexamples",body:<Counterexamples/>}
  ]}/>;
}
