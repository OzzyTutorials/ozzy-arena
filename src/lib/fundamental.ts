import {canonical,inspect,type Grid,type Pair} from "@/lib/linear";
import {column,dot,transpose} from "@/lib/matrices";
import {analyze,system,tuple,redundancy} from "@/lib/bases";
import {createRng} from "@/lib/prng";

export const fundamentalPath="/linear-algebra/fundamental-subspaces";
export const examples:Record<string,Grid>={
  "Wide":[["1","2","-1"],["2","4","-2"]],
  "Tall":[["1","0"],["0","1"],["1","1"]],
  "Onto":[["1","2","0"],["0","0","1"]],
  "Skipped pivot":[["0","2","1"],["0","1","2"],["0","3","3"]],
  "Invertible":[["2","-1"],["1","2"]],
  "Zero":[["0","0"],["0","0"],["0","0"]],
  "Small change":[["1","1"],["1","1.000001"]]
};

export function readMatrix(raw:Grid){
  const m=raw.length,n=raw[0]?.length;
  if(!m||!n||m>4||n>4||raw.some(row=>row.length!==n))
    throw new Error("Use a rectangular matrix with 1 to 4 rows and columns.");
  return raw.map((row,i)=>row.map((s,j)=>{
    try{
      if(s.length>8)throw new Error("Use up to 8 characters.");
      return canonical(s);
    }catch(e){throw new Error("Row "+(i+1)+", column "+(j+1)+". "+(e as Error).message)}
  }));
}

export const spaces={
  row:"Row space",kernel:"Null space",image:"Column space",left:"Left null space"
};
export type Space=keyof typeof spaces;
export const partner:Record<Space,Space>={row:"kernel",kernel:"row",image:"left",left:"image"};

function reduce(a:Grid){
  const result=inspect(a.map(row=>[...row,"0"]));
  return {...result,rref:result.rref.map(row=>row.slice(0,-1))};
}

// A and Aᵀ act on column vectors. Store a basis as a list of coordinate tuples.
export function fourSpaces(a:Grid){
  const m=a.length,n=a[0].length;
  const at=transpose(a),forward=reduce(a),backward=reduce(at);
  const rank=forward.rank;
  const bases:Record<Space,Grid>={
    row:forward.rref.slice(0,rank),
    kernel:forward.directions,
    image:forward.pivotCols.map(j=>column(a,j)),
    left:backward.directions
  };
  return {a,m,n,rank,forward,backward,bases};
}
export type Study=ReturnType<typeof fourSpaces>;

export function membership(study:Study,space:Space,entries:string[]){
  const {bases,m,n}=study;
  const size=space==="row"||space==="kernel"?n:m;
  if(entries.length!==size)throw new Error("This space requires "+size+" entries.");
  const v=entries.map(canonical);
  // A nonzero pairing with a single vector in the complementary space
  // certifies nonmembership, including for an inconsistent right-hand side.
  const other=partner[space];
  for(const witness of bases[other]){
    const value=dot(witness,v).value;
    if(value!=="0"){
      const obstruction=space==="image"?" Since yᵀA = 0, any reachable b must have yᵀb = 0. Here y = "+tuple(witness)+", so Ax = b is inconsistent.":"";
      return {ok:false as const,witness,value,message:"Outside. The "+spaces[other].toLowerCase()+" vector "+tuple(witness)+" has dot product "+value+" with "+tuple(v)+". Every member must give zero."+obstruction};
    }
  }
  const coefficients=inspect(system(bases[space],v)).base;
  if(!coefficients)throw new Error("Could not reconstruct the vector in this basis.");
  const how=coefficients.length?"Its coefficients in the displayed basis are "+tuple(coefficients)+".":"Only zero belongs here. Its expansion is the empty sum.";
  const extra=space==="image"?" One solution of Ax = b is x = "+tuple(study.a[0].map((_,j)=>coefficients[study.forward.pivotCols.indexOf(j)]??"0"))+".":"";
  return {ok:true as const,coefficients,message:"Inside. "+how+extra};
}

export function columnChoice(study:Study,indices:number[],reduced:boolean){
  const {a,n,m,rank,forward}=study;
  if(indices.some(i=>!Number.isInteger(i)||i<0||i>=n)||new Set(indices).size!==indices.length)
    throw new Error("Choose distinct column positions.");
  const list=indices.map(j=>column(reduced?forward.rref:a,j));
  const names=indices.map(j=>(reduced?"R":"A")+(j+1));
  for(const [i,v] of list.entries()){
    const test=membership(study,"image",v);
    if(!test.ok)return {ok:false,message:names[i]+" = "+tuple(v)+" is outside Col(A). Its dot product with "+tuple(test.witness)+" in the left null space is "+test.value+". Use pivot positions to return to the original columns."};
  }
  const {dimension,relation}=analyze(list,m);
  if(relation)return {ok:false,message:"These columns are dependent. "+redundancy(relation,names)+" Keep one column for each independent direction."};
  if(dimension<rank){
    const missing=study.bases.image.find(v=>!inspect(system(list,v)).base)!;
    const count=rank-dimension;
    return {ok:false,message:"Independent so far. The span misses "+tuple(missing)+". Add "+count+" more "+(count===1?"column":"columns")+", each outside the span of the previous choices."};
  }
  if(!rank)return {ok:true,message:"Correct. The empty list is a basis for the zero column space. Any zero column would introduce dependence."};
  const why=rank===1?"The selected vector is nonzero and lies in Col(A). It spans the entire line because the rank is 1.":
    "All "+rank+" selected columns lie in Col(A) and are independent. They span because dim Col(A) = "+rank+".";
  return {ok:true,message:"A basis. "+why+(reduced?" Using the reduced matrix works here because the column space is unchanged.":"")};
}

export function operationEffect(study:Study,rows:boolean){
  const changed=rows?study.forward.rref:transpose(study.backward.rref);
  const candidates=rows?transpose(changed):changed;
  const space=rows?"image":"row";
  for(const [i,v] of candidates.entries()){
    const test=membership(study,space,v);
    if(!test.ok)return {changed,same:false,explanation:"The new "+(rows?"column ":"row ")+(i+1)+" = "+tuple(v)+" lies outside the original "+spaces[space].toLowerCase()+". Its dot product with "+tuple(test.witness)+" in the "+spaces[partner[space]].toLowerCase()+" is "+test.value+"."};
  }
  return {changed,same:true,explanation:"Every new "+(rows?"column":"row")+" belongs to the original "+spaces[space].toLowerCase()+". The dimensions agree, so the spaces coincide in this example."};
}

// Construct A = u vᵀ. All diagram arithmetic stays integral for integer sliders.
export const directions:Pair[]=[[1,1],[1,0],[1,-1],[0,1]];
// With |s|, |t|, |h| ≤ 2, a target coordinate can reach 2·2 + 2.
export const planeLimit=6;
const perp=([x,y]:Pair):Pair=>[-y,x];
const scale=(k:number,[x,y]:Pair):Pair=>[k*x,k*y];
const add=([x,y]:Pair,[p,q]:Pair):Pair=>[x+p,y+q];
const inner=([a,b]:Pair,[c,d]:Pair)=>a*c+b*d;
export function experiment(v:Pair,u:Pair,s:number,t:number,h:number){
  const a=u.map(k=>scale(k,v).map(String));
  const z=perp(v),w=perp(u);
  const visible=scale(s,v),x=add(visible,scale(t,z));
  const output=scale(inner(v,x),u),b=add(output,scale(h,w));
  return {a,z,w,visible,x,output,b,obstruction:inner(w,b)};
}

export function rankQuestion(index:number){
  const rng=createRng("subspaces-"+index);
  const m=rng.int(1,7),n=rng.int(1,7),r=rng.int(0,Math.min(m,n));
  const start="A is "+m+" × "+n+" with rank "+r+". ";
  const items=[
    [start+"What is its nullity?",n-r,"Count input coordinates, then subtract the number of pivots.","Each pivot fixes one variable in Ax = 0. The other "+(n-r)+" variables are free."],
    [start+"What is the left nullity?",m-r,"Apply rank–nullity to Aᵀ. How many inputs does it take?","Aᵀ has "+m+" columns and rank "+r+". Its kernel therefore has dimension "+(m-r)+"."],
    ["A is "+m+" × "+n+" with nullity "+(n-r)+". What is its rank?",r,"The input dimension equals rank plus nullity.","Of the "+n+" variables, "+(n-r)+" are free. The remaining "+r+" are pivot variables."],
    ["What is the largest possible rank of a "+m+" × "+n+" matrix?",Math.min(m,n),"Each pivot needs its own row and column.","Use ones along the main diagonal and zeros elsewhere to achieve the smaller of "+m+" and "+n+"."],
    [start+"How many vectors are in a basis of its row space?",r,"Count nonzero rows in reduced echelon form.","Each nonzero reduced row has its own pivot. The number of such rows equals the column rank."],
    [start+"Ax = b is consistent. How many free parameters describe all solutions?",n-r,"Compare any two solutions by subtracting them.","Start with one solution and add any vector in N(A). This gives exactly "+(n-r)+" independent parameters."],
    [start+"How many independent linear conditions must b satisfy for Ax = b to be consistent?",m-r,"Each left null direction gives a condition on b.","Take a basis of N(Aᵀ). The dot product of b with each basis vector must vanish, giving "+(m-r)+" independent conditions."],
    [start+"What is the dimension of the space containing all possible outputs, Col(A)?",r,"Count original pivot columns.","The original pivot columns form a basis for all reachable outputs. Their number is the rank."]
  ] as const;
  const [prompt,value,hint,reason]=items[index%items.length];
  return {prompt,answer:String(value),hint,reason,count:items.length};
}
