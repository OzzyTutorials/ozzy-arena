import {column} from "@/lib/matrices";
import type {Grid} from "@/lib/linear";
import {imageOf,numeric,tuple} from "@/lib/transformations";

type Point=[number,number];
const point=(v:string[]):Point=>[numeric(v[0]),numeric(v[1])];
const glider=[["-1","1"],["0","3/4"],["2","0"],["0","-3/4"],["-1","-1"],["-1/2","0"]];
export function geometry(m:Grid,input:string[]){
  const u=point(column(m,0)),v=point(column(m,1));
  const probe=imageOf(m,input);
  const polygon=glider.map(p=>point(imageOf(m,p)));
  const size=Math.max(3,...[u,v,point(input),point(probe),...polygon].flat().map(Math.abs));
  return {u,v,probe,polygon,size};
}

export function TransformPlot({scene,x,bound,title,conceal=false}:{conceal?:boolean;scene:ReturnType<typeof geometry>;x:string[];bound:number;title:string}){
  const {u,v,probe,polygon}=scene;
  const tick=10**Math.floor(Math.log10(bound/3));
  const unit=([1,2,5,10].find(n=>n*tick>=bound/3)??10)*tick;
  const scale=110/bound;
  const position=([a,b]:Point)=>[180+scale*a,130-scale*b].join(",");
  const coords=(i:number,j:number):Point=>[i*u[0]+j*v[0],i*u[1]+j*v[1]];
  const ray=(tip:Point,color:string,label:string)=>{
    const [a,b]=tip;
    const length=scale*Math.hypot(a,b);
    if(length<0.5)return null;
    return <g>
      <g transform={`translate(180 130) rotate(${Math.atan2(-b,a)*180/Math.PI})`}>
        <path d={"M0 0H"+length} stroke={color} strokeWidth="2.5"/>
        <path d={`M${length} 0l-8 -4v8Z`} fill={color}/>
      </g>
      <text x={180+scale*a+5} y={130-scale*b+(label==="u"?-6:14)} fill={color} fontSize="13">{label}</text>
    </g>;
  };
  return <figure className="rounded-xl border border-white/15 bg-[#040b14] overflow-hidden">
    <svg viewBox="0 0 360 260" role="img" aria-label={title+". Input "+tuple(x)+(conceal?"":", image "+tuple(probe))+". Columns "+tuple(u.map(String))+" and "+tuple(v.map(String))+" approximately."} className="w-full">
      {Array.from({length:13},(_,h)=>h-6).map(k=><g key={k}>
        <path stroke={k?"#142538":"#53687d"} d={`M${180+k*unit*scale} 0V260 M0 ${130+k*unit*scale}H360`}/>
        {k!==0 && <path stroke="#3086ad" opacity=".38" d={`M${position(coords(k,-6))}L${position(coords(k,6))} M${position(coords(-6,k))}L${position(coords(6,k))}`}/>}
      </g>)}
      <polygon points={glider.map(p=>position(point(p))).join(" ")} fill="none" stroke="#b0bfce" strokeDasharray="4 4" strokeWidth="1.5"/>
      <polygon points={polygon.map(position).join(" ")} fill="#16cbe0" fillOpacity=".24" stroke="#78dfff" strokeWidth="2"/>
      <path stroke="#78dfff" d={"M"+position(polygon[5])+"L"+position(polygon[2])}/>
      {ray(u,"#00eaff","u")}{ray(v,"#64ffaf","v")}
      <circle cx="180" cy="130" r="3" fill="#fff"/>
      <circle cx={180+scale*numeric(x[0])} cy={130-scale*numeric(x[1])} r="7" stroke="white" strokeDasharray="3 2" fill="none"/>
      <circle cx={180+scale*numeric(probe[0])} cy={130-scale*numeric(probe[1])} r="4" fill="#ff849e"/>
      <text x="10" y="248" fill="#aec1d6" fontSize="12">Axis grid · {unit} units</text>
    </svg>
    <figcaption className="border-t border-white/10 px-3 py-2 text-sm">
      <span className="text-[#ff9bb3]">● {title} {conceal?"· predict the coordinates":tuple(probe)}</span>
    </figcaption>
  </figure>;
}
