import test from "node:test";
import assert from "node:assert/strict";
import {readSystem,canonical,perform,inspect,nextMove,checkRow,substitute,checkPoint,checkFamily} from "../src/lib/linear.ts";
import {exercise,scanner,scannerModes,systems} from "../src/lib/systems.ts";

test("exact input and reversible operations protect the whole row",()=>{
  assert.equal(canonical("−.125"),"-1/8");
  assert.equal(canonical("-6/9"),"-2/3");
  for(const x of ["1/0","0/0","","1e7","x","2/3/4","Infinity","12-4"])assert.throws(()=>canonical(x));
  for(const input of [[],[["1"]],[["1","2"],["1"]],[["","0"]]])assert.throws(()=>readSystem(input));
  const grid=systems.Contradiction;
  const m={kind:"add",to:1,from:0,factor:"-2"};
  const next=perform(grid,m);
  assert.deepEqual(next[1],["0","0","1"]);
  assert.match(checkRow(grid,m,next,["0","0","0"]),/right-hand side/);
  assert.match(checkRow(grid,m,next,["0","1","1"]),/x2/);
  assert.equal(checkRow(grid,m,next,["0","-0","3/3"]),"");
  assert.deepEqual(perform(next,{...m,factor:"2"}),grid);
  assert.throws(()=>perform(grid,{...m,kind:"scale",factor:"0"}),/erases/);
  assert.throws(()=>perform(grid,{...m,from:1}),/different/);
  const swap={...m,kind:"swap"};
  assert.deepEqual(perform(perform(grid,swap),swap),grid);
  const scale={...m,kind:"scale",factor:"-3/7"};
  assert.deepEqual(perform(perform(grid,scale),{...scale,factor:"-7/3"}),grid);
});

test("REF, RREF and upward substitution are distinct, including missing leading columns",()=>{
  const m=[["0","2","1","5"],["0","0","2","3"]];
  assert.ok(nextMove(m).ref);
  assert.equal(nextMove(m).move.kind,"scale");
  assert.deepEqual(substitute(m,["-1/3"]).point,["-1/3","7/4","3/2"]);
  assert.equal(nextMove(inspect(m).rref).move,null);
  assert.throws(()=>substitute(systems.Contradiction,[]),/echelon/);
  assert.throws(()=>substitute(inspect(systems.Contradiction).rref,[]),/contradictory/);
  assert.equal(inspect([["0","0","0","1"]]).rank,0);
  assert.equal(inspect(systems["Zero rows"]).nullity,2);
});

test("equivalent parametrizations accepted, missing dimensions and invalid translations rejected",()=>{
  const g=systems["Two free variables"];
  assert.equal(checkFamily(g,["1","1","0"],[["0","1","2"],["3","0","3"]]),"");
  assert.match(checkFamily(g,["1","1","0"],[["0","1","2"],["0","2","4"]]),/dependent/);
  assert.match(checkFamily(g,["1","1","0"],[["0","1","2"],["0","1","3"]]),/Ax = 0/);
  assert.match(checkFamily(g,["0","0","0"],[]),/starting/);
  assert.equal(checkFamily(systems.Homogeneous,["3","-1","1"],[["-6","2","-2"]]),"");
  assert.equal(checkFamily(systems["First steps"],["1","1"],[]),"");
});

test("scanner readings distinguish redundancy, recovery and noisy conflicts",()=>{
  for(const [i,mode] of scannerModes.entries()){
    const grid=scanner(mode,[4,3,2]);
    const result=inspect(grid);
    assert.equal(result.solutionType,["∞","∞","1","0","0"][i]);
    if(i===2)assert.deepEqual(result.base,["4","3","2"]);
  }
});

test("every guided move preserves the canonical system across all 420 challenge seeds",()=>{
  for(const original of [...Object.values(systems),...Array.from({length:420},(_,i)=>exercise(i))]){
    let grid=original;
    const result=inspect(grid);
    for(let i=0;i<24;i++){
      const {ref,move}=nextMove(grid);
      if(ref && result.base){
        const parameters=result.free.map((_,j)=>j?"-2":"3/7");
        const {point}=substitute(grid,parameters);
        assert.equal(checkPoint(original,point),"");
        assert.equal(checkFamily(original,point,result.directions),"");
      }
      if(!move)break;
      grid=perform(grid,move);
      assert.deepEqual(inspect(grid).rref,result.rref);
    }
    assert.deepEqual(grid,result.rref);
  }
});
