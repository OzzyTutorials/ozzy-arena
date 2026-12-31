"use client";

import { useState, type PointerEvent } from "react";
import type { Grid } from "@/lib/linear";
import { numeric } from "@/lib/transformations";
import { column } from "@/lib/matrices";

const colors=["#19dcff","#70f3a6","#ffbb62"];
type Point=[number,number];
const add=([x,y]:Point,[u,v]:Point):Point=>[x+u,y+v];
const origin:Point=[0,0];
const polygon=(points:Point[])=>points.map(p=>p.join(",")).join(" ");
// Math.atan2 and trigonometric functions can differ in their final bits
// between Node and the browser. Quantize only the SVG drawing attributes.
const pixel=(n:number)=>Number(n.toFixed(5));

function Arrow({to:[x,y],index}:{to:Point;index:number}) {
  if (!x && !y) return null;
  const head=pixel(Math.min(10,Math.hypot(x,y)*0.5));
  return <g stroke={colors[index]} fill={colors[index]}>
    <line x2={x} y2={y} strokeWidth="3.6" strokeDasharray={index===1?"7 3":undefined}/>
    <path transform={"translate("+x+","+y+") rotate("+pixel(Math.atan2(y,x)*180/Math.PI)+")"}
      d={"M0 0 L-"+head+" "+head/2+" v-"+head+" Z"}/>
  </g>;
}

export function AreaPlot({a,change,description}:{a:Grid;change:(j:number,x:number,y:number)=>void;description:string}) {
  const [drag,setDrag]=useState<{id:number;j:number;unit:number}|null>(null);
  const [u,v]=[0,1].map(j=>column(a,j).map(numeric) as Point);
  const extent=Math.max(3,...add(u,v).map(Math.abs));
  const step=drag?.unit ?? 156/extent;
  const project=([x,y]:Point):Point=>[x*step,-y*step];
  const [p,q]=[project(u),project(v)];
  function move(e:PointerEvent<SVGSVGElement>) {
    const ctm=e.currentTarget.getScreenCTM();
    if(!drag || e.pointerId!==drag.id || !ctm) return;
    const {x,y}=new DOMPoint(e.clientX,e.clientY).matrixTransform(ctm.inverse());
    const snap=(z:number)=>Math.max(-3,Math.min(3,Math.round(2*z/step)/2));
    change(drag.j,snap(x),snap(-y));
  }
  return <svg viewBox="-190 -190 380 380" className="w-full max-w-[475px] mx-auto" role="img"
    aria-label={"Dashed unit square and its image. u = ("+u.join(", ")+"), v = ("+v.join(", ")+"). "+description}
    onPointerMove={move} onLostPointerCapture={()=>setDrag(null)}>
    {Array.from({length:2*Math.floor(180/step)+1},(_,i)=>i-Math.floor(180/step)).map(i=>
      <g key={i} stroke={i?"#16303e":"#70889c"} strokeWidth={i?0.9:1.4}>
        <line x1={step*i} x2={step*i} y1="-180" y2="180"/>
        <line y1={step*i} y2={step*i} x1="-180" x2="180"/>
      </g>)}
    <g fill="#c9d6e3" fontSize="13">
      <text x="173" y="16">x</text><text x="8" y="-171">y</text>
      <text x={step-3} y="17">1</text><text x="-15" y={-step+4}>1</text>
    </g>
    <polygon points={polygon([origin,p,add(p,q),q])} fill="#16c5ec" fillOpacity=".19" stroke="#69cbec" strokeWidth="1.8"/>
    {[0.25,0.5,0.75].map(t=><g key={t} stroke="#75e4ff" opacity=".32">
      {[p,q].map(([x,y],i)=><line key={i} x1={t*x} y1={t*y} x2={t*x+[q,p][i][0]} y2={t*y+[q,p][i][1]}/>)}
    </g>)}
    <rect x="0" y={-step} width={step} height={step} strokeWidth="2" stroke="#eee" strokeDasharray="4 4" fill="none"/>
    <circle r="4" fill="white"/>
    {[p,q].map((to,j)=><Arrow key={j} to={to} index={j}/>)}
    {[p,q].map(([x,y],j)=><g key={j}>
      <circle cx={x} cy={y} r={j?6:8} fill="#07111d" stroke={colors[j]} strokeWidth="3"/>
      <circle cx={x} cy={y} r="16" fill="transparent" className="touch-none cursor-grab active:cursor-grabbing"
        onPointerDown={e=>{
          if(drag) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          setDrag({id:e.pointerId,j,unit:step});
        }}/>
    </g>)}
  </svg>;
}

// Project the actual eight vertices. The computed volume is independent of
// the viewing angle. Draw all edges so a flat image can still be examined.
export function VolumePlot({a,angle,description}:{a:Grid;angle:number;description:string}) {
  const t=angle*Math.PI/180;
  function project([x,y,z]:number[]):Point {
    // Screen y increases downward. From above, e1 to e2 turns counterclockwise.
    return [y*Math.sin(t)-x*Math.cos(t),0.46*(x*Math.sin(t)+y*Math.cos(t))-Math.sqrt(1-0.46**2)*z];
  }
  const basis=[0,1,2].map(j=>project(column(a,j).map(numeric)));
  function vertices(edges:Point[]){
    return Array.from({length:8},(_,mask)=>edges.reduce((p,v,j)=>mask&(1<<j)?add(p,v):p,origin));
  }
  const points=vertices(basis);
  const unit=vertices([[1,0,0],[0,1,0],[0,0,1]].map(project));
  const xs=points.concat(unit).map(p=>p[0]),ys=points.concat(unit).map(p=>p[1]);
  const midX=(Math.max(...xs)+Math.min(...xs))/2,midY=(Math.max(...ys)+Math.min(...ys))/2;
  const scale=Math.min(315/(Math.max(...xs)-Math.min(...xs)),264/(Math.max(...ys)-Math.min(...ys)));
  const fit=([x,y]:Point):Point=>[pixel(scale*x),pixel(scale*y)];
  const faces=[[0,1,3,2],[0,1,5,4],[0,2,6,4],[4,5,7,6],[2,3,7,6],[1,3,7,5]];
  return <svg viewBox="-180 -155 360 310" className="w-full max-w-[465px] mx-auto" role="img"
    aria-label={"Projected unit cube and its image. "+basis.map((_,j)=>"uvw"[j]+" = ("+column(a,j).join(", ")+")").join(", ")+". "+description}>
    <g transform={"translate("+pixel(-midX*scale)+","+pixel(-midY*scale)+")"}>
      {faces.map((ids,i)=><polygon key={i} points={polygon(ids.map(k=>fit(points[k])))}
        fill={colors[i%3]} fillOpacity=".105" stroke="#a5e7ff" strokeWidth="1.3"/>)}
      {faces.map((ids,i)=><polygon key={i} points={polygon(ids.map(k=>fit(unit[k])))}
        fill="none" stroke="white" opacity=".55" strokeDasharray="4 4"/>)}
      {basis.map((v,i)=><Arrow key={i} to={fit(v)} index={i}/>)}
      <circle r="4" fill="white"/>
    </g>
  </svg>;
}
