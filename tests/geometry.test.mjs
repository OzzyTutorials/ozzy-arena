import {test} from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {load, setParams} from "./render.mjs";

const {innerProduct, compareVectors, norms, geometryQuestion} = load("@/lib/geometry");
const {directionAngle} = load("@/lib/linear");
const {readSlider} = load("@/lib/classroom");
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) <= 1e-10, actual + " vs " + expected);
const vectors = Array.from({length:49}, (_, i) => [i % 7 - 3, Math.floor(i / 7) - 3]);
const length = (p, w) => Math.hypot(p[0], p[1] * Math.sqrt(w));

test("Weighted inner products and inequalities agree with independently rescaled Euclidean vectors", () => {
  for (let w = 1; w <= 4; w++) for (const u of vectors) for (const v of vectors) {
    const m = compareVectors(u, v, w), d = [u[0] - v[0], u[1] - v[1]];
    const l = length(u,w), r = length(v,w);
    near(m.uSquared, l*l);
    near(m.vSquared, r*r);
    near(m.distanceSquared, length(d,w) ** 2);
    assert.equal(m.dot, innerProduct(v,u,w));
    assert.equal(m.orthogonal, m.dot === 0);
    assert.equal(m.boundSquared - m.dot*m.dot, w*(u[0]*v[1]-u[1]*v[0])**2);
    assert.equal(m.cauchyEquality, Math.abs(Math.abs(m.dot)-l*r) < 1e-10);
    assert.equal(m.triangleEquality, Math.abs(Math.sqrt(m.sumSquared)-l-r) < 1e-10);
    assert.ok(Math.sqrt(m.sumSquared) <= l+r+1e-10);
    if (!l || !r) {
      assert.equal(m.degrees, null);
      assert.equal(m.cosine, null);
    } else {
      near(m.cosine, m.dot/(l*r));
      near(Math.cos(m.degrees*Math.PI/180), m.cosine);
      assert.ok(m.degrees >= 0 && m.degrees <= 180);
    }
  }
  assert.equal(compareVectors([2,1],[-1,2],1).degrees, 90);
  assert.ok(compareVectors([2,1],[-1,2],4).degrees < 90);
  for (const bad of [0,-1,5,1.5,Infinity]) assert.throws(() => compareVectors([1,0],[0,1],bad));
});

test("The three norm balls give exactly the L1, L2 and L-infinity membership rules", () => {
  for (const p of vectors) {
    const result = norms(p), [x,y] = p.map(Math.abs);
    assert.equal(result.one, x+y);
    assert.equal(result.infinity, Math.max(x,y));
    assert.equal(result.twoSquared, x*x+y*y);
    for(const r of [1,2,3]){
      assert.equal(result.one <= r, x <= r-y);
      assert.equal(result.twoSquared <= r*r, Math.hypot(...p) <= r);
      assert.equal(result.infinity <= r, x <= r && y <= r);
    }
  }
  assert.ok(norms([3,0]).one < norms([2,2]).one);
  assert.ok(norms([3,0]).twoSquared > norms([2,2]).twoSquared);
});

test("Planar angle handles zero, opposite, tiny angles and extreme magnitudes", () => {
  assert.equal(directionAngle([0,0],[1,2]), null);
  assert.equal(directionAngle([NaN,1],[1,2]), null);
  assert.equal(directionAngle([Infinity,1],[1,2]), null);
  assert.equal(directionAngle([1,0],[-1,0]).degrees, 180);
  assert.equal(directionAngle([2,1],[2,-4]).degrees, 90);
  assert.equal(directionAngle([1e300,1e300],[1e-300,1e-300]).degrees, 0);
  assert.equal(directionAngle([1e300,1e300],[1e300,-1e300]).degrees, 90);
  assert.ok(directionAngle([1,0],[1,1e-12]).degrees > 0);
});

test("Practice families report the correct values for parameters extracted from the prompts", () => {
  for(let i=0;i<250;i++){
    const q = geometryQuestion(i);
    const coords = Array.from(q.prompt.matchAll(/\((\d+), (−?\d+)\)/g), m => m.slice(1).map(s=>Number(s.replace("−","-"))));
    const [[a,b]] = coords;
    const expected = [
      () => a*coords[1][0] + b*coords[1][1],
      () => a*a + Number(q.prompt.match(/\+ (\d+)u/)[1])*b*b,
      () => (a-coords[1][0])**2 + (b-coords[1][1])**2,
      () => a-b,
      () => Math.max(a,-b),
    ][i%5]();
    assert.equal(q.answer, String(expected));
    assert.ok(q.hint.length && q.reason.length);
  }
});

test("Shared lab state restores legacy defaults, valid slider endpoints and bounds untrusted input", () => {
  const render = (path, query="") => {
    setParams(new URLSearchParams(query));
    return renderToStaticMarkup(createElement(load("@/app/lab/"+path+"/page").default));
  };
  const pca = render("svd-pca-studio","s1=0.9&s2=1.95&ang=115&probe=180&stage=1");
  for (const [name,value] of [["Axis A standard deviation","0.9"],["Axis B standard deviation","1.95"],["Axis A angle","115"],["Projection axis angle","180"]]) {
    assert.match(pca, new RegExp('aria-label="'+name+'"[^>]*value="'+value+'"'));
  }
  assert.match(pca,/Exit Stage Mode/);
  assert.match(pca,/population standard deviations/);
  const fit = render("least-squares-geometry","y=0.2,no,4.8&stage=1");
  for (const [x,y] of [[1,"0.2"],[2,"3.5"],[3,"4.8"]]) assert.match(fit,new RegExp('aria-label="Response at x = '+x+'"[^>]*value="'+y+'"'));
  assert.match(fit,/Exit Stage Mode/);
  const projection = render("orthogonality-projections","tab=highdim&dim=300&seed=123&stage=1");
  assert.match(projection, /<input[^>]*value="300"/);
  assert.match(projection, /Exit Stage Mode/);
  const fallback = render("orthogonality-projections","u=0,0&v=0,0");
  assert.match(fallback, /Undefined for zero vector/);
  assert.doesNotMatch(fallback, /NaN|Infinity/);
  for(const bad of [null,"","NaN","0x1","1.001","-4.1","4.25"]) assert.equal(readSlider(bad,-4,4,0.25,3),3);
  assert.equal(readSlider("4", -4, 4, 0.25, 3), 4);
});

test("The inner-products guide and controls render with discoverable links and labelled diagrams", () => {
  setParams(new URLSearchParams());
  const render = path => renderToStaticMarkup(createElement(load("@/app/linear-algebra"+path+"/page").default));
  const html = render("/inner-products");
  assert.match(html, /<h1[^>]*>Inner products and norms<\/h1>/);
  assert.equal((html.match(/<canvas[^>]*role="img" aria-label=/g)||[]).length,2);
  for (const control of html.match(/<input[^>]*type="range"[^>]*>/g)) assert.match(control,/aria-label/);
  assert.doesNotMatch(html,/NaN|katex-error|DMNS|moodle|\.local-only/i);
  for (const path of ["","/learn","/fundamental-subspaces"]) assert.ok(render(path).includes('href="/linear-algebra/inner-products"'));
});
