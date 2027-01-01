import test from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {load,setParams,source} from "./render.mjs";

const {det,cofactor,expansion,planeCases,spaceCases,experiment,ruleNames,adjugate,cramer,
  question,feedback,determinantPath,swapColumns}=load("@/lib/determinants");
const {analyzeMap,numeric}=load("@/lib/transformations");
const {multiply,transpose,grid}=load("@/lib/matrices");
const {canonical,inspect,readSystem}=load("@/lib/linear");
const {createRng}=load("@/lib/prng");

// Signed shoelace area of 0, u, u+v, v.
function area([[a,b],[c,d]]) {
  const pts=[[0,0],[a,c],[a+b,c+d],[b,d],[0,0]];
  return pts.slice(0,4).reduce((s,[x,y],i)=>s+x*pts[i+1][1]-y*pts[i+1][0],0)/2;
}
// Direct scalar triple product, independent of the expansion implementation.
function volume([[a,b,c],[d,e,f],[g,h,i]]) {
  return (d*h-g*e)*c+(g*b-a*h)*f+(a*e-d*b)*i;
}
const numberGrid=a=>a.map(r=>r.map(numeric));
const signed=a=>(a.length===2?area:volume)(numberGrid(a));

test("Every half-step pair of column vectors gives the signed area and changes sign under swap",()=>{
  for(let k=0;k<13**4;k++){
    const a=grid(2,2,(i,j)=>String((Math.floor(k/13**(i*2+j))%13-6)/2));
    const d=det(a);
    assert.equal(numeric(d),area(a.map(r=>r.map(Number))));
    assert.equal(numeric(det(swapColumns(a)))+numeric(d),0);
    if(k%11===0)assert.equal(d,analyzeMap(a).determinant);
  }
});

test("Definitions, order limits, invalid input and exact cancellations",()=>{
  assert.equal(det([["−2/4"]]),"-1/2");
  assert.equal(det([["1/3","1/2"],["2/3","1"]]),"0");
  assert.equal(det([["1","1"],["1","1.000001"]]),"1/1000000");
  assert.equal(det([["1/3","0","1/2"],["0","0.2","2"],["1","1","0"]]),"-23/30");
  for(const invalid of [[],[["1","2"]],[["0"],["2","3"]],[["1/0"]],[[""]],grid(4,4,()=>"0")])
    assert.throws(()=>det(invalid));
  assert.throws(()=>cofactor(spaceCases.Start,-1,0));
  assert.throws(()=>expansion(spaceCases.Start,"column",3));
  assert.throws(()=>experiment(planeCases.Flatten,"Inverse","1"));
});

test("All row and column expansions match the ordered volume, including every cofactor sign",()=>{
  const rng=createRng("volume");
  const cases=[...Object.values(spaceCases),...Array.from({length:350},()=>grid(3,3,()=>String(rng.int(-3,3))))];
  for(const a of cases){
    const expected=signed(a);
    for(const axis of ["row","column"]) for(let line=0;line<3;line++){
      const {parts,value}=expansion(a,axis,line);
      assert.equal(value,String(expected));
      for(const [k,p] of parts.entries()){
        assert.deepEqual([p.i,p.j],axis==="row"?[line,k]:[k,line]);
        const bumped=a.map(row=>row.slice());
        bumped[p.i][p.j]=String(Number(p.entry)+1);
        assert.equal(p.signed,String(signed(bumped)-expected));
        assert.equal(p.sign,(p.i+p.j)%2?"−":"+");
        assert.equal(p.minor,String(signed(p.sub)));
      }
    }
    assert.equal(det(swapColumns(a)),String(-expected));
  }
});

test("Triangular, shear, collapse and pivot examples agree with their explanations",()=>{
  assert.deepEqual(Object.values(planeCases).map(det),["5","1","1","-1","0","0"]);
  assert.deepEqual(Object.values(spaceCases).map(det),["9","1","-12","0","1"]);
  const lifted=spaceCases.Coplanar.map(r=>r.slice());
  lifted[2][2]="3";
  assert.equal(det(lifted),"1");
  assert.equal(det([["3","1"],["1","3"]]),"8");
});

test("Rule predictions obey determinant identities and exact adjugate and inverse products",()=>{
  for(const a of [...Object.values(planeCases),...Object.values(spaceCases),[["1/2","-1/7"],["1","1/3"]]]){
    const d=det(a),n=a.length;
    const diag=x=>grid(n,n,(i,j)=>i===j?x:"0");
    assert.deepEqual(multiply(a,adjugate(a)),diag(d));
    assert.deepEqual(multiply(adjugate(a),a),diag(d));
    for(const rule of ruleNames)for(const k of ["-2","0","1/2","3"]){
      if(rule==="Inverse" && d==="0")continue;
      const {result,value,b}=experiment(a,rule,k);
      if(rule==="Inverse") {
        assert.deepEqual(multiply(a,result),diag("1"));
        assert.deepEqual(multiply(result,a),diag("1"));
      } else {
        const ratio={"Swap rows":-1,"Scale one row":numeric(k),"Scale all":numeric(k)**n,"Product":-2}[rule]??1;
        assert.ok(Math.abs(numeric(value)-numeric(d)*ratio)<1e-12);
        if(rule==="Transpose")assert.deepEqual(result,transpose(a));
        if(rule==="Product")assert.deepEqual(result,multiply(a,b));
      }
    }
  }
});

test("Cramer solutions agree with exact elimination including rank-zero and inconsistent cases",()=>{
  for(const a of [...Object.values(planeCases),[["1","2"],["2","4"]],[["1","1"],["1","1.000001"]],[["0","0"],["1","0"]]]){
    for(let i=-2;i<=4;i++)for(let j=-2;j<=4;j++){
      const b=[String(i),String(j)];
      const {x,consistent,numerators,adj}=cramer(a,b);
      const system=inspect(readSystem(a.map((r,k)=>[...r,b[k]])));
      assert.equal(consistent,!!system.base);
      assert.deepEqual(x,system.nullity===0?system.base:null);
      assert.deepEqual(multiply(adj,b.map(v=>[v])).flat(),numerators);
      if(x)assert.deepEqual(multiply(a,x.map(v=>[v])).flat(),b);
    }
  }
});

test("Six drill types have deterministic keys independently verified for 100 sets",()=>{
  for(let i=0;i<600;i++){
    const q=question(i),a=numberGrid(q.a);
    const d=signed(q.a);
    const expected=[d,Math.abs(d)/2,0,d,Math.abs(d),4*d];
    if(i%6===2) {a[0][1]+=1;expected[2]=volume(a)-d;}
    assert.equal(q.answer,canonical(String(expected[i%6])));
    assert.deepEqual(question(i),q);
    assert.equal(feedback(q.answer,q.answer).ok,true);
    assert.ok(q.hint.length>20 && q.solution.length>5);
  }
  assert.equal(feedback("−4/6","-2/3").ok,true);
  assert.match(feedback("2","-2").message,/magnitude/);
  for(const guess of ["","1/0","NaN","0.001","0.3333333333333"])assert.equal(feedback(guess,"1/3").ok,false);
});

test("Workshop renders accessible controls and is reachable without changing independent exports",()=>{
  setParams(new URLSearchParams());
  const render=path=>renderToStaticMarkup(createElement(load("@/app"+path+"/page").default));
  const page=render(determinantPath);
  assert.equal((page.match(/<h1/g)||[]).length,1);
  assert.equal((page.match(/<svg[^>]+role="img"/g)||[]).length,2);
  assert.ok(page.includes("u × v = (-2, 1, 4)"));
  for(const transform of page.match(/transform="[^"]+"/g))
    assert.doesNotMatch(transform,/\.\d{6}/,"Keep drawing transforms stable across rendering engines");
  assert.equal((page.match(/type="range"/g)||[]).length,14);
  for(const input of page.match(/<input[^>]+type="range"[^>]*>/g))assert.match(input,/aria-label/);
  assert.doesNotMatch(page,/NaN|Infinity/);
  assert.doesNotMatch(page,/moodle|DMNS|\.local-only/i);
  for(const path of ["/linear-algebra","/linear-algebra/learn","/linear-algebra/start","/linear-algebra/transformations"])
    assert.ok(render(path).includes('href="'+determinantPath+'"'));
  for(const file of ["lib/determinants.ts","components/math/DeterminantStudio.tsx","components/math/DeterminantPlot.tsx"])
    assert.doesNotMatch(source(file),/localStorage|sessionStorage|fetch\(|analytics|progressStore|moodle|DMNS/i);
});
