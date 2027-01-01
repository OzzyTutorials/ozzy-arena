import test from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {load,setParams,source} from "./render.mjs";

const {basesPath,analyze,combination,checkRelation,lists,kits,selection,frames,coordinates,
  changeOfBasis,checkCoordinates,dimensionTask}=load("@/lib/bases");
const {imageOf}=load("@/lib/transformations");
const {multiply}=load("@/lib/matrices");
const {createRng}=load("@/lib/prng");

const grid=Array.from({length:49},(_,i)=>[String(i%7-3),String(Math.floor(i/7)-3)]);
const det=(u,v)=>u[0]*v[1]-u[1]*v[0];
// Clear denominators independently of the workshop's fraction and elimination code.
function witness(list,relation){
  assert.equal(relation.length,list.length);
  const parts=relation.map(x=>x.split("/").map(Number));
  const product=parts.reduce((p,[,d=1])=>p*d,1);
  const c=parts.map(([n,d=1])=>n*product/d);
  assert.ok(c.some(x=>x!==0));
  for(let j=0;j<list[0].length;j++)
    assert.equal(list.reduce((sum,v,i)=>sum+c[i]*v[j],0),0);
}

test("All 2,401 draggable pairs and 117,649 triples agree with planar minors and give valid witnesses",()=>{
  for(const u of grid)for(const v of grid){
    const pair=analyze([u,v],2);
    assert.equal(pair.independent,det(u,v)!==0);
    assert.equal(pair.dimension,det(u,v)?2:[...u,...v].some(Number)?1:0);
    if(!pair.independent)witness([u,v],pair.relation);
    for(const w of grid){
      const list=[u,v,w],triple=analyze(list,2);
      assert.equal(triple.independent,false);
      assert.equal(triple.dimension,det(u,v)||det(u,w)||det(v,w)?2:pair.dimension||Number(w.some(Number)));
      witness(list,triple.relation);
    }
  }
});

test("Feedback distinguishes trivial, malformed, residual and equivalent nontrivial combinations",()=>{
  const list=lists["Three directions"];
  for(const values of [["1","1","-1"],["1/2","0.5","−1/2"],["-3","-3","3"]]){
    const result=checkRelation(list,values,2);
    assert.ok(result.ok);
    assert.match(result.message,/v3 = \(1\)v1 \+ \(1\)v2/);
  }
  assert.match(checkRelation(list,["-0","0/7","0.0"],2).message,/at least one/i);
  assert.match(checkRelation(list,["1","1","0"],2).message,/\(1, 3\)/);
  for(const entry of ["","1/0","7e100","1".repeat(19),"0.5000000000000001"]){
    assert.equal(checkRelation(list,[".5",entry,"-.5"],2).ok,false);
  }
  assert.ok(checkRelation(lists.Repeated,["1","-1"],2).ok);
  assert.ok(checkRelation(lists["Zero vector"],["0","1"],2).ok);
  assert.ok(analyze(lists["Almost parallel"],2).independent);
  assert.deepEqual(combination([],[],3),["0","0","0"]);
  assert.throws(()=>analyze([["1"]],2));
  assert.throws(()=>combination(list,["1"],2));
});

// A different rank oracle for the small card sets. Find the largest nonzero minor.
function* subsets(a,k){
  if(!k){yield [];return}
  for(let i=0;i<=a.length-k;i++)for(const rest of subsets(a.slice(i+1),k-1))yield [a[i],...rest];
}
function determinant(rows){
  if(rows.length===1)return +rows[0][0];
  return rows[0].reduce((sum,x,j)=>sum+(j%2?-1:1)*x*
    determinant(rows.slice(1).map(r=>r.filter((_,k)=>k!==j))),0);
}
function rank(list){
  if(!list.length)return 0;
  const cols=Object.keys(list[0]);
  for(let k=Math.min(cols.length,list.length);k>0;k--)
    for(const rows of subsets(list,k))for(const c of subsets(cols,k))
      if(determinant(rows.map(r=>c.map(j=>r[j]))))return k;
  return 0;
}
function* orders(pool,picked=[]){
  yield picked;
  for(const i of pool)if(!picked.includes(i))yield* orders(pool,[...picked,i]);
}

test("Every ordered card selection checks membership, independence, dimension and spanning separately",()=>{
  const dims=[2,3,3,3,0];
  const belongs=[([x,y,z])=>+z===+x+ +y,()=>true,()=>true,([,b,c])=>b===c,v=>v.every(x=>x==="0")];
  let total=0;
  for(const [i,kit] of kits.entries()){
    assert.equal(rank(kit.generators),dims[i]);
    assert.ok(kit.generators.every(belongs[i]));
    let count=0;
    for(const indices of orders(kit.pool.map((_,j)=>j))){
      total++;
      const list=indices.map(j=>kit.pool[j]);
      const r=rank(list),outside=list.findIndex(v=>!belongs[i](v));
      const result=selection(kit,indices);
      assert.deepEqual(result.list,list);
      assert.equal(result.outside,outside);
      assert.equal(result.dimension,r);
      const kept=result.keep.map(j=>kit.pool[j]);
      assert.deepEqual(result.keep,indices.filter((_,j)=>rank(list.slice(0,j+1))>rank(list.slice(0,j))));
      assert.equal(kept.length,r);
      assert.equal(rank(kept),r);
      assert.equal(rank([...kept,...list]),r);
      assert.equal(result.independent,r===list.length);
      assert.equal(result.basis,outside<0&&r===list.length&&r===dims[i]);
      assert.equal(Boolean(result.missing),rank([...list,...kit.generators])>r);
      if(result.missing)assert.ok(rank([...list,result.missing])>r);
      if(!result.independent)witness(list,result.relation);
      if(result.basis)count++;
      assert.ok(result.feedback.length);
    }
    assert.ok(count>0);
  }
  assert.equal(total,1320);
  assert.match(selection(kits[0],[1,0]).feedback.join(" "),/Removing A/);
  assert.match(selection(kits[4],[]).feedback[0],/empty list/);
  assert.throws(()=>selection(kits[0],[0,0]));
  assert.throws(()=>selection(kits[0],[5]));
});

test("Pivot tables render every card including five-column selections without the augmented zero column",()=>{
  const {PivotTables}=load("@/components/math/BasisStudio");
  const rows=grid=>grid.map(row=>"("+row.join(", ")+")").join(", ");
  for(const kit of kits)for(const indices of [kit.pool.map((_,j)=>j),kit.pool.map((_,j)=>j).reverse()]){
    const result=selection(kit,indices);
    const html=renderToStaticMarkup(createElement(PivotTables,result));
    const original=kit.pool[0].map((_,i)=>indices.map(j=>kit.pool[j][i]));
    assert.ok(html.includes('aria-label="Original with rows '+rows(original)+'"'));
    assert.ok(html.includes('aria-label="RREF with rows '+rows(result.reduced.rref.map(row=>row.slice(0,indices.length)))+'"'));
  }
});

test("All 900 frame and target combinations reconstruct exactly and compose in the correct order",()=>{
  for(const b of Object.values(frames))for(const c of Object.values(frames))
    for(const x of grid.filter(v=>v.every(z=>Math.abs(z)<=2))){
      const {source,target,map}=changeOfBasis(b,c,x);
      for(const [m,result] of [[b,source],[c,target]]){
        if(det(...m)){
          assert.equal(result.ambiguity,null);
          assert.deepEqual(imageOf(m,result.values),x);
          assert.deepEqual(multiply(m,result.inverse),frames.Standard);
          assert.deepEqual(result.reduced.rref,[["1","0",result.values[0]],["0","1",result.values[1]]]);
        }else{
          assert.equal(result.inverse,null);
          assert.deepEqual(result.ambiguity,["-2","1"]);
          assert.equal(Boolean(result.values),x[0]===x[1]);
          if(result.values)assert.deepEqual(imageOf(m,result.values),x);
        }
      }
      if(!det(...b)||!det(...c))assert.equal(map,null);
      else{
        assert.deepEqual(multiply(c,map),b);
        assert.deepEqual(imageOf(map,source.values),target.values);
        assert.deepEqual(multiply(map,changeOfBasis(c,b,x).map),frames.Standard);
      }
    }
});

test("Coordinate checker accepts exact fractions, pinpoints residuals and distinguishes nonuniqueness",()=>{
  const x=["2","1"];
  assert.deepEqual(coordinates(frames.Diagonals,x).values,["3/2","-1/2"]);
  assert.deepEqual(coordinates(frames.Reversed,x).values,["1","2"]);
  assert.ok(checkCoordinates(frames.Diagonals,x,["1.50","−2/4"]).ok);
  assert.match(checkCoordinates(frames.Diagonals,x,["1","-1"]).message,/row 2/);
  for(const pair of [["1","0"],["-1","1"],["0",".5"]]){
    const result=checkCoordinates(frames.Collapsed,["1","1"],pair);
    assert.ok(result.ok);
    assert.match(result.message,/infinitely many/);
    assert.equal(checkCoordinates(frames.Collapsed,x,pair).ok,false);
  }
  assert.equal(checkCoordinates(frames.Standard,x,["1/0","1"]).ok,false);
});

test("100 reproducible dimension sets cover the eight families with reasons and hints",()=>{
  for(let index=0;index<800;index++){
    const rng=createRng("dimension-"+index);
    const n=rng.int(2,7),m=rng.int(2,5),k=rng.int(1,n-1);
    const task=dimensionTask(index);
    assert.equal(task.count,8);
    assert.equal(task.answer,String([n+1,n*m,n*(n+1)/2,n-1,n-k,m,1,0][index%8]));
    assert.deepEqual(task,dimensionTask(index));
    assert.ok(task.hint.length>15&&task.reason.length>40);
    assert.doesNotMatch(task.prompt+task.reason,/undefined|NaN/);
  }
});

test("The workshop exposes labelled graphics, keyboard alternatives and independent topic links",()=>{
  setParams(new URLSearchParams());
  const render=path=>renderToStaticMarkup(createElement(load("@/app"+path+"/page").default));
  const html=render(basesPath);
  assert.equal((html.match(/<h1/g)||[]).length,1);
  assert.match(html,/role="img" aria-label="v1 = /);
  assert.equal((html.match(/type="range"/g)||[]).length,8);
  for(const el of html.match(/<input[^>]+type="range"[^>]*>/g))assert.match(el,/aria-label/);
  assert.doesNotMatch(html,/NaN|Infinity|DMNS|moodle|\.local-only/);
  for(const from of ["/linear-algebra","/linear-algebra/learn","/linear-algebra/start","/linear-algebra/vector-spaces"])
    assert.ok(render(from).includes('href="'+basesPath+'"'));
  for(const file of ["lib/bases.ts","components/math/BasisPlot.tsx","components/math/BasisStudio.tsx","app/linear-algebra/bases/page.tsx"])
    assert.doesNotMatch(source(file),/localStorage|sessionStorage|fetch\(|analytics|progressStore|moodle|DMNS/i);
});
