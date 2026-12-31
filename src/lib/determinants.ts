import { canonical, exact, type Grid } from "@/lib/linear";
import { grid, multiply, transpose } from "@/lib/matrices";
import { analyzeMap } from "@/lib/transformations";
import { createRng } from "@/lib/prng";

export const determinantPath = "/linear-algebra/determinants";
const { rational, display, product, plus } = exact;
const times = (a:string,b:string) => display(product(rational(a),rational(b)));
const sum = (a:string,b:string) => display(plus(rational(a),rational(b)));
const neg = (a:string) => times("-1",a);
export const magnitude = (s:string) => s.startsWith("-") ? s.slice(1) : s;

// All workshop matrices are small. Keep the expansion, signs and answers exact
// throughout. Only the drawings convert coordinates to floating point.
function check(a:Grid) {
  if (!a.length || a.length>3 || a.some(row=>row.length!==a.length))
    throw new Error("Use a square matrix of order 1, 2 or 3.");
}
export function det(a:Grid):string {
  check(a);
  if (a.length===1) return canonical(a[0][0]);
  if (a.length===2) return sum(times(a[0][0],a[1][1]),neg(times(a[0][1],a[1][0])));
  return expansion(a,"row",0).value;
}
export function cofactor(a:Grid,i:number,j:number) {
  check(a);
  if (a.length===1 || !Number.isInteger(i) || !Number.isInteger(j) || a[i]?.[j]===undefined)
    throw new Error("Select an entry in a 2 × 2 or 3 × 3 matrix.");
  const sub = a.filter((_,r)=>r!==i).map(row=>row.filter((_,c)=>c!==j));
  const minor = det(sub), sign = (i+j)%2 ? "−" : "+";
  const signed = sign==="−" ? neg(minor) : minor;
  return {i,j,sub,minor,sign,signed,entry:a[i][j],term:times(a[i][j],signed)};
}
export function expansion(a:Grid,axis:"row"|"column",index:number) {
  check(a);
  const parts = a.map((_,k)=>axis==="row" ? cofactor(a,index,k) : cofactor(a,k,index));
  return {parts,value:parts.reduce((s,p)=>sum(s,p.term),"0")};
}

export const planeCases:Record<string,Grid> = {
  "Start":[["2","-1"],["1","2"]],
  "Unit square":[["1","0"],["0","1"]],
  "Shear":[["1","2"],["0","1"]],
  "Reflect":[["1","0"],["0","-1"]],
  "Flatten":[["2","1"],["1","0.5"]],
  "Zero map":[["0","0"],["0","0"]]
};
export const spaceCases:Record<string,Grid> = {
  "Start":[["2","1","0"],["0","2","1"],["1","0","2"]],
  "Unit cube":[["1","0","0"],["0","1","0"],["0","0","1"]],
  "Triangular":[["2","1","-1"],["0","-2","1"],["0","0","3"]],
  "Coplanar":[["1","0","1"],["0","1","1"],["1","1","2"]],
  "Swap required":[["0","1","2"],["1","2","0"],["0","1","1"]]
};
export const swapColumns = (a:Grid) => a.map(([x,y,...tail])=>[y,x,...tail]);

// Predict one change at a time, always relative to the original matrix.
export const ruleNames = ["Swap rows","Scale one row","Add a multiple","Scale all","Transpose","Product","Inverse"] as const;
export type Rule = typeof ruleNames[number];
export function experiment(a:Grid,rule:Rule,k:string) {
  const n=a.length, d=det(a);
  if(n!==2 && n!==3) throw new Error("Choose order 2 or 3.");
  const scale=(r:string[])=>r.map(v=>times(k,v));
  let result:Grid, why:string, b:Grid|undefined;
  switch(rule) {
    case "Swap rows":
      result=[a[1],a[0],...a.slice(2)];
      why="Interchanging two rows reverses the sign. A zero determinant stays zero."; break;
    case "Scale one row":
      result=[scale(a[0]),...a.slice(1)];
      why="Each term uses exactly one entry from row 1, so the multiplier occurs once."; break;
    case "Add a multiple":
      result=[a[0],a[1].map((v,j)=>sum(v,times(k,a[0][j]))),...a.slice(2)];
      why="Expand in row 2 by linearity. The extra determinant has two equal rows, so it vanishes."; break;
    case "Scale all":
      result=a.map(scale);
      why="All "+n+" rows acquire a factor of ("+k+"). Multiply these factors to get "+a.reduce(s=>times(s,k),"1")+"."; break;
    case "Transpose":
      result=transpose(a);
      why="Transposition pairs each permutation with its inverse, which has the same sign. The row rules also hold for columns."; break;
    case "Product":
      b=grid(n,n,(i,j)=>i===j ? (i===0 ? "-2" : "1") : (i===0&&j===1 ? "1" : "0"));
      result=multiply(a,b);
      why="B acts first. Its signed scale is −2. A then scales the result by det A, so det(AB) = det(A) det(B)."; break;
    case "Inverse": {
      if(d==="0") throw new Error("A singular matrix has no inverse.");
      const adj=adjugate(a);
      result=adj.map(row=>row.map(v=>divide(v,d)));
      why="AA⁻¹ = I, so det(A) det(A⁻¹) = 1. Take the reciprocal of the original determinant."; break;
    }
  }
  return {result,why,b,value:det(result)};
}
function divide(x:string,y:string) {
  const q=rational(y);
  if (!q.n) throw new Error("Division by zero.");
  return display(product(rational(x),{n:q.d,d:q.n}));
}
export function adjugate(a:Grid) {
  return transpose(grid(a.length,a.length,(i,j)=>cofactor(a,i,j).signed));
}

export function cramer(a:Grid,b:string[]) {
  if (a.length!==2 || b.length!==2) throw new Error("Use a two-variable system.");
  const d=det(a), adj=adjugate(a);
  const replaced=b.map((_,k)=>grid(2,2,(i,j)=>j===k?b[i]:a[i][j]));
  const numerators=replaced.map(det);
  const x=d==="0" ? null : numerators.map(v=>divide(v,d));
  // With rank 0 every 2 × 2 minor vanishes, even for an impossible target.
  const zero=analyzeMap(a).rank===0;
  const consistent=!!x || (zero ? b.map(canonical) : numerators).every(v=>v==="0");
  return {d,adj,replaced,numerators,x,zero,consistent};
}

export function question(index:number) {
  const rng=createRng("determinants-"+index);
  const kind=index%6;
  const n=kind===2 || kind===3 || kind===4 ? 3 : 2;
  const a=grid(n,n,(i,j)=>String(kind===3 && i>j ? 0 : rng.int(-3,3)));
  const d=det(a);
  const basic="("+a[0][0]+")("+a[1][1]+") − ("+a[0][1]+")("+a[1][0]+") = "+d+".";
  let prompt:string,answer:string,hint:string,solution:string;
  switch(kind) {
    case 0:
      prompt="Find the signed determinant."; answer=d;
      hint="Multiply along each diagonal. Subtract the rising diagonal product from the falling one.";
      solution=basic; break;
    case 1:
      prompt="Find the area of the triangle with vertices 0, u, v for columns u and v.";
      answer=divide(magnitude(d),"2"); hint="The parallelogram splits into two congruent triangles.";
      solution=basic+" Take half the absolute value to obtain "+answer+" square units."; break;
    case 2:{
      const p=cofactor(a,0,1);
      prompt="Find the cofactor C₁₂."; answer=p.signed;
      hint="Delete row 1 and column 2. Check the sign at position (1, 2).";
      solution="The remaining rows are "+p.sub.map(r=>"("+r.join(", ")+")").join(" and ")+". Their minor is "+p.minor+". Multiply by (−1)³ to get "+answer+"."; break;
    }
    case 3:
      prompt="Find the determinant of this triangular matrix.";answer=d;
      hint="Use the diagonal entries, including their signs.";
      solution=a.map((r,i)=>"("+r[i]+")").join(" × ")+" = "+d+". All other permutation products vanish.";break;
    case 4:{
      const parts=expansion(a,"row",0).parts;
      prompt="Find the volume of the parallelepiped spanned by the three columns.";answer=magnitude(d);
      hint="Expand along a row or column, then take the absolute value.";
      solution="Row 1 gives "+parts.map(p=>"("+p.entry+")("+p.signed+")").join(" + ")+" = "+d+". The volume is "+answer+" cubic units.";break;
    }
    default:
      prompt="Find det(−2A).";answer=times("4",d);
      hint="Both rows of A are scaled. How often does −2 appear in each product?";
      solution=basic+" Multiply by (−2)² to get "+answer+".";
  }
  return {a,prompt,answer,hint,solution};
}
export function feedback(raw:string,answer:string) {
  let guess;
  try {guess=canonical(raw)} catch {return {ok:false,message:"Enter an integer, a decimal or a fraction such as −3/2 with a nonzero denominator."}}
  if(guess===answer) return {ok:true,message:"Correct."};
  if(guess===neg(answer)) return {ok:false,message:"The magnitude matches. Check whether the question needs a sign or an absolute value."};
  return {ok:false,message:"Try again."};
}
