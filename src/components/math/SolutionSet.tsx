import {useState} from "react";
import {checkFamily,inspect,substitute,type Grid} from "@/lib/linear";

const vector=(x:string[])=>"("+x.join(", ")+")";
const names=["No solution","One solution","Infinitely many"];
const input="min-w-0 w-full rounded-lg bg-black border border-white/25 p-2 font-mono text-center";
const btn="rounded-lg border border-white/25 px-3 py-2 text-sm hover:border-ozzy-cyan aria-pressed:text-ozzy-cyan";

export function SolutionSet({original,echelon,prediction}:{original:Grid;echelon:Grid;prediction:string}){
  const info=inspect(original);
  const n=original[0].length-1;
  const [choice,setChoice]=useState("");
  const [params,setParams]=useState(info.free.map(()=>"0"));
  const [answers,setAnswers]=useState(()=>Array.from({length:info.nullity+1},()=>Array<string>(n).fill("")));
  const [feedback,setFeedback]=useState("");
  const [reveal,setReveal]=useState(false);
  const verdict=names[info.solutionType==="0"?0:info.nullity?2:1];
  const point=info.base ? substitute(echelon,params):null;
  const reason=!info.base?"A pivot in the last column means 0 = 1 after scaling. No vector can satisfy that equation.":
    info.nullity?"Each nonpivot variable can vary freely. A zero row alone does not determine the solution count.":
    "The system is consistent and every unknown has a pivot. Back-substitution determines each value.";
  function verify(){
    try{
      const issue=checkFamily(original,answers[0],answers.slice(1));
      setFeedback(issue || (info.nullity?"Correct. Your starting point solves Ax = b and your independent directions span every solution of Ax = 0.":"Correct. Your point satisfies every original equation."));
    }catch(e){setFeedback((e as Error).message);}
  }
  return <section className="ozzy-panel rounded-2xl p-5 space-y-4">
    <h2 className="text-xl font-bold">Read the solution set</h2>
    <p>{prediction?"Your prediction was “"+prediction+"”. ":""}How many solutions do the pivots support?</p>
    <div className="flex flex-wrap gap-2">{names.map(name=><button key={name} className={btn} aria-pressed={name===choice} onClick={()=>setChoice(name)}>{name}</button>)}</div>
    {choice && <p role="status" className="text-ozzy-cyan">{choice===verdict?"Correct. ":"Reconsider the pivots. "}{reason}</p>}
    {choice===verdict && <>
      <p>Rank of A = {info.rank} · Rank of [A | b] = {info.pivotCols.length} · Nullity of A = {info.nullity}</p>
      {info.base && <>
        <p>{info.free.length?"Free variables: "+info.free.map(j=>"x"+(j+1)).join(", ")+". Give one solution p and a direction for each independent parameter.":"Solve from the bottom pivot upward. Enter your solution in variable order."}</p>
        {answers.map((row,i)=><div key={i} className="flex items-center gap-2">
          <span className="w-14 shrink-0 font-mono">{i?"d"+i:info.nullity?"p":"x"}</span>
          {row.map((a,j)=><input key={j} className={input} maxLength={96} placeholder={"x"+(j+1)}
            aria-label={(i?"Direction "+i:"Solution")+" coordinate "+(j+1)} value={a}
            onChange={e=>{setAnswers(answers.map((r,k)=>i===k?r.map((v,l)=>l===j?e.target.value:v):r));setFeedback("")}}/>)}
        </div>)}
        <button className={btn} onClick={verify}>Check my {info.nullity?"family":"solution"}</button>
        <p role="status" className="text-ozzy-green">{feedback}</p>
        <button className="text-ozzy-cyan underline" aria-expanded={reveal} onClick={()=>setReveal(!reveal)}>{reveal?"Hide":"Show"} back-substitution{info.nullity?" and explore the family":""}</button>
        {reveal && point && <div className="space-y-3">
          <p className="p-3 bg-black rounded-lg font-mono">x = {vector(info.base)}{info.directions.map((d,i)=>" + t"+(i+1)+"·"+vector(d))}</p>
          {info.free.map((j,i)=><label className="block" key={j}>x{j+1} = t{i+1} = {params[i]}
            <input type="range" className="ozzy-slider" min="-5" max="5" step="0.5" value={params[i]}
              aria-label={"Parameter "+(i+1)} onChange={e=>setParams(params.map((p,k)=>k===i?e.target.value:p))}/></label>)}
          {info.free.length>0 && <p className="text-ozzy-dim">The controls sample real parameters. Subtracting two solutions cancels b, so each direction solves Ax = 0. {info.base.every(x=>x==="0")?"This homogeneous family contains the origin.":"The particular point shifts that family away from the origin."}</p>}
          {point.steps.map(step=><p key={step} className="font-mono text-sm">{step}</p>)}
          <p role="status" className="text-ozzy-green">Current point {vector(point.point)}</p>
          {n===2 && info.nullity>0 && <FamilyPlot origin={info.base} direction={info.directions[0]} point={point.point} plane={info.nullity===2}/>}
        </div>}
      </>}
    </>}
  </section>;
}

function FamilyPlot({origin,direction,point,plane}:{origin:string[];direction:string[];point:string[];plane:boolean}){
  const numeric=(v:string[])=>v.map(s=>{const [a,b="1"]=s.split("/");return Number(a)/Number(b)});
  const [a,b]=numeric(origin),[dx,dy]=numeric(direction),[x,y]=numeric(point);
  const scale=80/Math.max(5,Math.abs(a)+5*Math.abs(dx),Math.abs(b)+5*Math.abs(dy));
  const len=500/Math.hypot(dx,dy);
  return <svg role="img" aria-label={"Point "+vector(point)+" on the solution "+(plane?"plane":"line")} viewBox="-160 -100 320 200" className="mx-auto max-w-lg w-full rounded-xl bg-black">
    {plane && <rect x="-160" y="-100" width="320" height="200" fill="#083448"/>}
    <path d="M-160 0H160M0 -100V100" stroke="#708097"/>
    {!plane && <line x1={a*scale-dx*len} x2={a*scale+dx*len} y1={-b*scale+dy*len} y2={-b*scale-dy*len} stroke="#00d9ff" strokeWidth="2"/>}
    <circle cx={a*scale} cy={-b*scale} r="7" fill="none" stroke="white"/>
    <circle cx={x*scale} cy={-y*scale} r="4" fill="#00ff88"/>
    <g fill="white" fontSize="10"><text x="145" y="-6">x₁</text><text x="5" y="-86">x₂</text></g>
  </svg>;
}
