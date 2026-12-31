import { canonical, exact, type Grid } from "@/lib/linear";

export const operations = {
  product: "AB", reverse: "BA", vector: "Ax", add: "A + B", subtract: "A − B",
  scale: "kA", transpose: "Aᵀ", rule: "(AB)ᵀ", compare: "A = B?"
};
export type Operation = keyof typeof operations;
export type Example = {a:Grid; b:Grid; op:Operation; k:string};
export const presets:Record<string,Example> = {
  "Rectangular":{a:[["1","2","-1"],["0","3","4"]],b:[["2","1"],["-1","0"],["3","2"]],op:"product",k:"2"},
  "Robot":{a:[["2","-1"],["1","2"]],b:[["2"],["1"]],op:"vector",k:"1/2"},
  "Order matters":{a:[["1","1"],["0","1"]],b:[["0","-1"],["1","0"]],op:"product",k:"2"},
  "One order only":{a:[["1","2","3"],["-1","0","2"]],b:[["1"],["2"],["3"]],op:"product",k:"1"},
  "Fractions":{a:[["1/3","-1/2"],["2","0"]],b:[["0.25","1/2"],["-2","3"]],op:"add",k:"-3/2"},
  "Batch scores":{a:[["2","3","1"],["4","1","0"]],b:[["1","0"],["0","2"],["-1","1"]],op:"product",k:"1"},
  "Transpose rule":{a:[["2","0","1"],["1","3","-2"]],b:[["1"],["-1"],["4"]],op:"rule",k:"2"},
  "Zero product":{a:[["1","0"],["0","0"]],b:[["0","0"],["0","1"]],op:"product",k:"0"}
};

export function grid(m:number,n:number,entry:(i:number,j:number)=>string):Grid {
  if(![m,n].every(v=>Number.isInteger(v) && v>=1 && v<=4)) throw new Error("Choose dimensions from 1 through 4.");
  return Array.from({length:m},(_,i)=>Array.from({length:n},(_,j)=>entry(i,j)));
}
export function resize(a:Grid,m:number,n:number){
  return grid(m,n,(i,j)=>a[i]?.[j]??"0");
}
export function readGrid(a:Grid,name="A"){
  const n=a[0]?.length;
  if(!n || a.some(r=>r.length!==n)) throw new Error(name+" needs equal row lengths.");
  return grid(a.length,n,(i,j)=>{
    try{
      if(a[i][j].length>12) throw new Error("Use at most 12 characters.");
      return canonical(a[i][j]);
    }catch(e){throw new Error(name+" ("+(i+1)+", "+(j+1)+"). "+(e as Error).message);}
  });
}
export const shape=(a:Grid)=>a.length+" × "+a[0].length;
export const column=(a:Grid,j:number)=>a.map(row=>row[j]);
export const transpose=(a:Grid)=>grid(a[0].length,a.length,(i,j)=>a[j][i]);
const {rational,product,plus,difference,display}=exact;
export function dot(row:string[],col:string[]){
  if(!row.length || row.length!==col.length) throw new Error("The row and column need the same number of entries.");
  const terms=row.map((v,k)=>product(rational(v),rational(col[k])));
  const partial:string[]=[];
  let total=rational("0");
  for(const term of terms){
    total=plus(total,term);
    partial.push(display(total));
  }
  return {terms:terms.map(display),partial,value:display(total)};
}
export function multiply(a:Grid,b:Grid){
  if(a[0].length!==b.length)throw new Error("The inner dimensions differ.");
  return grid(a.length,b[0].length,(i,j)=>dot(a[i],column(b,j)).value);
}
export function same(a:Grid,b:Grid){
  return shape(a)===shape(b) && a.every((row,i)=>row.every((v,j)=>canonical(v)===canonical(b[i][j])));
}
export function calculate({a,b,k,op}:Example){
  const unary=op==="scale" || op==="transpose";
  const A=readGrid(a), B=unary?[]:readGrid(b,op==="vector"?"x":"B");
  const left=op==="reverse"?B:A, right=op==="reverse"?A:B;
  const isProduct=["product","reverse","vector","rule"].includes(op);
  let out:Grid=[], intermediate:Grid=[], alternate:Grid=[];
  if(isProduct){
    if(op==="vector" && B[0].length!==1)throw new Error("x must have one column.");
    const n=left[0].length, m=right.length;
    if(n!==m)throw new Error("Undefined product. The inner dimensions differ. Each row of "+(op==="reverse"?"B":"A")+" has "+n+
      (n===1?" entry, but each column of ":" entries, but each column of ")+(op==="vector"?"x":op==="reverse"?"A":"B")+" has "+m+
      ". Match the left column count to the right row count.");
    intermediate=multiply(left,right);
    out=op==="rule"?transpose(intermediate):intermediate;
    if(op==="rule")alternate=multiply(transpose(B),transpose(A));
  }else if(op==="transpose")out=transpose(A);
  else if(op==="scale"){
    if(k.length>12)throw new Error("Use at most 12 characters for k.");
    const factor=rational(k);
    out=A.map(r=>r.map(v=>display(product(factor,rational(v)))));
  }else if(op==="compare"){
    // Equality is defined even for matrices of different sizes.
    out=A.map((row,i)=>row.map((v,j)=>v===B[i]?.[j]?"=":"≠"));
  }else{
    if(shape(A)!==shape(B))throw new Error("Match both dimensions. "+shape(A)+" and "+shape(B)+" have different entry positions.");
    out=A.map((row,i)=>row.map((v,j)=>display((op==="add"?plus:difference)(rational(v),rational(B[i][j])))));
  }
  return {A,B,left,right,isProduct,unary,out,intermediate,alternate};
}

// Hint at the first recognizable misconception without disclosing the answer.
export function predictCell(example:Example,data:ReturnType<typeof calculate>,i:number,j:number,raw:string){
  const {op,k}=example;
  const value=canonical(raw);
  if(value===data.out[i][j])return {ok:true,text:"Correct. Follow the highlighted entries to verify your calculation."};
  const retry=(text:string)=>({ok:false,text});
  const {A,B,left,right}=data;
  if(op==="transpose"){
    const clue=A[i]?.[j]===value?"You kept the original indices. ":"";
    return retry(clue+"Read row "+(j+1)+", column "+(i+1)+" of A. Transposition preserves the sign.");
  }
  if(data.isProduct){
    const [r,c]=op==="rule"?[j,i]:[i,j];
    const trace=dot(left[r],column(right,c));
    const prefix=op==="rule"?"For (AB)ᵀ, exchange the indices first. ":"";
    const missed=trace.partial.slice(0,-1).indexOf(value);
    if(missed>=0)return retry(prefix+"That matches the sum through term "+(missed+1)+". Continue with ("+left[r][missed+1]+") × ("+right[missed+1][c]+").");
    if(left[i]?.[j] && right[i]?.[j] && op!=="rule" &&
      value===display(product(rational(left[i][j]),rational(right[i][j]))))
      return retry("That matches entrywise multiplication. Instead pair every item in row "+(r+1)+" with the matching item in column "+(c+1)+" and sum the products.");
    return retry(prefix+"Pair row "+(r+1)+" of "+(op==="reverse"?"B":"A")+" with column "+(c+1)+" of "+(op==="reverse"?"A":op==="vector"?"x":"B")+". Start with ("+left[r][0]+") × ("+right[0][c]+") and include all "+trace.terms.length+" products.");
  }
  if(op==="scale")return retry("Multiply ("+k+") by ("+A[i][j]+"). Check the signs before multiplying the magnitudes.");
  const x=rational(A[i][j]),y=rational(B[i][j]);
  const calc="("+A[i][j]+") "+(op==="add"?"+":"−")+" ("+B[i][j]+"). ";
  if(x.d!==1n || y.d!==1n)return retry("Calculate "+calc+"Rewrite both fractions with a common denominator, then "+(op==="add"?"add":"subtract")+" the numerators.");
  if(op==="subtract" && y.n<0n)return retry("Calculate "+calc+"Subtracting a negative adds its opposite.");
  return retry("Calculate "+calc+"Keep the signs and work only at row "+(i+1)+", column "+(j+1)+".");
}

export function loadExample(params:URLSearchParams):Example{
  const op=params.get("op")??"product";
  if(!Object.hasOwn(operations,op))throw new Error("Unknown matrix operation.");
  function read(key:"a"|"b"){
    const raw=params.get(key);
    if(raw===null)return presets.Rectangular[key];
    if(raw.length>210)throw new Error("Shared matrix is too large.");
    const matrix=raw.split(";").map(row=>row.split(","));
    readGrid(matrix,key.toUpperCase());
    return matrix;
  }
  const k=params.get("k")??"2";
  if(k.length>12)throw new Error("Shared scalar is too long.");
  canonical(k);
  const a=read("a"), b=read("b");
  return {a,b:op==="vector"?resize(b,b.length,1):b,k,op:op as Operation};
}
export function matrixPath({a,b,op,k}:Example,stage:boolean){
  const encode=(g:Grid)=>g.map(r=>r.join(",")).join(";");
  const query=new URLSearchParams({op,a:encode(a),b:encode(b),k});
  if(stage)query.set("stage","1");
  return "/linear-algebra/matrices?"+query;
}

export type Puzzle={question:string;given:string;answer:string;hint:string;explain:string;choices?:string[]};
const print=(a:Grid)=>a.map(r=>"["+r.join(", ")+"]").join(" ");
export function puzzle(seed:number):Puzzle{
  let state=seed+17;
  function next(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state>>>8;}
  const entry=()=>String(next()%9-4);
  const m=2+next()%2,n=2+next()%3,p=1+next()%3;
  const a=grid(m,n,entry), b=grid(n,p,entry);
  const i=next()%m,j=next()%p;
  const row=a[i],col=column(b,j);
  const result=dot(row,col);
  const given="A = "+print(a)+"   B = "+print(b);
  const where="row "+(i+1)+", column "+(j+1);
  switch(seed%8){
    case 0:{
      const r=next()%2?n:n+1;
      return {question:"What is the shape of AB?",given:"A is "+m+" × "+n+" and B is "+r+" × "+p+".",
        answer:n===r?m+" × "+p:"Undefined",choices:Array.from(new Set([m+" × "+p,n+" × "+r,p+" × "+m,"Undefined"])),
        hint:"Compare the inner dimensions first. Keep the outside dimensions if the product exists.",
        explain:n===r?"The outer dimensions give "+m+" rows and "+p+(p===1?" column.":" columns."):"The row has "+n+" entries but the column has "+r+"."};
    }
    case 1:return {question:"Find the entry of AB at "+where+".",given,answer:result.value,
      hint:"Pair row "+(i+1)+" of A with column "+(j+1)+" of B.",
      explain:row.map((v,k)=>"("+v+")("+col[k]+")").join(" + ")+" = "+result.value};
    case 2:{
      const t=next()%n;
      return {question:"Find the entry of Aᵀ at row "+(t+1)+", column "+(i+1)+".",given:"A = "+print(a),answer:a[i][t],
        hint:"Exchange the two indices. Keep the sign.",
        explain:"Read row "+(i+1)+", column "+(t+1)+" of A."};
    }
    case 3:{
      const c=String(1+next()%4),x=entry(),d=entry(),e=entry();
      const total=dot([c,d],[x,e]).value;
      return {question:"Recover the missing entry x.",given:"["+c+", "+d+"] · [x, "+e+"]ᵀ = "+total,answer:x,
        hint:"Subtract the known product, then divide by "+c+".",explain:"x = ("+total+" − ("+d+")("+e+")) / "+c+" = "+x};
    }
    case 4:{
      const r=entry(),s=String(-1-next()%4);
      return {question:"Find the first entry of A − B.",given:"A = ["+r+", 2]   B = ["+s+", 1]",answer:String(Number(r)-Number(s)),
        hint:"Subtracting a negative adds its opposite.",explain:r+" − ("+s+") = "+(Number(r)-Number(s))};
    }
    case 5:return {question:"Which expression always equals (AB)ᵀ?",given:"A is 2 × 3 and B is 3 × 4.",answer:"BᵀAᵀ",
      choices:["AᵀBᵀ","BᵀAᵀ","BA"],hint:"The result must be 4 × 2. Check which inner dimensions match.",
      explain:"Bᵀ is 4 × 3 and Aᵀ is 3 × 2. Entry (i,j) pairs column i of B with row j of A."};
    case 6:{
      const x=entry(),k=String(-1-next()%4);
      return {question:"What is the second entry of kA?",given:"k = "+k+"   A = [1, "+x+"]",answer:String(Number(x)*Number(k)),
        hint:"Apply the scalar to every position. Two negative factors give a positive product.",
        explain:"The second entry is ("+k+")("+x+") = "+Number(x)*Number(k)+"."};
    }
    default:{
      const x=String(1+next()%3),y=String(1+next()%3);
      if(next()%2)return {question:"Do these matrices commute?",given:"A = [1, "+x+"] [0, 1]   B = [1, "+y+"] [0, 1]",
        choices:["Yes","No"],answer:"Yes",hint:"Calculate both products. Try adding the upper-right entries.",
        explain:"Both products are [1, "+(Number(x)+Number(y))+"] [0, 1]. The order does not matter for this pair."};
      return {question:"Do these matrices commute?",given:"A = [1, "+x+"] [0, 1]   B = [1, 0] ["+y+", 1]",
        choices:["Yes","No"],answer:"No",hint:"Compare the top-left entries of AB and BA.",
        explain:"AB starts with 1 + ("+x+")("+y+"), but BA starts with 1. One mismatch proves AB ≠ BA."};
    }
  }
}
export function grade(p:Puzzle,raw:string){
  let answer=raw;
  if(!p.choices){
    try{answer=canonical(raw);}catch(e){return {ok:false,text:(e as Error).message};}
  }
  const ok=answer===p.answer;
  return {ok,text:ok?"Correct. "+p.explain:p.hint};
}
