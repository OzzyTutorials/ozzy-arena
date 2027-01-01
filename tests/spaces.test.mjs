import test from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {load,setParams,source} from "./render.mjs";

const {spacesPath,shapeKeys,contains,evaluateTrial,example,moveLine,combine,polynomial,families,familyKeys,
  inFamily,puzzle,puzzleCount,grade,inputLabels}=load("@/lib/spaces");
const {argumentsForSpaces}=load("@/lib/spaceProofs");
const {numeric}=load("@/lib/transformations");
const {createRng}=load("@/lib/prng");

const grid=Array.from({length:9},(_,i)=>(i-4)/2);
const points=grid.flatMap(x=>grid.map(y=>[x,y]));
const shapes=shapeKeys.flatMap(id=>(id==="line"?[-2,-1,0,1,2]:[0]).map(c=>[id,c]));
// Independent membership checks in quarter units. A scalar and a coordinate
// are each multiples of 1/2, so their product is always on this grid.
function member(id,c,[x,y]){
  const a=4*x,b=4*y;
  switch(id){
    case "line":return a+4*c===b;
    case "axes":return a*b===0;
    case "quadrant":return Math.min(a,b)>=0;
    case "disk":return a*a+b*b<=16;
    case "lattice":return a%4===0 && b%4===0;
    case "probability":return a>=0 && a<=4 && b===4-a;
    case "zero":return a*a+b*b===0;
    case "plane":return true;
    default:throw new Error(id);
  }
}

test("Every available plane pair, scalar and zero trial respects the domain of the claim",()=>{
  let count=0;
  for(const [id,c] of shapes){
    const verdict=example(id,c).subspace;
    assert.equal(verdict,(id==="line"&&c===0)||id==="zero"||id==="plane");
    let failure=false;
    const check=(u,v,k,op,out,valid)=>{
      const r=evaluateTrial(id,c,{u,v,k,op});
      assert.deepEqual(r.out,out);
      const inside=member(id,c,out);
      assert.equal(r.inside,inside);
      assert.equal(r.result,!valid?"invalid":inside?"passes":"counterexample");
      failure ||= valid && !inside;
      count++;
    };
    check([1,2],[-1,2],0,"zero",[0,0],true);
    for(const u of points){
      assert.equal(contains(id,c,u),member(id,c,u));
      for(const v of points)check(u,v,1,"add",[u[0]+v[0],u[1]+v[1]],member(id,c,u)&&member(id,c,v));
      for(const k of grid)check(u,[1,2],k,"scale",[k*u[0],k*u[1]],member(id,c,u));
    }
    assert.equal(failure,!verdict);
  }
  assert.equal(count,87492);
});

test("Worked trials, translated lines, lattice halves and invalid inputs",()=>{
  for(const [id,c] of shapes){
    const q=example(id,c);
    assert.equal(evaluateTrial(id,c,q.sample).result,q.subspace?"passes":"counterexample");
  }
  assert.equal(evaluateTrial("axes",0,{op:"add",u:[1,1],v:[-1,-1],k:1}).result,"invalid");
  assert.equal(evaluateTrial("axes",0,{op:"scale",u:[1,0],v:[1,1],k:0}).result,"passes");
  assert.equal(evaluateTrial("disk",0,{op:"scale",u:[1,1],v:[0,0],k:2}).result,"invalid");
  assert.equal(contains("probability",0,[-1,2]),false);
  assert.throws(()=>evaluateTrial("plane",0,{op:"add",u:[1/3,1],v:[2,0],k:1}));
  assert.throws(()=>evaluateTrial("line",3,example("line",0).sample));
});

test("Moving the line keeps the selected test, scalar and valid inputs",()=>{
  for(const c of [-2,-1,0,1,2])for(const u of points)for(const op of ["zero","scale","add"]){
    const t=moveLine({u,v:[-u[0],0],k:-1,op},c);
    assert.equal(t.op,op);
    assert.equal(t.k,-1);
    for(const v of [t.u,t.v])assert.ok(member("line",c,v));
    assert.equal(evaluateTrial("line",c,t).result,c===0?"passes":"counterexample");
  }
});

test("Every polynomial and matrix combination agrees with a separate entrywise check",()=>{
  const values=["-2","-1","-1/2","0","1/2","1","2"];
  for(const id of familyKeys){
    const {u,v,subspace}=families[id];
    assert.equal(inFamily(id,u),true);
    assert.equal(inFamily(id,v),true);
    let fail=false;
    for(const a of values)for(const b of values){
      const q=combine(u,v,a,b), [x,y,z,w]=q.map(numeric);
      assert.deepEqual(q.map(numeric),u.map((s,i)=>numeric(s)*numeric(a)+numeric(v[i])*numeric(b)+0));
      const expected={root:x+y+z===0,degree:z!==0,symmetric:y===z,trace:x===-w,singular:x*w===y*z}[id];
      assert.equal(inFamily(id,q),expected);
      if(!expected)fail=true;
    }
    assert.equal(subspace,!fail);
  }
  assert.equal(polynomial(["0","0","0"]),"0");
  assert.equal(polynomial(["-3","1/2","-1"]),"−t² + (1/2)t − 3");
  assert.equal(polynomial(["2","-1","0"]),"−t + 2");
  assert.equal(inFamily("symmetric",["0","1/2","0.5","1"]),true);
  assert.equal(inFamily("root",["1","1","-1"]),false);
  assert.equal(inFamily("trace",["2","1","0","-3"]),false);
  assert.throws(()=>combine(["1"],["2","3"],"1","0"));
});

test("Counterexample grading accepts alternative witnesses, rejects bad premises and handles invalid fractions",()=>{
  for(let i=0;i<100*puzzleCount;i++){
    const p=puzzle(i);
    assert.equal(grade(i,p.example).ok,true,p.prompt);
    assert.equal(p.prompt,puzzle(i).prompt);
    for(const bad of ["0","","1/0","1e3","NaN","12345678901234567"])
      assert.equal(grade(i,p.example.map(()=>bad)).ok,false);
    assert.equal(grade(i,[]).ok,false);
    const alt=[["0.5","0",String(-Number(p.example[2])),String(-Number(p.example[3]))],
      ["1/2","0","−1/3"],["-1/2","0.5"],["0","1/3","-7","0"],["3","6","1/2"]][i%5];
    assert.equal(grade(i,alt).ok,true);
  }
  assert.equal(grade(0,["0","3","1","0"]).ok,false);
  assert.equal(grade(1,["-1","0","1"]).ok,false);
  assert.equal(grade(2,["1","-0.999999999"]).ok,false);
  assert.equal(grade(3,["1","1","2","0"]).ok,false);
  assert.equal(grade(4,["1/3","1","2"]).ok,false);
});

test("Generated challenge decisions match independent predicates for 5,000 candidate witnesses",()=>{
  const rng=createRng("space-witness-check");
  for(let i=0;i<5000;i++){
    const index=i%5;
    const [a,b,c,d]=inputLabels[index].map(()=>rng.int(-4,4)/2);
    const p=puzzle(i);
    const m=Number(p.prompt.match(/\((-?\d+)\)x|\((-?\d+)\)y/)?.slice(1).find(Boolean));
    const line=(x,y)=>y===0||m*x===y;
    const expected=[line(a,b)&&line(c,d)&&!line(a+c,b+d),a+m*b>=0&&(a+m*b)*c<0,
      a!==0&&b!==0&&a+b===0,a*b===0&&c*d===0&&(a+c)*(b+d)!==0,
      Number.isInteger(a)&&Number.isInteger(b)&&(!Number.isInteger(a*c)||!Number.isInteger(b*c))][index];
    assert.equal(grade(i,[a,b,c,d].slice(0,inputLabels[index].length).map(String)).ok,expected,p.prompt);
  }
});

test("Proof sequences have complete feedback and the shifted operations respect translation",()=>{
  assert.deepEqual(argumentsForSpaces.map(a=>a.steps.map(s=>s.correct)),[[1,2],[0,2,1],[2,0,1],[1,0,2],[1,0,2]]);
  for(const a of argumentsForSpaces)for(const s of a.steps){
    assert.equal(new Set(s.choices.map(([choice])=>choice)).size,3);
    assert.ok(s.choices.every(([,reason])=>reason.length>20));
  }
  const f=x=>x-1,add=(x,y)=>x+y-1,scale=(a,x)=>1+a*(x-1);
  for(const x of grid)for(const y of grid){
    assert.equal(f(add(x,y)),f(x)+f(y));
    assert.equal(f(scale(x,y)),x*f(y)+0);
    assert.equal(add(x,1),x);
    assert.equal(add(x,2-x),1);
  }
});

test("Workshop has keyboard alternatives, descriptions and independent topic navigation",()=>{
  setParams(new URLSearchParams());
  const render=path=>renderToStaticMarkup(createElement(load("@/app"+path+"/page").default));
  const html=render(spacesPath);
  assert.equal((html.match(/<h1/g)||[]).length,1);
  assert.match(html,/role="img" aria-label="x = 0 or y = 0/);
  assert.equal((html.match(/type="range"/g)||[]).length,4);
  for(const el of html.match(/<input[^>]+type="range"[^>]*>/g))assert.match(el,/aria-label/);
  assert.doesNotMatch(html,/NaN|Infinity|DMNS|moodle|\.local-only/);
  for(const from of ["/linear-algebra","/linear-algebra/learn","/linear-algebra/start","/linear-algebra/markov-chains"])
    assert.ok(render(from).includes('href="'+spacesPath+'"'));
  for(const file of ["lib/spaces.ts","lib/spaceProofs.ts","components/math/ClosurePlot.tsx","components/math/SpaceStudio.tsx"])
    assert.doesNotMatch(source(file),/localStorage|sessionStorage|fetch\(|analytics|progressStore|moodle|DMNS/i);
});
