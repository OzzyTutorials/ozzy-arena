import test from "node:test";
import assert from "node:assert/strict";
import {load} from "./render.mjs";
const {chain,models,transition,evolution,distribution,horizon,flow}=load("@/lib/markov");
const {exact,inspect}=load("@/lib/linear");
const {transpose}=load("@/lib/matrices");

test("All 1,331 slider settings conserve mass and agree exactly with an independent closed form",()=>{
  for(let fail=0;fail<=10;fail++)for(let repair=0;repair<=10;repair++)for(let online=0;online<=10;online++){
    const {states,t,stationary,fixed}=chain({fail,repair,online});
    const total=BigInt(fail+repair);
    assert.equal(states.length,horizon+1);
    for(const [k,state] of states.entries()){
      const [x,y]=state.map(exact.rational);
      assert.equal(x.n*y.d+y.n*x.d,x.d*y.d);
      assert.ok(x.n>=0n && y.n>=0n);
      const power=10n**BigInt(k+1);
      const expected=BigInt(repair)*power+(BigInt(online)*total-10n*BigInt(repair))*(10n-total)**BigInt(k);
      if(total)assert.equal(x.n*total*power,x.d*expected);
      else assert.deepEqual(state,states[0]);
    }
    if(stationary){
      assert.deepEqual(evolution(t,stationary,1)[1],stationary);
      assert.equal(fixed,states[0][0]===stationary[0]);
    }else assert.equal(total,0n);
  }
});

test("Column distributions reject bad dimensions, negative entries, lost mass and swapped conventions",()=>{
  const t=chain(models.Service).t;
  assert.throws(()=>transition(transpose(t)),/Column 1.*7\/5/);
  assert.throws(()=>transition([["1","-1"],["0","2"]]),/negative/);
  assert.throws(()=>transition([["1","1"],["0"]]),/square/);
  assert.throws(()=>distribution(["1/3","0.6666667"],2),/sum/);
  assert.throws(()=>distribution(["1/0","0"],2),/zero/);
  assert.throws(()=>evolution(t,["1"],1),/state/);
  assert.throws(()=>evolution(t,["1","0"],-1),/step/);
  assert.throws(()=>chain({...models.Service,online:11}));
  assert.throws(()=>chain({...models.Service,fail:2.5}));
});

test("Service, absorbing, identity, oscillating and fixed initial conditions",()=>{
  const s=chain(models.Service);
  assert.deepEqual(s.states[1],["4/5","1/5"]);
  assert.deepEqual(s.states[2],["19/25","6/25"]);
  assert.deepEqual(s.stationary,inspect([["-1","3","0"],["1","1","1"]]).base);
  assert.deepEqual(flow(s.t,s.states[1])[0].terms,["16/25","3/25"]);
  const alt=chain(models.Alternating);
  assert.deepEqual(alt.stationary,["1/2","1/2"]);
  assert.deepEqual(alt.states[2],alt.initial);
  assert.match(alt.behavior,/alternate forever/);
  assert.equal(chain({...models.Alternating,online:5}).fixed,true);
  assert.equal(chain(models.Frozen).stationary,null);
  assert.deepEqual(chain(models["Absorbing outage"]).stationary,["0","1"]);
  assert.match(chain(models["Damped swings"]).behavior,/alternating errors/);
  assert.match(chain({fail:3,repair:7,online:2}).behavior,/one step/);
});
test("Three-state permutation cycles every third step while the uniform vector stays fixed",()=>{
  const t=[["0","0","1"],["1","0","0"],["0","1","0"]];
  const states=evolution(t,["1","0","0"],6);
  for(const [i,v] of states.entries())assert.equal(v[i%3],"1");
  const uniform=Array(3).fill("1/3");
  assert.deepEqual(evolution(t,uniform,6),Array(7).fill(uniform));
});
