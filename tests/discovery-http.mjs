// Only probe a local production rehearsal. No public endpoint is contacted.
import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
import {load} from "./render.mjs";
const {library,guides}=load("@/lib/guides");
const {SITE_URL}=load("@/lib/site");
const port=process.env.REVIEW_PORT??"3211";
assert.match(port,/^\d{1,5}$/);
const read=path=>fetch("http://127.0.0.1:"+port+path,{redirect:"manual"});
const xml=await (await read("/sitemap.xml")).text();
const {books,applicationsPath}=load("@/lib/applications");
const {phase3Books}=load("@/lib/phase3Applications");
const written=existsSync("tools/application_tasks.json")
  ? Object.values(JSON.parse(readFileSync("tools/application_tasks.json","utf8")))
  : [];
const phase3Written=existsSync("tools/phase3_tasks.json")
  ? Object.values(JSON.parse(readFileSync("tools/phase3_tasks.json","utf8")))
  : [];
const app=await (await read(applicationsPath)).text();
const scripts=new Set(Array.from(app.matchAll(/<script[^>]* src="(\/_next\/static\/[^"]+\.js)"/g),m=>m[1]));
assert.ok(scripts.size,"Expected client scripts");
for(const path of [applicationsPath,...scripts]){
  const response=await read(path);
  assert.equal(response.status,200,path);
  const body=await response.text();
  for(const {solution} of [...written,...phase3Written])assert.ok(!body.includes(solution),"Private solution in "+path);
}
for(const {id} of [...books,...phase3Books]){
  const url="/linear-algebra/notebooks/"+id+".ipynb";
  const response=await read(url);
  assert.equal(response.status,200,url);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),readFileSync("public"+url),url);
}
for(const [slug,heading] of [["factorization","Factor once, solve many systems"],["markov-chains","Will the service be online?"],["vector-spaces","Can you break closure?"],["bases","Can the vectors cancel?"],["fundamental-subspaces","Where do the dimensions go?"],["applications","Linear algebra in eight applications"],["inner-products","Geometry of similarity"],["orthogonality","Orthogonality and projections"],["qr-factorization","Gram–Schmidt and QR factorization"],["least-squares","Least squares and approximation"],["eigenvalues","Eigenvalues, eigenvectors and diagonalization"],["spectral-theorem","Symmetric matrices, spectral theorem and quadratic forms"],["svd","Singular Value Decomposition and pseudoinverses"],["pca","Principal Component Analysis"]]){
  const path="/linear-algebra/"+slug;
  const response=await read(path);
  assert.equal(response.status,200);
  const page=(await response.text()).replace(/<script[\s\S]*?<\/script>/g,"");
  assert.ok(xml.includes("<loc>"+SITE_URL+path+"</loc>"));
  assert.ok(page.includes('rel="canonical" href="'+SITE_URL+path+'"'));
  assert.ok(page.includes(heading));
  assert.doesNotMatch(page,/DMNS|moodle|\.local-only/i);
}
const {determinantPath}=load("@/lib/determinants");
const workshop=await read(determinantPath);
assert.equal(workshop.status,200);
const workshopHtml=(await workshop.text()).replace(/<script[\s\S]*?<\/script>/g,"");
assert.ok(xml.includes("<loc>"+SITE_URL+determinantPath+"</loc>"));
assert.ok(workshopHtml.includes('rel="canonical" href="'+SITE_URL+determinantPath+'"'));
assert.ok(workshopHtml.includes("Where does the unit square go?") && workshopHtml.includes("Trace a cofactor expansion"));
assert.doesNotMatch(workshopHtml,/DMNS|moodle|\.local-only/i);
const {foundationsPath}=load("@/lib/foundations");
const start=await read(foundationsPath);
assert.equal(start.status,200);
const startHtml=(await start.text()).replace(/<script[\s\S]*?<\/script>/g,"");
assert.ok(xml.includes("<loc>"+SITE_URL+foundationsPath+"</loc>"));
assert.ok(startHtml.includes('rel="canonical" href="'+SITE_URL+foundationsPath+'"'));
assert.ok(startHtml.includes("Find your starting point") && startHtml.includes("Topic map"));
for(const g of guides) assert.ok(startHtml.includes('href="'+g.path+'"'));
assert.doesNotMatch(startHtml,/DMNS|moodle|\.local-only/i);
for(const path of [library,...guides.map(g=>g.path)]){
  const r=await read(path);
  assert.equal(r.status,200,path);
  const html=await r.text();
  const rendered=html.replace(/<script[\s\S]*?<\/script>/g,"").replaceAll("<!-- -->","");
  const canonical=SITE_URL+path;
  assert.ok(xml.includes("<loc>"+canonical+"</loc>"),path);
  assert.ok(rendered.includes('rel="canonical" href="'+canonical+'"'),path);
  assert.equal((rendered.match(/<h1\b/g)||[]).length,1,path);
  const schemas=[...html.matchAll(/<script type="application\/ld\+json">(.+?)<\/script>/g)].map(m=>JSON.parse(m[1]));
  if(path===library){
    assert.ok(schemas.find(s=>s["@type"]==="ItemList")?.itemListElement.length===9);
    for(const g of guides)assert.ok(rendered.includes('href="'+g.path+'"'));
  }else{
    const g=guides.find(g=>g.path===path);
    assert.ok(schemas.some(s=>s["@type"]==="LearningResource" && s.url===canonical));
    assert.ok(rendered.includes(g.title)&&rendered.includes(g.steps[0])&&rendered.includes(g.question),path);
    assert.ok(rendered.includes('href="'+g.activity.replaceAll("&","&amp;")+'"'),path);
  }
}
for(const path of [library+"/unlisted",".local-only/independent/study.html","instructor/questions.xml","resources/register.json","linear-algebra.zip",".local-only/applications/instructor/answers.pdf","instructor-review.zip","tools/application_tasks.json","resources/applications.json","tools/phase3_tasks.json","resources/phase3.json",".local-only/phase3/instructor/answers.pdf","phase3/instructor-review.zip","learner.zip"]){
  const r=await read(path.startsWith("/")?path:"/"+path);
  assert.equal(r.status,404,path);
}
assert.doesNotMatch(xml,/\.local-only|questions\.xml|independent\//);
console.log("26 indexable pages verified, including canonical URLs, initial HTML, structured data, sitemap, Phase III notebooks and private file exclusions.");
