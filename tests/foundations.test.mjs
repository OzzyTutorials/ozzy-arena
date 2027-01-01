import test from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {load, source, setParams} from "./render.mjs";

const {skills, prerequisites, evaluate, reviewIndices, foundationsPath} = load("@/lib/foundations");
const {displaySSE, fitThree, modelVariance} = load("@/lib/bridgeMath");
const {guides, bySlug} = load("@/lib/guides");
const {inspect, readSystem} = load("@/lib/linear");
const near = (x,y) => assert.ok(Math.abs(x-y) < 1e-10, x+" ≠ "+y);

test("Foundations examples preserve the equation and matrix grouping",()=>{
  const {systems}=load("@/lib/systems");
  const {base,directions}=inspect(readSystem(systems.Homogeneous));
  assert.deepEqual(base,["0","0","0"]);
  assert.deepEqual(directions,[["3","-1","1"]]);
  const {multiply}=load("@/lib/matrices");
  const a=[["1","0","2"],["-1","1","0"]];
  const b=[["1","2","3","4"],["0","-1","2","1"],["2","1","3","0"]];
  const c=[["1"],["0"],["-1"],["2"]];
  assert.deepEqual(multiply(multiply(a,b),c),multiply(a,multiply(b,c)));
  const cost=(x,y)=>x.length*y.length*y[0].length;
  assert.equal(cost(a,b)+cost(multiply(a,b),c),32);
  assert.equal(cost(b,c)+cost(a,multiply(b,c)),18);
  setParams(new URLSearchParams());
  const render=name=>renderToStaticMarkup(createElement(load("@/app/linear-algebra/"+name+"/page").default));
  assert.match(render("systems"),/−1, 0, 3 \| 4/);
  assert.match(render("matrices"),/32 multiplications.*= 18/);
});

test("Every prerequisite is an earlier guide and every diagnostic has two worked forms",()=>{
  assert.deepEqual(Object.keys(prerequisites).sort(),guides.map(g=>g.slug).sort());
  for(const g of guides) for(const slug of prerequisites[g.slug]) {
    assert.ok(bySlug(slug)?.index < g.index,g.slug);
  }
  assert.equal(skills.length,5);
  for(const [i,s] of skills.entries()){
    assert.ok(bySlug(s.guide) && s.reminder && s.practice.every(Boolean));
    assert.equal(new Set(s.questions.map(q=>q.prompt)).size,2);
    for(const [variant,q] of s.questions.entries()){
      assert.equal(new Set(q.choices).size,3);
      for(const choice of [0,1,2,null]){
        const result=evaluate(i,{choice,variant});
        assert.equal(result.correct,choice===q.correct);
        assert.ok(result.explanation.endsWith(q.solution));
        if(choice!==null)assert.ok(result.explanation.startsWith(q.reasons[choice]));
      }
    }
  }
});

test("Independent arithmetic, row reduction, dimensions and collision witnesses agree with all keys",()=>{
  const check = (i,v,predicate)=>{
    const q=skills[i].questions[v];
    assert.deepEqual(q.choices.filter(predicate),[q.choices[q.correct]]);
  };
  const nums = s => s.replaceAll("−","-").match(/-?\d+/g).map(Number);
  check(0,0,s=>nums(s)[0]/2-3===1);
  check(0,1,s=>(nums(s)[0]+1)/3===-2);
  check(1,0,s=>{const [x,y]=nums(s);return 2+x===-1 && -1+y===3});
  check(1,1,s=>{const [x,y]=nums(s);return x===-3+4 && y===2-5});
  const systems=[[["1","2","3"],["2","4","7"]],[["1","-1","2"],["3","-3","6"]]];
  systems.forEach((rows,v)=>{
    const {base,nullity}=inspect(readSystem(rows));
    check(2,v,s=>s===(!base?"None":nullity?"Infinitely many":"Exactly one"));
  });
  check(3,0,s=>s==="3 × 4");
  const [m,n,p,q]=[2,3,4,2];
  check(3,1,s=>n!==p && q===m && s==="Only BA");
  for(const v of [0,1])check(4,v,s=>{
    const [x,y,u,w]=nums(s);
    return (x!==u||y!==w) && (v===0?x+y===u+w:2*y===2*w);
  });
});

test("Review never rewards a skip or missing answer, across all response patterns",()=>{
  assert.deepEqual(reviewIndices([]),[0,1,2,3,4]);
  for(const variant of [0,1])for(let code=0;code<4**5;code++){
    const expected=[];
    const answers=skills.map((s,i)=>{
      const pick=Math.floor(code/(4**i))%4;
      if(pick!==s.questions[variant].correct)expected.push(i);
      return {variant,choice:pick===3?null:pick};
    });
    assert.deepEqual(reviewIndices(answers),expected);
  }
});

test("Diagnostic renders without a session, stays optional and links to existing examples",()=>{
  setParams(new URLSearchParams());
  const render=path=>renderToStaticMarkup(createElement(load("@/app"+path+"/page").default));
  const html=render(foundationsPath);
  assert.match(html,/Question 1 of 5/);
  assert.match(html,/I’m not sure/);
  assert.match(html,/aria-labelledby="map-title"/);
  for(const g of guides)assert.ok(html.includes('href="'+g.path+'"'));
  for(const path of ["/linear-algebra","/linear-algebra/learn"])assert.ok(render(path).includes('href="'+foundationsPath+'"'));
  const files=["app/linear-algebra/start/page.tsx","components/math/StartingPoint.tsx","lib/foundations.ts"];
  for(const path of files)assert.doesNotMatch(source(path),/localStorage|sessionStorage|document\.cookie|fetch\(|XMLHttpRequest|progressStore|analytics|DMNS|moodle|\.local-only|https?:\/\//i);
  assert.doesNotMatch(html,/DMNS|moodle|\.local-only|katex-error/i);
  setParams(new URLSearchParams("embed=1"));
  assert.ok(!render("/linear-algebra").includes(foundationsPath));
});

test("OLS handles constant decimals and agrees with squared centred correlation",()=>{
  for(const a of [0.2,0.3,1,2.1,4.8])for(const b of [0.2,0.3,1,2.1,4.8])for(const c of [0.2,0.3,1,2.1,4.8]){
    const {b0,b1,eVec,r2,sse}=fitThree([a,b,c]);
    near(eVec[0]+eVec[1]+eVec[2],0);
    near(eVec[0]+2*eVec[1]+3*eVec[2],0);
    near(b0+b1+eVec[0],a);
    if(a===b&&b===c){
      assert.equal(r2,null);
      assert.equal(sse,0);
    }else near(r2,3*(c-a)**2/(2*((a-b)**2+(a-c)**2+(b-c)**2)));
  }
  assert.equal(fitThree([2,3,2]).r2,0);
  assert.equal(fitThree([1,2,3]).r2,1);
});

test("All 103,823 response triples distinguish positive error from perfect fit",()=>{
  // (1,−2,1) spans the orthogonal complement of the intercept and x columns.
  for(let a=2;a<=48;a++)for(let b=2;b<=48;b++)for(let c=2;c<=48;c++){
    const {sse,r2}=fitThree([a/10,b/10,c/10]);
    const difference=a-2*b+c;
    near(sse,difference**2/600);
    assert.equal(Number(displaySSE(sse))===0,difference===0);
    assert.equal(r2===null,a===b && b===c);
  }
  const small=fitThree([0.2,0.2,0.3]);
  assert.equal(displaySSE(small.sse),"0.0017");
  near(small.r2,0.75);
});

test("PCA maximizes the population quadratic form, including reversed axes and ties",()=>{
  for(const [a,b] of [[0.8,2],[2.2,0.65],[1.5,1.5],[1,1.05]])for(const t of [0,35,90,175]){
    const rad=Math.PI/180, c=Math.cos(t*rad),s=Math.sin(t*rad);
    const xx=a*a*c*c+b*b*s*s, yy=a*a*s*s+b*b*c*c, xy=(a*a-b*b)*c*s;
    for(let phi=0;phi<=180;phi++){
      const r=modelVariance(a,b,t,phi),x=Math.cos(phi*rad),y=Math.sin(phi*rad);
      near(r.projected,xx*x*x+2*xy*x*y+yy*y*y);
      near(r.total,xx+yy);
      near(r.leading,(xx+yy+Math.hypot(xx-yy,2*xy))/2);
      assert.equal(r.atMaximum,Math.abs(r.projected-r.leading)<1e-10);
      if(a===b)assert.equal(r.bestAngle,null);
      else {
        assert.equal(a>b?r.axisA:r.axisB,"PC1");
        near(modelVariance(a,b,t,r.bestAngle).projected,r.leading);
      }
    }
  }
});

test("Bridge labs render labelled controls and distinguish population from sample",()=>{
  setParams(new URLSearchParams());
  for(const name of ["least-squares-geometry","svd-pca-studio"]){
    const html=renderToStaticMarkup(createElement(load("@/app/lab/"+name+"/page").default));
    assert.doesNotMatch(html,/katex-error|NaN|Infinity|Max possible at PC1|R² = cos/);
    assert.match(html,name.startsWith("least")?/R² = 1 − SSE/:/empirical variance/);
    const controls=html.match(/<input\b[^>]+>/g);
    assert.equal(controls.length,name.startsWith("least")?3:4);
    for(const el of controls)assert.match(el,/aria-label=/);
  }
});
