// Exact arithmetic on the canonical decimal representation of classroom inputs.
// Keep fractions internal. SVGs use numbers, while solution tables use exact strings.
type Q = { n: bigint; d: bigint };

function fraction(n: bigint, d = 1n): Q {
  if (!d) throw new RangeError("Zero denominator");
  let a = n, b = d;
  while (b) [a, b] = [b, a % b];
  const gcd = (d < 0n) === (a < 0n) ? a : -a;
  return { n: n / gcd, d: d / gcd };
}

function decimal(value: number): Q {
  if (!Number.isFinite(value) || Math.abs(value) > 1e6 || (value && Math.abs(value) < 1e-15))
    throw new RangeError("Outside the classroom input range");
  return asFraction(value);
}

function asFraction(value: number): Q {
  const [digits, exponent = "0"] = String(value).split("e");
  const [whole, parts = ""] = digits.split(".");
  const shift = Number(exponent) - parts.length;
  const n = BigInt(whole + parts);
  return shift >= 0 ? fraction(n * 10n ** BigInt(shift)) : fraction(n, 10n ** BigInt(-shift));
}

const product = (x: Q, y: Q) => fraction(x.n * y.n, x.d * y.d);
const difference = (x: Q, y: Q) => fraction(x.n * y.d - y.n * x.d, x.d * y.d);
const number = (x: Q) => Number(x.n) / Number(x.d);
const display = (x: Q) => x.d === 1n ? String(x.n) : x.n + "/" + x.d;

export type Matrix2 = [number, number, number, number];
export type Pair = [number, number];

export function texNumber(value: number) {
  const [base, power] = String(value).split("e");
  return power ? base + "\\times 10^{" + power + "}" : base;
}

function exactDeterminant(matrix: Matrix2) {
  const [a,b,c,d] = matrix.map(decimal);
  return difference(product(a,d),product(b,c));
}

export function determinant(matrix: Matrix2) {
  return number(exactDeterminant(matrix));
}

export function determinantReading(matrix: Matrix2) {
  const exact = exactDeterminant(matrix);
  const value = number(exact);
  const rounded = Number(value.toPrecision(12));
  return {value, rounded, approximate: difference(exact,asFraction(rounded)).n !== 0n};
}

// On [-r,r]² the range of ax + by is [-r(|a|+|b|), r(|a|+|b|)].
export function equationView(a: number, b: number, c: number, r: number) {
  if (a === 0 && b === 0) return c === 0 ? "plane" : "empty";
  const span = product(decimal(r),difference(decimal(Math.abs(a)),decimal(-Math.abs(b))));
  return difference(decimal(Math.abs(c)),span).n > 0n ? "outside" : "line";
}

export function eigen2(matrix: Matrix2) {
  const [a,b,c,d] = matrix;
  const tr = a + d, det = determinant(matrix);
  // (a-d)^2 + 4bc avoids subtracting two large nearly equal squares.
  const delta = difference(decimal(a),decimal(d));
  const disc = number(difference(product(delta,delta),product(fraction(-4n),product(decimal(b),decimal(c)))));
  const dirs: {vx:number; vy:number; lambda:number}[] = [];
  if (disc < 0) return {type:"complex" as const, tr, det, re:tr/2, im:Math.sqrt(-disc)/2, dirs};
  const root = (tr + (tr < 0 ? -1 : 1)*Math.sqrt(disc))/2;
  const other = disc === 0 ? root : det/root;
  const l1 = Math.max(root, other), l2 = Math.min(root, other);
  const scalar = a === d && b === 0 && c === 0;
  if (!scalar) {
    for (const lambda of disc === 0 ? [l1] : [l1,l2]) {
      const [vx,vy] = Math.hypot(a-lambda,b) >= Math.hypot(c,d-lambda)
        ? [-b,a-lambda] : [lambda-d,c];
      const length = Math.hypot(vx,vy);
      dirs.push({vx:vx/length,vy:vy/length,lambda});
    }
  }
  return {type:"real" as const, tr, det, l1, l2, dirs, scalar, repeated:disc === 0};
}

export function directionAngle([a,b]: Pair, [x,y]: Pair) {
  const uScale = Math.max(Math.abs(a), Math.abs(b));
  const vScale = Math.max(Math.abs(x), Math.abs(y));
  if (!uScale || !vScale || !Number.isFinite(uScale) || !Number.isFinite(vScale)) return null;
  const u = a/uScale, v = b/uScale, p = x/vScale, q = y/vScale;
  const dot = u*p + v*q;
  const cosine = Math.max(-1, Math.min(1, dot / (Math.hypot(u,v)*Math.hypot(p,q))));
  return {cosine, degrees: Math.atan2(Math.abs(u*q-v*p), dot)*180/Math.PI};
}

export function applyMatrix(matrix: Matrix2, [x,y]: Pair): Pair {
  const [a,b,c,d] = matrix.map(decimal);
  const u = decimal(x), v = decimal(-y);
  return [number(difference(product(a,u),product(b,v))), number(difference(product(c,u),product(d,v)))];
}

// Reduce [A | b], including a possible pivot in the last column.
// Restrict work to the small systems presented in the introductory labs.
export function reduceSystem(input: number[][]) {
  const width = input[0]?.length ?? 0;
  if (width < 2 || width > 4 || input.length > 3 || input.some(row => row.length !== width))
    throw new RangeError("Expected a rectangular augmented system with up to three equations and variables");
  return reduceExact(input.map(row => row.map(decimal)));
}

function reduceExact(input:Q[][]) {
  const width=input[0].length;
  const rows=input.map(row=>row.slice());
  const pivotCols: number[] = [];
  const steps: string[] = [];
  for (let col = 0; col < width; col++) {
    const p = pivotCols.length;
    const next = rows.findIndex((row, i) => i >= p && row[col].n !== 0n);
    if (next === -1) continue;
    if (next !== p) {
      [rows[p], rows[next]] = [rows[next], rows[p]];
      steps.push("Swap R" + (p+1) + " and R" + (next+1));
    }
    const pivot = rows[p][col];
    if (pivot.n !== pivot.d) {
      const inverse = fraction(pivot.d, pivot.n);
      rows[p] = rows[p].map(x => product(x, inverse));
      steps.push("Divide R" + (p+1) + " by (" + display(pivot) + ")");
    }
    for (let r = 0; r < rows.length; r++) {
      const factor = rows[r][col];
      if (r === p || !factor.n) continue;
      rows[r] = rows[r].map((x,j) => difference(x, product(factor,rows[p][j])));
      steps.push("R" + (r+1) + " ← R" + (r+1) + " − (" + display(factor) + ") R" + (p+1));
    }
    pivotCols.push(col);
  }
  const last = width - 1;
  const inconsistent = pivotCols.includes(last);
  const rank = pivotCols.length - Number(inconsistent);
  const nullity = last - rank;
  const solutionType = inconsistent ? "0" : nullity ? "∞" : "1";
  const solution = solutionType === "1" ? rows.slice(0, rank).map(row => number(row[last])) : null;
  const free = Array.from({length:last}, (_,i) => i).filter(i => !pivotCols.includes(i));
  const description = inconsistent
    ? "No solution. The last pivot gives 0 = 1."
    : pivotCols.map((c,i) => "x" + (c+1) + " = " + display(rows[i][last]) +
        free.filter(j => rows[i][j].n).map(j => " − (" + display(rows[i][j]) + ") x" + (j+1)).join(""))
      .concat(free.map(j => "x" + (j+1) + " is free")).join(", ");
  return { rref: rows.map(row => row.map(display)), rank, nullity, pivotCols, solutionType, solution, description, steps };
}

// Interactive systems workshop. A row always includes the right-hand side.
// Canonical strings cross the UI boundary, so no intermediate is rounded.
export type Grid = string[][];
export type Move = {kind:"add"|"swap"|"scale"; to:number; from:number; factor:string};
const negate=(a:Q)=>fraction(-a.n,a.d);
const divide=(a:Q,b:Q)=>fraction(a.n*b.d,a.d*b.n);
const plus=(a:Q,b:Q)=>difference(a,negate(b));

function rational(raw:string):Q {
  const s=raw.trim().replace(/^−/,"-");
  if(s.length>256 || !/^[+-]?(?:\d+(?:\/\d+|\.\d*)?|\.\d+)$/.test(s))
    throw new Error("Enter an integer, decimal or fraction such as −3/4.");
  const [a,b="1"]=s.split("/");
  const d=BigInt(b)*10n**BigInt(a.split(".")[1]?.length??0);
  if(!d) throw new Error("A fraction cannot have a zero denominator.");
  return fraction(BigInt(a.replace(".","")),d);
}

export function canonical(raw:string){return display(rational(raw));}
export function readSystem(input:Grid):Grid {
  if(!input.length || input.length>4 || input[0].length<2 || input[0].length>4 ||
     input.some(r=>r.length!==input[0].length)) throw new Error("Use 1–4 equations with 1–3 unknowns and a right-hand side.");
  return input.map((r,i)=>r.map((s,j)=>{
    try {
      if(s.length>16 && !/^[+-]?\d{1,15}\/\d{1,16}$/.test(s)) throw new Error("Use at most 16 characters.");
      return canonical(s);
    } catch(e){throw new Error("Row "+(i+1)+", entry "+(j+1)+". "+(e as Error).message);}
  }));
}
export function describeMove(m:Move){
  const a="R"+(m.to+1), b="R"+(m.from+1);
  return m.kind==="swap"?a+" ↔ "+b:a+" ← "+(m.kind==="scale"?"("+m.factor+")"+a:a+" + ("+m.factor+")"+b);
}

export function perform(grid:Grid,m:Move):Grid {
  if(!grid[m.to] || (m.kind!=="scale" && !grid[m.from])) throw new Error("Select an existing row.");
  if(m.kind!=="scale" && m.to===m.from) throw new Error("Choose two different rows. Use Scale for a single row.");
  const next=grid.slice();
  if(m.kind==="swap") [next[m.to],next[m.from]]=[grid[m.from],grid[m.to]];
  else {
    const k=rational(m.factor);
    if(!k.n) throw new Error(m.kind==="scale"?"Scaling by zero erases an equation. Choose a nonzero multiplier so the operation can be undone.":"Adding zero copies leaves every entry unchanged.");
    next[m.to]=grid[m.to].map((s,j)=>{
      const q=rational(s);
      const v=display(m.kind==="scale"?product(k,q):plus(q,product(k,rational(grid[m.from][j]))));
      if(v.length>96) throw new Error("These fractions exceed the display limit. Undo a step or simplify the row first.");
      return v;
    });
  }
  if(next.every((r,i)=>r.every((x,j)=>x===grid[i][j]))) throw new Error("This legal move changes nothing. Try another row.");
  return next;
}

export function checkRow(grid:Grid,m:Move,next:Grid,answer:string[]) {
  for(let j=0;j<grid[0].length;j++){
    const label=j===grid[0].length-1?"right-hand side":"coefficient of x"+(j+1);
    let input:string;
    try{input=canonical(answer[j]??"");}catch(e){return "Check the "+label+". "+(e as Error).message;}
    if(input!==next[m.to][j]){
      const a=grid[m.to][j], b=grid[m.from]?.[j];
      const calc=m.kind==="swap"?"copy "+b:m.kind==="scale"?"multiply "+a+" by "+m.factor:
        "calculate "+a+" + ("+m.factor+") × ("+b+")";
      return "Check the "+label+" in R"+(m.to+1)+". "+calc+". Apply the operation across the entire augmented row.";
    }
  }
  return "";
}

// Forward elimination first, then normalize and clear above pivots.
// This also recognizes any echelon form, independent of the path taken.
export function nextMove(grid:Grid):{ref:boolean;move:Move|null;why:string}{
  const rows=grid.map(r=>r.map(rational));
  const cols:number[]=[];
  for(let j=0;j<rows[0].length;j++){
    const p=cols.length;
    const k=rows.findIndex((r,i)=>i>=p && r[j].n!==0n);
    if(k<0)continue;
    if(k!==p)return {ref:false,move:{kind:"swap",to:p,from:k,factor:"1"},why:"Bring a nonzero pivot into column "+(j+1)+"."};
    const below=rows.findIndex((r,i)=>i>p && r[j].n!==0n);
    if(below>=0)return {ref:false,move:{kind:"add",to:below,from:p,factor:display(negate(divide(rows[below][j],rows[p][j])))},why:"Cancel the entry below the pivot in column "+(j+1)+"."};
    cols.push(j);
  }
  for(let i=cols.length-1;i>=0;i--){
    const j=cols[i], pivot=rows[i][j];
    if(pivot.n!==pivot.d)return {ref:true,move:{kind:"scale",to:i,from:i,factor:display(fraction(pivot.d,pivot.n))},why:"Make the leading entry in R"+(i+1)+" equal to 1."};
    const above=rows.findIndex((r,k)=>k<i && r[j].n!==0n);
    if(above>=0)return {ref:true,move:{kind:"add",to:above,from:i,factor:display(negate(rows[above][j]))},why:"Clear the entry above the pivot in column "+(j+1)+"."};
  }
  return {ref:true,move:null,why:"Each pivot is 1 and is the only nonzero entry in its column."};
}

export function inspect(grid:Grid){
  const n=grid[0].length-1;
  const result=reduceExact(grid.map(r=>r.map(rational)));
  const free=Array.from({length:n},(_,i)=>i).filter(i=>!result.pivotCols.includes(i));
  const vector=(parameter:number)=>Array.from({length:n},(_,j)=>{
    const i=result.pivotCols.indexOf(j);
    if(i<0)return j===parameter?"1":"0";
    return parameter<0?result.rref[i][n]:display(negate(rational(result.rref[i][parameter])));
  });
  return {...result,free,base:result.solutionType==="0"?null:vector(-1),directions:free.map(vector)};
}

// Work upward through a learner's REF, with a specified value per free variable.
export function substitute(grid:Grid,parameters:string[]){
  if(!nextMove(grid).ref)throw new Error("Reach echelon form before back-substitution.");
  const {free,base}=inspect(grid);
  if(!base)throw new Error("A contradictory row prevents back-substitution.");
  const x=base.map(()=>fraction(0n));
  free.forEach((col,i)=>x[col]=rational(parameters[i]??"0"));
  const steps:string[]=[];
  for(let i=grid.length-1;i>=0;i--){
    const row=grid[i].map(rational), p=row.findIndex(a=>a.n!==0n);
    if(p<0)continue;
    let rhs=row[x.length], expression=display(rhs);
    for(let j=p+1;j<x.length;j++)if(row[j].n){
      rhs=difference(rhs,product(row[j],x[j]));
      expression+=" − ("+display(row[j])+")("+display(x[j])+")";
    }
    x[p]=divide(rhs,row[p]);
    steps.push("R"+(i+1)+" → x"+(p+1)+" = ("+expression+") / ("+display(row[p])+") = "+display(x[p]));
  }
  return {point:x.map(display),steps};
}

export function checkPoint(grid:Grid,point:string[]){
  if(point.length!==grid[0].length-1)throw new Error("Supply one value for each variable.");
  const x=point.map(rational);
  for(let i=0;i<grid.length;i++){
    const sum=x.reduce((a,q,j)=>plus(a,product(q,rational(grid[i][j]))),fraction(0n));
    if(display(sum)!==grid[i][x.length])return "R"+(i+1)+" gives "+display(sum)+" instead of "+grid[i][x.length]+". Recheck that equation.";
  }
  return "";
}

// Verify an arbitrary affine parametrization by inclusion and dimension.
export function checkFamily(grid:Grid,origin:string[],directions:Grid){
  const info=inspect(grid);
  if(!info.base)return "A contradiction means there is no solution family.";
  const issue=checkPoint(grid,origin);
  if(issue)return "Check the starting point. "+issue;
  if(directions.length!==info.nullity)return "Use one independent direction per free variable.";
  const homogeneous=grid.map(r=>[...r.slice(0,-1),"0"]);
  for(const [i,d] of directions.entries()){
    const error=checkPoint(homogeneous,d);
    if(error)return "Direction "+(i+1)+" must solve Ax = 0. "+error;
  }
  if(directions.length && inspect(directions.map(r=>[...r,"0"])).rank!==info.nullity)
    return "These directions are dependent. They miss part of the solution set.";
  return "";
}

// Shared exact operations. Keep fractions internal until a result is displayed.
export const exact = { rational, product, plus, difference, divide, display };
