import test from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {load,source,setParams} from "./render.mjs";
const {identity,elementary,composeMoves,factor,examples,solveFactors,generated,unpermute,factorPath}=load("@/lib/factorization");
const {multiply,transpose,grid}=load("@/lib/matrices");
const {inspect,perform,checkPoint,checkFamily,canonical}=load("@/lib/linear");
const {numeric}=load("@/lib/transformations");
const {det}=load("@/lib/determinants");

test("Elementary operators, inverses, left/right effects and composition order",()=>{
  const a=[["2","1"],["4","3"]];
  for(const kind of ["add","swap","scale"])for(const to of [0,1])for(const factor of ["-3","-2","-1","-1/2","1/2","2","3"]){
    const op={kind,to,from:1-to,factor};
    const {e,inverse}=elementary(2,op);
    assert.deepEqual(multiply(e,a),perform(a,op));
    assert.deepEqual(multiply(e,inverse),identity(2));
    assert.deepEqual(multiply(inverse,e),identity(2));
    const columnOp=kind==="add"?{...op,from:to,to:1-to}:op;
    assert.deepEqual(multiply(a,e),transpose(perform(transpose(a),columnOp)));
    const c=composeMoves(a,op,{kind:"swap",to:1,from:0,factor:"1"});
    assert.deepEqual(c.final,multiply(c.combined,a));
    assert.deepEqual(multiply(c.undo,c.final),a);
  }
  assert.throws(()=>elementary(2,{kind:"scale",to:1,from:0,factor:"0"}),/zero/);
  assert.throws(()=>elementary(2,{kind:"add",to:1,from:1,factor:"1"}),/different/);
});

function validate(a){
  const f=factor(a);
  const n=a.length;
  assert.ok(f.complete);
  assert.deepEqual(unpermute(f),f.a);
  for(const {p,l,u,multiplier} of f.frames){
    assert.deepEqual(multiply(p,f.a),multiply(l,u));
    assert.deepEqual(multiply(transpose(p),p),identity(n));
    if(multiplier)assert.ok(Math.abs(numeric(multiplier))<=1);
    for(let i=0;i<n;i++)for(let j=i;j<n;j++)assert.equal(l[i][j],i===j?"1":"0");
  }
  for(let i=1;i<n;i++)for(let j=0;j<i;j++)assert.equal(f.last.u[i][j],"0");
  assert.equal(det(f.a),det(multiply(transpose(f.last.p),f.last.u)));
  assert.equal(det(f.last.p),f.swaps%2?"-1":"1");
  for(const b of [a.map(()=>"0"),a.map((_,i)=>String(i+1)),a.map(r=>r[0])]){
    const system=f.a.map((r,i)=>[...r,canonical(b[i])]);
    const reference=inspect(system);
    const {pb,forward,back,check,singular}=solveFactors(f,b);
    assert.deepEqual(multiply(f.last.l,forward.x.map(s=>[s])).flat(),pb);
    if(back){
      assert.deepEqual(check,b.map(canonical));
      assert.equal(checkPoint(system,back.x),"");
      assert.deepEqual(reference.base,back.x);
      assert.equal(reference.solutionType,"1");
    }else{
      assert.equal(reference.solutionType,singular.solutionType);
      if(singular.base)assert.equal(checkFamily(system,singular.base,singular.directions),"");
    }
  }
}
test("All 625 small integer 2 by 2 matrices preserve PA=LW and agree with row reduction",()=>{
  for(let k=0;k<625;k++)validate(grid(2,2,(i,j)=>String(Math.floor(k/5**(2*i+j))%5-2)));
});
test("Generated 3 by 3 matrices and special cases including empty pivot columns",()=>{
  for(let k=1;k<=250;k++){assert.deepEqual(generated(k),generated(k));validate(generated(k))}
  for(const a of Object.values(examples))validate(a);
  validate(grid(3,3,()=>"0"));
  validate([["0","1","1"],["0","0","1"],["0","0","0"]]);
});

test("Late swaps move old multipliers only and P need not be symmetric",()=>{
  const negative=factor(examples["Negative multiplier"]);
  assert.equal(negative.last.l[1][0],"-1/2");
  assert.deepEqual(negative.last.u[1],["0","4"]);
  const late=factor(examples["Late swap"]);
  const idx=late.frames.findIndex(s=>s.action==="swap");
  assert.deepEqual(late.frames[idx-1].l.map(r=>r[0]),["1","1/2","1/4"]);
  assert.deepEqual(late.frames[idx].l,[["1","0","0"],["1/4","1","0"],["1/2","0","1"]]);
  const two=factor(examples["Two swaps"]);
  assert.equal(two.swaps,2);
  assert.notDeepEqual(two.last.p,transpose(two.last.p));
  assert.deepEqual(solveFactors(two,["1","2","3"]).pb,["3","1","2"]);
});

test("Zero pivot stops unpivoted elimination, exact tiny pivots remain nonzero",()=>{
  for(const name of ["First swap","Two swaps","Late swap"]){
    const f=factor(examples[name],false);
    assert.equal(f.complete,false);
    assert.equal(f.last.action,"blocked");
    assert.notEqual(det(f.a),"0");
    assert.throws(()=>solveFactors(f,["1","2","3"]),/pivoting/);
  }
  const tiny=examples["Tiny pivot"];
  assert.equal(factor(tiny,false).last.l[1][0],"1000000");
  assert.equal(factor(tiny).last.l[1][0],"1/1000000");
  assert.deepEqual(solveFactors(factor(tiny),["1","2"]).back.x,solveFactors(factor(tiny,false),["1","2"]).back.x);
  for(const a of [[],[["1","2"]],[["1","2"],["0"]]])assert.throws(()=>factor(a));
});

test("Workshops render, stay visible from the hub, and keep answers in memory",()=>{
  const {markovPath}=load("@/lib/markov");
  setParams(new URLSearchParams());
  const render=path=>renderToStaticMarkup(createElement(load("@/app"+path+"/page").default));
  for(const path of [markovPath,factorPath]){
    const html=render(path);
    assert.equal((html.match(/<h1/g)||[]).length,1);
    assert.doesNotMatch(html,/NaN|Infinity|DMNS|moodle|\.local-only/);
    assert.ok(html.includes("Check answer"));
    for(const from of ["/linear-algebra","/linear-algebra/learn","/linear-algebra/start"])
      assert.ok(render(from).includes('href="'+path+'"'));
  }
  for(const file of ["lib/factorization.ts","lib/markov.ts","components/math/FactorStudio.tsx","components/math/MarkovStudio.tsx","components/math/WorkshopTools.tsx"])
    assert.doesNotMatch(source(file),/localStorage|sessionStorage|fetch\(|analytics|progressStore|moodle|DMNS/i);
});
