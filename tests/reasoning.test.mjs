import test from "node:test";
import assert from "node:assert/strict";
import {load} from "./render.mjs";

const {collection,makeChallenge,checkConstruction,challengePath,readChallenge}=load("@/lib/reasoning");
const task=(id,variant=0)=>makeChallenge({id,variant});
const grid=m=>m.map(row=>row.map(String));
const vector=(...args)=>args.map(x=>[String(x)]);
const verify=(t,...args)=>checkConstruction(t,args.map(grid));
const I=[[1,0],[0,1]],Z=[[0,0],[0,0]];

test("24 cases have distinct prompts or givens, complete rubrics, working exemplars and safe links",()=>{
  const seen=new Set();
  for(const {id} of collection)for(let variant=0;variant<3;variant++){
    const c=task(id,variant);
    seen.add(c.prompt+JSON.stringify(c.given));
    assert.ok(c.solution.length>=2 && c.rubric.length>=3 && c.hints.length>=2);
    assert.ok(c.steps.length||c.fields.length);
    for(const step of c.steps){
      assert.equal(step.options.filter(o=>o.correct).length,1);
      assert.ok(step.options.every(o=>o.feedback.length>10));
      assert.equal(new Set(step.options.map(o=>o.label)).size,step.options.length);
    }
    if(c.verify){
      assert.equal(checkConstruction(c,c.example).ok,true,id+" "+variant);
      assert.equal(checkConstruction(c,[]).ok,false);
      for(const bad of ["","1/0","1e9","1/","99999999999999999"]){
        const m=structuredClone(c.example);
        m[0][0][0]=bad;
        const result=checkConstruction(c,m);
        assert.equal(result.ok,false);
        assert.match(result.text,/row 1, column 1/);
      }
    }
    const path=new URL(challengePath({id,variant},true),"http://localhost");
    assert.deepEqual(readChallenge(path.searchParams),{id,variant});
    assert.deepEqual([...path.searchParams.keys()],["task","case","stage"]);
  }
  assert.equal(seen.size,24);
  for(const q of ["task=constructor","case=01","case=4","case=-1","case=1.5","case=NaN","task=bad"])
    assert.equal(readChallenge(new URLSearchParams(q)),null);
});

test("Span and guaranteed third points accept precisely the required lines with exclusions",()=>{
  const u=[[2,1],[0,3],[-1,2]];
  const points=[[[1,2],[3,0]],[[0,2],[-1,1]],[[2,-1],[0,3]]];
  for(let v=0;v<3;v++){
    const span=task("span",v),count=task("count",v);
    const [a,b]=u[v],[[p,q],[r,s]]=points[v];
    for(let x=-8;x<=8;x++)for(let y=-8;y<=8;y++){
      assert.equal(verify(span,vector(x,y)).ok,(x!==0||y!==0)&&(x!==a||y!==b)&&a*y===b*x);
      assert.equal(verify(count,vector(x,y)).ok,
        (x!==p||y!==q)&&(x!==r||y!==s)&&(r-p)*(y-q)===(s-q)*(x-p));
    }
  }
  assert.ok(verify(task("span"),vector("-1/2","-.25")).ok);
  assert.ok(verify(task("count",1),vector("-1/2","3/2")).ok);
});

test("Line construction distinguishes equality from containment and accepts row-equivalent alternatives",()=>{
  const t=task("line");
  assert.ok(verify(t,[[1,1,0,3],[0,1,1,2]]).ok);
  assert.ok(verify(t,[[1,2,1,5],["1/2","1/2",0,"1.5"]]).ok);
  assert.match(verify(t,[[1,1,0,3],[2,2,0,6]]).text,/independent/);
  assert.match(verify(t,[[1,1,0,3],[0,1,0,2]]).text,/direction/);
  assert.match(verify(t,[[1,1,0,4],[0,1,1,2]]).text,/t = 0/);
  const data=[[[1,2,0],[1,-1,1]],[[-2,0,3],[0,1,1]],[[0,1,-1],[2,1,-1]]];
  const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
  for(const [v,[p,d]] of data.entries()){
    const c=task("line",v);
    const rows=Array.from({length:27},(_,i)=>[i%3-1,Math.floor(i/3)%3-1,Math.floor(i/9)-1]);
    for(const a of rows)for(const b of rows){
      const independent=a.some((x,i)=>b.some((y,j)=>x*y!==a[j]*b[i]));
      const matches=dot(a,d)===0&&dot(b,d)===0&&independent;
      assert.equal(verify(c,[[...a,dot(a,p)],[...b,dot(b,p)]]).ok,matches);
    }
  }
});

test("Debugging isolates the first bad transition, repairs its target and changes the verdict",()=>{
  for(let v=0;v<3;v++){
    const c=task("repair",v);
    const matrices=c.given.slice(0,4).map(line=>[...line.matchAll(/\[(-?\d+), (-?\d+) \| (-?\d+)\]/g)].map(m=>m.slice(1).map(Number)));
    const errors=[];
    for(let i=0;i<3;i++){
      const [a,b]=matrices[i];
      const expected=[ [a.map(x=>2*x),b],[b,a],[a,a.map((x,j)=>x+b[j])] ][i];
      if(JSON.stringify(expected)!==JSON.stringify(matrices[i+1])){
        errors.push(i);
        const row=i===0?0:1;
        assert.ok(verify(c,[expected[row]]).ok);
        assert.equal(verify(c,[matrices[i+1][row]]).ok,false);
      }
    }
    assert.deepEqual(errors,[v]);
    assert.equal(c.steps[0].options.find(o=>o.correct).label,"Step "+(v+1));
    const rhs=matrices[0][1][2]+2*matrices[0][0][2];
    assert.equal(c.steps[2].options.find(o=>o.correct).label,rhs?"No solution":"Infinitely many solutions");
  }
});

test("A transfer task requires both images and handles incompatible dependent data",()=>{
  assert.ok(verify(task("map"),[[2,1],[-1,1]]).ok);
  assert.match(verify(task("map"),[[3,0],[0,0]]).text,/\(1, -1\)/);
  assert.ok(verify(task("map",1),[["2/6","1/3"],[-1,2]]).ok);
  assert.equal(verify(task("map",1),[[".333333333333333","1/3"],[-1,2]]).ok,false);
  assert.match(task("map",2).steps[0].options.find(o=>o.correct).label,/No such map/);
});

test("Zero-product checks agree with all 6,561 ternary pairs in both orders",()=>{
  const matrices=Array.from({length:81},(_,i)=>[[0,1],[2,3]].map(row=>row.map(j=>Math.floor(i/3**j)%3-1)));
  const zeroProduct=([[a,b],[c,d]],[[e,f],[g,h]])=>!(a*e+b*g||a*f+b*h||c*e+d*g||c*f+d*h);
  const [plain,ordered,square]=[0,1,2].map(v=>task("zero",v));
  for(const a of matrices){
    assert.equal(verify(square,a).ok,a.flat().some(Boolean)&&zeroProduct(a,a));
    for(const b of matrices){
      const valid=a.flat().some(Boolean)&&b.flat().some(Boolean)&&zeroProduct(a,b);
      assert.equal(verify(plain,a,b).ok,valid);
      assert.equal(verify(ordered,a,b).ok,valid&&!zeroProduct(b,a));
    }
  }
  assert.match(verify(plain,Z,I).text,/nonzero/);
  assert.ok(verify(square,[["1/2","1/2"],["-1/2","-1/2"]]).ok);
});

test("Rectangular products can be invertible without being identity, unlike singular examples",()=>{
  const small=task("interview"),large=task("interview",1);
  assert.ok(verify(small,[[2,0]],[[3],[1]]).ok);
  assert.equal(verify(small,[[1,1]],[[1],[-1]]).ok,false);
  assert.ok(verify(large,[[1,1,0],[0,0,1]],[[1,0],[1,1],[0,2]]).ok);
  assert.equal(verify(large,[[1,1,0],[2,2,0]],[[1,0],[1,1],[0,2]]).ok,false);
  assert.match(task("interview",2).steps[1].options.find(o=>o.correct).label,/A⁻¹B⁻¹/);
  for(const [i,pattern] of [/Swap/,/1\/c/,/Subtract/].entries())
    assert.match(task("proof",i).steps[1].options.find(o=>o.correct).label,pattern);
});
