import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {load} from "./render.mjs";

const s=load("@/lib/scanner");
const {scanPlans,scanner,scannerModes}=load("@/lib/systems");
const {checkPoint,readSystem}=load("@/lib/linear");
const {dot,transpose}=load("@/lib/matrices");
const example=name=>({...s.startScan,...scanPlans[name]});

test("Every integer source with three independent readings is exactly recovered",()=>{
  for(let i=0;i<1000;i++){
    const source=[Math.floor(i/100),Math.floor(i/10)%10,i%10];
    const {grid,result}=s.reconstruct({...s.startScan,source});
    const [x,y,z]=source;
    assert.deepEqual(grid.map(row=>row[3]),[x+y,y+z,x+z].map(String));
    assert.deepEqual(result.base,source.map(String));
    assert.equal(result.solutionType,"1");
  }
});

test("Every layout and offset has the predicted rank, consistency and optimal residual",()=>{
  const dirs=["xy","yz","xz"];
  let count=0;
  for(let n=1;n<=4;n++)for(let i=0;i<3**n;i++){
    const rays=Array.from({length:n},(_,j)=>dirs[Math.floor(i/3**j)%3]);
    const rank=new Set(rays).size;
    for(let offset=-10;offset<=10;offset++){
      const scan={source:[0,3,9],rays,offset};
      const {grid,result,conflict,fitted,residuals,squaredError}=s.reconstruct(scan);
      const inconsistent=offset!==0 && rays.slice(0,-1).includes(rays.at(-1));
      assert.equal(result.rank,rank);
      assert.equal(result.solutionType,inconsistent?"0":rank===3?"1":"∞");
      assert.equal(Boolean(conflict),inconsistent);
      assert.equal(result.nullity,3-rank);
      if(result.base)assert.equal(checkPoint(grid,result.base),"");
      assert.ok(fitted.base);
      assert.equal(fitted.nullity,3-rank);
      assert.equal(squaredError==="0",!inconsistent);
      const A=grid.map(row=>row.slice(0,3));
      // The residual must be orthogonal to all coefficient columns.
      for(const col of transpose(A))assert.equal(dot(col,residuals).value,"0");
      for(let j=0;j<n;j++)
        assert.equal(dot([...A[j],"-1"],[...fitted.base,grid[j][3]]).value,residuals[j]);
      count++;
    }
  }
  assert.equal(count,2520);
});

test("Exact recovery and least squares answer different questions",()=>{
  const noisy=s.reconstruct(example("Noisy repeat"));
  assert.deepEqual(noisy.residuals,["1/20","0","0","-1/20"]);
  assert.equal(noisy.squaredError,"1/200");
  assert.deepEqual(noisy.fitted.base,["161/40","121/40","79/40"]);
  const shift=s.reconstruct(example("Noisy third"));
  assert.deepEqual(shift.result.base,["81/20","59/20","41/20"]);
  assert.match(s.explainPrediction(example("Noisy third"),"1"),/differ from the source/);
  assert.match(s.explainPrediction(example("Repeat"),"1"),/no pivot/);
  assert.match(s.explainPrediction(example("Conflict"),"0"),/Correct.*same pair/);
  assert.match(s.checkReconstruction(example("Independent"),["4.0","3","4/2"]),/Correct/);
  assert.match(s.checkReconstruction(example("Independent"),["4","3","3"]),/R2 gives 6 instead of 5/);
  assert.match(s.checkReconstruction(example("Two readings"),["5","2","3"]),/one possible/);
  assert.match(s.checkReconstruction(example("Conflict"),["4","3","2"]),/No triple/);
  assert.throws(()=>s.checkReconstruction(example("Independent"),["1/0","3","2"]));
});

test("Scanner shares synthetic settings, rejects malformed links and matches the R2 scanner",()=>{
  for(const name of scannerModes){
    const scan=example(name);
    const path=new URL(s.scanPath(scan,true),"http://localhost");
    assert.deepEqual(s.restoreScan(path.searchParams),scan);
    assert.equal(path.searchParams.get("stage"),"1");
    const {grid}=s.reconstruct(scan);
    assert.deepEqual(grid,readSystem(scanner(name,scan.source)));
    const query=new URL(s.systemPath(grid,true),"http://localhost").searchParams;
    assert.deepEqual(query.get("matrix").split(";").map(row=>row.split(",")),grid);
  }
  for(const bad of ["source=4,3","source=-1,2,3","source=1,11,3","rays=xx","rays=","rays=xy,xy,yz,xz,xy","offset=0.3","offset=11","offset=-12"]){
    assert.throws(()=>s.restoreScan(new URLSearchParams(bad)));
  }
});

test("All three notebook downloads use local data and have no stored output",()=>{
  for(const name of ["vectors","scanner","transformations"]){
    const data=readFileSync(new URL("../public/linear-algebra/notebooks/"+name+".ipynb",import.meta.url),"utf8");
    assert.doesNotMatch(data,/https?:|Moodle|Canvas LMS|Ozzy|DMNS|[A-Z]:\\\\|requests\.|urlopen/i);
    const {cells}=JSON.parse(data);
    assert.ok(cells.some(c=>c.cell_type==="markdown" && /predict/i.test(c.source.join(""))));
    const code=cells.filter(c=>c.cell_type==="code");
    assert.ok(code.length>=3);
    for(const c of code){
      assert.equal(c.execution_count,null);
      assert.deepEqual(c.outputs,[]);
    }
  }
});
