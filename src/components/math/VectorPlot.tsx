import {pair,type V} from "@/lib/vectors";

type Props = {
  start:V; elbow:V; end:V; target?:V; dimension:number; direction:V;
  overlay:boolean; samples:V[]; caption:string;
  onMove?: (start:V)=>void;
};

export function VectorPlot({start,elbow,end,target,dimension,direction,overlay,samples,caption,onMove}:Props) {
  const bound=Math.max(5,...[start,elbow,end,target??start,...samples].flat().map(Math.abs));
  const power=10**Math.floor(Math.log10(bound/5));
  const tick=([1,2,5,10].find(n=>n*power>=bound/5)??10)*power;
  const scale=180/(Math.ceil(bound/tick)*tick);
  const x=(n:number)=>220+n*scale, y=(n:number)=>220-n*scale;
  const line=(a:V,b:V,color:string,dash?:string)=>{
    const dx=(b[0]-a[0])*scale, dy=(a[1]-b[1])*scale;
    const length=Math.hypot(dx,dy);
    if (!length) return null;
    const tip=Math.min(11,length*0.5);
    return <g transform={`translate(${x(a[0])} ${y(a[1])}) rotate(${Math.atan2(dy,dx)*180/Math.PI})`}>
      <path d={`M0 0H${length-tip/2}`} stroke={color} strokeWidth="3.5" strokeDasharray={dash}/>
      <path d={`M${length} 0l${-tip} -${tip/2}v${tip}Z`} fill={color}/>
    </g>;
  };
  const span=dimension===1 ? 340/Math.hypot(...direction) : 0;
  return <figure className="rounded-2xl border border-white/15 bg-[#070e19] overflow-hidden">
    <svg viewBox="0 0 440 440" className="w-full max-h-[60vh] select-none" role="img"
      aria-label={caption+" Starting point "+pair(start)+(target?" Target "+pair(target):"")}>
      {overlay && dimension===2 && <rect width="440" height="440" fill="#00d9ff" opacity=".09"/>}
      {Array.from({length:11},(_,i)=>(i-5)*tick).filter(n=>Math.abs(n*scale)<=190).map(n=>
        <g key={n}>
          <path d={`M${x(n)} 20V420 M20 ${y(n)}H420`} stroke={n?"#1a3049":"#809ab8"}/>
          {!!n && <g fill="#aabed5" fontSize="13" textAnchor="middle">
            {Math.abs(n*scale)<190 && <text x={x(n)} y="239">{n}</text>}
            <text x="199" y={y(n)+4}>{n}</text>
          </g>}
        </g>)}
      <g fontSize="15" fill="#e2efff"><text x="424" y="215">x</text><text x="228" y="18">y</text></g>
      {overlay && dimension===1 && <path stroke="#b5a3ff" strokeWidth="6" opacity=".7"
        d={`M${220-span*direction[0]} ${220+span*direction[1]}L${220+span*direction[0]} ${220-span*direction[1]}`}/>}
      {overlay && dimension===0 && <circle cx="220" cy="220" r="15" fill="#b5a3ff"/>}
      {samples.map((a,i)=><circle key={i} cx={x(a[0])} cy={y(a[1])} r="3" fill="#b5a3ff"/>)}
      {line(start,end,"#f7faff","3 6")}
      {line(start,elbow,"#00d9ff")}
      {line(elbow,end,"#00ff88","9 4")}
      {target && <g stroke="#ff829c" strokeWidth="2.5" fill="none">
        <circle cx={x(target[0])} cy={y(target[1])} r="12"/>
        <circle cx={x(target[0])} cy={y(target[1])} r="8"/>
      </g>}
      <circle cx={x(end[0])} cy={y(end[1])} r="5" fill="white" stroke="#090f19"/>
      {onMove && <circle cx={x(start[0])} cy={y(start[1])} r="10" stroke="white" fill="#274661" strokeWidth="2"
        className="cursor-grab touch-none" onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={e=>{
          if(!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const matrix=e.currentTarget.ownerSVGElement?.getScreenCTM();
          if(!matrix) return;
          const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
          const clamp=(n:number)=>Math.max(-20,Math.min(20,Math.round(n)));
          onMove([clamp((p.x-220)/scale),clamp((220-p.y)/scale)]);
        }}/>}
    </svg>
    <figcaption className="border-t border-white/10 p-4 text-sm text-ozzy-dim">
      <p className="flex flex-wrap gap-x-4 gap-y-1">
        <span className="text-ozzy-cyan">━ s·u</span><span className="text-ozzy-green">┄ t·v</span>
        <span className="text-white">● Endpoint</span>{target && <span className="text-[#ff829c]">◎ Target</span>}
      </p>
      <p className="mt-2">Grid spacing {tick} · Auto scale{onMove?" · Drag the start circle or edit its coordinates.":""}</p>
    </figcaption>
  </figure>;
}
