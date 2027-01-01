import test from "node:test";
import assert from "node:assert/strict";
import {coefficient,coordinate,show,combine,analyze,challenge,examples} from "../src/lib/vectors.ts";

test("exact inputs, signed scaling, subtraction and translation",()=>{
  for (const x of ["1/0","-","0.00001","1e20","2/10001","3abc","Infinity","1000001"]) assert.equal(coefficient(x),null);
  assert.equal(coordinate("-21"),null);
  assert.equal(coordinate("1.5"),null);
  assert.equal(show(coefficient("-.50")),"-1/2");
  assert.equal(show(coefficient("6/3")),"2");
  const sum=combine([2,1],[-1,2],coefficient("2"),coefficient("-1"),[-2,3]);
  assert.equal(sum.text,"(3, 3)");
  assert.ok(sum.matches([3,3]));
  assert.ok(combine([2,0],[0,3],coefficient("1/2"),coefficient("1/3")).matches([1,1]));
  assert.equal(combine([2,0],[0,3],coefficient(".5"),coefficient(".3333")).matches([1,1]),false);
  assert.equal(combine([20,20],[20,20],coefficient("999999/9999"),coefficient("-999999/9999")).text,"(0, 0)");
});

function verify({u,v,b},info){
  if(info.real){
    for(const i of [0,1]){
      const [s,t]=info.real;
      assert.equal(u[i]*s.n*t.d + v[i]*t.n*s.d || 0,b[i]*s.d*t.d || 0);
    }
  }
  if(info.integer){
    const [s,t]=info.integer;
    assert.ok(Number.isInteger(s)&&Number.isInteger(t));
    assert.ok(info.real);
    assert.ok(u.every((a,i)=>a*s+v[i]*t===b[i]));
  }
}

test("15,625 targets agree with enumerated integer sums and real span dimension",()=>{
  const vectors=Array.from({length:25},(_,i)=>[i%5-2,Math.floor(i/5)-2]);
  for(const u of vectors) for(const v of vectors){
    // For inputs <=2, nonsingular integer solutions have |s|,|t|<=8 by Cramer.
    // On a line, either a nonzero unit coefficient suffices or both entries are even.
    const reachable=new Set();
    for(let s=-8;s<=8;s++)for(let t=-8;t<=8;t++)
      reachable.add([u[0]*s+v[0]*t,u[1]*s+v[1]*t].join());
    const dim=reachable.size===1?0:reachable.size===289?2:1;
    for(const b of vectors){
      const info=analyze({u,v,b});
      assert.equal(info.dimension,dim);
      assert.equal(!!info.integer,reachable.has(b.join()));
      // On a line in this bounded grid, enumerate the possible real scale factors.
      const real=dim===2 || (dim===0 ? b.every(n=>n===0) :
        [u,v].some(([x,y])=>(x||y) && [0.5,1,1.5,2,0,-0.5,-1,-1.5,-2].some(k=>k*x===b[0]&&k*y===b[1])));
      assert.equal(!!info.real,real);
      verify({u,v,b},info);
    }
  }
});

test("seeded problems and presets include unique, impossible, multiple and restricted solutions",()=>{
  const types=new Set();
  for(let seed=0;seed<126;seed++){
    const p=challenge(seed);
    assert.deepEqual(challenge(seed),p);
    const info=analyze(p);
    verify(p,info);
    types.add([info.dimension,!!info.real,!!info.integer].join());
  }
  for(const key of ["0,false,false","1,true,true","1,true,false","1,false,false","2,true,true","2,true,false"])
    assert.ok(types.has(key),key);
  for(const p of Object.values(examples))verify(p,analyze(p));
  assert.deepEqual(analyze(examples["Nearly parallel"]).integer,[10,-9]);
  assert.deepEqual(analyze(examples["Zero controls"]).integer,[0,0]);
  assert.deepEqual(analyze({u:[6,12],v:[10,20],b:[2,4]}).integer,[2,-1]);
});
