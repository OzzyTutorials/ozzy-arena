"use client";

import {useRef,type PointerEvent} from "react";
import type {Pair} from "@/lib/linear";
import type {Shape,Trial} from "@/lib/spaces";

const unit=42;
const ink="#69b6fc";
const stroke={stroke:ink,strokeWidth:6,strokeLinecap:"round" as const};
const tint={fill:ink,fillOpacity:0.18};
const ticks=Array.from({length:9},(_,i)=>i-4);

function Region({shape,shift}:{shape:Shape;shift:number}){
  switch(shape){
    case "line":return <line {...stroke} x1={-200} y1={200-unit*shift} x2={200} y2={-200-unit*shift}/>;
    case "axes":return <g {...stroke}><line x1="-200" x2="200"/><line y1="-200" y2="200"/></g>;
    case "quadrant":return <rect {...tint} stroke={ink} strokeWidth={3} y="-202" width={202} height={202}/>;
    case "disk":return <circle {...tint} stroke={ink} strokeWidth={3} r={unit}/>;
    case "lattice":return <g fill={ink}>{ticks.flatMap(x=>ticks.map(y=>
      <circle key={x+","+y} cx={x*unit} cy={y*unit} r="4.5"/>))}</g>;
    case "probability":return <line {...stroke} strokeWidth={9} x1={unit} y2={-unit}/>;
    case "zero":return <circle r="12" fill={ink}/>;
    case "plane":return <rect {...tint} x="-200" y="-200" width="400" height="400"/>;
  }
}

type Input="u"|"v";
export function ClosurePlot({shape,shift,trial,out,description,update}:{
  shape:Shape;shift:number;trial:Trial;out:Pair;description:string;update:(key:Input,p:Pair)=>void
}){
  const drag=useRef<{name:Input;pointer:number}|null>(null);
  const {u:[x,y],v:[z,w],op}=trial;
  const handles:Input[]=op==="add"?["u","v"]:op==="scale"?["u"]:[];
  function move(e:PointerEvent<SVGSVGElement>){
    const ctm=e.currentTarget.getScreenCTM();
    if(!ctm||drag.current?.pointer!==e.pointerId)return;
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(ctm.inverse());
    const snap=(n:number)=>Math.max(-2,Math.min(2,Math.round(2*n/unit)/2));
    update(drag.current.name,[snap(p.x),snap(-p.y)]);
  }
  return <svg className="mx-auto w-full max-w-[465px] rounded-xl border border-white/10 bg-[#040c14]"
    viewBox="-200 -200 400 400" role="img" aria-label={description} onPointerMove={move}
    onLostPointerCapture={()=>{drag.current=null}}>
    {ticks.map(i=><g key={i} stroke={i?"#1a3949":"#98aabf"} strokeWidth={i?1:1.5}>
      <line x1={unit*i} x2={unit*i} y1="-200" y2="200"/>
      <line y1={unit*i} y2={unit*i} x1="-200" x2="200"/>
    </g>)}
    <Region shape={shape} shift={shift}/>
    <g fontSize={13} textAnchor="middle" fill="#c6d7eb" stroke="#040c14" strokeWidth={3} paintOrder="stroke">
      {[-4,-2,2,4].map(i=><g key={i}><text x={i*unit} y={18}>{i}</text><text x={-17} y={-i*unit+5}>{i}</text></g>)}
      <text x="187" y="-10">x</text><text x="12" y="-183">y</text>
    </g>
    {op==="add" && <path fill="none" stroke="white" strokeDasharray="5 5" opacity=".7" strokeWidth="2"
      d={"M"+x*unit+" "+(-y*unit)+" L"+(x+z)*unit+" "+(-(y+w)*unit)+" L"+z*unit+" "+(-w*unit)}/>}
    <circle r="4" fill="white"/>
    {handles.map(name=><line key={name} x2={trial[name][0]*unit} y2={-trial[name][1]*unit} strokeWidth="4"
      stroke={name==="u"?"#59f1be":"#ffbc68"} strokeDasharray={name==="v"?"7 3":undefined}/>)}
    <g transform={"translate("+out[0]*unit+","+(-out[1]*unit)+")"}>
      <path d="M0 -13 L13 0 L0 13 L-13 0 Z" fill="#ff6d9c" fillOpacity=".2" stroke="#ff8eb3" strokeWidth="3"/>
    </g>
    {handles.map(name=><g key={name} transform={"translate("+trial[name][0]*unit+","+(-trial[name][1]*unit)+")"}>
      {name==="u"?<circle r="7" fill="#59f1be" stroke="#06120e" strokeWidth="2"/>:
        <rect x="-5.5" y="-5.5" width="11" height="11" fill="#ffbc68" stroke="#06120e" strokeWidth="2"/>}
      <circle r="18" fill="transparent" className="touch-none cursor-grab active:cursor-grabbing"
        onPointerDown={e=>{
          if(drag.current)return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current={name,pointer:e.pointerId};
        }}/>
    </g>)}
  </svg>;
}
