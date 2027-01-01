import test from "node:test";
import assert from "node:assert/strict";
import {load} from "./render.mjs";
const t=load("@/lib/transformations");
const {multiply}=load("@/lib/matrices");
const {Identity:I,Zero:Z,Shear:S,"Quarter turn":R}=t.maps;
const origin=["0","0"];

test("All 625 small integer maps have the right rank, collision or two-sided inverse",()=>{
  for(let k=0;k<625;k++){
    const [p,q,r,s]=[0,1,2,3].map(i=>Math.floor(k/5**i)%5-2);
    const a=[[p,q],[r,s]].map(row=>row.map(String));
    const result=t.analyzeMap(a);
    const d=p*s-q*r;
    assert.equal(result.determinant,String(d));
    assert.equal(result.rank,d?2:(p||q||r||s)?1:0);
    if(!d){
      assert.equal(result.inverse,null);
      assert.notDeepEqual(result.kernel,origin);
      assert.deepEqual(t.imageOf(a,result.kernel),origin);
      const x=["-1/2","7"];
      assert.deepEqual(t.imageOf(a,t.shifted(x,result.kernel)),t.imageOf(a,x));
      continue;
    }
    let rows=t.inverseStart(a);
    for(let count=0;count<10;count++){
      const {move}=t.suggestInverse(rows);
      if(!move)break;
      rows=t.inverseStep(rows,move);
    }
    assert.deepEqual(rows.map(row=>row.slice(0,2)),I);
    assert.deepEqual(rows.map(row=>row.slice(2)),result.inverse);
    assert.deepEqual(multiply(result.inverse,a),I);
    assert.deepEqual(multiply(a,result.inverse),I);
    assert.equal(t.suggestInverse(rows).move,null);
  }
  assert.equal(t.suggestInverse(t.inverseStart(R)).move.kind,"swap");
  assert.equal(t.suggestInverse(t.inverseStart(Z)).move,null);
});

test("Every preset pair agrees with sequential application and inverse order",()=>{
  const all=Object.values(t.maps).map(a=>t.readModel({...t.initial,a}).a);
  for(const a of all)for(const b of all){
    const x=["3/4","-2"];
    const {ab,ba,afterAB,afterBA}=t.composition(a,b,x);
    assert.deepEqual(t.imageOf(ab,x),afterAB);
    assert.deepEqual(t.imageOf(ba,x),afterBA);
    const ai=t.analyzeMap(a).inverse,bi=t.analyzeMap(b).inverse;
    if(ai&&bi){
      assert.deepEqual(t.analyzeMap(ba).inverse,multiply(ai,bi));
      assert.deepEqual(t.imageOf(multiply(ai,bi),afterBA),x);
    }else assert.equal(t.analyzeMap(ba).inverse,null);
  }
});

test("Matching on one probe does not imply commutation and feedback detects order",()=>{
  const c=t.composition(R,S,["1","0"]);
  assert.deepEqual(c.afterBA,["1","1"]);
  assert.deepEqual(c.afterAB,["0","1"]);
  assert.match(t.checkImage(c.afterAB,c.afterBA,c.afterAB),/opposite order/);
  assert.match(t.checkImage(["1","-1"],c.afterBA,c.afterAB),/coordinate 2/);
  assert.match(t.checkImage(["2\/2","1.0"],c.afterBA,c.afterAB),/Correct/);
  const match=t.composition(S,t.maps.Stretch,["1","0"]);
  assert.equal(match.commute,false);
  assert.deepEqual(match.afterAB,match.afterBA);
  assert.equal(t.composition(S,t.maps.Double,origin).commute,true);
  assert.equal(t.composition(R,S,origin).commute,false);
});

test("Exact inverses distinguish sensitivity from singularity",()=>{
  const near=t.analyzeMap(t.maps["Nearly parallel"]);
  assert.equal(near.determinant,"1/1000000");
  assert.ok(near.condition>4e6);
  assert.deepEqual(near.inverse,[["1000001","-1000000"],["-1000000","1000000"]]);
  assert.deepEqual(t.imageOf(near.inverse,["0","0.000001"]),["-1","1"]);
  assert.equal(t.analyzeMap([[".000001","0"],["0",".000001"]]).condition,1);
  const a=t.maps["Fractional inverse"];
  assert.equal(t.checkInverse(a,[["2/3","-1/3"],["-1/3","2/3"]]).ok,true);
  assert.match(t.checkInverse(a,I).text,/AC at .*1, 1.* is 2/);
  assert.throws(()=>t.checkInverse(a,[["1/0","0"],["0","1"]]));
});

test("Rotation preserves length and orientation while straight interpolation can collapse",()=>{
  for(const target of [[-1,0,0,-1],[0,-1,1,0],[Math.SQRT1_2,-Math.SQRT1_2,Math.SQRT1_2,Math.SQRT1_2]]){
    for(let i=0;i<=100;i++){
      const [a,b,c,d]=t.frame(target,i/100,true);
      assert.ok(Math.abs(a*d-b*c-1)<1e-12);
      assert.ok(Math.abs(Math.hypot(a,c)-1)<1e-12);
      assert.ok(Math.abs(a*b+c*d)<1e-12);
    }
    assert.deepEqual(t.frame(target,1,true),target);
    assert.deepEqual(t.frame(target,0,false),[1,0,0,1]);
  }
  assert.deepEqual(t.frame([-1,0,0,-1],0.5,false),[0,0,0,0]);
  assert.equal(t.frame([-1,0,0,-1],0.5,true)[2],1);
});

test("Studio share links preserve fractions and reject bad shapes, ranges and modes",()=>{
  for(const mode of t.modes){
    const model={...t.initial,a:t.maps["Nearly parallel"],x:["−1/2",".25"],mode};
    const url=new URL(t.pathFor(model,true),"http://localhost");
    assert.equal(url.searchParams.get("stage"),"1");
    assert.deepEqual(t.restore(url.searchParams),model);
    assert.deepEqual(t.readModel(model).x,["-1/2","1/4"]);
  }
  for(const query of ["a=1,2,3","b=1,2,3,4,5","x=1/0,1","x=1","x=1001,0","x=0.0000001,1","view=invalid"]){
    assert.throws(()=>t.restore(new URLSearchParams(query)));
  }
});
