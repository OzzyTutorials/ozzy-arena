export const systems:Record<string,string[][]>={
  "First steps":[["1","2","3"],["2","3","5"]],
  "Redundant":[["1","2","3"],["2","4","6"]],
  "Contradiction":[["1","2","3"],["2","4","7"]],
  "Row swap":[["0","1","2"],["3","1","3"]],
  "Two free variables":[["1","2","-1","3"],["2","4","-2","6"]],
  "Homogeneous":[["1","2","-1","0"],["0","1","1","0"]],
  "Three unknowns":[["1","1","1","6"],["2","1","-1","1"],["1","-1","1","2"]],
  "Extra equation":[["1","0","3"],["0","1","1"],["1","1","4"]],
  "Zero rows":[["0","0","0"],["0","0","0"]]
};
// Each direction measures one pair of source values. Offsets are integer tenths.
export const rays = {
  xy: [1,1,0], yz: [0,1,1], xz: [1,0,1],
} as const;
export type Ray = keyof typeof rays;
export const scanPlans:Record<string, {rays:Ray[];offset:number}> = {
  "Two readings": {rays:["xy","yz"],offset:0},
  Repeat: {rays:["xy","yz","xy"],offset:0},
  Independent: {rays:["xy","yz","xz"],offset:0},
  Conflict: {rays:["xy","yz","xy"],offset:10},
  "Noisy repeat": {rays:["xy","yz","xz","xy"],offset:1},
  "Noisy third": {rays:["xy","yz","xz"],offset:1},
};
export const scannerModes=["Two readings","Repeat","Independent","Conflict","Noisy repeat"];
export function measurements(values:number[],directions:Ray[],offset:number){
  if(values.length!==3 || values.some(v=>!Number.isInteger(v)||v<0||v>9) ||
    directions.length<1 || directions.length>4 || directions.some(d=>!Object.hasOwn(rays,d)) ||
    !Number.isInteger(offset) || Math.abs(offset)>10)throw new Error("Invalid scanner settings.");
  return directions.map((dir,i)=>{
    const row=rays[dir];
    const sum=row.reduce<number>((s,c,j)=>s+c*values[j],0);
    const tenths=10*sum+(i===directions.length-1?offset:0);
    return [...row.map(String),String(tenths/10)];
  });
}
export function scanner(mode:string,values:number[]){
  const {rays,offset}=scanPlans[mode];
  return measurements(values,rays,offset);
}

export function exercise(seed:number){
  const a=1+seed%4,b=1+Math.floor(seed/4)%5,c=1+Math.floor(seed/20)%3;
  const first=[1,a,b], second=[c,c*a,c*b];
  switch(seed%7){
    case 0:second[1]++;break;
    case 1:second[2]++;break;
    case 2:return [[0,a,b],first].map(r=>r.map(String));
    case 3:return [[1,a,-c,b],[0,b,1,c]].map(r=>r.map(String));
    case 4:return [[1,a,b,0],[c,1,-a,0]].map(r=>r.map(String));
    case 5:return [first,[0,1,c],[1,a+1,b+c]].map(r=>r.map(String));
  }
  return [first,second].map(r=>r.map(String));
}
