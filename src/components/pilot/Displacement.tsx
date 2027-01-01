"use client";
import {useState} from "react";
import Link from "next/link";
import {NumberField,useBox} from "@/components/pilot/Common";
import {clamp} from "@/lib/pilotMath";
export function Displacement(){
 const [x,X]=useState(1),[y,Y]=useState(2),[checked,check]=useState(false);
 const {ref,width:w}=useBox<SVGSVGElement>();
 const scale=Math.min((w-38)/11,34),px=(a:number)=>w/2+(a-3)*scale,py=(b:number)=>154-b*scale;
 const a=px(x),b=py(y),u=px(x+4),v=py(y-1);
 function move(x:number,y:number){X(clamp(Math.round(x),-1,3));Y(clamp(Math.round(y),-2,3));check(false)}
 return <section><h2>Does moving the tail change the vector?</h2>
 <p>Drag the ring to (3, 0). Predict where the tip will land.</p>
 <figure className="frame"><svg ref={ref} width="100%" height="302" aria-label="A translated arrow moves four units right and one unit down.">
 {Array.from({length:11},(_,i)=>i-2).map(i=><g key={i} fill="var(--label)" fontSize="12">
 <path d={"M"+px(i)+" 14V288"} stroke={i?"var(--grid)":"var(--axis)"} strokeWidth={i?1:2}/>
 <text x={px(i)} y="172" textAnchor="middle">{i}</text></g>)}
 {[-3,-2,-1,0,1,2,3].map(i=><g key={i} fill="var(--label)" fontSize="12">
 <path d={"M12 "+py(i)+"H"+(w-12)} stroke={i?"var(--grid)":"var(--axis)"} strokeWidth={i?1:2}/>
 {i!==0&&<text x={px(0)-8} y={py(i)+4} textAnchor="end">{i}</text>}</g>)}
 <path d={"M"+px(1)+" "+py(2)+"L"+px(5)+" "+py(1)} stroke="var(--reference)" strokeDasharray="5 4" strokeWidth="2"/>
 <path d={"M"+a+" "+b+"L"+u+" "+v+"l-10 -8m10 8l-13 3"} fill="none" strokeWidth="3" stroke="var(--ridge)"/>
 <text fill="var(--math)" fontSize="15" x={(a+u)/2} y={(b+v)/2-16} textAnchor="middle">(4, −1)</text>
 <g id="handle" tabIndex={0} role="slider" aria-label="Vector tail. Use arrow keys." aria-valuemin={-1} aria-valuemax={3} aria-valuenow={x} aria-valuetext={x+", "+y} transform={"translate("+a+" "+b+")"}
 onKeyDown={e=>{if(e.key.startsWith("Arrow")||e.key==="Home"||e.key==="End"){e.preventDefault();move(e.key==="Home"?-1:e.key==="End"?3:x+Number(e.key==="ArrowRight")-Number(e.key==="ArrowLeft"),y+Number(e.key==="ArrowUp")-Number(e.key==="ArrowDown"))}}}
 onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)}
 onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId)){const rect=ref.current!.getBoundingClientRect();move((e.clientX-rect.left-px(0))/scale,(rect.top+154-e.clientY)/scale)}}}>
 <circle r="7" className="ring" fill="var(--stage)" strokeWidth="3" stroke="var(--ols)"/><rect fill="transparent" x="-22" y="-22" width="44" height="44"/></g>
 </svg></figure>
 <div className="row"><label>Tail x<NumberField label="Tail x" min={-1} max={3} value={x} onChange={z=>move(z,y)}/></label><label>Tail y<NumberField label="Tail y" min={-2} max={3} value={y} onChange={z=>move(x,z)}/></label><button onClick={()=>check(true)}>Check</button><button onClick={()=>move(1,2)}>Reset</button></div>
 <p role="status">Tip ({x+4}, {y-1}) − tail ({x}, {y}) = (4, −1). {checked&&(x===3&&y===0?"Correct. Both endpoints moved by (2, −2).":"Keep the displacement fixed and put the tail at (3, 0).")}</p>
 <Link href={"/linear-algebra/vectors?mode=foundations&points=4,-1,0,1,"+[x+4,y-1,x,y].join(",")+"&s=1&t=0"}>Open this position in the workshop →</Link>
 </section>
}
