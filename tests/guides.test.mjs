import {test} from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
import {load,source} from "./render.mjs";
const {guides,paths,library,schedule,readBook}=load("@/lib/guides");
const {inspect,readSystem}=load("@/lib/linear");
const {loadExample,calculate}=load("@/lib/matrices");
const {imageOf,restore,readModel,composition}=load("@/lib/transformations");
const {restoreScan,reconstruct}=load("@/lib/scanner");
const params=g=>new URLSearchParams(g.activity.split("?")[1]);
const lesson=id=>guides.find(g=>g.slug===id);
test("Nine distinct guides cover the three paths and carry reviewed answer indices",()=>{
  assert.deepEqual(paths.flatMap(p=>p.slice(1)),guides.map(g=>g.slug));
  assert.deepEqual(guides.map(g=>g.correct),[1,2,0,1,2,0,2,1,0]);
  const ids=new Set(guides.map(g=>g.slug));
  assert.equal(ids.size,9);
  for(const g of guides){
    assert.equal(g.path,library+"/"+g.slug);
    assert.equal(g.options.length,3);
    assert.ok(g.options.every(([label,text])=>label.length && text.length>20));
    assert.equal(g.steps.length,3);
    assert.ok(g.objective && g.prior && g.definition && g.transfer && g.solution);
    assert.ok(g.activity.startsWith("/linear-algebra/"));
    assert.match(g.challenge,/^\/linear-algebra\/challenges\?task=/);
  }
  assert.doesNotMatch(source("content/concepts.json"),/http|ozzy|moodle|DMNS|university|tracking/i);
  if(existsSync("resources/register.json")){
    const registry=JSON.parse(readFileSync("resources/register.json","utf8"));
    for(const id of ids)assert.ok(registry.resources.find(row=>row.id===id)?.localReview);
    assert.ok(registry.version && registry.ownership && registry.allowed && registry.validation.length);
  }
});

test("Every deep link instantiates the actual worked example",()=>{
  for(const slug of ["vectors","span"]){
    const p=params(lesson(slug));
    const [a,b,c,d,x,y,s,t]=p.get("points").split(",").map(Number);
    assert.deepEqual([s+p.get("s")*a+p.get("t")*c,t+p.get("s")*b+p.get("t")*d],[x,y]);
    assert.deepEqual([x,y],slug==="span"?[4,3]:[5,1]);
  }
  const inspectLink=id=>inspect(readSystem(params(lesson(id)).get("matrix").split(";").map(r=>r.split(","))));
  assert.deepEqual(inspectLink("elimination").base,["3","2"]);
  assert.deepEqual(inspectLink("free-variables").directions,[["-3","1"]]);
  assert.deepEqual(reconstruct(restoreScan(params(lesson("reconstruction")))).result.base,["5","4","2"]);
  const product=loadExample(params(lesson("matrix-multiplication")));
  const transpose=loadExample(params(lesson("transpose")));
  assert.equal(product.op,"vector");
  assert.equal(transpose.op,"rule");
  assert.deepEqual(imageOf(product.a,product.b.flat()),["1","2"]);
  assert.deepEqual(imageOf(transpose.a,transpose.b.flat()),["0","2"]);
  for(const item of [product,transpose])assert.doesNotThrow(()=>calculate(item));
  const {a,b,x}=readModel(restore(params(lesson("composition"))));
  const orders=composition(a,b,x);
  assert.deepEqual(orders.afterAB,["0","1"]);
  assert.deepEqual(orders.afterBA,["1","1"]);
  const inv=readModel(restore(params(lesson("inverses"))));
  assert.deepEqual(imageOf(inv.a,inv.x),["5","4"]);
  assert.equal(inv.mode,"Inverses");
});

test("Review data is minimal, malformed values ignored and retries cannot advance the interval",()=>{
  const day=86400000;
  let saved=schedule(undefined,true,0);
  assert.deepEqual(saved,{due:day,level:1});
  assert.deepEqual(schedule(saved,true,1),saved);
  saved=schedule(saved,true,day);
  assert.equal(saved.due,4*day);
  assert.equal(schedule(saved,true,4*day).due,11*day);
  assert.deepEqual(schedule(saved,false,99),{level:0,due:99});
  assert.deepEqual(readBook("garbage"),{});
  assert.deepEqual(readBook(JSON.stringify({vectors:{...saved,notes:"discard"},span:{due:-1,level:0},fake:saved})),{vectors:saved});
});

test("Independent calculations validate the guide checks and transfer examples",()=>{
  const correct=id=>{
    const g=lesson(id);
    return g.options[g.correct][0];
  };
  const ordered=(x,y)=>("("+x+", "+y+")").replaceAll("-","−");
  assert.equal(correct("vectors"),ordered(1-(-2),1-3));
  assert.ok(lesson("vectors").solution.includes(ordered(3+3,0-2)));
  for(const [i,[label]] of lesson("span").options.entries()){
    const [x,y]=label.slice(1,-1).split(", ").map(s=>s==="1/2"?0.5:Number(s));
    assert.equal(x!==2*y,i===lesson("span").correct);
  }
  assert.equal(correct("elimination"),"[2, −6 ∣ 8]");
  assert.equal(1+2*3,7);
  assert.equal(2*1+5*3,17);
  assert.equal(correct("free-variables"),"Two");
  for(let t=-10;t<=10;t++){
    const x=6-3*t;
    assert.equal(2*x+6*t,12);
    const [a,b,c]=[9-t,t,6-t];
    assert.deepEqual([a+b,b+c],[9,6]);
  }
  assert.equal(correct("reconstruction"),"A unique but different triple fits");
  assert.deepEqual([5.5+3.5,3.5+2.5,5.5+2.5],[9,6,8]);
  assert.equal(correct("matrix-multiplication"),"2 × 4");
  assert.ok(lesson("matrix-multiplication").solution.includes(ordered(2-1,1-3+2*3)));
  assert.equal(correct("transpose"),"Row 3, column 2");
  assert.equal(correct("composition"),"ABx");
  assert.ok(lesson("composition").solution.includes(ordered(-1,0)));
  assert.equal(correct("inverses"),"(1, 2) and (1, 3)");
  assert.deepEqual([(2*5-4)/3,(-5+2*4)/3],[2,1]);
});

test("Independent package remains expressly excluded from source control and deployment",()=>{
  for(const name of [".gitignore",".vercelignore"]){
    assert.ok(readFileSync(name,"utf8").split(/\r?\n/).includes(".local-only/"));
  }
  const pkg=JSON.parse(readFileSync("package.json","utf8"));
  assert.doesNotMatch(pkg.scripts.build,/export|quarto|private/);
  assert.doesNotMatch(source("lib/guides.ts"),/\.local-only|questions\.xml|instructor\/|Moodle/);
});
