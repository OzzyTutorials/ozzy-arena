import test from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {load,setParams,source} from "./render.mjs";

process.env.NEXT_PUBLIC_ARENA_PILOTS="on";
const {readModel,trace,modelURL,alarms}=load("@/lib/pilotMath");
const {verifyLassoKKT}=load("@/lib/regularization");
const from=preset=>readModel(new URLSearchParams({preset}));
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-8,x+" != "+y);

test("Pilot defaults render without access to a URL, browser or effects",()=>{
 setParams(new URLSearchParams());
 for(const [route,expected] of [
  ["","Mathematics you can move."],["lab/ridge-lasso-geometry/","Why Lasso Can Switch Features Off"],
  ["lab/bias-variance-cv/","Expected test error"],["lab/bayes-base-rate/","9.01639"],
  ["linear-algebra/systems/","Augmented matrix"],["videos/","Continue the experiment"]]){
  const html=renderToStaticMarkup(createElement(load("@/app/"+route+"page").default));
  assert.ok(html.includes(expected),route+" failed to render "+expected);
  assert.ok(!/katex-error|NaN|Infinity/.test(html),route);
  if(route.startsWith("lab/"))assert.ok(html.includes("<svg")&&html.includes("<math"),route);
 }
 const vector=renderToStaticMarkup(createElement(load("@/components/pilot/Displacement").Displacement));
 assert.ok(vector.includes("4,-1,0,1,5,1,1,2"));
});

test("Kinks, isolated crossing, zero intervals and fresh transfer surface",()=>{
 const run=id=>{const {a,q}=from(id);return trace(a,q)};
 const c=run("cross");
 close(c.roots[1],.5);close(c.ridge(.5)[0],.6);assert.equal(c.ridge(.5)[1],0);
 assert.ok(c.ridge(.49)[1]*c.ridge(.51)[1]<0);
 close(c.lasso(.49)[1],0);close(c.lasso(.51)[1],0);
 const a=run("asym");close(a.knots[0],3.078);close(a.end,3.678);
 assert.ok(a.lasso(.95).every(x=>x>0));close(a.lasso(3.08)[1],0);
 const s=run("sym");close(s.end,3.42);assert.equal(s.knots.length,0);
 assert.ok(s.lasso(3.41).every(x=>x>0));assert.deepEqual(s.lasso(3.42),[0,0]);
 const b=run("task").lasso(1.4);close(b[0],0);assert.ok(b[1]>0);
});
test("General PSD paths, including re-entry, meet KKT and reload exactly",()=>{
 for(const query of ["","preset=collinear-split","preset=orthonormal-soft","preset=asym","q11=1&q12=1&q22=1","q11=1&q12=1.5&q22=3&b1=3&b2=-.25&view=paths"]){
   const s=readModel(new URLSearchParams(query)),m=trace(s.a,s.q);
   assert.deepEqual(readModel(new URL(modelURL(s),"https://example.org").searchParams),s);
   if(query.includes("q12=1.5"))assert.equal(m.off[1].length,2);
   for(const t of [...m.knots,m.end,...Array.from({length:21},(_,i)=>m.cap*i/20)]){
     assert.ok(verifyLassoKKT(s.a,...s.q,t,m.lasso(t)).maxViolation<1e-7);
   }
 }
 assert.deepEqual(readModel(new URLSearchParams("preset=constructor&q11=1&q12=3&q22=1&lambda=NaN")).q,[1.6,.7,1.2]);
});
test("Every companion stays local. Bayes Short round-trips its expected counts",()=>{
 const {VERIFIED_VIDEOS,companion,companionPath}=load("@/lib/videos");
 const {parseBayesParams}=load("@/lib/pilotBayes");
 for(const v of VERIFIED_VIDEOS){
  const link=companion(v),url=companionPath(link);
  assert.equal(url,v.experimentPath);
  if(link.kind==="exact"){
   const rates=parseBayesParams(new URL(url,"https://example.org").searchParams);
   const counts=alarms(rates.p,rates.sens,rates.fpr);
   for(const [key,value] of Object.entries(link.expected))close(counts[key],value);
   assert.equal(counts.fn,1);assert.equal(counts.tn,98901);assert.equal(counts.total,1098);
  }
 }
});
test("The two prediction modes restore the original controls and seed",()=>{
 const {readExperiment}=load("@/lib/pilotBias");
 const s=readExperiment(new URLSearchParams("mode=leakage&deg=3&seed=fixed&cvN=32&folds=4&topK=6&p=45"));
 assert.deepEqual([s.leakage,s.degree,s.seed,s.cvN,s.folds,s.topK,s.nNoiseFeatures],[true,3,"fixed",32,4,6,45]);
 assert.equal(readExperiment(new URLSearchParams("preset=cv-leakage-trap")).leakage,true);
});

test("Option 1 polish: study-guide pilot routing, 24 curriculum deep links, katex-free Home, external link rels and Unicode log exponents",()=>{
 const {isPilotRoute}=load("@/lib/pilots");
 assert.equal(isPilotRoute("/linear-algebra/learn"),true);
 assert.equal(isPilotRoute("/linear-algebra/learn/vectors"),true);
 assert.equal(isPilotRoute("/linear-algebra/learn/span"),true);
 assert.equal(isPilotRoute("/linear-algebra/pca"),false);

 setParams(new URLSearchParams());
 const homeHtml=renderToStaticMarkup(createElement(load("@/app/page").default));
 const curriculumSlugs=[
  "start","learn","vectors","systems","matrices","transformations","scanner",
  "determinants","factorization","markov-chains","vector-spaces","bases","fundamental-subspaces","challenges",
  "inner-products","orthogonality","qr-factorization","least-squares","eigenvalues","spectral-theorem","svd","pca","applications","python"
 ];
 for(const slug of curriculumSlugs){
  assert.ok(homeHtml.includes('href="/linear-algebra/'+slug+'"'),"Missing /linear-algebra/"+slug+" on /");
 }

 for(const route of ["","videos/","lab/bayes-base-rate/","linear-algebra/learn/"]){
  const html=renderToStaticMarkup(createElement(load("@/app/"+route+"page").default));
  const ytAnchors=html.match(/<a\b[^>]*href="https:\/\/www\.youtube\.com[^"]*"[^>]*>/g)??[];
  assert.ok(ytAnchors.length>0,route+" expected YouTube anchors");
  for(const tag of ytAnchors){
   assert.ok(tag.includes('target="_blank"')&&tag.includes('rel="noopener noreferrer"'),route+" unsafe YouTube anchor: "+tag);
  }
 }

 for(const rel of ["app/page.tsx","components/pilot/HomePilot.tsx","components/pilot/RidgeStage.tsx"]){
  assert.doesNotMatch(source(rel),/MathTex|katex/,rel+" must not pull katex into /");
 }

 const biasHtml=renderToStaticMarkup(createElement(load("@/app/lab/bias-variance-cv/page").default));
 assert.ok(biasHtml.includes("10⁻¹⁰"),"Expected Unicode superscript 10⁻¹⁰ on bias-variance log axis");
 assert.doesNotMatch(biasHtml,/10\^/,"Unexpected raw ASCII caret exponent on bias-variance log axis");
});

test("Wave 1 hubs and daily challenge: all 5 top-nav routes use .pilot, pre-render static HTML, and preserve links",()=>{
 const {isPilotRoute}=load("@/lib/pilots");
 for(const route of ["/","/linear-algebra","/data-science","/videos","/daily"]){
  assert.equal(isPilotRoute(route),true,route+" should use .pilot shell");
 }

 setParams(new URLSearchParams());
 for(const route of ["linear-algebra/","data-science/","daily/"]){
  const html=renderToStaticMarkup(createElement(load("@/app/"+route+"page").default));
  assert.ok(html.includes("<h1"),route+" missing <h1>");
  assert.doesNotMatch(html,/katex-error|NaN|Infinity|Loading /,route+" bad SSR output");
 }

 const laHtml=renderToStaticMarkup(createElement(load("@/app/linear-algebra/page").default));
 assert.ok(laHtml.includes("<svg")&&laHtml.includes('class="frame la-plane"'),"/linear-algebra missing Cinema Stage plane");

 const dsHtml=renderToStaticMarkup(createElement(load("@/app/data-science/page").default));
 const {ARENA_MODULES}=load("@/lib/catalog");
 for(const mod of ARENA_MODULES.filter(m=>m.track==="data-science"||m.track==="bridge")){
  assert.ok(dsHtml.includes('href="'+mod.labPath+'"'),"/data-science missing "+mod.labPath);
  assert.ok(dsHtml.includes('href="'+mod.drillPath+'"'),"/data-science missing "+mod.drillPath);
 }
 for(const nb of ["bayesian-ab-fdr","logistic-roc-pr","optimization-conditioning","regularization-bias-variance"]){
  assert.ok(dsHtml.includes('href="/data-science/notebooks/'+nb+'.ipynb"'),"/data-science missing notebook "+nb);
 }

 const dailyHtml=renderToStaticMarkup(createElement(load("@/app/daily/page").default));
 assert.ok(dailyHtml.includes("<math"),"/daily missing Round 1 KaTeX math");
 assert.ok(dailyHtml.includes('aria-label="Exact round one answer"'),"/daily missing Round 1 input");
});

test("Wave 2 drills and LA hubs: all 20 routes use .pilot, pre-render full static HTML without Loading skeletons, and link back to labs",()=>{
 const {isPilotRoute}=load("@/lib/pilots");
 const {ARENA_MODULES}=load("@/lib/catalog");
 setParams(new URLSearchParams());

 for(const hub of ["start","challenges","python","applications"]){
  const path="/linear-algebra/"+hub;
  assert.equal(isPilotRoute(path),true,path+" should use .pilot shell");
  const html=renderToStaticMarkup(createElement(load("@/app"+path+"/page").default));
  assert.ok(html.includes("<h1"),path+" missing <h1>");
  assert.doesNotMatch(html,/Loading |katex-error|NaN|Infinity/,path+" bad SSR output");
 }

 assert.equal(ARENA_MODULES.length,16);
 for(const mod of ARENA_MODULES){
  assert.equal(isPilotRoute(mod.drillPath),true,mod.drillPath+" should use .pilot shell");
  const html=renderToStaticMarkup(createElement(load("@/app"+mod.drillPath+"/page").default));
  assert.ok(html.includes("<h1"),mod.drillPath+" missing <h1>");
  assert.ok(html.includes('href="'+mod.labPath),mod.drillPath+" missing back link to "+mod.labPath);
  assert.doesNotMatch(html,/Loading |katex-error|NaN|Infinity/,mod.drillPath+" bad SSR output");
 }
});
