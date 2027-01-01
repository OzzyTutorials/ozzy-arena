import {REGULARIZATION_PRESETS, type Vec2, lassoKinkLambdas, lassoZeroThreshold, solveLasso2D, solveRidge2D, quadraticGradient} from "@/lib/regularization";

export type Surface=[number,number,number];
export type Model={preset:string;a:Vec2;q:Surface;l:number;full:boolean};
const variants:Record<string,[Surface,Vec2,number]>={
  cross:[[1,.5,1],[1,-.2],.5],
  asym:[[1.2,1.08,1.2],[1.85,1.35],.95],
  sym:[[1.2,1.08,1.2],[1.5,1.5],.95],
  task:[[1.25,-.25,1.75],[.55,1.8],.15],
};
export const clamp=(v:number,min:number,max:number)=>Math.min(max,Math.max(min,v));
export const tidy=(v:number)=>Number(v.toFixed(10));
export function validQ([x,r,y]:Surface){
  return x>=.2&&x<=4&&y>=.2&&y<=4&&r*r<=x*y+8*Number.EPSILON*x*y;
}
export function readModel(p:URLSearchParams):Model{
  const id=p.get("preset")||"";
  const base=Object.values(REGULARIZATION_PRESETS).find(x=>x.id===id);
  const preset=base?.id??(Object.hasOwn(variants,id)?id:"diamond-corner");
  const d=base??REGULARIZATION_PRESETS["diamond-corner"];
  const [q,a,l]=variants[preset]??[[d.q11,d.q12,d.q22],d.ols,id===d.id?d.lambda:1];
  function param(k:string,fallback:number,min:number,max:number){
    const s=p.get(k)?.trim();
    return s&&+s>=min&&+s<=max?+s:fallback;
  }
  const custom=["q11","q12","q22"].map(k=>param(k,NaN,-4,4)) as Surface;
  const task=preset==="task";
  return {preset,a:task?a:[param("b1",a[0],-4,4),param("b2",a[1],-4,4)],
    q:!task&&validQ(custom)?custom:q,l:param("lambda",l,0,1000),
    full:p.has("view")?p.get("view")==="paths":preset==="cross"};
}
export function modelURL({preset,a,q,l,full}:Model,stage=false){
  const p=new URLSearchParams({preset,b1:String(a[0]),b2:String(a[1]),q11:String(q[0]),q12:String(q[1]),q22:String(q[2]),lambda:String(l),view:full?"paths":"geometry"});
  if(stage)p.set("stage","1");
  return "/lab/ridge-lasso-geometry?"+p;
}
export function trace(a:Vec2,q:Surface){
  const end=lassoZeroThreshold(a,...q),knots=lassoKinkLambdas(a,...q);
  const [x,c,y]=q,det=x*y-c*c;
  const neg=(v:Vec2)=>quadraticGradient(a,...q,v).map(z=>-z);
  const roots=neg([0,0]).map((g,i)=>{
    const t=-det*a[i]/g;
    return det>1e-12&&g!==0&&t>0?t:0;
  });
  const cap=Math.max(1,Math.ceil(end*11.6)/10,...roots.filter(v=>v<=900).map(v=>Math.ceil(11*v)/10));
  const ridge=(t:number):Vec2=>{
    const v=solveRidge2D(a,...q,t);
    // Snap only at the analytical root, within floating-point roundoff.
    for(const i of [0,1])if(roots[i]&&Math.abs(roots[i]-t)<=Number.EPSILON*8*Math.max(1,t))v[i]=0;
    return v;
  };
  const lasso=(t:number)=>solveLasso2D(a,...q,t);
  // Test each open active-set segment, including disjoint zero intervals.
  const cuts=[...new Set([0,...knots,end,cap])].sort((a,b)=>a-b);
  const off=[0,1].map(i=>{
    const ranges:Vec2[]=[];
    for(let j=1;j<cuts.length;j++){
      const u=cuts[j-1],v=cuts[j];
      if(Math.abs(lasso((u+v)/2)[i])>1e-10)continue;
      const last=ranges.at(-1);
      if(last&&last[1]===u)last[1]=v;
      else ranges.push([u,v]);
    }
    return ranges;
  });
  return {end,knots,cap,roots,ridge,lasso,neg,off};
}
export function alarms(p:number,sens:number,fpr:number,two=false){
  const n=100000, pos=n*p, neg=n-pos;
  const tp=tidy(pos*sens**(two?2:1)), fp=tidy(neg*fpr**(two?2:1));
  return {tp,fp,fn:tidy(pos-tp),tn:tidy(neg-fp),total:tidy(tp+fp),posterior:tp/(tp+fp)};
}
