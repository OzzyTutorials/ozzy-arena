import {canonical,exact,nextMove,perform,type Grid,type Move} from "@/lib/linear";
import {column,multiply,same} from "@/lib/matrices";

export const maps:Record<string,Grid>={
  "Identity":[["1","0"],["0","1"]],
  "Quarter turn":[["0","-1"],["1","0"]],
  "Half turn":[["-1","0"],["0","-1"]],
  "Shear":[["1","1"],["0","1"]],
  "Reflection":[["1","0"],["0","-1"]],
  "Stretch":[["2","0"],["0","1/2"]],
  "Double":[["2","0"],["0","2"]],
  "Projection":[["1","0"],["0","0"]],
  "Collapse":[["2","1"],["1","1/2"]],
  "Zero":[["0","0"],["0","0"]],
  "Nearly parallel":[["1","1"],["1","1.000001"]],
  "Fractional inverse":[["2","1"],["1","2"]]
};

export const modes=["Basis images","Composition","Inverses"] as const;
export type Mode=typeof modes[number];
export type Model={a:Grid;b:Grid;x:string[];mode:Mode};
export const initial:Model={a:maps["Quarter turn"],b:maps.Shear,x:["1","0"],mode:"Composition"};
const {rational,display,product,difference,plus}=exact;
const times=(s:string,t:string)=>product(rational(s),rational(t));
const negative=(s:string)=>display(difference(rational("0"),rational(s)));
export function numeric(s:string){
  const q=rational(s);
  return Number(q.n)/Number(q.d);
}
export function readModel(model:Model):Model {
  const parse=(v:string,label:string)=>{
    try{
      if(v.length>8 || Math.abs(numeric(v))>1000)throw new Error("Use up to 8 characters and magnitude at most 1,000.");
      return canonical(v);
    }catch(e){throw new Error(label+" · "+(e as Error).message);}
  };
  function read(g:Grid,label:string){
    if(g.length!==2||g.some(r=>r.length!==2))throw new Error("Expected a 2 × 2 matrix.");
    return g.map((row,i)=>row.map((s,j)=>parse(s,label+" ("+(i+1)+", "+(j+1)+")")));
  }
  if(model.x.length!==2)throw new Error("Expected two coordinates.");
  return {a:read(model.a,"A"),b:read(model.b,"B"),x:model.x.map((v,i)=>parse(v,"x"+(i+1))),mode:model.mode};
}

export function restore(params:URLSearchParams):Model{
  function matrix(key:string,defaultValue:Grid){
    const raw=params.get(key);
    if(raw===null)return defaultValue;
    const entries=raw.split(",");
    return [entries.slice(0,2),entries.slice(2)];
  }
  const m=params.get("view")??"composition";
  const mode=modes.find(name=>name.toLowerCase().startsWith(m)&&m.length>0);
  if(!mode || !["basis","composition","inverses"].includes(m))throw new Error("Choose a valid view.");
  const model={a:matrix("a",initial.a),b:matrix("b",initial.b),x:params.get("x")?.split(",")??initial.x,mode};
  readModel(model);
  return model;
}
export function pathFor(model:Model,stage:boolean){
  const q=new URLSearchParams({a:model.a.flat().join(","),b:model.b.flat().join(","),x:model.x.join(","),view:model.mode.split(" ")[0].toLowerCase()});
  if(stage)q.set("stage","1");
  return "/linear-algebra/transformations?"+q;
}
export const imageOf=(a:Grid,x:string[])=>column(multiply(a,x.map(v=>[v])),0);
export const tuple=(x:string[])=>"("+x.join(", ")+")";

export function analyzeMap(a:Grid){
  const [[p,q],[r,s]]=a;
  const det=difference(times(p,s),times(q,r));
  const determinant=display(det);
  if(!det.n){
    const row=a.find(line=>line.some(v=>rational(v).n));
    const kernel=row?[negative(row[1]),row[0]]:["1","0"];
    return {rank:row?1:0,determinant,inverse:null,kernel,condition:null};
  }
  const reciprocal={n:det.d,d:det.n};
  const inverse=[[s,negative(q)],[negative(r),p]].map(row=>row.map(t=>display(product(rational(t),reciprocal))));
  // Infinity-norm condition number. No determinant tolerance is used to decide rank.
  const norm=(m:Grid)=>Math.max(...m.map(line=>line.reduce((sum,v)=>sum+Math.abs(numeric(v)),0)));
  return {rank:2,determinant,inverse,kernel:null,condition:norm(a)*norm(inverse)};
}

export function composition(a:Grid,b:Grid,x:string[]){
  const ab=multiply(a,b),ba=multiply(b,a);
  const firstA=imageOf(a,x),firstB=imageOf(b,x);
  return {ab,ba,firstA,firstB,afterAB:imageOf(a,firstB),afterBA:imageOf(b,firstA),commute:same(ab,ba)};
}
export function shifted(x:string[],delta:string[]){
  return x.map((v,i)=>display(plus(rational(v),rational(delta[i]))));
}
export function inverseStart(a:Grid){
  return a.map((r,i)=>[...r,...maps.Identity[i]]);
}
export function suggestInverse(rows:Grid){
  // Only the left block can supply pivots during [A | I] reduction.
  return nextMove(rows.map(row=>row.slice(0,2)));
}
export function inverseStep(rows:Grid,move:Move){
  return perform(rows,move);
}
export function checkInverse(a:Grid,candidate:Grid){
  const guess=candidate.map(row=>row.map(canonical));
  const left=multiply(a,guess),right=multiply(guess,a);
  for(const [name,m] of [["AC",left],["CA",right]] as const){
    for(let i=0;i<2;i++)for(let j=0;j<2;j++){
      const want=maps.Identity[i][j];
      if(m[i][j]!==want)return {ok:false,text:name+" at ("+(i+1)+", "+(j+1)+") is "+m[i][j]+". The identity needs "+want+". Recheck row "+(i+1)+" times column "+(j+1)+"."};
    }
  }
  return {ok:true,text:"Correct. Both AC and CA equal the identity, so C undoes A."};
}

export function checkImage(answer:string[],expected:string[],wrongOrder?:string[]){
  const v=answer.map(canonical);
  if(v.every((t,i)=>t===expected[i]))return "Correct. Both coordinates agree.";
  if(wrongOrder && wrongOrder.every((t,i)=>t===v[i]))return "That is the opposite order. For BA, apply A first and then B.";
  const i=v[0]!==expected[0]?1:2;
  return "Recheck coordinate "+i+". Multiply row "+i+" of the final map by the vector entering that step, including both signs.";
}

// Geometry is approximate. Only recognized rotational presets take a circular path.
export function frame(target:number[],t:number,circular:boolean){
  if(t===1)return target;
  if(circular){
    const angle=Math.atan2(target[2]||0,target[0])*t;
    if(angle===Math.PI/2)return [0,-1,1,0];
    const c=Math.cos(angle),s=Math.sin(angle);
    return [c,-s,s,c];
  }
  return target.map((v,i)=>(i===0||i===3?1-t:0)+v*t);
}
