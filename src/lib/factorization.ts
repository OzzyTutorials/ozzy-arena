import {canonical, describeMove, exact, inspect, perform, type Grid, type Move} from "@/lib/linear";
import {column, grid, multiply, transpose} from "@/lib/matrices";
import {createRng} from "@/lib/prng";

export const factorPath="/linear-algebra/factorization";
const {rational,display,product,difference,divide}=exact;
const ratio=(x:string,y:string)=>display(divide(rational(x),rational(y)));
const neg=(x:string)=>display(difference(rational("0"),rational(x)));
export const identity=(n:number)=>grid(n,n,(i,j)=>i===j?"1":"0");
const copy=(a:Grid)=>a.map(r=>r.slice());
const swap=(a:Grid,i:number,j:number)=>{[a[i],a[j]]=[a[j],a[i]]};
const vector=(x:string[])=>x.map(s=>[s]);
const act=(a:Grid,x:string[])=>column(multiply(a,vector(x)),0);

export function elementary(n:number,m:Move) {
  const id=identity(n);
  const e=perform(id,m);
  const undo={...m,factor:m.kind==="scale"?ratio("1",m.factor):m.kind==="add"?neg(m.factor):"1"};
  return {e,undo,inverse:perform(id,undo)};
}

export const examples:Record<string,Grid>={
  "LU":[["4","2","0"],["2","5","2"],["0","2","3"]],
  "Negative multiplier":[["4","2"],["-2","3"]],
  "First swap":[["0","2","1"],["2","1","0"],["1","1","1"]],
  "Late swap":[["4","2","0"],["2","1","1"],["1","3","2"]],
  "Two swaps":[["0","1","1"],["0","0","2"],["3","1","0"]],
  "Singular":[["1","2","3"],["2","4","6"],["0","1","1"]],
  "Empty column":[["0","2","3"],["0","1","1"],["0","0","1"]],
  "Tiny pivot":[["0.000001","1"],["1","1"]],
  "Two by two":[["2","1"],["1","3"]]
};
export function generated(seed:number) {
  const rng=createRng("factor-"+seed);
  return grid(3,3,()=>String(rng.int(-5,5)));
}

type Action="start"|"swap"|"eliminate"|"skip"|"blocked";
export type Frame={
  p:Grid;l:Grid;u:Grid;action:Action;k:number;i:number;title:string;why:string;
  multiplier?:string;
};

// Invariant after every step: P A = L U, with U the current working matrix.
// Only the completed prefix of L follows a row interchange.
export function factor(input:Grid,pivot=true) {
  const n=input.length;
  if((n!==2 && n!==3)||input.some(row=>row.length!==n))
    throw new Error("Use a square matrix of order 2 or 3.");
  const a=input.map(row=>row.map(canonical));
  const p=identity(n), l=identity(n), u=copy(a);
  const frames:Frame[]=[];
  let swaps=0;
  function save(action:Action,k:number,i:number,title:string,why:string,multiplier?:string) {
    frames.push({action,k,i,title,why,multiplier,p:copy(p),l:copy(l),u:copy(u)});
  }
  save("start",0,0,"Start with P = L = I","Work down each pivot column. W starts as A and becomes U when elimination finishes.");
  for(let k=0;k<n;k++){
    let best=k;
    for(let i=k+1;i<n;i++){
      const x=rational(u[i][k]),y=rational(u[best][k]);
      if(difference(product(x,x),product(y,y)).n>0n)best=i;
    }
    if(u[best][k]==="0"){
      save("skip",k,k,"No pivot in column "+(k+1),"All remaining entries here are zero. Skip this column without dividing. The square matrix is singular, but triangular factors are still possible.");
      continue;
    }
    if(!pivot && u[k][k]==="0"){
      save("blocked",k,best,"A zero pivot blocks this order","Row "+(best+1)+" has a nonzero entry below this pivot. Turn on partial pivoting. A blocked step alone does not establish singularity.");
      break;
    }
    if(pivot && best!==k){
      const chosen=u[best][k];
      swap(p,k,best); swap(u,k,best); swaps++;
      for(let j=0;j<k;j++) [l[k][j],l[best][j]]=[l[best][j],l[k][j]];
      save("swap",k,best,"R"+(k+1)+" ↔ R"+(best+1),
        "Choose "+chosen+", largest in absolute value among the remaining entries of column "+(k+1)+". Swap these rows in P and W."+
        (k?" The earlier multipliers in "+(k===1?"column 1":"the first "+k+" columns")+" of L follow their rows. Keep the unit diagonal fixed.":""));
    }
    for(let i=k+1;i<n;i++){
      const entry=u[i][k],base=u[k][k];
      if(entry==="0")continue;
      const m=ratio(entry,base);
      l[i][k]=m;
      u[i]=u[i].map((s,j)=>display(difference(rational(s),product(rational(m),rational(u[k][j])))));
      save("eliminate",k,i,"R"+(i+1)+" ← R"+(i+1)+" − ("+m+") R"+(k+1),
        "Divide ("+entry+") by ("+base+") to get m = "+m+". Store m in L at ("+(i+1)+", "+(k+1)+"). Subtract m copies of the pivot row to make the entry zero.",m);
    }
  }
  const last=frames[frames.length-1];
  return {a,frames,swaps,complete:last.action!=="blocked",last};
}
export type Factorization=ReturnType<typeof factor>;

function triangular(t:Grid,b:string[],lower:boolean) {
  const x=Array(t.length).fill("0") as string[];
  const steps:string[]=[];
  const variable=lower?"y":"x";
  for(let r=0;r<t.length;r++){
    const i=lower?r:t.length-1-r;
    let rhs=rational(b[i]),formula=b[i];
    for(let j=0;j<t.length;j++){
      if((lower?j<i:j>i) && t[i][j]!=="0"){
        rhs=difference(rhs,product(rational(t[i][j]),rational(x[j])));
        formula+=" − ("+t[i][j]+")("+x[j]+")";
      }
    }
    x[i]=ratio(display(rhs),t[i][i]);
    steps.push(variable+(i+1)+" = ("+formula+") / ("+t[i][i]+") = "+x[i]);
  }
  return {x,steps};
}

export function solveFactors(f:Factorization,raw:string[]) {
  if(!f.complete)throw new Error("Enable pivoting to finish the factorization first.");
  if(raw.length!==f.a.length)throw new Error("Match the length of b to the matrix.");
  const b=raw.map(canonical);
  const {p,l,u}=f.last;
  const pb=act(p,b);
  const forward=triangular(l,pb,true);
  if(u.some((r,i)=>r[i]==="0")){
    // A zero diagonal need not be a zero row. Classify the full system.
    const result=inspect(u.map((row,i)=>[...row,forward.x[i]]));
    return {pb,forward,back:null,check:null,singular:result};
  }
  const back=triangular(u,forward.x,false);
  return {pb,forward,back,check:act(f.a,back.x),singular:null};
}

export function composeMoves(a:Grid,first:Move,second:Move) {
  const one=elementary(a.length,first), two=elementary(a.length,second);
  const after=multiply(one.e,a);
  const combined=multiply(two.e,one.e);
  return {one,two,after,combined,final:multiply(two.e,after),
    reverse:multiply(one.e,multiply(two.e,a)),right:multiply(a,one.e),
    undo:multiply(one.inverse,two.inverse),labels:[describeMove(first),describeMove(second)]};
}

export function unpermute(f:Factorization){
  return multiply(transpose(f.last.p),multiply(f.last.l,f.last.u));
}
