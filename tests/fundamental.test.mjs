import test from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {load,setParams,source} from "./render.mjs";

const {fundamentalPath,examples,readMatrix,fourSpaces,membership,operationEffect,
  columnChoice,experiment,directions,planeLimit,rankQuestion}=load("@/lib/fundamental");
const {createRng}=load("@/lib/prng");

// Independent integer reference: clear each row's denominators and find
// the largest nonzero minor. Test grids have small, safe integer minors.
const tr=a=>a[0].map((_,j)=>a.map(row=>row[j]));
function clear(v){
  const parts=v.map(s=>String(s).split("/").map(Number));
  const scale=parts.reduce((p,[,d=1])=>p*d,1);
  return parts.map(([n,d=1])=>n*scale/d);
}
function* combinations(a,k){
  if(k===0){yield [];return}
  for(let i=0;i<=a.length-k;i++)for(const rest of combinations(a.slice(i+1),k-1))yield [a[i],...rest];
}
function det(a){
  if(a.length===1)return a[0][0];
  return a[0].reduce((sum,x,j)=>sum+(j%2?-1:1)*x*det(a.slice(1).map(row=>row.filter((_,k)=>k!==j))),0);
}
function rank(a){
  if(!a.length)return 0;
  const rows=a.map(clear),cols=Object.keys(a[0]);
  for(let k=Math.min(rows.length,cols.length);k>0;k--)
    for(const rr of combinations(rows,k))for(const cc of combinations(cols,k))
      if(det(rr.map(row=>cc.map(j=>row[j]))))return k;
  return 0;
}
const dot=(a,b)=>a.reduce((total,v,i)=>total+v*b[i],0);
function* matrices(){
  for(const [m,n,base] of [[2,2,3],[2,3,3],[3,2,3],[3,3,2]]){
    for(let i=0;i<base**(m*n);i++){
      let c=i;
      yield Array.from({length:m},()=>Array.from({length:n},()=>{
        const v=c%base;c=Math.floor(c/base);return String(v-(base===3?1:0));
      }));
    }
  }
  for(let m=1;m<=4;m++)for(let n=1;n<=4;n++){
    const rng=createRng("rect"+m+n);
    for(let k=0;k<4;k++)yield Array.from({length:m},()=>Array.from({length:n},()=>String(k===0?0:rng.int(-3,3))));
  }
}
test("2,115 matrices: all four bases, dimensions, pivot positions and complementary pairs agree with minors",()=>{
  let seen=0;
  for(const a of matrices()){
    seen++;
    const {m,n,bases,forward,backward,rank:r}=fourSpaces(a);
    assert.equal(r,rank(a));
    assert.equal(backward.rank,r);
    const cols=tr(a);
    assert.deepEqual(bases.image,cols.filter((_,j)=>rank(cols.slice(0,j+1))>rank(cols.slice(0,j))));
    assert.deepEqual(forward.pivotCols.map(j=>cols[j]),bases.image);
    for(const [key,size,d] of [["row",n,r],["image",m,r],["kernel",n,n-r],["left",m,m-r]]){
      assert.equal(bases[key].length,d);
      assert.equal(rank(bases[key]),d);
      for(const v of bases[key])assert.equal(v.length,size);
    }
    assert.equal(rank([...a,...bases.row]),r);
    for(const [inputs,kernel] of [[a,bases.kernel],[cols,bases.left]]){
      for(const v of kernel)for(const row of inputs)assert.equal(dot(row,clear(v)),0);
    }
    assert.equal(rank([...bases.row,...bases.kernel]),n);
    assert.equal(rank([...bases.image,...bases.left]),m);
  }
  assert.equal(seen,2115);
});

test("Every original and reduced column subset is graded by independence and span, including empty bases",()=>{
  for(const a of matrices()){
    const study=fourSpaces(a),cols=tr(a),r=rank(a);
    for(const reduced of [false,true]){
      const pool=reduced?tr(study.forward.rref):cols;
      for(let mask=0;mask<2**pool.length;mask++){
        const indices=pool.flatMap((_,i)=>mask&(1<<i)?[i]:[]);
        const selected=indices.map(i=>pool[i]);
        const expected=selected.length===r&&rank(selected)===r&&rank([...cols,...selected])===r;
        const feedback=columnChoice(study,indices,reduced);
        assert.equal(feedback.ok,expected,JSON.stringify({a,indices,reduced}));
        assert.ok(feedback.message.length>20);
      }
    }
  }
  const study=fourSpaces(examples.Wide);
  assert.match(columnChoice(study,[0],true).message,/outside Col/);
  assert.match(columnChoice(study,[1],false).message,/nonzero.*entire line/);
  assert.match(columnChoice(study,[0,2],false).message,/Removing/);
  assert.throws(()=>columnChoice(study,[1,1],false));
  assert.throws(()=>columnChoice(study,[-1],true));
});

test("Reversible operations preserve the intended spaces and report accidental equality accurately",()=>{
  for(const a of matrices()){
    const study=fourSpaces(a);
    for(const rows of [true,false]){
      const {changed,same}=operationEffect(study,rows);
      const before=rows?a:tr(a),after=rows?changed:tr(changed);
      assert.equal(rank(after),study.rank);
      assert.equal(rank([...before,...after]),study.rank);
      assert.equal(same,rank([...tr(before),...tr(after)])===study.rank);
    }
  }
});

test("Membership supplies either exact reconstruction coefficients or an explicit obstruction",()=>{
  for(const raw of Object.values(examples)){
    const a=readMatrix(raw),study=fourSpaces(a);
    for(const [key,base] of Object.entries(study.bases)){
      const size=["row","kernel"].includes(key)?study.n:study.m;
      const vectors=Array.from({length:size+1},(_,i)=>Array.from({length:size},(_,j)=>i===j?"1":"0"));
      for(const v of [...vectors,...base]){
        const answer=membership(study,key,v);
        assert.equal(answer.ok,rank([...base,v])===base.length);
        if(answer.ok){
          const q=answer.coefficients;
          assert.equal(q.length,base.length);
          const d=q.map(s=>Number(s.split("/")[1]||1)).reduce((p,d)=>p*d,1);
          for(let j=0;j<size;j++){
            const col=base.map(row=>row[j]);
            const vector=clear([...col,v[j]]);
            assert.equal(dot(clear(q),vector),d*vector.at(-1));
          }
        }else{
          assert.ok(dot(clear(v),clear(answer.witness))!==0);
          for(const u of base)assert.equal(dot(clear(u),clear(answer.witness)),0);
        }
      }
    }
  }
  const study=fourSpaces(examples.Wide);
  assert.match(membership(study,"image",["3","6"]).message,/x = \(3, 0, 0\)/);
  assert.match(membership(study,"image",["1","0"]).message,/inconsistent/);
  assert.throws(()=>membership(study,"kernel",["0","0"]));
  assert.throws(()=>membership(study,"row",["1","0","1/0"]));
});

test("Exact fractions, near rank drops and invalid dimensions are handled without rounding",()=>{
  const original=[[".5","−1/3"],["3/2","-1"]];
  assert.equal(fourSpaces(readMatrix(original)).rank,1);
  assert.equal(fourSpaces(readMatrix(examples["Small change"])).rank,2);
  assert.equal(fourSpaces(readMatrix([["1","1"],["1","1.000000"]])).rank,1);
  assert.deepEqual(fourSpaces(examples["Skipped pivot"]).forward.pivotCols,[1,2]);
  for(const invalid of [[],[[]],[[""]],[["0","2"],["1"]],[["0/0"]],[["1e3"]],[["123456789"]],[["0","0","0","0","0"]]])
    assert.throws(()=>readMatrix(invalid));
});

test("All 2,000 geometry states preserve the output along the kernel and show a genuine compatibility test",()=>{
  for(const v of directions)for(const u of directions)
    for(let s=-2;s<=2;s++)for(let t=-2;t<=2;t++)for(let h=-2;h<=2;h++){
      const {a,x,visible,output,b,z,w,obstruction}=experiment(v,u,s,t,h);
      assert.equal(rank(a),1);
      assert.deepEqual(a.map(row=>dot(row,x)),output.map(p=>p||0));
      assert.deepEqual(a.map(row=>dot(row,visible)),output.map(p=>p||0));
      for(const row of a)assert.equal(dot(row,z),0);
      for(const col of tr(a))assert.equal(dot(col,w),0);
      assert.equal(dot(w,b),obstruction);
      assert.equal(obstruction===0,h===0);
      for(const pt of [x,visible,output,b])assert.ok(pt.every(p=>Math.abs(p)<=planeLimit));
    }
});

test("Eight reproducible practice families cover rank bounds, both nullities and consistency conditions",()=>{
  for(let i=0;i<800;i++){
    const rng=createRng("subspaces-"+i),m=rng.int(1,7),n=rng.int(1,7),r=rng.int(0,Math.min(m,n));
    const q=rankQuestion(i);
    assert.equal(q.count,8);
    assert.equal(q.answer,String([n-r,m-r,r,Math.min(m,n),r,n-r,m-r,r][i%8]));
    assert.ok(q.hint.length>20&&q.reason.length>35);
    assert.deepEqual(q,rankQuestion(i));
  }
});

test("The guide has labelled graphics and matrix controls, topic links and no institutional data dependencies",()=>{
  setParams(new URLSearchParams());
  const render=path=>renderToStaticMarkup(createElement(load("@/app"+path+"/page").default));
  const html=render(fundamentalPath);
  assert.equal((html.match(/<h1/g)||[]).length,1);
  assert.equal((html.match(/type="range"/g)||[]).length,3);
  assert.equal((html.match(/role="img" aria-label="(Row|Col)\(A\) along/g)||[]).length,2);
  assert.match(html,/aria-label="Row 1 column 1"/);
  assert.doesNotMatch(html,/NaN|Infinity|DMNS|moodle|\.local-only/);
  for(const from of ["/linear-algebra","/linear-algebra/learn","/linear-algebra/start","/linear-algebra/bases"])
    assert.ok(render(from).includes('href="'+fundamentalPath+'"'));
  for(const file of ["lib/fundamental.ts","components/math/FundamentalStudio.tsx","components/math/OutputExperiment.tsx","app/linear-algebra/fundamental-subspaces/page.tsx"])
    assert.doesNotMatch(source(file),/localStorage|sessionStorage|fetch\(|analytics|progressStore|moodle|DMNS/i);
});
