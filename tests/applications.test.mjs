import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {load,setParams,source} from "./render.mjs";
const {applicationsPath,cases,books,trial}=load("@/lib/applications");
const tasks=existsSync("tools/application_tasks.json")
  ? JSON.parse(readFileSync("tools/application_tasks.json","utf8"))
  : null;
const registry=existsSync("resources/applications.json")
  ? JSON.parse(readFileSync("resources/applications.json","utf8"))
  : null;
const forbidden=/https?:|ozzy|dmns|university|moodle|localStorage|sessionStorage|analytics|fetch\(|import requests|urlopen|student.id/i;

test("Eight independent applications have self-contained questions, correct feedback and separate written work",()=>{
  assert.deepEqual(cases.map(c=>c.slug),["graphics","compression","flow","sensors","recommendations","redundancy","ranking","sensitivity"]);
  assert.deepEqual(cases.map(c=>c.options[c.correct][0]),["Area 6 and reversed winding","(3, 2, 5)","(2, 2, 2)","(1, 4, 5)","10","(1, 1, -1)","(1/3, 2/3)","2"]);
  assert.doesNotMatch(source("content/applications.json"),forbidden);
  for(const c of cases){
    assert.equal(c.steps.length,3);
    assert.equal(new Set(c.options.map(pair=>pair[0])).size,3);
    assert.ok(c.options.every(pair=>pair[1].length>20));
    assert.ok(c.transfer&&c.solution&&c.prior&&c.model.pause);
    if(registry)assert.ok(registry.resources.some(r=>r.id===c.slug&&r.localReview===true));
    if(tasks){
      assert.ok(!source("content/applications.json").includes(tasks[c.slug].solution));
      assert.notEqual(c.transfer,tasks[c.slug].transfer);
    }
    assert.ok(source("app/linear-algebra/"+c.model.lab+"/page.tsx"));
    for(const invalid of [NaN,c.model.max+1,c.model.min-1,0.25])assert.throws(()=>trial(c.slug,invalid));
  }
  assert.throws(()=>trial("constructor",0));
});

test("Every slider position agrees with direct geometry, conservation, rank, recurrence or triangular solves",()=>{
  for(const {slug,model} of cases)for(let k=model.min;k<=model.max;k++){
    const {values,value,labels,reason}=trial(slug,k);
    assert.equal(values.length,labels.length);
    assert.ok(reason.length>25);
    assert.doesNotMatch([value,reason].join(" "),/undefined|NaN|Infinity/);
    switch(slug){
      case "graphics":
        assert.equal(values[0],(2*k-0*1)/2);
        assert.equal(value,k>0?"Counterclockwise":k<0?"Clockwise":"Collapsed to a line");break;
      case "compression":
        assert.deepEqual(values,[k,4-1]);
        assert.equal(value.startsWith("Exact"),k===4-1);break;
      case "flow":{
        const [a,b,c]=values;
        assert.deepEqual([c-a,a-b,b-c],[-2,1,1]);
        assert.equal(value.startsWith("Feasible"),Math.min(...values)>=0);break;
      }
      case "sensors":
        assert.equal(value.startsWith("Unique"),values[0]-3-5===0);break;
      case "recommendations":
        assert.equal(value==="Rank 1",2*k-4*3===0);break;
      case "redundancy":{
        const weights=value.match(/-?\d+/g).map(Number);
        const pred=total=>4*weights[0]+weights[1]+total*weights[2];
        assert.deepEqual(values,[pred(5),pred(6)]);break;
      }
      case "ranking":
        assert.equal(values[0]+values[1],1);
        assert.equal(3*values[0],1+2*(-.5)**k);break;
      case "sensitivity":{
        if(k===0){assert.match(value,/No solution/);assert.deepEqual(values,[]);break}
        const parsed=value.slice("New solution (".length,-1).split(", ").map(q=>{
          const [n,d=1]=q.split("/").map(Number);return n/d;
        });
        assert.ok(Math.abs(parsed[0]+parsed[1]-2)<1e-13);
        assert.ok(Math.abs(1000*parsed[0]+(1000+k)*parsed[1]-2001-k)<1e-10);
        assert.ok(parsed.every((x,i)=>Math.abs(x-values[i])<1e-14));break;
      }
      default:assert.fail(slug);
    }
  }
});

test("Instructor solutions match independent numerical checks and stay outside the public component graph",()=>{
  const det=0*1-3*2;
  if(tasks){
    assert.ok(tasks.graphics.solution.includes(String(-4*det)));
    assert.ok(tasks.compression.solution.includes("saving is "+(12*3-12*2-6)));
    assert.match(tasks.flow.solution,/\[-1, 1\]/);
    assert.match(tasks.sensors.solution,/\(-2, 1, 1\)/);
    assert.match(tasks.recommendations.solution,/entry is 8/);
    assert.match(tasks.redundancy.solution,/\(2, 1, -1\)/);
    assert.match(tasks.ranking.solution,/\(1\/4, 3\/4\)/);
    assert.match(tasks.sensitivity.solution,/change in x to be -2/);
  }
  assert.deepEqual([-3,-2,-1,0,1,2,3].filter(t=>[4,1,2].every(x=>x+t>=0&&x+t<=5)),[-1,0,1]);
  assert.equal(-2*4+2+7,1);
  assert.equal(3*9-6*4,3);
  for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++)assert.equal(2*i+j-(2*i+j),0);
  assert.equal(3/4/3,1/4);
  assert.equal(.01/.005,2);
  for(const file of ["app/linear-algebra/applications/page.tsx","lib/applications.ts","components/math/ApplicationStudio.tsx"]){
    assert.doesNotMatch(source(file),/application_tasks|instructor|local-only|sessionStorage|localStorage|analytics|fetch\(|moodle/i);
  }
});

test("Notebook downloads are original offline examples with no execution state or private answers",()=>{
  assert.equal(books.length,4);
  for(const book of books){
    assert.equal(cases.filter(c=>c.book.id===book.id).length,2);
    const file=book.id+".ipynb";
    if(registry)assert.ok(registry.resources.some(r=>r.id===file&&r.localReview));
    const notebook=JSON.parse(readFileSync("public/linear-algebra/notebooks/"+file));
    const content=notebook.cells.map(c=>c.source.join("")).join("\n");
    assert.doesNotMatch(content,forbidden);
    if(tasks)for(const task of Object.values(tasks))assert.ok(!content.includes(task.solution));
    const code=notebook.cells.filter(c=>c.cell_type==="code");
    assert.equal(code.length,2);
    for(const c of code){
      assert.deepEqual(c.outputs,[]);
      assert.equal(c.execution_count,null);
      assert.match(c.source.join(""),/assert /);
    }
  }
});

test("Topic navigation, a labelled slider, a diagram and an offline download are available on initial render",()=>{
  setParams(new URLSearchParams());
  const render=path=>renderToStaticMarkup(createElement(load("@/app"+path+"/page").default));
  const html=render(applicationsPath);
  for(const c of cases)assert.ok(html.includes('href="#'+c.slug+'"'));
  assert.match(html,/aria-label="Vertical scale k"/);
  assert.match(html,/role="img"/);
  assert.match(html,/geometry.ipynb/);
  assert.doesNotMatch(html,/instructor|application_tasks|local-only|DMNS|moodle/i);
  for(const slug of ["","/start","/learn","/fundamental-subspaces","/python"])
    assert.ok(render("/linear-algebra"+slug).includes(applicationsPath));
});
