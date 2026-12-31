import {canonical, checkPoint, exact, inspect, readSystem, type Grid} from "@/lib/linear";
import {measurements, rays, scanPlans, type Ray} from "@/lib/systems";

export type Scan = {source:number[]; rays:Ray[]; offset:number};
export const startScan:Scan={source:[4,3,2],...scanPlans.Independent};
export const pairNames:Record<Ray,string>={xy:"x + y",yz:"y + z",xz:"x + z"};
export const variables=["x","y","z"];
export function restoreScan(params:URLSearchParams):Scan {
  const raw=params.get("source")??"4,3,2";
  const directions=params.get("rays")??"xy,yz,xz";
  const noise=params.get("offset")??"0";
  if(!/^\d,\d,\d$/.test(raw)||!/^([xyz]{2},){0,3}[xyz]{2}$/.test(directions)||!/^(-?[1-9]|-?10|0)$/.test(noise))
    throw new Error("Invalid scanner link.");
  const state={source:raw.split(",").map(Number),rays:directions.split(",") as Ray[],offset:Number(noise)};
  measurements(state.source,state.rays,state.offset);
  return state;
}
export function scanPath(scan:Scan,stage:boolean){
  const query=new URLSearchParams({source:scan.source.join(","),rays:scan.rays.join(","),offset:String(scan.offset)});
  if(stage)query.set("stage","1");
  return "/linear-algebra/scanner?"+query;
}
export function systemPath(rows:Grid,stage:boolean){
  const query=new URLSearchParams({matrix:rows.map(row=>row.join(",")).join(";"),mode:"Guided"});
  if(stage)query.set("stage","1");
  return "/linear-algebra/systems?"+query;
}

// Distinct pair rows form a subset of an invertible 3 × 3 matrix.
// Their sums can therefore be chosen independently. For each group the
// unweighted sum of squared errors is minimized at its arithmetic mean.
const {display,plus,product,difference,rational}=exact;
export function reconstruct(scan:Scan){
  const grid=readSystem(measurements(scan.source,scan.rays,scan.offset));
  const result=inspect(grid);
  const groups=Array.from(new Set(scan.rays),dir=>{
    const indices=scan.rays.flatMap((r,i)=>r===dir?[i]:[]);
    const readings=indices.map(i=>grid[i][3]);
    const sum=readings.map(rational).reduce(plus);
    const mean=display(product(sum,rational("1/"+indices.length)));
    return {dir,indices,readings,mean};
  });
  const conflict=groups.find(g=>new Set(g.readings).size>1);
  const fitted=inspect(groups.map(g=>[...rays[g.dir].map(String),g.mean]));
  const residuals=scan.rays.map((dir,i)=>display(difference(
    rational(groups.find(g=>g.dir===dir)!.mean),rational(grid[i][3]))));
  const squaredError=display(residuals.map(rational).map(v=>product(v,v)).reduce(plus));
  return {grid,result,groups,conflict,fitted,residuals,squaredError};
}

export function explainPrediction(scan:Scan,prediction:string){
  const {grid,result,conflict}=reconstruct(scan);
  const prefix=prediction===result.solutionType?"Correct. ":"Look again. ";
  if(conflict)return prefix+"The same pair "+pairNames[conflict.dir]+" must give different readings ("+conflict.readings.join(", ")+"). Subtract the conflicting rows to get zero equal to a nonzero number. No exact solution exists.";
  if(result.nullity){
    const repeated=grid.length>result.rank?"Repeating a pair adds no pivot. ":"";
    return prefix+repeated+"Only "+result.rank+" of the three columns have pivots. You can vary "+result.free.map(i=>variables[i]).join(" and ")+" freely, so infinitely many real triples fit.";
  }
  return prefix+"Three coefficient pivots and no contradiction determine one triple."+
    (scan.offset?" The last reading was shifted. An exact fit to these readings can differ from the source.":"");
}

export function checkReconstruction(scan:Scan,answer:string[]){
  const {grid,result}=reconstruct(scan);
  if(!result.base)return "No triple can satisfy every reading. Compare the repeated pair.";
  const point=answer.map(canonical);
  const issue=checkPoint(grid,point);
  if(issue)return issue+" Add the two indicated coordinates and leave out the one with coefficient 0.";
  if(result.nullity)return "Correct. This is one possible object. Add any multiple of ("+result.directions[0].join(", ")+") and all the readings stay fixed.";
  return "Correct. Every reading matches and the three pivots make this fit unique."+
    (scan.offset?" Reveal the source to see how a shifted reading changes the reconstruction.":"");
}

