import {canonical,exact,type Pair} from "@/lib/linear";
import {createRng} from "@/lib/prng";
import {det} from "@/lib/determinants";

export const spacesPath="/linear-algebra/vector-spaces";
export type Shape="line"|"axes"|"quadrant"|"disk"|"lattice"|"probability"|"zero"|"plane";
export type Operation="add"|"scale"|"zero";
export type Trial={u:Pair;v:Pair;k:number;op:Operation};
type Example={label:string;rule:string;proof:string;hint:string;sample:Trial;subspace:boolean};
const trial=(u:Pair,v:Pair,k=-1,op:Operation="add"):Trial=>({u,v,k,op});
export const sets:Record<Shape,Example>={
  line:{label:"Line",rule:"y = x",subspace:true,
    proof:"The line contains (0, 0). For any real s and t, (s, s) + (t, t) = (s + t, s + t). For every real c, c(s, s) = (cs, cs). Both results have equal coordinates.",
    hint:"Write any point as (t, t). What happens to the two coordinates under either operation?",
    sample:trial([2,2],[-1,-1])},
  axes:{label:"Two axes",rule:"x = 0 or y = 0",subspace:false,
    proof:"Scaling preserves a zero coordinate, but (2, 0) + (0, 1) = (2, 1) has neither coordinate zero. Each axis is a subspace on its own. Their union fails addition.",
    hint:"Pick a nonzero vector on each of two different axes.",sample:trial([2,0],[0,1])},
  quadrant:{label:"First quadrant",rule:"x ≥ 0 and y ≥ 0",subspace:false,
    proof:"Addition preserves both inequalities. Multiplying (2, 1) by −1 gives (−2, −1), so closure under real scalars fails.",
    hint:"Which real scalar reverses the direction of every nonzero vector?",sample:trial([2,1],[1,0],-1,"scale")},
  disk:{label:"Unit disk",rule:"x² + y² ≤ 1",subspace:false,
    proof:"Both (1, 0) and (0, 1) belong, but their sum has squared length 2. Scaling (1, 0) by 2 also leaves the disk.",
    hint:"Try adding two perpendicular vectors on the boundary.",sample:trial([1,0],[0,1],2)},
  lattice:{label:"Integer grid",rule:"x, y ∈ ℤ",subspace:false,
    proof:"Integer pairs add to integer pairs. The real scalar 1/2 takes (1, 2) to (1/2, 1), outside the grid. The choice of scalars matters.",
    hint:"Choose an odd coordinate, then halve the vector.",sample:trial([1,2],[-1,1],0.5,"scale")},
  probability:{label:"Probabilities",rule:"x, y ≥ 0 and x + y = 1",subspace:false,
    proof:"The zero vector has total 0. Adding two distributions gives total 2. Mixtures cu + (1 − c)v with 0 ≤ c ≤ 1 remain distributions, a weaker property called convexity.",
    hint:"Add the two distributions concentrated at opposite ends of the segment.",sample:trial([1,0],[0,1])},
  zero:{label:"Origin",rule:"x = y = 0",subspace:true,
    proof:"The zero vector is present. Its sum with itself is zero and c0 = 0 for every real c. The smallest subspace is {0}.",
    hint:"There is just one possible input vector.",sample:trial([0,0],[0,0])},
  plane:{label:"Whole plane",rule:"(x, y) ∈ ℝ²",subspace:true,
    proof:"Real coordinates remain real when added or multiplied by a real scalar. The plane contains zero and is a subspace of itself.",
    hint:"Can a sum or scalar multiple of real pairs stop being a real pair?",sample:trial([-2,1],[1,2])}
};
export const shapeKeys=Object.keys(sets) as Shape[];

export function example(shape:Shape,shift:number):Example{
  if(shape!=="line" || shift===0)return sets[shape];
  return {...sets.line,rule:"y = x "+(shift>0?"+ ":"− ")+Math.abs(shift),subspace:false,
    sample:trial([0,shift],[-shift,0]),
    hint:"At the origin, y − x is zero. Compare that with the required offset.",
    proof:"Every member has y − x = "+shift+". The origin fails this equation. Adding two members gives y − x = "+(2*shift)+", so this translated line also fails closure under addition."};
}

// Keep the experiment fixed as the line moves. Clamp the x coordinate
// only when needed to keep a point on the line inside the input window.
export function moveLine(trial:Trial,shift:number):Trial{
  const align=([x]:Pair):Pair=>{
    const next=Math.min(2,2-shift,Math.max(-2,-2-shift,x));
    return [next,next+shift];
  };
  return {...trial,u:align(trial.u),v:align(trial.v)};
}

// Coordinates are bounded half steps. Their products and sums are exact
// binary fractions. The membership test itself does not clip to the plot.
export function contains(shape:Shape,shift:number,[x,y]:Pair){
  if(!Number.isFinite(x)||!Number.isFinite(y))return false;
  switch(shape){
    case "line":return y-x===shift;
    case "axes":return x===0||y===0;
    case "quadrant":return x>=0&&y>=0;
    case "disk":return x*x+y*y<=1;
    case "lattice":return Number.isInteger(x)&&Number.isInteger(y);
    case "probability":return x>=0&&y>=0&&x+y===1;
    case "zero":return x===0&&y===0;
    case "plane":return true;
  }
}

export function evaluateTrial(shape:Shape,shift:number,{u,v,k,op}:Trial){
  if(!Number.isInteger(shift)||Math.abs(shift)>2||[...u,...v,k].some(z=>!Number.isInteger(2*z)||Math.abs(z)>2))
    throw new Error("Use an integer offset and half steps between −2 and 2.");
  const out:Pair=op==="zero"?[0,0]:op==="add"?[u[0]+v[0],u[1]+v[1]]:[k*u[0],k*u[1]];
  const invalid=op!=="zero"&&!contains(shape,shift,u)?"u":op==="add"&&!contains(shape,shift,v)?"v":null;
  const inside=contains(shape,shift,out);
  const [x,y]=out;
  const check={
    line:"y − x = "+(y-x)+". The required offset is "+shift+".",
    axes:"The coordinates are "+x+" and "+y+". At least one must be zero.",
    quadrant:"The smaller coordinate is "+Math.min(x,y)+". Both must be nonnegative.",
    disk:"The squared length is "+(x*x+y*y)+". The upper bound is 1.",
    lattice:"The coordinates "+x+" and "+y+" must both be integers.",
    probability:"The total is "+(x+y)+". Both entries must be nonnegative and the total must be 1.",
    zero:"Only (0, 0) belongs.",plane:"Both coordinates are real."
  }[shape];
  const result=invalid?"invalid":inside?"passes":"counterexample";
  const reason=invalid?invalid+" lies outside the set. Start with members of the set before testing closure.":
    check+" "+(inside?(op==="zero"?"Zero belongs. You still need both closure arguments.":"This trial works. A proof must cover all allowed inputs."):
      op==="zero"?"A subspace must contain zero.":op==="add"?"Two members have a sum outside the set.":"A real multiple of a member lies outside the set.");
  return {out,invalid,inside,result,reason} as const;
}

const {rational,plus,product,display}=exact;
export function combine(u:string[],v:string[],a:string,b:string){
  if(u.length!==v.length||!u.length)throw new Error("The vectors must have the same positive length.");
  return u.map((x,i)=>display(plus(product(rational(a),rational(x)),product(rational(b),rational(v[i])))));
}
const sum=(values:string[])=>display(values.reduce((acc,x)=>plus(acc,rational(x)),rational("0")));
export const families={
  root:{name:"Root at 1",rule:"p(1) = 0",u:["-1","1","0"],v:["-1","0","1"],subspace:true,
    proof:"The zero polynomial vanishes at 1. For arbitrary p and q vanishing at 1, (αp + βq)(1) = αp(1) + βq(1) = 0."},
  degree:{name:"Degree exactly 2",rule:"The coefficient of t² is nonzero",u:["1","0","1"],v:["0","1","-1"],subspace:false,
    proof:"The zero polynomial has no degree 2 term. Even with two nonzero quadratic terms, opposite coefficients can cancel. By contrast, degree at most 2 allows the leading coefficient to vanish."},
  symmetric:{name:"Symmetric",rule:"Mᵀ = M",u:["2","1","1","0"],v:["1","-1","-1","2"],subspace:true,
    proof:"Zero is symmetric. If Uᵀ = U and Vᵀ = V, then (αU + βV)ᵀ = αUᵀ + βVᵀ = αU + βV."},
  trace:{name:"Trace zero",rule:"M₁₁ + M₂₂ = 0",u:["2","1","0","-2"],v:["1","0","2","-1"],subspace:true,
    proof:"The zero matrix has trace zero. Summing diagonal entries gives tr(αU + βV) = α tr(U) + β tr(V), which is zero whenever both traces are zero."},
  singular:{name:"Singular matrices",rule:"det M = 0",u:["1","0","0","0"],v:["0","0","0","1"],subspace:false,
    proof:"Each displayed matrix has determinant zero. Their sum is I₂, with determinant 1. The zero matrix belongs, but closure under addition fails."}
};
export type Family=keyof typeof families;
export const familyKeys=Object.keys(families) as Family[];
export const matrix=(v:string[])=>[v.slice(0,2),v.slice(2)];
export function inFamily(id:Family,values:string[]){
  if(values.length!==families[id].u.length)throw new Error("Unexpected number of entries.");
  const v=values.map(canonical);
  switch(id){
    case "root":return sum(v)==="0";
    case "degree":return v[2]!=="0";
    case "symmetric":return v[1]===v[2];
    case "trace":return sum([v[0],v[3]])==="0";
    case "singular":return det(matrix(v))==="0";
  }
}

export function polynomial(c:string[]){
  const terms:string[]=[];
  for(const i of [2,1,0]){
    const v=canonical(c[i]);
    if(v==="0")continue;
    const abs=v.replace(/^-/,"");
    const coef=i && abs==="1"?"":i && abs.includes("/")?"("+abs+")":abs;
    terms.push((v.startsWith("-")?(terms.length?" − ":"−"):(terms.length?" + ":""))+coef+["","t","t²"][i]);
  }
  return terms.join("")||"0";
}

export type Puzzle={prompt:string;hint:string;explain:string;example:string[];test:(input:string[])=>{ok:boolean;message:string}};
export const puzzleCount=5;
export function puzzle(index:number):Puzzle{
  const rng=createRng("spaces-"+index);
  const m=rng.pick([-3,-2,-1,1,2,3]);
  const c=rng.int(1,4);
  const s=String(m);
  const accepted=(message:string)=>({ok:true,message});
  const retry=(message:string)=>({ok:false,message});
  const scale=(a:string,b:string)=>display(product(rational(a),rational(b)));
  const pos=(a:string)=>rational(a).n>=0n;
  switch(index%puzzleCount){
    case 0:return {
      prompt:"W is the union of the lines y = 0 and y = ("+m+")x. Find two members whose sum leaves W.",
      hint:"Use a nonzero vector on each line. Check the two equations separately.",
      example:["1","0","1",s],explain:"The sum (2, "+m+") lies on neither line. Each line is closed under scaling, but the union fails addition.",
      test:([x,y,z,w])=>{
        const member=(a:string,b:string)=>b==="0"||scale(s,a)===b;
        if(!member(x,y)||!member(z,w))return retry("Both inputs must lie on at least one of the two lines.");
        const a=sum([x,z]),b=sum([y,w]);
        return member(a,b)?retry("Your sum ("+a+", "+b+") still belongs. Use a nonzero member from each line."):
          accepted("The sum ("+a+", "+b+") has nonzero y and y ≠ ("+m+")x. Addition fails.");
      }};
    case 1:return {
      prompt:"W consists of pairs with x + ("+m+")y ≥ 0. Find a member and a scalar taking it outside W.",
      hint:"Start strictly inside the half-plane. A point on its boundary stays there under scaling.",
      example:[String(c),"0","-1"],explain:"The expression changes from "+c+" to "+(-c)+". A single negative scalar suffices.",
      test:([x,y,k])=>{
        const before=sum([x,scale(s,y)]),after=scale(k,before);
        if(!pos(before))return retry("The original expression is "+before+", already negative. Choose a member first.");
        return pos(after)?retry("The scaled expression is "+after+". Try a positive initial value and a negative scalar."):
          accepted("The expression changes from "+before+" to "+after+". Closure under scaling fails.");
      }};
    case 2:return {
      prompt:"Find two nonzero polynomials of degree exactly 2 whose sum has degree 1. Enter only their t² coefficients a and b in p = at² + "+c+"t and q = bt² + 1.",
      hint:"The linear term survives. Make the quadratic terms cancel.",
      example:[s,String(-m)],explain:"The leading coefficients cancel, leaving "+c+"t + 1. The sum has degree 1.",
      test:([a,b])=>a==="0"||b==="0"?retry("Both input polynomials must have nonzero quadratic coefficients."):
        sum([a,b])==="0"?accepted("The quadratic coefficient vanishes. The remaining coefficient of t is "+c+", so the sum has degree 1."):
        retry("The coefficient of t² is "+sum([a,b])+". It must be zero.")};
    case 3:return {
      prompt:"Take diagonal matrices U = diag(a, b) and V = diag(c, d). Make both singular and their sum invertible.",
      hint:"A diagonal matrix is singular exactly when a diagonal entry is zero. Put the zeros in different positions.",
      example:[s,"0","0",String(c)],explain:"Both input determinants vanish. The sum has determinant "+(m*c)+", which is nonzero.",
      test:([a,b,c,d])=>{
        if(scale(a,b)!=="0"||scale(c,d)!=="0")return retry("Check both input determinants ab and cd. Each must vanish.");
        const value=scale(sum([a,c]),sum([b,d]));
        return value==="0"?retry("The sum is still singular. Make both diagonal sums nonzero."):
          accepted("Both inputs have determinant 0 while det(U + V) = "+value+". Closure under addition fails.");
      }};
    default:return {
      prompt:"W is the integer lattice ℤ² inside ℝ². Choose an integer pair and a real scalar k with ku outside W.",
      hint:"Use a fraction whose denominator does not divide one of the coordinates.",
      example:[String(2*c+1),"0","1/2"],explain:"Half of "+(2*c+1)+" is not an integer. Real scalar closure fails.",
      test:([x,y,k])=>{
        if([x,y].some(v=>v.includes("/")))return retry("Your starting coordinates must both be integers.");
        const pair=[scale(k,x),scale(k,y)];
        return pair.some(v=>v.includes("/"))?accepted("The scaled vector ("+pair.join(", ")+") has a noninteger coordinate."):
          retry("Both scaled coordinates are integers. Try a different denominator.");
      }};
  }
}
export const inputLabels=[["u₁","u₂","v₁","v₂"],["x","y","k"],["a","b"],["a","b","c","d"],["x","y","k"]];
export function grade(index:number,raw:string[]){
  if(raw.length!==inputLabels[index%puzzleCount].length)return {ok:false,message:"Complete every entry."};
  try{
    const clean=raw.map(s=>{
      if(s.length>16)throw new Error("Use at most 16 characters per entry.");
      return canonical(s);
    });
    return puzzle(index).test(clean);
  }catch(e){return {ok:false,message:(e as Error).message}}
}
