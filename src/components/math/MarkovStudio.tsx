"use client";

import {useMemo,useState} from "react";
import {chain,distribution,evolution,flow,horizon,models,transition,type Model} from "@/lib/markov";
import type {Grid} from "@/lib/linear";
import {numeric} from "@/lib/transformations";
import {Activities,Table,TryNumber,action,field,panel,primary,tuple} from "@/components/math/WorkshopTools";

function Diagram({model}:{model:Model}){
  const {fail,repair}=model;
  return <svg className="mx-auto max-w-[460px] w-full" viewBox="0 0 360 174" role="img"
    aria-label={"Online to offline "+fail*10+" percent, offline to online "+repair*10+" percent. Stay online "+(100-fail*10)+" percent, stay offline "+(100-repair*10)+" percent."}>
    <g fill="none" strokeWidth="2.5">
      <path stroke="#22d3ee" d="M 98 69 Q 180 15 262 69" opacity={fail?1:0.3}/>
      <path stroke="#feb66b" d="M 262 105 Q 180 159 98 105" opacity={repair?1:0.3}/>
      <path stroke="#22d3ee" d="M 33 68 C -2 6 108 6 75 61" opacity={fail===10?0.3:1}/>
      <path stroke="#feb66b" d="M 327 107 C 362 169 252 169 285 114" opacity={repair===10?0.3:1}/>
    </g>
    <path d="M 263 70 l -14 -1 l 6 -10 Z M 75 62 l -1 -14 l 11 6 Z" fill="#22d3ee"/>
    <path d="M 97 104 l 14 1 l -6 10 Z M 285 113 l 1 14 l -11 -6 Z" fill="#feb66b"/>
    <rect x="9" y="65" width="88" height="45" rx="21" stroke="#22d3ee" fill="#08212e"/>
    <rect x="263" y="65" width="88" height="45" rx="21" stroke="#feb66b" fill="#2c190d"/>
    <g fill="white" textAnchor="middle" fontSize="15" fontWeight="600">
      <text x="53" y="93">Online</text><text x="307" y="93">Offline</text>
      <text x="180" y="30" fill="#22d3ee">Fail {fail*10}%</text>
      <text x="180" y="156" fill="#feb66b">Repair {repair*10}%</text>
      <text x="54" y="18">{100-fail*10}%</text>
      <text x="306" y="168">{100-repair*10}%</text>
    </g>
  </svg>;
}

function History({states,step}:{states:Grid;step:number}){
  const history=states.slice(0,step+1);
  const x=(k:number)=>40+19*k;
  const y=(s:string)=>Number((146-130*numeric(s)).toFixed(4));
  return <figure className="space-y-2 rounded-xl bg-black/60 p-3">
    <figcaption className="font-medium">Probability by time step</figcaption>
    <svg viewBox="0 0 360 174" className="w-full" role="img" aria-label={"Probability history through step "+step+". Exact values are in the table below."}>
      {[0,50,100].map(p=><g key={p}>
        <text x="34" y={150-1.3*p} textAnchor="end" fill="#adbed9" fontSize="12">{p}%</text>
        <line x1={40} x2={344} y1={146-1.3*p} y2={146-1.3*p} stroke="#405469"/>
      </g>)}
      {[0,4,8,12,16].map(k=><text key={k} x={x(k)} y={166} textAnchor="middle" fill="#adbed9" fontSize="13">{k}</text>)}
      {["#22d3ee","#feb66b"].map((c,j)=><g key={c}>
        <polyline points={history.map((s,k)=>x(k)+","+y(s[j])).join(" ")}
          fill="none" stroke={c} strokeWidth="2.4" strokeDasharray={j?"5 4":undefined}/>
        {history.map((s,k)=>j?<rect key={k} x={x(k)-3} y={y(s[j])-3} width="6" height="6" fill={c}/>:
          <circle key={k} cx={x(k)} cy={y(s[j])} r="4" fill={c}/>)}
      </g>)}
    </svg>
    <div className="flex flex-wrap gap-4 text-sm"><span className="text-ozzy-cyan">● Online · solid</span><span className="text-[#feb66b]">■ Offline · dashed</span></div>
    <details>
      <summary className="cursor-pointer text-ozzy-cyan">Exact probability table</summary>
      <table className="mt-2 w-full table-fixed text-sm">
        <thead><tr><th className="w-12">Step</th><th>Online</th><th>Offline</th></tr></thead>
        <tbody>{history.map(([u,v],i)=><tr key={i} className="border-t border-white/20 text-center">
          <th scope="row">{i}</th><td className="p-1">{u}</td><td className="p-1">{v}</td>
        </tr>)}</tbody>
      </table>
    </details>
  </figure>;
}

function Simulator(){
  const [model,set]=useState(models.Service);
  const [k,go]=useState(0);
  const {a,b,t,initial,states,stationary,factor,behavior}=useMemo(()=>chain(model),[model]);
  const change=(next:Model)=>{set(next);go(0)};
  const current=states[k];
  const next=flow(t,current);
  const inputs:[keyof Model,string][]=[["fail","Failure from online"],["repair","Repair from offline"],["online","Initially online"]];
  return <section className={panel}>
    <h2 className="text-2xl font-semibold">Will the service be online?</h2>
    <p>Each hour, a working service can fail and an offline service can recover. Assume that only its current state affects the next transition and that the hourly rates stay fixed.</p>
    <div className="flex flex-wrap gap-2">{Object.entries(models).map(([label,m])=>
      <button className={action} key={label} onClick={()=>change(m)}>{label}</button>)}</div>
    <div className="grid gap-5 lg:grid-cols-2 items-center">
      <div className="rounded-xl bg-[#040c14] p-3 space-y-3">
        <Diagram model={model}/>
        <div className="flex flex-wrap justify-center items-center gap-5">
          <Table a={t} name="T"/><span className="font-mono">p₀ = {tuple(initial)}ᵀ</span>
        </div>
        <p className="text-sm text-ozzy-dim">Online comes first. Read down each column from a current state to its possible next states. Each loop means staying put.</p>
      </div>
      <div className="space-y-4">
        {inputs.map(([key,label])=><label className="block" key={key}>
          <span className="flex justify-between gap-2">{label}<span className="font-mono text-ozzy-cyan">{model[key]*10}%</span></span>
          <input className="ozzy-slider" type="range" aria-label={label} aria-valuetext={model[key]*10+" percent"} min="0" max="10"
            value={model[key]} onChange={e=>change({...model,[key]:Number(e.target.value)})}/>
        </label>)}
        <p className="text-ozzy-dim text-sm">Changing a probability restarts the clock. The complementary entries adjust automatically.</p>
      </div>
    </div>
    <div className="grid gap-5 lg:grid-cols-2 items-start border-t border-white/15 pt-5">
      <div className="space-y-4">
        <div role="status">
          <p className="text-ozzy-green text-lg font-semibold">Step {k} · total probability 1</p>
          <p>Online = {current[0]} &nbsp; Offline = {current[1]}</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button className={action} disabled={!k} onClick={()=>go(0)}>Restart</button>
          <button className={action} disabled={!k} onClick={()=>go(k-1)}>Previous</button>
          <button className={primary} disabled={k===horizon} onClick={()=>go(k+1)}>Next hour</button>
          <button className={action} onClick={()=>go(horizon)}>Run {horizon} hours</button>
        </div>
        {k<horizon?<TryNumber key={[a,b,initial[0],k].join(",")} prompt={"Predict the online probability at step "+(k+1)+" as a number from 0 to 1."}
          answer={next[0].value} hint="Add the probability of staying online to the probability of recovering. Weight each by the chance of starting in its source state."
          reason={t[0][0]+" × "+current[0]+" + "+b+" × "+current[1]+" = "+next[0].terms.join(" + ")+". The remaining "+next[1].value+" is offline."}/>:
          <p>Compare the last two rows in the exact table. Two points that look equal on the graph may still differ.</p>}
        {k<horizon && <details><summary className="cursor-pointer text-ozzy-cyan">Trace the two incoming flows</summary>
          <div className="mt-2 space-y-2">
            {next.map((row,i)=><p key={i}>{i?"Offline":"Online"} at step {k+1} = {t[i][0]} × {current[0]} + {t[i][1]} × {current[1]} = {row.value}</p>)}
            <p>Each source column sums to one, so the two incoming totals add to the original total of one.</p>
          </div>
        </details>}
      </div>
      <History states={states} step={k}/>
    </div>
    <div className="space-y-3 border-t border-white/15 pt-4">
      <h3 className="font-semibold text-xl">Stationarity and convergence</h3>
      <p>A stationary distribution π satisfies Tπ = π. If p is the probability of being online, equilibrium balances failures and repairs.</p>
      <p className="font-mono text-ozzy-cyan">({a})p = ({b})(1 − p)</p>
      <p>{stationary?"The unique stationary distribution is π = "+tuple(stationary)+"ᵀ.":"The balance equation reduces to 0 = 0."} {behavior}</p>
      <details><summary className="cursor-pointer text-ozzy-green">Why does the starting distribution matter?</summary>
        <p className="mt-2">Write a for failure and b for repair. One step sends p to b + (1 − a − b)p. For a + b &gt; 0, solving for a fixed point gives p* = b / (a + b). Subtract p* from both sides to see that each step multiplies the deviation by 1 − a − b = {factor}.</p>
        <p className="mt-2">An absolute factor below 1 forces convergence. A factor of −1 flips the deviation forever unless it starts at zero. Try Alternating with 100% initially online and then with 50%.</p>
      </details>
    </div>
  </section>;
}

const checks:Record<string,Grid>={
  "Valid":[["4/5","3/5"],["1/5","2/5"]],
  "Transposed":[["4/5","1/5"],["3/5","2/5"]],
  "Negative":[["-1/4","0"],["5/4","1"]],
  "Missing mass":[["1/2","1/3"],["1/4","2/3"]]
};
function Validation(){
  const [raw,set]=useState(checks.Transposed);
  const [message,report]=useState("");
  function change(m:Grid){set(m);report("")}
  function check(){
    try{
      const t=transition(raw);
      const [start,after]=evolution(t,["1","0"],1);
      report("Valid. Both columns are probability distributions. Starting from "+tuple(start)+"ᵀ gives "+tuple(after)+"ᵀ, exactly the first column.");
    }catch(e){
      const rows=raw.every(row=>{try{distribution(row,2);return true}catch{return false}});
      report((e as Error).message+(rows?" These rows are valid distributions. Transpose the matrix to use column vectors here.":" Check each source separately. Every outgoing probability must be nonnegative and the column total must be 1."));
    }
  }
  return <section className={panel}>
    <h2 className="text-2xl font-semibold">Audit a transition matrix</h2>
    <p>Each column describes a source state. Edit any entry and decide whether both columns describe valid distributions. Use exact fractions for recurring decimals.</p>
    <div className="flex gap-2 flex-wrap">{Object.entries(checks).map(([name,m])=>
      <button className={action} key={name} onClick={()=>change(m)}>{name}</button>)}</div>
    <form className="space-y-4" onSubmit={e=>{e.preventDefault();check()}}>
      <div className="max-w-md grid gap-2 grid-cols-2">
        {raw.map((_,j)=><div key={j} className="text-ozzy-cyan">{j?"From offline":"From online"}</div>)}
        {raw.map((r,i)=>r.map((s,j)=><label className="block text-sm" key={i+"-"+j}>
          {i?"To offline":"To online"}
          <input aria-label={"From "+(j?"offline":"online")+" to "+(i?"offline":"online")} className={field+" block w-full mt-1"}
            maxLength={12} value={s} onChange={e=>change(raw.map((row,h)=>row.map((v,l)=>h===i&&j===l?e.target.value:v)))}/>
        </label>))}
      </div>
      <button className={primary}>Check matrix</button>
      <p role="status">{message}</p>
    </form>
    <p>Some texts use row distributions and multiply on the right. Transpose both the matrix and the distribution when switching conventions.</p>
  </section>;
}

function Cycle(){
  const t=[["0","0","1"],["1","0","0"],["0","1","0"]];
  const [uniform,set]=useState(false);
  const [k,go]=useState(0);
  const states=evolution(t,uniform?["1/3","1/3","1/3"]:["1","0","0"],6);
  return <section className={panel}>
    <h2 className="text-2xl font-semibold">Challenge · three servers in rotation</h2>
    <p>A request moves from A to B, B to C and C back to A. Each column has exactly one destination. This transition matrix is also a permutation matrix.</p>
    <div className="flex flex-wrap gap-6 items-center">
      <Table name="T" a={t}/>
      <label className="flex items-center gap-3"><input className="w-5 h-5" type="checkbox" checked={uniform} onChange={e=>{set(e.target.checked);go(0)}}/>Start uniformly instead of at A</label>
    </div>
    <div className="grid gap-2 grid-cols-3">{states[k].map((v,i)=>
      <div className="bg-black/60 p-3 rounded-xl text-center" key={i}>
        <p className="font-mono">{"ABC"[i]} · {v}</p>
        <div className="mt-3 rounded-lg h-3 bg-white/10"><div className="h-3 rounded-lg bg-ozzy-cyan" style={{width:(100*numeric(v)).toFixed(4)+"%"}}/></div>
      </div>)}</div>
    <p role="status">Step {k} · p = {tuple(states[k])}ᵀ</p>
    <div className="flex gap-2">
      <button className={action} onClick={()=>go(0)}>Restart</button>
      <button className={primary} disabled={k===6} onClick={()=>go(k+1)}>Advance one step</button>
    </div>
    {k<6 && <TryNumber key={String(uniform)+k} prompt="What is the next probability at C?" answer={states[k+1][2]}
      hint="Read row C. Which server sends requests to C?" reason={"Only B feeds C. Its current probability is "+states[k][1]+"."}/>}
    <details><summary className="text-ozzy-green cursor-pointer">Does a unique stationary distribution guarantee convergence?</summary>
      <p className="mt-3">No. The equation Tp = p forces all three entries equal, so the only stationary distribution is uniform. Starting at A instead repeats every three steps since T³ = I. The distribution cycles forever.</p>
    </details>
  </section>;
}

export function MarkovStudio(){
  return <Activities items={[
    {name:"Service simulator",body:<Simulator/>},
    {name:"Check a matrix",body:<Validation/>},
    {name:"Three-state challenge",body:<Cycle/>}
  ]}/>;
}
