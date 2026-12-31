"use client";

import {useId,useRef,type PointerEvent} from "react";
import type {Grid,Pair} from "@/lib/linear";
import {numeric} from "@/lib/transformations";
import {tuple} from "@/lib/bases";
import {column} from "@/lib/matrices";

const colors=["#4de5ff","#67f1a5","#ffb969"];
const unit=42;
const xy=([x,y]:Pair):Pair=>[unit*x,-unit*y];
const point=(v:string[]):Pair=>[numeric(v[0]),numeric(v[1])];
const indices=Array.from({length:9},(_,i)=>i-4);

function Segment({v,color,dashed=false}:{v:Pair;color:string;dashed?:boolean}){
  const [x,y]=xy(v);
  const len=Math.hypot(x,y);
  if(!len)return null;
  const dx=11*x/len,dy=11*y/len;
  return <g stroke={color} fill={color}>
    <line x2={x} y2={y} strokeWidth={3} strokeDasharray={dashed?"6 4":undefined}/>
    <polygon points={[[x,y],[x-dx+dy/2,y-dy-dx/2],[x-dx-dy/2,y-dy+dx/2]].map(p=>p.map(z=>z.toFixed(3)).join(",")).join(" ")}/>
  </g>;
}

type PlotProps={
  list:Grid;move?:(j:number,value:string[])=>void;
  target?:string[];coeffs?:string[]|null;name?:string;
};
export function BasisPlot({list,move,target,coeffs,name}:PlotProps){
  const drag=useRef<{index:number;pointer:number}|null>(null);
  const clip=useId();
  const active=target?[target]:list;
  const basis=list.map(point);
  const description=(name?name+". ":"")+list.map((v,i)=>(target?"column ":"v")+(i+1)+" = "+tuple(v)).join(", ")+
    (target?". x = "+tuple(target)+(coeffs?". Coefficients "+tuple(coeffs):". No representation."):"");
  function onMove(e:PointerEvent<SVGSVGElement>){
    const ctm=e.currentTarget.getScreenCTM();
    if(!move || drag.current?.pointer!==e.pointerId || !ctm)return;
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(ctm.inverse());
    const limit=target?2:3;
    const snap=(n:number)=>String(Math.max(-limit,Math.min(limit,Math.round(n/unit))));
    move(drag.current.index,[snap(p.x),snap(-p.y)]);
  }
  const [u,v]=basis;
  const [tx,ty]=target?xy(point(target)):[0,0];
  const a=coeffs?numeric(coeffs[0]):0;
  const [px,py]=xy([a*u[0],a*u[1]]);
  return <svg viewBox="-192 -192 384 384" className="w-full mx-auto max-w-[450px] rounded-xl border border-white/15 bg-[#040c14]"
    role="img" aria-label={description} onPointerMove={onMove} onLostPointerCapture={()=>{drag.current=null}}>
    <defs><clipPath id={clip}><rect x="-189" y="-189" width="378" height="378"/></clipPath></defs>
    <g clipPath={"url(#"+clip+")"}>
      {indices.map(i=><g key={i} stroke={i?"#183444":"#899eae"} strokeWidth={i?1:1.4}>
        <line x1={unit*i} x2={unit*i} y1="-192" y2="192"/>
        <line y1={unit*i} y2={unit*i} x1="-192" x2="192"/>
      </g>)}
      {target && u[0]*v[1]!==u[1]*v[0] && <g transform={"matrix("+[u[0],-u[1],v[0],-v[1],0,0].join(" ")+")"}>
        {Array.from({length:21},(_,i)=>i-10).map(i=><g key={i} opacity={i?0.31:0.8}>
          <line y1={unit*i} y2={unit*i} x1="-500" x2="500" stroke={colors[0]} vectorEffect="non-scaling-stroke"/>
          <line x1={unit*i} x2={unit*i} y1="-500" y2="500" stroke={colors[1]} vectorEffect="non-scaling-stroke"/>
        </g>)}
      </g>}
      {target && u[0]*v[1]===u[1]*v[0] && <line x1={-500*u[0]} y1={500*u[1]} x2={500*u[0]} y2={-500*u[1]} stroke={colors[1]} opacity=".38" strokeWidth="7"/>}
      <g textAnchor="middle" fontSize="13" fill="#cbd5e1" stroke="#040c14" strokeWidth={3} paintOrder="stroke">
        {[-4,-2,2,4].map(i=><g key={i}><text x={i*unit} y="17">{i}</text><text x="-15" y={-i*unit+4}>{i}</text></g>)}
      </g>
      {basis.map((p,i)=><Segment key={i} color={colors[i]} v={p} dashed={i===1}/>)}
      {target&&coeffs&&<g strokeWidth="4" strokeDasharray="4 4">
        <line x2={px} y2={py} stroke={colors[0]}/><line x1={px} y1={py} x2={tx} y2={ty} stroke={colors[1]}/>
        <circle cx={px} cy={py} r="4" fill="white"/>
      </g>}
      {target && <Segment v={point(target)} color={colors[2]}/>}
      <circle r="3" fill="white"/>
      {active.map((vec,i)=>{
        const [x,y]=xy(point(vec));
        return <g key={i} transform={"translate("+x+","+y+")"}>
          {target||i===2?<path d="M0 -9 L9 0 L0 9 L-9 0 Z" fill={colors[2]} stroke="black"/>:
            i===0?<circle r="7" fill={colors[i]} stroke="black"/>:<rect x="-6" y="-6" width="12" height="12" fill={colors[i]} stroke="black"/>}
          {move&&<circle r="16" fill="transparent" className="cursor-grab active:cursor-grabbing touch-none" onPointerDown={e=>{
            if(drag.current)return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current={index:i,pointer:e.pointerId};
          }}/>}
        </g>;
      })}
    </g>
  </svg>;
}

export function FramePlot({m,x,c,name,move}:{m:Grid;x:string[];c:string[]|null;name:string;move:(x:string[])=>void}){
  return <BasisPlot list={[column(m,0),column(m,1)]} target={x} coeffs={c} name={name} move={(_,v)=>move(v)}/>;
}
