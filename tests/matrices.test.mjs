import test from "node:test";
import assert from "node:assert/strict";
import {load} from "./render.mjs";
const {grid,resize,shape,readGrid,calculate,multiply,same,transpose,dot,presets,operations,puzzle,grade,loadExample,matrixPath}=load("@/lib/matrices");

const dims=[1,2,3,4];
const sample=(m,n,offset=0)=>grid(m,n,(i,j)=>String((i*5+j*3+offset)%11-5));
const identity=n=>grid(n,n,(i,j)=>i===j?"1":"0");
const evaluate=(a,b,op,k="2")=>calculate({a,b,op,k}).out;

test("all 256 pairs of shapes, including undefined products and incompatible sums",()=>{
  for(const m of dims)for(const n of dims)for(const r of dims)for(const p of dims){
    const a=sample(m,n), b=sample(r,p,2);
    for(const op of ["product","reverse"]){
      const [x,y]=op==="product"?[a,b]:[b,a];
      if(x[0].length!==y.length)assert.throws(()=>evaluate(a,b,op),/inner dimensions/);
      else{
        const expected=x.map(row=>y[0].map((_,j)=>String(row.reduce((s,v,k)=>s+Number(v)*Number(y[k][j]),0))));
        assert.deepEqual(evaluate(a,b,op),expected);
      }
    }
    for(const op of ["add","subtract"]){
      if(m!==r||n!==p)assert.throws(()=>evaluate(a,b,op),/both dimensions/);
      else assert.deepEqual(evaluate(a,b,op),a.map((row,i)=>row.map((v,j)=>String(Number(v)+(op==="add"?1:-1)*Number(b[i][j])))));
    }
  }
});

test("exact rectangular transpose, zero and identity laws",()=>{
  for(const m of dims)for(const n of dims){
    const a=sample(m,n);
    assert.deepEqual(transpose(transpose(a)),a);
    assert.deepEqual(multiply(identity(m),a),a);
    assert.deepEqual(multiply(a,identity(n)),a);
    assert.deepEqual(evaluate(a,[],"scale","0"),grid(m,n,()=>"0"));
    for(const p of dims){
      const b=sample(n,p,3);
      const result=calculate({a,b,op:"rule",k:"1"});
      assert.equal(shape(result.out),p+" × "+m);
      assert.deepEqual(result.out,multiply(transpose(b),transpose(a)));
      assert.deepEqual(result.alternate,result.out);
      assert.deepEqual(result.intermediate,multiply(a,b));
    }
  }
});

test("exact signs, fractions, scalar zero, decimal cancellation and matrix-vector interpretation",()=>{
  assert.deepEqual(dot([".1","1/3","-0.2"],["3","-3/10","1"]),{terms:["3/10","-1/10","-1/5"],partial:["3/10","1/5","0"],value:"0"});
  assert.deepEqual(evaluate([["-3/4",".5"]],[],"scale","−2/3"),[["1/2","-1/3"]]);
  assert.deepEqual(calculate(presets.Robot).out,[["3"],["4"]]);
  assert.deepEqual(calculate(presets["Zero product"]).out,[["0","0"],["0","0"]]);
  assert.deepEqual(calculate(presets.Fractions).out,[["7/12","0"],["0","3"]]);
  assert.ok(same([[".50"]],[["2/4"]]));
  assert.ok(!same([["1","2"]],[["1"],["2"]]));
  assert.deepEqual(evaluate([["-3","2"]],[["-3","2/4"]],"compare"),[["=","≠"]]);
  assert.throws(()=>evaluate(identity(2),identity(2),"vector"),/one column/);
  const {a,b}=presets["Order matters"];
  assert.ok(!same(multiply(a,b),multiply(b,a)));
});

test("resizing preserves overlap, malformed inputs fail and example links round-trip",()=>{
  assert.deepEqual(resize([["2","3"]],2,1),[["2"],["0"]]);
  for(const g of [[],[[]],[["1"],["2","3"]],[["1/0"]],[["1e-8"]],[["x"]],[["1","2","3","4","5"]]])
    assert.throws(()=>readGrid(g));
  for(const raw of ["op=toString","a=1,2;3","b=4/0","op=typo","k=1/0"])assert.throws(()=>loadExample(new URLSearchParams(raw)));
  for(const p of Object.values(presets)){
    const params=new URLSearchParams(matrixPath(p,true).split("?")[1]);
    assert.equal(params.get("stage"),"1");
    assert.deepEqual(loadExample(params),p);
  }
  assert.equal(Object.keys(operations).length,9);
});

test("1,600 practice prompts agree with independent calculations from their displayed values",()=>{
  const numbers=s=>s.match(/-?\d+/g).map(Number);
  const rows=s=>Array.from(s.matchAll(/\[([^\]]+)\]/g),m=>numbers(m[1]));
  const types=new Set(),orders=new Set();
  for(let seed=0;seed<1600;seed++){
    const q=puzzle(seed);
    assert.deepEqual(q,puzzle(seed));
    const values=numbers(q.given);
    const [a,b]=q.given.split("   B = ").map(rows);
    let answer;
    switch(seed%8){
      case 0: {
        const [m,n,r,p]=values;
        answer=n===r?m+" × "+p:"Undefined";types.add(answer);break;
      }
      case 1:{
        const [i,j]=numbers(q.question);
        answer=a[i-1].reduce((s,v,h)=>s+v*b[h][j-1],0);break;
      }
      case 2:{
        const [i,j]=numbers(q.question);
        answer=a[j-1][i-1];break;
      }
      case 3:answer=(values[3]-values[1]*values[2])/values[0];break;
      case 4:answer=a[0][0]-b[0][0];break;
      case 5:answer="BᵀAᵀ";break;
      case 6:answer=values[0]*values[2];break;
      case 7:{
        const mul=(x,y)=>x.map(r=>[0,1].map(j=>r[0]*y[0][j]+r[1]*y[1][j]));
        answer=String(mul(a,b))===String(mul(b,a))?"Yes":"No";orders.add(answer);break;
      }
    }
    assert.equal(q.answer,String(answer));
    assert.equal(grade(q,String(answer)).ok,true);
    assert.equal(grade(q,"bad").ok,false);
    if(q.choices)assert.ok(q.choices.includes(q.answer));
    else assert.ok(grade(q,String(Number(answer)*2)+"/2").ok);
  }
  assert.ok(types.has("Undefined") && types.size>4);
  assert.equal(orders.size,2);
});

test("prediction feedback distinguishes partial sums, signs, fractions and swapped indices",()=>{
  const {predictCell}=load("@/lib/matrices");
  const hint=(ex,input,i=0,j=0)=>predictCell(ex,calculate(ex),i,j,input);
  assert.match(hint(presets.Fractions,"2/7").text,/common denominator/);
  assert.ok(hint(presets.Fractions,"14/24").ok);
  assert.match(hint(presets.Rectangular,"0").text,/through term 2/);
  assert.match(hint({...presets.Rectangular,op:"transpose"},"2",0,1).text,/original indices/);
  assert.match(hint({a:[["1"]],b:[["-2"]],op:"subtract",k:"1"},"-1").text,/negative/);
  assert.throws(()=>hint(presets.Fractions,"4/0"),/denominator/);
  assert.throws(()=>calculate({...presets.Rectangular,op:"scale",k:"1234567890123"}),/12 characters/);
});
