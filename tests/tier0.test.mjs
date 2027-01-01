import test from "node:test";
import assert from "node:assert/strict";
import { reduceSystem, determinant, determinantReading, equationView, applyMatrix, directionAngle, eigen2, texNumber } from "../src/lib/linear.ts";
import { generateQuestions, generateRankQuestions } from "../src/lib/introDrills.ts";
import { createRng } from "../src/lib/prng.ts";
import { dailyScore } from "../src/lib/grading.ts";
import { integerAnswer, readDecimal, readNumbers, classroomPath, labReturnPath, lessonLink } from "../src/lib/classroom.ts";

test("all 15,625 small augmented systems agree with rank by minors and Cramer's rule", () => {
  for (let n=0; n<5**6; n++) {
    const [a,b,e,c,d,f] = Array.from({length:6}, (_,i)=>Math.floor(n/5**i)%5-2);
    const D = a*d-b*c, Dx = e*d-b*f, Dy = a*f-e*c;
    const rank = D ? 2 : (a || b || c || d) ? 1 : 0;
    const augmented = D || Dx || Dy ? 2 : rank || (e || f ? 1 : 0);
    const result = reduceSystem([[a,b,e],[c,d,f]]);
    assert.equal(result.rank,rank);
    assert.equal(result.nullity,2-rank);
    assert.equal(result.pivotCols.length,augmented);
    assert.equal(result.solutionType,rank < augmented ? "0" : rank===2 ? "1" : "∞");
    if (D) {
      assert.ok(result.solution[0] === Dx/D && result.solution[1] === Dy/D);
    } else if (augmented > rank) {
      assert.deepEqual(result.rref[rank],["0","0","1"]);
      if (rank) assert.equal(result.rref[0][2],"0");
    }
  }
});

test("distinguish missing lines from degenerate rows and report rounding honestly", () => {
  assert.equal(equationView(0,0,0,5),"plane");
  assert.equal(equationView(0,0,1,5),"empty");
  assert.equal(equationView(0.01,0,1,5),"outside");
  assert.equal(equationView(0.1,-0.2,1.5,5),"line");
  assert.equal(equationView(0.1,-0.2,1.500000000000001,5),"outside");
  assert.equal(determinantReading([1,0,0,0.01]).approximate,false);
  assert.equal(determinantReading([1e-10,0,0,1e-10]).approximate,false);
  assert.equal(determinantReading([1,1e-10,1e-10,1]).approximate,true);
  const k = Math.SQRT1_2;
  assert.equal(determinantReading([k,-k,k,k]).approximate,true);
});

test("worksheet checks cover both inverse order and the nontrivial kernel", () => {
  const SR = [1,-1,1,0], RS = [0,-1,1,1];
  const undoShear = [1,-1,0,1], undoTurn = [0,1,-1,0];
  assert.equal(determinant(SR),1);
  assert.equal(determinant(RS),1);
  for (const x of [[1,0],[0,1],[2,-3]]) {
    assert.deepEqual(applyMatrix(undoTurn,applyMatrix(undoShear,applyMatrix(SR,x))),x);
  }
  assert.deepEqual(applyMatrix([2,1,1,0.5],[1,-2]),[0,0]);
  for (const [c,d,ra,rb] of [[4,6,1,1],[4,7,1,2],[3,5,2,2]]) {
    const result = reduceSystem([[1,2,3],[2,c,d]]);
    assert.deepEqual([result.rank,result.pivotCols.length],[ra,rb]);
  }
});

test("weekly navigation preserves the vector controls and restricts return routes", () => {
  assert.equal(lessonLink("1,2,-1,1",true,true).href,"/linear-algebra?topic=vectors&coeff=2%2C-1&parallel=1&stage=1&embed=1");
  assert.equal(lessonLink("2",false,true).href,"/linear-algebra?topic=systems&embed=1");
  assert.equal(lessonLink("3",true,false).href,"/linear-algebra?topic=transformations&stage=1");
  for (const bad of [null,"","4","1,2,3","1,2,1,2","1,0,4,0","1,1.5,1,0","2&week=1","//example.org"])
    assert.equal(lessonLink(bad,true,true),null);
});

test("rounded-away entries cannot silently change a pivot or earn exact credit", () => {
  for (const raw of ["3.00000000000000001", "1e-500", "0x3", "3e9999", "0.99999999999999999"]) {
    assert.equal(readDecimal(raw),null);
    assert.equal(integerAnswer(raw,Number(raw)),false);
  }
  assert.equal(readNumbers("1,1,1,1.00000000000000001",4,4),null);
  assert.deepEqual(readNumbers("1,1,1,1.000000000000001",4,4),[1,1,1,1.000000000000001]);
  assert.deepEqual(readNumbers("-.300,3e-1,00.04E+2,+01.",4,4),[-0.3,0.3,4,1]);
  assert.equal(integerAnswer("30e-1",3),true);
  assert.equal(integerAnswer("-0.0",0),true);
});

test("Weeks 1–3 targets, parallel vectors, elimination and composition order", () => {
  assert.deepEqual(applyMatrix([2,-1,1,2],[2,1]),[3,4]);
  assert.equal(reduceSystem([[2,4,3],[1,2,4]]).solutionType,"0");
  assert.equal(reduceSystem([[1,2,3],[2,4,6]]).description, "x1 = 3 − (2) x2, x2 is free");
  assert.equal(reduceSystem([[1,2,3],[2,4,7]]).solutionType,"0");
  assert.deepEqual(reduceSystem([[1,2,3],[2,3,5]]).solution,[1,1]);
  const R = [0,-1,1,0], S = [1,1,0,1];
  for (const x of [[1,0],[0,1],[-2,3]]) {
    assert.deepEqual(applyMatrix([1,-1,1,0],x),applyMatrix(S,applyMatrix(R,x)));
    assert.deepEqual(applyMatrix([0,-1,1,1],x),applyMatrix(R,applyMatrix(S,x)));
  }
  const k = Math.SQRT1_2;
  assert.ok(Math.abs(determinant([k,-k,k,k])-1)<1e-15);
  assert.equal(texNumber(1e-10),"1\\times 10^{-10}");
});

test("scalar matrices, repeated roots, complex roots and undefined angles", () => {
  for (const k of [0,1,-2]) assert.equal(eigen2([k,0,0,k]).scalar,true);
  assert.equal(eigen2([1,1,0,1]).dirs.length,1);
  assert.equal(eigen2([0,-1,1,0]).type,"complex");
  assert.equal(eigen2([1,1,-1e-10,1]).type,"complex");
  for (const m of [[2,1,1,1],[-2,0,0,0],[0,0,1,0],[1,0,0,1.00001]]) {
    const [a,b,c,d] = m;
    for (const {vx,vy,lambda} of eigen2(m).dirs) {
      assert.ok(Math.hypot(a*vx+b*vy-lambda*vx,c*vx+d*vy-lambda*vy)<1e-12);
    }
  }
  assert.equal(directionAngle([0,0],[2,1]),null);
  assert.equal(directionAngle([2,1],[0,0]),null);
  assert.equal(directionAngle([1,0],[0,2]).degrees,90);
});

test("2,000 generated questions agree with the displayed systems and matrix operations", () => {
  for (let i=0;i<200;i++) {
    const rank = generateRankQuestions(createRng("la2-"+i));
    assert.deepEqual(rank,generateRankQuestions(createRng("la2-"+i)));
    assert.equal(rank.length,5);
    for (const q of rank) {
      const entries = q.tex.match(/-?\d+|k/g).map(x=>Number(x==="k"?q.correctAnswer:x));
      assert.equal(entries.length,6);
      const result = reduceSystem([entries.slice(0,3),entries.slice(3)]);
      assert.equal(result.solutionType,q.kind==="critical-k"?"∞":q.correctAnswer);
      assert.deepEqual([result.rank,result.nullity],[q.rank,q.nullity]);
    }
    const transformations = generateQuestions(createRng("la1-"+i));
    assert.deepEqual(transformations,generateQuestions(createRng("la1-"+i)));
    assert.equal(transformations.length,5);
    for (const q of transformations) {
      const {a,b,c,d} = q.matrix;
      if (q.kind==="singularity-k") assert.equal(determinant([a,b,c,q.correctValue]),0);
      else if (q.probe) assert.equal(applyMatrix([a,b,c,d],[q.probe.x,q.probe.y])[0],q.correctValue);
      else assert.equal(determinant([a,b,c,d]),q.correctValue);
    }
  }
});

test("lab return preserves precise state while respecting current stage and embed settings", () => {
  for (const query of [{m:"1,0,0,0.001",x:"-0.5,1",show:"0"},
    {a:"1,0,0,0.01",b:"1,1",mode:"3d",rows:"1,0,1,0,0,1,0,2,1,0,1,3"}]) {
    const from = new URLSearchParams({...query,stage:"1"}).toString();
    const url = labReturnPath("/lab/example",from,false,true);
    assert.deepEqual(Object.fromEntries(new URLSearchParams(url.split("?")[1])),{...query,embed:"1"});
    assert.equal(labReturnPath("/lab/example",undefined,true,false),"/lab/example?stage=1");
  }
});

test("scale and orientation do not determine singularity", () => {
  for (const k of [1, 0.01, -0.01, 1e-5, 1e-10]) {
    const s = reduceSystem([[1,0,1],[0,k,1]]);
    assert.equal(s.rank, 2);
    assert.equal(s.solutionType, "1");
    assert.deepEqual(s.solution, [1, 1/k].map(Math.round));
    assert.equal(determinant([1,0,0,k]), k);
  }
  assert.equal(determinant([0.1,0.3,0.3,0.9]), 0);
  assert.equal(determinant([1,1,1,1.000000000000001]), 1e-15);
  assert.deepEqual(applyMatrix([0.1,0.3,0.3,0.9], [3,-1]), [0,0]);
});

test("inconsistent inspector reduces the entire augmented column", () => {
  const s = reduceSystem([[1,2,-1,3],[2,4,-2,7],[0,1,1,2]]);
  assert.deepEqual(s.rref, [["1","0","-3","0"],["0","1","1","0"],["0","0","0","1"]]);
  assert.deepEqual(s.pivotCols, [0,1,3]);
  assert.deepEqual([s.rank,s.nullity,s.solutionType], [2,1,"0"]);
});

test("free variables, row exchange, zero rows and fractional solutions", () => {
  assert.equal(reduceSystem([[0,0,0],[0,0,0]]).nullity, 2);
  assert.equal(reduceSystem([[0,0,0],[0,0,0.001]]).solutionType, "0");
  assert.equal(reduceSystem([[1,0,0],[2,0,0.01]]).solutionType, "0");
  assert.equal(reduceSystem([[1,2,3],[2,4,6]]).solutionType, "∞");
  assert.deepEqual(reduceSystem([[0,3,1],[2,0,1]]).rref, [["1","0","1/2"],["0","1","1/3"]]);
  assert.throws(() => reduceSystem([[1,Infinity]]));
});

test("all 19,683 ternary 3 by 3 matrices agree with independent minors", () => {
  for (let n=0;n<3**9;n++) {
    const v = Array.from({length:9}, (_,i)=> Math.floor(n/3**i)%3-1);
    const [a,b,c,d,e,f,g,h,i] = v;
    const det = a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g);
    const minors = [a*e-b*d,a*f-c*d,b*f-c*e,a*h-b*g,a*i-c*g,b*i-c*h,d*h-e*g,d*i-f*g,e*i-f*h];
    const rank = det ? 3 : minors.some(Boolean) ? 2 : v.some(Boolean) ? 1 : 0;
    const result = reduceSystem([[a,b,c,0],[d,e,f,0],[g,h,i,0]]);
    assert.deepEqual([result.rank,result.nullity,result.solutionType],[rank,3-rank,rank===3?"1":"∞"]);
  }
});

test("classroom links preserve precision, reject broken entries and keep the shell", () => {
  assert.deepEqual(readNumbers("1,-2,0.0012345,1e-5",4,4),[1,-2,0.0012345,0.00001]);
  for (const invalid of ["1,,3,4","0,0,0,5","1,2,3,4,5","1,NaN,0,1","1,1e300,0,1","1,1e-500,0,1"])
    assert.equal(readNumbers(invalid,4,4),null);
  assert.equal(classroomPath("/drill/example?seed=demo",true),"/drill/example?seed=demo&embed=1");
  assert.equal(classroomPath("/lab/example?embed=1",false),"/lab/example");
});

test("Daily full credit is attainable and respects units", () => {
  assert.equal(dailyScore("estimate",91,91.346153846),100);
  assert.ok(dailyScore("se",2.49,2)<100);
  assert.equal(dailyScore("se",5.33,16/3),100);
  assert.ok(dailyScore("exact",8999,9000)<100);
  assert.ok(dailyScore("exact",3.04,3)<100);
  assert.equal(dailyScore("exact",NaN,0),0);
  assert.equal(integerAnswer("3.0000001",3),false);
  assert.equal(integerAnswer("3.0",3),true);
  assert.equal(integerAnswer("",0),false);
});
