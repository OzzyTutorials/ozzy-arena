// Offline component tests. Render the actual TSX with a local URL context and
// ordinary anchors in place of the Next router. No server or browser required.
import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import postcss from "postcss";
import {load,source,setParams,restoreQueryStages} from "./render.mjs";
restoreQueryStages();

function render(path) {
  const [route,query] = path.split("?");
  setParams(new URLSearchParams(query));
  const markup = renderToStaticMarkup(createElement(load("@/app" + route + "/page").default));
  assert.doesNotMatch(markup,/katex-error|NaN|Infinity|Loading /);
  return markup;
}

function links(markup) {
  return Array.from(markup.matchAll(/<a [^>]*href="([^"]+)"/g),m=>m[1].replaceAll("&amp;","&"));
}

test("print rules isolate the ungraded worksheet, with no solution or diagnostic key", () => {
  const css = postcss.parse(source("app/globals.css"));
  const selectors = new Map();
  css.walkAtRules("media",rule=>{
    if (rule.params === "print") rule.walkDecls("display",d=>{
      if (d.important) for (const s of d.parent.selectors) selectors.set(s,d.value);
    });
  });
  assert.equal(selectors.get(".course > :not(.worksheet)"),"none");
  assert.equal(selectors.get(".course .worksheet"),"block");
  const whiteBackgrounds = new Set();
  css.walkRules(rule=>{
    if (rule.selector.includes("[data-stage=") && rule.selector.includes(".text-sm")) {
      assert.equal(rule.parent.params,"screen","Stage text sizing must stay out of print");
    }
    if (rule.parent.params !== "print") return;
    rule.walkDecls("background",d=>{
      if (d.important && d.value === "white") rule.selectors.forEach(s=>whiteBackgrounds.add(s));
    });
  });
  for (const s of ["html:has(.course)","body:has(.course)","body:has(.course) .ozzy-grid-bg"])
    assert.ok(whiteBackgrounds.has(s),s);
  for (const week of [1,2,3]) {
    const html = render("/linear-algebra?week="+week);
    const sheet = html.match(/<section id="worksheet"[^>]*>(.*?)<\/section>/s)?.[1];
    assert.ok(sheet);
    assert.match(sheet,/Ungraded practice/);
    assert.equal((sheet.match(/<li>/g) ?? []).length,3);
    assert.equal((sheet.match(/class="workspace-lines"/g) ?? []).length,3);
    assert.match(sheet,/Linear algebra · Practice/);
    for (const extra of ["&embed=1","&stage=1","&embed=1&stage=1&coeff=2,1&parallel=1"]) {
      const other = render("/linear-algebra?week="+week+extra);
      assert.equal(other.match(/<section id="worksheet"[^>]*>(.*?)<\/section>/s)?.[1],sheet);
    }
    assert.match(sheet,/Exit question/);
    assert.doesNotMatch(sheet,/details|summary|<button|Show worked|x = 4|0 = 1|Both determinants are 1/);
    assert.doesNotMatch(html,/DMNS|Closed Test|Homework|assessment schedule|Canvas LMS/i);
    assert.match(html,/aria-controls="worksheet"/);
  }
});

test("each worksheet activity opens the matching mathematical example in every classroom mode", () => {
  const examples = [
    ["topic=vectors&coeff=2,1&parallel=0", [/x1 = 2, x2 = 1/]],
    ["topic=vectors&coeff=2,1&parallel=1", [/No solution\. The last pivot gives 0 = 1/]],
    ["topic=systems", [/x1 = 3 − \(2\) x2, x2 is free/, /No solution\. The last pivot gives 0 = 1/, /x1 = 1, x2 = 1/, /systems-basics/]],
    ["topic=transformations", [/Ax ≈ \[1, 1\]/, /Ax ≈ \[0, 1\]/, /Ax ≈ \[0, 0\]/, /composition-basics/]]
  ];
  for (const extra of ["","&stage=1","&embed=1","&stage=1&embed=1"]) {
    for (const [query,expected] of examples) {
      const course = render("/linear-algebra?"+query+extra);
      const activities = links(course).filter(p=>/^\/(lab|drill)\//.test(p));
      assert.equal(activities.length,expected.length);
      for (const [i,path] of activities.entries()) {
        const html = render(path);
        assert.match(html,expected[i]);
        const back = links(html).find(p=>p.startsWith("/linear-algebra?"));
        assert.ok(back);
        const restored = new URLSearchParams(back.split("?")[1]);
        assert.deepEqual(Object.fromEntries(restored),Object.fromEntries(new URLSearchParams(query+extra)));
        if (path.startsWith("/drill/")) {
          assert.match(html,/Restart set/);
          assert.match(html,/Set Score: 0\/5/);
        }
      }
    }
  }
});

test("real course links preserve classroom mode through labs, drills and return links", () => {
  for (const query of ["topic=vectors&coeff=2,1&parallel=1","topic=systems","topic=transformations"]) {
    const course = render("/linear-algebra?"+query+"&stage=1&embed=1");
    const activities = links(course).filter(path=>!path.startsWith("/linear-algebra"));
    assert.equal(activities.length,query.startsWith("topic=vectors") ? 1 : 4);
    for (const activity of activities) {
      const page = render(activity);
      const lab = activity.startsWith("/lab/");
      const other = links(page).find(p=>p.startsWith(lab?"/drill/":"/lab/"));
      assert.ok(other);
      for (const path of [activity,other]) {
        const result = render(path);
        assert.match(result,/Exit Stage Mode/);
        assert.match(path,/embed=1/);
        const back = links(result).find(p=>p.startsWith("/linear-algebra?"));
        assert.ok(back);
        const restored = new URLSearchParams(back.split("?")[1]);
        for (const [key,value] of new URLSearchParams(query+"&stage=1&embed=1"))
          assert.equal(restored.get(key),value);
      }
    }
  }
});

test("lab output distinguishes tiny pivots, hidden lines and invalid precision", () => {
  const systems = "/lab/rank-and-systems?a=";
  const small = render(systems+"1,0,0,0.01&b=1,1");
  assert.match(small,/x1 = 1, x2 = 100/);
  assert.match(small,/Row 2 has a line entirely outside/);
  assert.match(render(systems+"1,0,0,0&b=1,0"),/holds for every point/);
  assert.match(render(systems+"1,0,0,0&b=1,1"),/No point satisfies it/);
  assert.match(render(systems+"1,1,1,1.00000000000000001&b=1,1"),/invalid/i);
  const rounded = render("/lab/matrix-transformations?m=1,1e-10,1e-10,1");
  assert.match(rounded,/≈ 1×/);
  assert.match(rounded,/Invertible \(A⁻¹ exists\)/);
});

test("public topics and legacy bookmarks expose no course or LMS promotion", () => {
  for (const path of ["/linear-algebra","/linear-algebra?week=2","/linear-algebra?week=3","/linear-algebra/vectors?mode=span","/linear-algebra/vectors"]) {
    const html=render(path);
    assert.doesNotMatch(html,/dmns|week [123]|assessment schedule|closed test|homework|canvas|moodle|iframe/i);
    assert.ok(links(html).every(link=>!link.includes("week=")));
  }
  for (const file of ["app/page.tsx","app/layout.tsx","app/opengraph-image.tsx","components/shell/AppShell.tsx","components/shell/ShareEmbedBar.tsx"])
    assert.doesNotMatch(source(file),/dmns|Canvas LMS|Copy Canvas|Moodle|closed test/i);
});
test("vector playground restores exact inputs and pauses on invalid states",()=>{
  const root="/linear-algebra/vectors?mode=span&points=2,0,0,3,1,1,0,0&s=1/2&t=";
  assert.match(render(root+"1/3"),/Target reached/);
  assert.doesNotMatch(render(root+"0.3333"),/Target reached/);
  for (const suffix of ["1/0","1/3&domain=integer","bad"]) assert.match(render(root+suffix),/Plot paused/);
  assert.match(render("/linear-algebra/vectors?points=2,1,-1,2,3,4,3,4"),/From \(3, 4\) to \(4, 7\)/);
});

test("keyboard alternatives and accessible names are present for classroom diagrams", () => {
  const week1 = render("/linear-algebra?week=1&coeff=2,1");
  assert.match(week1,/Target reached/);
  for (const name of ["s","t"]) assert.ok(week1.includes('aria-label="Coefficient '+name+'"'));
  const systems = "/lab/rank-and-systems";
  for (const [route,count] of [[systems,6],[systems+"?mode=3d",12],["/lab/matrix-transformations",6]]) {
    const html = render(route);
    const inputs = Array.from(html.matchAll(/<label[^>]*><span>([^<]+)<\/span><input type="text"/g),m=>m[1]);
    assert.equal(new Set(inputs).size,count);
    const diagrams = html.match(/<svg\b[^>]*role="img"[^>]*>/g) ?? [];
    if (count === 6) assert.ok(diagrams.length > 0);
    for (const svg of diagrams) assert.match(svg,/aria-label="[^"]+"/);
  }
});

test("large moves expand the sliders and shared links restore data and overlay modes",()=>{
  const lab="/linear-algebra/vectors?";
  const near=render(lab+"mode=span&points=10,9,11,10,1,0,0,0&s=10&t=-9&overlay=1");
  assert.match(near,/Target reached/);
  assert.match(near,/min="-10" max="10"/);
  assert.match(near,/min="-9" max="9"/);
  assert.match(near,/type="checkbox" checked/);
  assert.match(render(lab+"view=data"),/Net change/);
  assert.match(render(lab+"s=1/3"),/aria-valuetext="Near 1\/3"/);
});

test("systems workshop links, exact shared problems and independent modes",()=>{
  const root="/linear-algebra/systems";
  const href=links(render("/linear-algebra?topic=systems&stage=1&embed=1")).find(p=>p.startsWith(root));
  assert.match(href,/stage=1&embed=1/);
  assert.match(render(href),/Exit Stage Mode/);
  const custom=render(root+"?matrix=0,1,2;3,1,3");
  assert.match(custom,/Bring a nonzero pivot/);
  assert.match(render(root+"?matrix=1,2,3;0,1,1"),/REF reached/);
  assert.match(render(root+"?matrix=1,0,2;0,1,1"),/RREF reached/);
  assert.match(render(root+"?matrix=0,1%2F0"),/Invalid shared matrix/);
  assert.match(render(root+"?mode=Demonstration"),/Show next step/);
  assert.match(render(root+"?mode=Independent"),/Apply operation/);
  assert.match(render(root+"?mode=Find+the+error"),/first changes/);
  assert.doesNotMatch(render(root),/DMNS|Moodle|Canvas LMS|assessment schedule/i);
});

test("systems geometry and workshop preserve the actual augmented rows and modes",()=>{
  const link=links(render("/lab/rank-and-systems?a=1,2,2,4&b=3,7&stage=1&embed=1")).find(x=>x.startsWith("/linear-algebra/systems?"));
  assert.ok(link);
  const q=new URLSearchParams(link.split("?")[1]);
  assert.equal(q.get("matrix"),"1,2,3;2,4,7");
  const back=links(render(link)).find(x=>x.startsWith("/lab/rank-and-systems?"));
  assert.equal(back,"/lab/rank-and-systems?a=1,2,2,4&b=3,7&stage=1&embed=1");
});

test("matrix workshop opens from the topic and shows accurate traces, errors and transpose views",()=>{
  const root="/linear-algebra/matrices";
  const path=links(render("/linear-algebra?topic=transformations&stage=1&embed=1")).find(p=>p.startsWith(root));
  assert.equal(path,root+"?stage=1&embed=1");
  const html=render(path);
  assert.match(html,/Exit Stage Mode/);
  assert.match(html,/AB row 1 column 1 equals -3/);
  assert.match(html,/Term 1 = 2/);
  assert.match(html,/The same product by columns/);
  assert.doesNotMatch(html,/DMNS|Moodle|Canvas LMS|assessment schedule/i);
  assert.match(render(root+"?op=rule"),/All entries agree/);
  assert.match(render(root+"?op=vector&a=2,-1;1,2&b=2;1"),/Ax row 2 column 1 equals 4/);
  assert.match(render(root+"?op=transpose"),/Aᵀ row 3 column 2 equals 4/);
  assert.match(render(root+"?op=compare"),/unequal/);
  assert.match(render(root+"?op=add"),/Match both dimensions/);
  assert.match(render(root+"?op=reverse&a=1,2;3,4&b=1;1"),/Undefined product/);
  assert.match(render(root+"?op=oops"),/Invalid shared example/);
});

test("Transformation routes retain presentation settings and explain singular cases",()=>{
  const root="/linear-algebra/transformations";
  const paths=links(render("/linear-algebra?topic=transformations&stage=1&embed=1")).filter(p=>p.startsWith(root));
  assert.deepEqual(paths,["basis","composition","inverses"].map(v=>root+"?view="+v+"&stage=1&embed=1"));
  const [basis,compare,inv]=paths.map(render);
  for(const html of [basis,compare,inv]){
    assert.match(html,/Exit Stage Mode/);
    assert.doesNotMatch(html,/DMNS|Moodle|Canvas LMS|assessment schedule/i);
  }
  assert.match(basis,/Reconstruct a map/);
  assert.match(basis,/predict the coordinates/);
  assert.match(compare,/A then B · BA/);
  assert.match(compare,/B then A · AB/);
  assert.match(inv,/Apply next operation/);
  assert.match(render(root+"?view=inverses&a=1,1,1,1.000001"),/larger relative changes/);
  for(const [a,pattern] of [["0,0,0,0",/Every input maps to the origin/],["1,0,0,0",/single line/]]){
    const singular=render(root+"?view=inverses&a="+a);
    assert.match(singular,pattern);
    assert.match(singular,/Check collision/);
    assert.doesNotMatch(singular,/Check inverse/);
  }
  assert.match(render(root+"?a=bad"),/Invalid link/);
  const lab="/lab/matrix-transformations?m=";
  assert.match(render(lab+"-1,0,0,-1"),/Entrywise interpolation/);
  assert.match(render(lab+"0,0,0,0"),/Rank 0 · image is the origin/);
  assert.match(render(lab+"1,0,0,0"),/Rank 1 · image is a line/);
});

test("Half-turn links restore the chosen path and show current frame coordinates",()=>{
  const path="/lab/matrix-transformations?m=-1,0,0,-1&x=1,0&t=0.5";
  const arc=render(path),straight=render(path+"&path=linear");
  assert.match(arc,/At 90°/);
  assert.match(arc,/A\(t\)x ≈ \(0, 1\)/);
  assert.match(straight,/whole plane maps to the origin/);
  assert.match(straight,/A\(t\)x ≈ \(0, 0\)/);
  assert.match(straight,/Frame determinant ≈ 0/);
  assert.match(straight,/Invertible \(A⁻¹ exists\)/);
});

test("Scanner and notebook navigation preserve presentation mode and exact noisy rows",()=>{
  for(const [topic,lab] of [["vectors","vectors"],["systems","scanner"],["transformations","transformations"]]){
    const from=links(render("/linear-algebra?topic="+topic+"&stage=1&embed=1"));
    const path="/linear-algebra/python?lab="+lab+"&stage=1&embed=1";
    assert.ok(from.includes(path));
    const html=render(path);
    assert.match(html,/Exit Stage Mode/);
    assert.match(html,/Predict before running/);
    assert.ok(links(html).includes("/linear-algebra/notebooks/"+lab+".ipynb"));
    assert.ok(links(html).includes("/linear-algebra/"+lab+"?stage=1&embed=1"));
    assert.doesNotMatch(html,/Moodle|Canvas LMS|DMNS/);
    if(lab==="scanner")assert.ok(from.includes("/linear-algebra/scanner?stage=1&embed=1"));
  }
  const root="/linear-algebra/scanner";
  assert.match(render(root+"?rays=xx"),/Invalid scanner link/);
  const noisy=render(root+"?rays=xy,yz,xz,xy&offset=1&stage=1&embed=1");
  assert.match(noisy,/71\/10/);
  assert.match(noisy,/Reveal source/);
  assert.doesNotMatch(noisy,/Source x|Recovered triple/);
  const system=links(noisy).find(path=>path.startsWith("/linear-algebra/systems?"));
  assert.match(system,/stage=1&embed=1/);
  assert.match(render(system),/71\/10/);
});

test("Topic pages and debugging link to anonymous reasoning cases with the correct display settings",()=>{
  const root="/linear-algebra/challenges";
  for(const [topic,id] of [["vectors","span"],["systems","count"],["transformations","map"]]){
    const course=render("/linear-algebra?topic="+topic+"&stage=1&embed=1");
    const path=links(course).find(p=>p.startsWith(root));
    assert.equal(path,root+"?task="+id+"&case=1&stage=1&embed=1");
    const html=render(path);
    assert.match(html,/Exit Stage Mode/);
    assert.ok(links(html).includes("/linear-algebra?topic="+topic+"&stage=1&embed=1"));
  }
  const debug=render("/linear-algebra/systems?mode=Find+the+error&stage=1&embed=1");
  assert.ok(links(debug).includes(root+"?task=repair&case=1&stage=1&embed=1"));
  assert.match(render(root+"?task=bad"),/Invalid challenge link/);
  for(const {id} of load("@/lib/reasoning").collection)for(let i=1;i<=3;i++){
    const html=render(root+"?task="+id+"&case="+i);
    assert.match(html,/Your explanation/);
    assert.match(html,/no automatic proof grading/);
    assert.doesNotMatch(html,/Self-review checklist|Invalid challenge link|DMNS|Canvas LMS|Moodle|assessment schedule/i);
  }
});

test("Study index renders without storage and all matched labs accept the example",()=>{
  const {guides,library}=load("@/lib/guides");
  const html=render(library);
  assert.match(html,/Search the guides/);
  for(const guide of guides){
    assert.ok(links(html).includes(guide.path));
    for(const route of [guide.activity,guide.python,guide.challenge]){
      const lab=render(route);
      assert.doesNotMatch(lab,/Invalid (link|challenge|scanner|shared)|Plot paused|Undefined product/);
    }
  }
});

test("LA-3 companion short metadata, eigen-explorer deep links and Markov cross-links",()=>{
  const {ARENA_MODULES}=load("@/lib/catalog");
  for(const id of ["LA-1","LA-2","LA-3","LA-4"]){
    const mod=ARENA_MODULES.find(m=>m.id===id);
    assert.ok(mod?.videoTieIn,id+" missing videoTieIn");
  }
  assert.ok(render("/").includes("Companion to Eigenvectors &amp; PageRank Short"));
  const locked=render("/lab/eigen-explorer?ang=45");
  assert.match(locked,/Eigenpair within tolerance/);
  assert.match(locked,/Aligned, λ ≈ 3/);
  const markov=render("/lab/eigen-explorer?preset=markov&stage=1");
  assert.match(markov,/Exit Stage Mode/);
  assert.match(markov,/>1\.5</);
  assert.match(markov,/>0\.5</);
  assert.ok(links(markov).includes("/linear-algebra/markov-chains"));
  assert.match(render("/lab/eigen-explorer?preset=rotation"),/No real eigendirections/);
  assert.ok(links(render("/linear-algebra/markov-chains")).includes("/lab/eigen-explorer?preset=markov"));
});
