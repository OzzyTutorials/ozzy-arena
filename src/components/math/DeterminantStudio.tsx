"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, RotateCcw } from "lucide-react";
import type { Grid } from "@/lib/linear";
import { column } from "@/lib/matrices";
import { numeric } from "@/lib/transformations";
import { cramer, det, expansion, experiment, feedback, magnitude, planeCases,
  question, ruleNames, spaceCases, swapColumns, type Rule } from "@/lib/determinants";
import { AreaPlot, VolumePlot } from "@/components/math/DeterminantPlot";

const button="rounded-lg border border-white/20 bg-black/40 px-3 py-2 text-sm hover:border-ozzy-cyan aria-pressed:border-ozzy-cyan aria-pressed:bg-ozzy-cyan/10 aria-pressed:text-ozzy-cyan min-h-11";
const primary="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-ozzy-cyan px-4 py-2 font-bold text-black hover:bg-white";
const panel="ozzy-panel rounded-2xl p-4 sm:p-6 space-y-4";
const field="rounded-lg border border-white/30 bg-black px-3 py-2 text-white min-h-11";
const hues=["text-ozzy-cyan","text-ozzy-green","text-[#ffbb62]"];
const pair=(r:string[])=>"("+r.join(", ")+")";
const signed=(s:string)=>s.startsWith("-")?"("+s+")":s;

function Matrix({a,name="A",highlight}:{a:Grid;name?:string;highlight?:(i:number,j:number)=>boolean}) {
  return <span className="inline-flex items-center gap-2 font-mono align-middle" role="img"
    aria-label={name+" with rows "+a.map(pair).join(", ")}>
    {name} =
    <span className="grid gap-1 border-x-2 border-white/70 rounded-md px-1" style={{gridTemplateColumns:"repeat("+a[0].length+", minmax(0, 1fr))"}}>
      {a.flatMap((row,i)=>row.map((s,j)=><span key={i+"-"+j}
        className={"rounded text-center min-w-7 px-1 py-0.5 "+(highlight?.(i,j)?"bg-ozzy-cyan/20 text-ozzy-cyan":"")}>{s}</span>))}
    </span>
  </span>;
}

function Presets({cases,change}:{cases:Record<string,Grid>;change:(a:Grid)=>void}) {
  return <div className="flex flex-wrap gap-2">{Object.entries(cases).map(([label,m])=>
    <button className={button} key={label} onClick={()=>change(m)}>{label}</button>)}</div>;
}

function Result({a}:{a:Grid}) {
  const d=det(a),flat=d==="0",area=a.length===2;
  return <div role="status" className="space-y-2 border-l-2 border-ozzy-cyan pl-4">
    <div className="flex flex-wrap gap-x-5 gap-y-1 items-baseline">
      <span className="font-mono font-semibold text-2xl">det A = {d}</span>
      <span className="text-ozzy-green">{area?"Area":"Volume"} = {magnitude(d)}</span>
    </div>
    <p>{flat?(a.flat().every(v=>numeric(v)===0)?"Every point maps to the origin.":area?"The image lies on a line.":"The image lies in a plane or a smaller subspace.")+" Orientation is lost. No inverse exists.":
      (d.startsWith("-")?"Orientation reverses.":"Orientation is preserved.")+" The columns are independent and the map is invertible."}</p>
  </div>;
}

function Columns({a,change}:{a:Grid;change:(a:Grid)=>void}) {
  return <div className="space-y-2">{a.map((_,j)=><fieldset key={j}>
    <legend className={"font-mono font-semibold "+hues[j]}>{"uvw"[j]} = {pair(column(a,j))}</legend>
    <div className={"grid gap-4 "+(a.length===2?"grid-cols-2":"grid-cols-3")}>
      {a.map((row,i)=><label key={i} className="flex items-center gap-2 text-ozzy-dim text-sm">
        {"xyz"[i]}
        <input aria-label={"uvw"[j]+" coordinate "+"xyz"[i]} type="range" min="-3" max="3" step={a.length===2?0.5:1}
          className={"ozzy-slider min-w-0 "+(j===1?"ozzy-slider-green":"")} style={j===2?{filter:"hue-rotate(215deg)"}:undefined}
          value={row[j]} onChange={e=>change(a.map((r,k)=>k===i?r.map((s,l)=>l===j?e.target.value:s):r))}/>
      </label>)}
    </div>
  </fieldset>)}</div>;
}

export function Area() {
  const [a,set]=useState(planeCases.Start);
  const [[x,s],[y,t]]=a;
  const d=det(a);
  const [target,setTarget]=useState(0);
  const goals=[
    ["Reverse orientation while keeping area 5.","Swap the two columns. The shape stays put while the ordered edges change places.","-5"],
    ["Find a line image with two nonzero columns.","Make one vector a multiple of the other. Try u = (2, 1) and v = (1, 0.5).","0"],
    ["Build a shear with u = (1, 0) and area 1 that preserves orientation.","Set v = (k, 1) with k nonzero. Sliding the top edge leaves the height unchanged.","1"]
  ];
  const hit=d===goals[target][2] && (target!==1 || (column(a,0).some(numeric)&&column(a,1).some(numeric))) &&
    (target!==2 || (x==="1" && y==="0" && s!=="0" && t==="1"));
  return <section className={panel} aria-label="Signed area">
    <h2 className="text-xl sm:text-2xl font-semibold">Where does the unit square go?</h2>
    <p>Drag the two tips or adjust their coordinates. The columns u and v are the images of the unit steps to the right and up.</p>
    <div className="grid gap-5 lg:grid-cols-2 items-center">
      <figure className="bg-[#040c14] border border-white/10 rounded-xl p-2">
        <AreaPlot a={a} description={"Signed area "+d+"."} change={(j,x,y)=>set(a.map((r,i)=>r.map((v,k)=>k===j?String(i?y:x):v)))}/>
        <figcaption className="text-center text-sm pb-2 text-ozzy-dim">White dashes · unit square &nbsp; / &nbsp; Grid spacing · 1<br/>The view fits the shape when you release a tip.</figcaption>
      </figure>
      <div className="space-y-4">
        <Result a={a}/>
        <div className="flex items-center gap-4 flex-wrap">
          <Matrix a={a}/>
          <p className="font-mono text-sm">{signed(x)} × {signed(t)} − {signed(s)} × {signed(y)} = {d}</p>
        </div>
        <Columns a={a} change={set}/>
        <button className={primary} onClick={()=>set(swapColumns(a))}>Swap u and v</button>
        <Presets cases={planeCases} change={set}/>
      </div>
    </div>
    <div className="space-y-3 rounded-xl bg-ozzy-cyan/5 p-4">
      <p className="text-ozzy-cyan font-mono text-sm">BUILD IT · {target+1} / 3</p>
      <p className="font-semibold">{goals[target][0]}</p>
      <p role="status">{hit?"Solved. "+["The absolute value is 5 and the ordered edges now turn clockwise.","Both columns point along the same line, so the height is zero.","The base and perpendicular height are both 1. The top edge has shifted sideways."][target]:"Predict the sign first, then try it above."}</p>
      <div className="flex gap-4 items-center flex-wrap">
        {!hit && <details key={target}><summary className="cursor-pointer text-ozzy-green">Hint</summary><p>{goals[target][1]}</p></details>}
        <button className={button} onClick={()=>{setTarget((target+1)%3);set(planeCases.Start)}}>{target===2?"Restart goals":"Next goal"}</button>
      </div>
    </div>
    <details><summary className="cursor-pointer text-ozzy-cyan">Why subtract the diagonal products?</summary>
      <div className="mt-3 space-y-2">
        <p>Write u = (a, c) and v = (b, d). Turn u a quarter turn counterclockwise to get the normal (−c, a). For u ≠ 0, divide this normal by ‖u‖ and take its dot product with v. That gives the signed perpendicular height.</p>
        <p>Multiplying by base length ‖u‖ leaves −cb + ad. A left turn from u to v gives positive height, a right turn gives negative height and parallel columns give zero. If u = 0 the image already has zero area.</p>
      </div>
    </details>
  </section>;
}

export function Volume() {
  const [a,set]=useState(spaceCases.Start);
  const [angle,turn]=useState(32);
  const [line,select]=useState(0);
  const [term,focus]=useState(0);
  const {value,parts}=expansion(a,line<3?"row":"column",line%3);
  const normal=expansion(a,"column",2).parts;
  const p=parts[term],[[x,y],[z,w]]=p.sub;
  return <section className={panel} aria-label="Volume and cofactors">
    <h2 className="text-2xl font-semibold">From a cube to a parallelepiped</h2>
    <p>Three column vectors form the edges. Try Coplanar, then lift w by one unit along z. Predict whether the volume returns.</p>
    <div className="grid gap-5 lg:grid-cols-2 items-center">
      <figure className="bg-[#040c14] rounded-xl p-4">
        <VolumePlot a={a} angle={angle} description={"Signed volume "+value+"."}/>
        <label className="block text-sm">View angle · {angle}°
          <input className="ozzy-slider" type="range" aria-label="View angle" min="0" max="360" value={angle} onChange={e=>turn(Number(e.target.value))}/>
        </label>
        <figcaption className="text-sm text-ozzy-dim">White dashes mark the unit cube. The camera fits both shapes. Rotating the view leaves the determinant unchanged.</figcaption>
      </figure>
      <div className="space-y-4">
        <Result a={a}/>
        <Columns a={a} change={set}/>
        <Presets cases={spaceCases} change={set}/>
        <button className={button} onClick={()=>set(swapColumns(a))}>Swap u and v</button>
      </div>
    </div>
    <p>Signed volume is (u × v) · w. The cross product is perpendicular to the base and its length equals the base area. The dot product multiplies that area by the signed height. A base with zero area always gives zero volume.</p>
    <div className="space-y-1 rounded-xl bg-black/50 p-4">
      <p className="font-mono">u × v = {pair(normal.map(p=>p.signed))}</p>
      <p className="font-mono">(u × v) · w = {normal.map(p=>signed(p.signed)+" × "+signed(p.entry)).join(" + ")} = {value}</p>
      <p className="text-ozzy-dim">Select Column 3 below. Its three cofactors are exactly the components of u × v.</p>
    </div>
    <div className="border-t border-white/20 pt-4 space-y-4">
      <h3 className="text-xl font-semibold">Trace a cofactor expansion</h3>
      <p>Choose a row or column with many zeros. Each contribution is the entry times its cofactor. Select a term to see which four entries survive.</p>
      <div className="flex flex-wrap gap-2">
        {["Row 1","Row 2","Row 3","Column 1","Column 2","Column 3"].map((label,i)=>
          <button key={label} className={button} aria-pressed={line===i} onClick={()=>{select(i);focus(0)}}>{label}</button>)}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {parts.map((part,i)=><button key={i} aria-pressed={i===term} className={button} onClick={()=>focus(i)}>
          Term {i+1} · {signed(part.entry)} × {signed(part.signed)} = {part.term}
        </button>)}
      </div>
      <div className="flex flex-wrap gap-5 items-center bg-black/50 rounded-xl p-4">
        <Matrix a={a} highlight={(i,j)=>i!==p.i && j!==p.j}/>
        <ArrowRight aria-hidden/>
        <Matrix a={p.sub} name="B"/>
        <div className="space-y-2 text-sm" role="status">
          <p>Delete row {p.i+1} and column {p.j+1}. The highlighted entries form B.</p>
          <p>Minor M = det B = {signed(x)} × {signed(w)} − {signed(y)} × {signed(z)} = {p.minor}</p>
          <p>Cofactor C = (−1)<sup>{p.i+1}+{p.j+1}</sup> M = {p.sign}({p.minor}) = {p.signed}</p>
          <p>Contribution = {signed(p.entry)} × {signed(p.signed)} = {p.term}</p>
        </div>
      </div>
      <p className="text-lg font-mono text-ozzy-green">det A = {parts.map(p=>signed(p.term)).join(" + ")} = {value}</p>
      <p>Every expansion gives the same number. Group the permutation products by the entry used in the chosen row. Moving that entry to the top left takes i − 1 row swaps and j − 1 column swaps. This explains the checkerboard sign (−1)<sup>i+j</sup>.</p>
    </div>
  </section>;
}

function Predict({answer,hint,solution}:{answer:string;hint:string;solution:React.ReactNode}) {
  const [raw,edit]=useState("");
  const [checked,check]=useState(false);
  const [reveal,show]=useState(false);
  const result=feedback(raw,answer);
  const open=reveal || (checked && result.ok);
  return <form className="space-y-3" onSubmit={e=>{e.preventDefault();check(true)}}>
    <label className="block space-y-1">
      <span>Your prediction · integer, decimal or fraction</span>
      <input className={field+" block w-full max-w-xs font-mono"} maxLength={32} value={raw} autoComplete="off"
        onChange={e=>{edit(e.target.value);check(false);show(false)}}/>
    </label>
    <div className="flex gap-2 flex-wrap">
      <button type="submit" className={primary}>Check prediction</button>
      <button type="button" aria-expanded={open} className={button} onClick={()=>{show(!open);check(false)}}>{open?"Hide solution":"Show solution"}</button>
    </div>
    <div role="status" className="space-y-3">
      {checked && <p className={result.ok?"text-ozzy-green":"text-[#ffcc89]"}>{result.message} {!result.ok && hint}</p>}
      {open && <div className="bg-black/50 rounded-xl p-4 space-y-3">{solution}</div>}
    </div>
  </form>;
}

const ruleCases:Record<string,Grid>={"Order 2":planeCases.Start,"Order 3":spaceCases.Start,"Singular":planeCases.Flatten};
export function Rules() {
  const [a,set]=useState(ruleCases["Order 2"]);
  const [rule,pick]=useState<Rule>("Swap rows");
  const [k,scale]=useState("-2");
  const d=det(a);
  const steps:Record<Rule,string>={
    "Swap rows":"Exchange rows 1 and 2.",
    "Scale one row":"Multiply row 1 by "+k+".",
    "Add a multiple":"Replace row 2 by row 2 + ("+k+") × row 1.",
    "Scale all":"Multiply the entire matrix by "+k+".",
    "Transpose":"Interchange rows and columns.",
    "Product":"Form AB using the matrix B shown here.",
    "Inverse":"Find the determinant of the inverse, if it exists."
  };
  const trial=rule==="Inverse" && d==="0" ? null : experiment(a,rule,k);
  return <section className={panel}>
    <h2 className="text-2xl font-semibold">Which changes preserve the determinant?</h2>
    <p>Start each experiment from A. Compare scaling just one row with scaling all rows by the same number.</p>
    <Presets cases={ruleCases} change={set}/>
    <div className="flex gap-5 flex-wrap items-center">
      <Matrix a={a}/><span className="font-mono">det A = {d}</span>
      {trial?.b && <Matrix name="B" a={trial.b}/>}
    </div>
    <div className="flex flex-wrap gap-2">{ruleNames.map(name=><button key={name} className={button} aria-pressed={rule===name}
      onClick={()=>pick(name)}>{name}</button>)}</div>
    {["Scale one row","Scale all","Add a multiple"].includes(rule) &&
      <label>Multiplier <select className={field} value={k} onChange={e=>scale(e.target.value)}>
        {["-2","-1","0","1/2","2","3"].map(v=><option key={v}>{v}</option>)}
      </select></label>}
    <p className="font-semibold">{steps[rule]} {rule!=="Inverse" && "Predict the new determinant."}</p>
    {trial?<Predict key={[a.flat().join(","),rule,k].join(":")} answer={trial.value}
      hint={rule==="Scale all"?"Count the rows. How many copies of the multiplier occur in one product?":
        rule==="Inverse"?"The two determinants must multiply to 1.":
        rule==="Product"?"B is triangular. Multiply its diagonal entries, then combine the two signed scales.":
        rule==="Add a multiple"?"What happens to a determinant with two identical rows?":
        rule==="Transpose"?"Compare the diagonal products before and after transposing.":
        rule==="Scale one row"?"Only the first row changes. Each term uses it once.":
        "Track the orientation of the two exchanged rows."}
      solution={<><Matrix a={trial.result} name={rule==="Inverse"?"A⁻¹":rule==="Product"?"AB":"New matrix"}/>
        <p className="text-ozzy-green">New determinant = {trial.value}</p><p>{trial.why}</p>
        {k==="0" && rule.startsWith("Scale") && <p>Scaling by zero destroys information. This step cannot be reversed during elimination.</p>}</>}/>:
      <p role="status">A has dependent columns. An inverse would require 0 × det(A⁻¹) = 1, which is impossible.</p>}
    <details className="border-t border-white/15 pt-4">
      <summary className="cursor-pointer text-ozzy-cyan">Compare the rules for any n × n matrix</summary>
      <ul className="mt-3 list-disc pl-5 space-y-2">
        <li>Swapping two distinct rows negates the determinant. Equal rows force zero.</li>
        <li>Adding a multiple of another row leaves the determinant unchanged.</li>
        <li>Scaling one row by k multiplies the determinant by k. Scaling every row gives det(kA) = k<sup>n</sup> det A.</li>
        <li>det(Aᵀ) = det A, so all three row rules also apply to columns.</li>
        <li>For square matrices of the same order, det(AB) = det A · det B. When det A ≠ 0, det(A⁻¹) = 1 / det A.</li>
      </ul>
    </details>
    <details>
      <summary className="text-ozzy-cyan cursor-pointer">Worked example · track a swap during elimination</summary>
      <div className="space-y-3 mt-3">
        <p>For an upper or lower triangular matrix the determinant is the product of its diagonal entries. Every other permutation uses a zero. Reduce to triangular form while tracking swaps and row scalings.</p>
        <div className="flex flex-wrap gap-4 items-center">
          <Matrix a={spaceCases["Swap required"]} name="M"/>
          <span>R₁ ↔ R₂</span>
          <Matrix a={[["1","2","0"],["0","1","2"],["0","1","1"]]} name="N"/>
          <span>R₃ ← R₃ − R₂</span>
          <Matrix a={[["1","2","0"],["0","1","2"],["0","0","-1"]]} name="U"/>
        </div>
        <p>det U = −1. Row addition preserved the value, so det N = −1. Undo the swap to obtain det M = 1. A zero first pivot alone cannot establish singularity.</p>
      </div>
    </details>
    <details><summary className="cursor-pointer text-ozzy-cyan">Why do determinants multiply?</summary>
      <p className="mt-3">Fix A. The function of the columns of B given by det(AB) is multilinear and alternating because A is linear. Expand each column of B in the standard basis. Repeated basis vectors vanish, and each permutation of the basis gives its sign times det(AI). The sum is det A times det B, including when A is singular.</p>
    </details>
  </section>;
}

const systems:Record<string,Grid> = {
  "Unique":[["2","1"],["1","2"]],
  "Dependent":[["1","2"],["2","4"]],
  "Zero matrix":planeCases["Zero map"],
  "Nearly parallel":[["1","1"],["1","1.000001"]]
};
export function Applications() {
  const [a,set]=useState(systems.Unique);
  const [b,target]=useState(["1","2"]);
  const {d,x,adj,replaced,numerators,consistent,zero}=cramer(a,b);
  return <section className={panel}>
    <h2 className="text-2xl font-semibold">Can these columns reach the target?</h2>
    <p>In Ax = b, write b = x₁u + x₂v. Replace the first column by b. Then det[b, v] = x₁ det[u, v] because the term with two copies of v vanishes. The same idea recovers x₂.</p>
    <p>For any invertible square A, Cramer’s rule gives xⱼ = det(Aⱼ) / det(A), where Aⱼ replaces column j of A with b.</p>
    <Presets cases={systems} change={set}/>
    <div className="flex flex-wrap items-center gap-5">
      <Matrix a={a}/><p className="font-mono">det A = {d}</p>
      <div className="flex gap-3">
        {b.map((s,i)=><label key={i} className="flex gap-2 items-center">{i?"b₂":"b₁"}
          <select className={field} aria-label={"Target coordinate "+(i+1)} value={s}
            onChange={e=>target(b.map((v,j)=>i===j?e.target.value:v))}>
            {[-2,-1,0,1,2,3,4].map(k=><option key={k}>{k}</option>)}
          </select></label>)}
      </div>
    </div>
    <div className="grid gap-3 sm:grid-cols-2">{replaced.map((m,j)=>
      <div key={j} className="space-y-2 rounded-xl bg-black/60 p-4">
        <Matrix a={m} name={j?"[u, b]":"[b, v]"} highlight={(_,c)=>j===c}/>
        <p>Replacement determinant = {numerators[j]}</p>
        {x && <p className="font-mono">{j?"x₂":"x₁"} = {signed(numerators[j])} / {signed(d)} = {x[j]}</p>}
      </div>)}</div>
    <div role="status" className="text-ozzy-green">
      {x?"Unique solution by Cramer’s rule. x = "+pair(x)+". Verify that Ax = "+pair(b)+".":
        "Cramer’s division is undefined. "+(consistent?"Infinitely many solutions. ":"No solution. ")+
        (zero?"The zero map can reach only (0, 0), even though both replacement determinants vanish.":
          "The columns span the line b₂ = 2b₁. The target "+(consistent?"lies on":"misses")+" that line.")}
    </div>
    <p>Try Dependent with b = (1, 2), then (1, 3). Explain why det A alone cannot distinguish these outcomes.</p>
    <details><summary className="cursor-pointer text-ozzy-cyan">Connect cofactors to the inverse</summary>
      <div className="space-y-3 mt-3">
        <p>The adjugate is the transpose of the cofactor matrix. In A adj(A), matching rows and cofactor rows give det A by expansion. A mismatch gives the determinant of a matrix with a repeated row.</p>
        <Matrix a={adj} name="adj(A)"/>
        <p>A adj(A) = det(A) I. {x?"Divide the adjugate by "+d+" to get A⁻¹.":"Here the product is zero, so the inverse formula cannot be used."}</p>
      </div>
    </details>
    <details><summary className="cursor-pointer text-ozzy-cyan">Challenge · can a tiny determinant predict sensitivity?</summary>
      <div className="mt-3 space-y-2">
        <p>Compare the nearly parallel example with 0.001 I₂. Both determinants are 0.000001. Set b = (1, 1) in the nearly parallel example and increase b₂ to 2. How far does x move?</p>
        <p>In the first matrix subtract the equations to get 0.000001 x₂ = b₂ − b₁. Small differences are amplified. By contrast uniform scaling has relative condition number 1. In the infinity norm the nearly parallel matrix has condition number (2.000001)² / 0.000001. Magnitude alone cannot diagnose relative sensitivity.</p>
      </div>
    </details>
    <details><summary className="cursor-pointer text-ozzy-cyan">Graphics · test which side of a line contains a point</summary>
      <p className="mt-3">Take P = (1, 1), Q = (4, 2), R = (2, 4). The columns Q − P and R − P give 3 × 3 − 1 × 1 = 8. In axes with y pointing up, R lies to the left of the directed line PQ and the triangle has area 4. Zero would mean collinearity. In 3D, three noncollinear points P, Q, R define a plane. A point X lies on it exactly when det[Q − P, R − P, X − P] = 0.</p>
    </details>
  </section>;
}

export function Practice() {
  const [index,set]=useState(0);
  const q=question(index);
  return <section className={panel}>
    <h2 className="text-2xl font-semibold">Practice · set {1+Math.floor(index/6)}</h2>
    <p className="text-ozzy-dim">Question {index%6+1} of 6 · Work on paper first. Equivalent fractions and exact decimals are accepted.</p>
    <p className="font-semibold text-lg">{q.prompt}</p>
    <Matrix a={q.a}/>
    <Predict key={index} answer={q.answer} hint={q.hint} solution={<p>{q.solution}</p>}/>
    <div className="flex flex-wrap gap-2">
      <button className={button} disabled={!index} onClick={()=>set(index-1)}>Previous</button>
      <button className={primary} onClick={()=>set(index+1)}>{index%6===5?"New set":"Next question"} <ArrowRight aria-hidden size={17}/></button>
    </div>
    <details className="border-t border-white/20 pt-4"><summary className="cursor-pointer text-ozzy-cyan">Proof challenge · does the determinant distribute over addition?</summary>
      <p className="mt-3">Test A = B = I₂ and explain how the result fits linearity in one column at a time.</p>
      <details className="mt-3"><summary className="cursor-pointer text-ozzy-green">Check your counterexample</summary>
        <p>det(2I₂) = 4 while det I₂ + det I₂ = 2. Both columns doubled. Multilinearity holds with all other columns fixed.</p></details>
    </details>
    <Link href="/linear-algebra/challenges" className="inline-block text-ozzy-cyan underline">More reasoning challenges →</Link>
  </section>;
}

const activities=[Area,Volume,Rules,Applications,Practice];
const names=["Signed area","Volume & cofactors","Rules","Applications","Practice"];
export function DeterminantStudio(){
  const [index,choose]=useState(0);
  const [stage,enlarge]=useState(false);
  const [versions,reset]=useState(activities.map(()=>0));
  return <div className="space-y-4" data-stage={stage}>
    <div className="flex flex-wrap justify-between gap-2">
      <nav aria-label="Determinant activities" className="flex flex-wrap gap-2">
        {names.map((name,i)=><button key={name} className={button} aria-pressed={i===index} onClick={()=>choose(i)}>{name}</button>)}
      </nav>
      <div className="flex flex-wrap gap-2">
        <button className={button} aria-pressed={stage} onClick={()=>enlarge(!stage)}>Large text</button>
        <button className={button+" inline-flex items-center gap-2"} onClick={()=>reset(versions.map((v,i)=>i===index?v+1:v))}><RotateCcw size={15} aria-hidden/> Reset activity</button>
      </div>
    </div>
    {activities.map((Activity,i)=><div key={i} hidden={index!==i}>
      <Activity key={versions[i]}/>
    </div>)}
  </div>;
}

