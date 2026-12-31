import {canonical,exact,inspect,type Grid} from "@/lib/linear";
import {dot,multiply} from "@/lib/matrices";
import {analyzeMap,imageOf} from "@/lib/transformations";
import {createRng} from "@/lib/prng";

export const basesPath="/linear-algebra/bases";
export const tuple=(v:string[])=>"("+v.join(", ")+")";
const {rational,display,divide,difference}=exact;
const zero=(n:number)=>Array.from({length:n},()=>"0");
const nonzero=(s:string)=>s!=="0";

// Public inputs are LISTS of vectors. Put each vector in a column only
// when assembling the linear system. The empty list needs an ambient size.
export function system(list:Grid,target:string[]){
  if(!target.length || list.some(v=>v.length!==target.length))
    throw new Error("Each vector must have the same number of entries as the target.");
  return target.map((x,i)=>[...list.map(v=>canonical(v[i])),canonical(x)]);
}
export function analyze(list:Grid,size:number){
  const reduced=inspect(system(list,zero(size)));
  const relation=reduced.directions[0]??null;
  return {independent:!relation,relation,dimension:reduced.rank,reduced};
}
export function combination(list:Grid,c:string[],size:number){
  if(c.length!==list.length)throw new Error("Supply one coefficient per vector.");
  if(!list.length)return zero(size);
  return system(list,zero(size)).map(row=>dot(row.slice(0,-1),c).value);
}
function read(values:string[]){
  return values.map(s=>{
    if(s.length>18)throw new Error("Use at most 18 characters per entry.");
    return canonical(s);
  });
}
export function checkRelation(list:Grid,raw:string[],size:number){
  try{
    const c=read(raw);
    const sum=combination(list,c,size);
    if(!c.some(nonzero))return {ok:false,message:"The zero coefficients work for every list. At least one coefficient must be nonzero to show dependence."};
    const j=sum.findIndex(nonzero);
    if(j!==-1)return {ok:false,message:"The combination gives "+tuple(sum)+". Entry "+(j+1)+" is "+sum[j]+". Make every entry zero at the same time."};
    return {ok:true,message:"Valid relation. The coefficients "+tuple(c)+" give "+tuple(sum)+". "+redundancy(c)};
  }catch(e){return {ok:false,message:(e as Error).message}}
}

// Solve the relation for the last vector with nonzero coefficient.
export function redundancy(c:string[],names=c.map((_,j)=>"v"+(j+1))){
  const i=c.reduce((last,s,j)=>nonzero(s)?j:last,-1);
  if(i<0)throw new Error("A zero relation does not justify removing a vector.");
  const terms=c.flatMap((s,j)=>{
    if(!nonzero(s)||i===j)return [];
    const factor=display(divide(difference(rational("0"),rational(s)),rational(c[i])));
    return ["("+factor+")"+names[j]];
  });
  return names[i]+" = "+(terms.join(" + ")||"0")+". Removing "+names[i]+" preserves the span.";
}

export const lists:Record<string,Grid>={
  "Three directions":[["2","1"],["-1","2"],["1","3"]],
  "Two directions":[["2","1"],["-1","2"]],
  "Opposite":[["2","-2"],["-1","1"]],
  "Repeated":[["1","2"],["1","2"]],
  "Zero vector":[["2","1"],["0","0"]],
  "Almost parallel":[["3","2"],["2","1"]]
};

type Kit={name:string;description:string;size:number;pool:Grid;generators:Grid;labels?:string[];outside:string};
export const kits:Kit[]=[
  {name:"Plane in ℝ³",description:"W = {(x, y, z) ∈ ℝ³ : z = x + y}. Build a basis for W using only members of W.",size:3,
    pool:[["1","0","1"],["2","0","2"],["0","1","1"],["1","1","2"],["0","0","1"]],
    generators:[["1","0","1"],["0","1","1"]],outside:"Check z = x + y."},
  {name:"ℝ³",description:"The target is all real triples.",size:3,
    pool:[["1","0","1"],["0","1","1"],["1","1","2"],["0","0","1"],["1","-1","0"]],
    generators:[["1","0","0"],["0","1","0"],["0","0","1"]],outside:""},
  {name:"Polynomials",description:"W = P₂, all real polynomials of degree at most 2, including zero. Read coefficients in the order 1, t, t².",size:3,
    pool:[["1","0","0"],["0","1","0"],["1","1","0"],["1","2","1"],["0","0","1"]],
    labels:["1","t","1 + t","(1 + t)²","t²"],generators:[["1","0","0"],["0","1","0"],["0","0","1"]],outside:""},
  {name:"Symmetric matrices",description:"W consists of symmetric real 2 × 2 matrices. Read entries across the first row, then the second.",size:4,
    pool:[["1","0","0","0"],["0","1","1","0"],["0","0","0","1"],["1","0","0","1"],["0","1","0","0"]],
    generators:[["1","0","0","0"],["0","1","1","0"],["0","0","0","1"]],outside:"The two off-diagonal entries must agree."},
  {name:"Zero space",description:"W = {0} inside ℝ². Consider whether you need any vectors.",size:2,
    pool:[["0","0"],["1","0"],["0","1"]],generators:[],outside:"Only the zero vector belongs."}
];

export function selection(kit:Kit,indices:number[]){
  if(new Set(indices).size!==indices.length||indices.some(i=>!Number.isInteger(i)||!kit.pool[i]))
    throw new Error("Select distinct cards from this collection.");
  const list=indices.map(i=>kit.pool[i]);
  const names=indices.map(i=>String.fromCharCode(65+i));
  const outside=list.findIndex(v=>!inspect(system(kit.generators,v)).base);
  const {dimension,relation,independent,reduced}=analyze(list,kit.size);
  const keep=reduced.pivotCols.map(j=>indices[j]);
  const missing=kit.generators.find(v=>!inspect(system(list,v)).base);
  const basis=outside<0 && independent && !missing;
  const feedback:string[]=[];
  if(outside>=0)feedback.push(names[outside]+" lies outside W. "+kit.outside+" A basis for W must consist of members of W.");
  if(relation)feedback.push("The coefficients "+tuple(relation)+" in the order "+names.join(", ")+" give zero. "+redundancy(relation,names));
  if(missing)feedback.push("Your span misses "+tuple(missing)+" in W. Add a member of W outside your current span.");
  if(basis)feedback.push(list.length?"A basis. Every member of W now has a unique expansion in your chosen vectors.":"The empty list is independent and its empty sum is zero. It is the basis of {0}.");
  return {list,names,dimension,relation,independent,missing,outside,basis,feedback,keep,reduced};
}

export const frames:Record<string,Grid>={
  "Standard":[["1","0"],["0","1"]],
  "Shear":[["1","1"],["0","1"]],
  "Diagonals":[["1","-1"],["1","1"]],
  "Oblique":[["2","-1"],["1","2"]],
  "Reversed":[["0","1"],["1","0"]],
  "Collapsed":[["1","2"],["1","2"]]
};

export function coordinates(b:Grid,x:string[]){
  if(b.length!==2||b.some(r=>r.length!==2)||x.length!==2)throw new Error("Choose a planar frame and a pair.");
  const result=inspect(b.map((r,i)=>[...r.map(canonical),canonical(x[i])]));
  return {values:result.base,ambiguity:result.directions[0]??null,inverse:analyzeMap(b).inverse,reduced:result};
}
export function changeOfBasis(b:Grid,c:Grid,x:string[]){
  const source=coordinates(b,x),target=coordinates(c,x);
  const map=source.inverse&&target.inverse?multiply(target.inverse,b):null;
  return {source,target,map};
}
export function checkCoordinates(b:Grid,x:string[],raw:string[]){
  try{
    if(raw.length!==2)throw new Error("Enter two coefficients.");
    const pair=read(raw);
    const result=imageOf(b,pair);
    const wrong=result.findIndex((s,i)=>s!==canonical(x[i]));
    if(wrong!==-1)return {ok:false,message:"Your coefficients reconstruct "+tuple(result)+" instead of "+tuple(x)+". Check row "+(wrong+1)+" of the frame matrix against entry "+(wrong+1)+" of x."};
    return {ok:true,message:"The combination reconstructs x exactly. "+(analyzeMap(b).inverse?
      "The two independent columns make this the unique coordinate pair.":"The columns are dependent, so this is one representation among infinitely many.")};
  }catch(e){return {ok:false,message:(e as Error).message}}
}

export function dimensionTask(index:number){
  const rng=createRng("dimension-"+index);
  const n=rng.int(2,7),m=rng.int(2,5),k=rng.int(1,n-1);
  const space="ℝ"+"⁰¹²³⁴⁵⁶⁷"[n];
  const questions=[
    ["What is the dimension of P"+"₀₁₂₃₄₅₆₇"[n]+", the space of real polynomials of degree at most "+n+"?",n+1,
      "Remember the constant coefficient.","The powers from t⁰ through t"+"⁰¹²³⁴⁵⁶⁷"[n]+" span by expansion. Comparing coefficients proves independence."],
    ["How many matrices form a basis of the space of all real "+m+" × "+n+" matrices?",m*n,
      "Count the freely chosen entries.","The matrices with one 1 and all other entries 0 span by adding entries separately. Comparison at each position proves independence."],
    ["A real "+n+" × "+n+" matrix is symmetric. What is the dimension of the space of all such matrices?",n*(n+1)/2,
      "Count the diagonal once and each mirrored pair once.","There are "+n+" diagonal entries and "+(n*(n-1)/2)+" pairs above and below the diagonal. Each choice has its own independent matrix pattern."],
    ["In "+space+", consider vectors whose entries sum to zero. What is the dimension of this subspace?",n-1,
      "The last entry is determined by the others.","Choose the first "+(n-1)+" entries freely. Each corresponding basis vector has 1 in that position, −1 in the last position and zeros elsewhere."],
    ["A space has dimension "+n+". How many vectors must you add to an independent list of "+k+" vectors to extend it to a basis?",n-k,
      "Each new vector must lie outside the current span.","Adding one vector outside the span preserves independence. Continue until there are "+n+" independent vectors, which then span."],
    ["A spanning list of "+(n+m)+" vectors belongs to a space of dimension "+n+". How many vectors must you remove to leave a basis?",m,
      "Remove redundant vectors, one at a time.","Delete a vector expressed by the remaining ones at each step. A basis has exactly "+n+" members. Arbitrary deletions may destroy spanning."],
    ["A nonzero vector v belongs to "+space+". What is the dimension of span{v, "+m+"v, −v, 0}?",1,
      "Count independent directions rather than listed vectors.","Every listed vector is a multiple of v, and v alone is independent because it is nonzero."],
    ["Let W be the subspace containing only the zero vector in "+space+". What is dim W?",0,
      "A list containing the zero vector is dependent.","The empty list spans {0} and has no nontrivial dependence relation. Its length is zero."]
  ] as const;
  const [prompt,value,hint,reason]=questions[index%questions.length];
  return {prompt,answer:String(value),hint,reason,count:questions.length};
}
