"use client";

import {useState} from "react";
import {action,panel,Table,tuple} from "@/components/math/WorkshopTools";
import {directions,experiment,planeLimit} from "@/lib/fundamental";
import type {Pair} from "@/lib/linear";

const show=(v:Pair)=>tuple(v.map(String));
const xy=([x,y]:Pair)=>({x:25*x,y:-25*y});
const ticks=Array.from({length:2*planeLimit+1},(_,i)=>i-planeLimit);
const edge=25*planeLimit+20;
const cyan="#4de5ff",violet="#d4aaff",amber="#ffb969";

function Plane({direction,foot,end,output}:{direction:Pair;foot:Pair;end:Pair;output:boolean}){
  const {x,y}=xy(direction);
  const p=xy(foot),q=xy(end);
  const first=output?"Col(A)":"Row(A)",second=output?"N(Aᵀ)":"N(A)";
  const from=output?"Ax":"sv",to=output?"b":"x";
  const label=first+" along "+show(direction)+", "+second+" perpendicular. "+from+" = "+show(foot)+", "+to+" = "+show(end);
  return <figure className="space-y-2 min-w-0">
    <h3 className="font-semibold">{output?"Output plane":"Input plane"}</h3>
    <svg viewBox={[-edge,-edge,2*edge,2*edge].join(" ")} role="img" aria-label={label}
      className="w-full max-w-[350px] mx-auto rounded-xl border border-white/15 bg-[#040c14]">
      {ticks.map(i=><g key={i} stroke={i?"#1c3544":"#768899"}>
        <line x1={25*i} y1={-edge} x2={25*i} y2={edge}/>
        <line y1={25*i} x1={-edge} y2={25*i} x2={edge}/>
      </g>)}
      <line x1={-7*x} y1={-7*y} x2={7*x} y2={7*y} stroke={cyan} strokeWidth="2"/>
      <line x1={-7*y} y1={7*x} x2={7*y} y2={-7*x} stroke={violet} strokeWidth="2" strokeDasharray="6 4"/>
      <g textAnchor="middle" stroke="#040c14" strokeWidth="3" paintOrder="stroke" fill="#cbd5e1" fontSize="11">
        {ticks.filter(i=>i!==0&&i%2===0).map(i=><g key={i}><text x={25*i} y="13">{i}</text><text x="-11" y={-25*i+4}>{i}</text></g>)}
      </g>
      <line x2={p.x} y2={p.y} stroke={cyan} strokeWidth="4"/>
      <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={violet} strokeWidth="4" strokeDasharray="5 3"/>
      <circle cx={p.x} cy={p.y} r="8" stroke={cyan} strokeWidth="2" fill="#040c14"/>
      <path transform={"translate("+q.x+" "+q.y+")"} d="M0 -6 L6 0 L0 6 L-6 0 Z" stroke="black" fill={amber}/>
    </svg>
    <figcaption className="text-sm space-y-1">
      <p><span className="text-ozzy-cyan">━ {first}</span> · <span className="text-[#d4aaff]">┄ {second}</span></p>
      <p className="flex flex-wrap gap-x-4 font-mono"><span className="text-ozzy-cyan">○ {from} = {show(foot)}</span>
        <span className="text-[#ffb969]">◆ {to} = {show(end)}</span></p>
    </figcaption>
  </figure>;
}

export function OutputExperiment(){
  const [input,pickInput]=useState(0),[output,pickOutput]=useState(2);
  const [s,setS]=useState(1),[t,setT]=useState(1),[h,setH]=useState(0);
  const v=directions[input],u=directions[output];
  const {a,z,w,visible,x,b,obstruction,output:ax}=experiment(v,u,s,t,h);
  const sliders=[["Row component s",s,setS],["Null component t",t,setT],["Target offset h",h,setH]] as const;
  return <section className={panel}>
    <h2 className="text-2xl font-semibold">Which inputs give the same output?</h2>
    <p>Predict what will happen to Ax when you move only t. Then move h to push the target b away from the line of reachable outputs.</p>
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="space-y-3">
        <Table name="A" a={a}/>
        <div className="flex flex-wrap gap-2">
          <button className={action} onClick={()=>pickInput((input+1)%4)}>Turn row line</button>
          <button className={action} onClick={()=>pickOutput((output+1)%4)}>Turn column line</button>
        </div>
        <p className="font-mono text-sm">x = s{show(v)} + t{show(z)}</p>
        <p className="font-mono text-sm">b = Ax + h{show(w)}</p>
        {sliders.map(([label,value,set])=><label key={label} className="block text-sm">{label} = {value}
          <input type="range" className="ozzy-slider block w-full" aria-label={label} min={-2} max={2} value={value} onChange={e=>set(Number(e.target.value))}/>
        </label>)}
      </div>
      <Plane direction={v} foot={visible} end={x} output={false}/>
      <Plane direction={u} foot={ax} end={b} output/>
    </div>
    <div role="status" className="space-y-2 rounded-xl bg-black/50 p-4">
      <p>A sends {show(x)} to {show(ax)}. Since A{show(z)} = (0, 0), changing t leaves the output fixed.</p>
      <p className={obstruction?"text-[#ffcf88]":"text-ozzy-green"}>{obstruction?
        "Unreachable. The left null vector w = "+show(w)+" gives wᵀb = "+obstruction+". Yet wᵀA is zero, so no input can reach b.":
        "Reachable. All solutions have the form "+show(visible)+" + t"+show(z)+" for real t. The slider samples five of them."}</p>
    </div>
    <details><summary className="text-ozzy-cyan cursor-pointer">Why do the two lines in each plane meet at right angles?</summary>
      <p className="mt-2">Here A = uvᵀ with u = {show(u)} and v = {show(v)}. Thus Ax = u(vᵀx). Only the component along v contributes, and every output lies along u. The dashed lines are perpendicular to v and u respectively. Each contains exactly the vectors whose dot product with that direction is zero.</p>
    </details>
  </section>;
}
