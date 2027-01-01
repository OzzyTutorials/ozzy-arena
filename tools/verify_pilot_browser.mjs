// Run against a local production server only. Node 22, no browser driver dependency.
// Set EDGE_PATH to a Chromium executable on non-Windows hosts.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { once } from "node:events";

const port=Number(process.env.REVIEW_PORT || 3212);
assert.ok(Number.isInteger(port)&&port>0&&port<65536);
const base="http://127.0.0.1:"+port;
const profile=mkdtempSync(join(tmpdir(),"arena-review-"));
const edge=spawn(process.env.EDGE_PATH || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",[
  "--headless=new","--disable-gpu","--disable-background-networking","--no-first-run",
  "--no-default-browser-check","--disable-extensions","--remote-debugging-port=0",
  "--user-data-dir="+profile,"about:blank"
],{windowsHide:true});
const waiting=new Map(),errors=[];
let seq=0,sessionId,ws;
function command(method,params={}){
  return new Promise((resolve,reject)=>{
    const id=++seq;
    waiting.set(id,{resolve,reject});
    ws.send(JSON.stringify({id,sessionId,method,params}));
  });
}
async function evaluate(expression){
  const r=await command("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});
  assert.ok(!r.exceptionDetails,r.exceptionDetails?.exception?.description);
  return r.result.value;
}
const read=fn=>evaluate("("+fn+")()");
async function viewport(width,height){
  await command("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:width<=400});
  await pause(180);
}
async function open(route){
  await command("Page.navigate",{url:base+route});
  await pause(450);
  for(let i=0;i<60;i++){
    if(await read(()=>document.readyState==="complete"&&!!document.querySelector(".pilot h1")))break;
    await pause(100);
  }
  await evaluate("document.fonts.ready.then(()=>true)");
  await pause(220);
  assert.ok(await read(()=>!!document.querySelector(".pilot h1")),route);
}
async function shot(name){
  if(!process.env.PILOT_SCREENSHOTS)return;
  const r=await command("Page.captureScreenshot",{format:"jpeg",quality:85});
  writeFileSync(join(process.env.PILOT_SCREENSHOTS,name+".jpg"),Buffer.from(r.data,"base64"));
}
async function click(label){
  await evaluate('[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==='+JSON.stringify(label)+').click()');
  await pause(190);
}
async function press(key,code){
  for(const type of ["keyDown","keyUp"])await command("Input.dispatchKeyEvent",{type,key,code:key,windowsVirtualKeyCode:code,...(type==="keyDown"&&key==="Enter"?{text:"\r",unmodifiedText:"\r"}:{})});
  await pause(120);
}
async function setTheme(theme){
  await evaluate('(()=>{const s=document.querySelector(".theme select");s.value='+JSON.stringify(theme)+';s.dispatchEvent(new Event("change",{bubbles:true}))})()');
  await pause(110);
  assert.equal(await read(()=>document.documentElement.dataset.ozTheme),theme);
}
async function swipe(x,y){
  await command("Emulation.setTouchEmulationEnabled",{enabled:true});
  for(let i=0;i<=9;i++){
    await command("Input.dispatchTouchEvent",{type:i?"touchMove":"touchStart",touchPoints:[{x,y:y-13*i}]});
    await pause(30);
  }
  await command("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  await pause(450);
  assert.ok(await read(()=>scrollY)>30,"Swipe should scroll the page");
  await evaluate("scrollTo(0,0)");
  await command("Emulation.setTouchEmulationEnabled",{enabled:false});
}
function metrics(){
  const rect=s=>document.querySelector(s)?.getBoundingClientRect();
  const hit=rect("#handle rect");
  const sizes=[...document.querySelectorAll(".frame text")].filter(t=>t.getBoundingClientRect().height).map(t=>parseFloat(getComputedStyle(t).fontSize));
  return {
    width:innerWidth,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,
    minLabel:sizes.length?Math.min(...sizes):null,hit:hit?[hit.width,hit.height]:null,
    plotTop:rect("#plane")?.top,sliderBottom:rect("#penalty")?.bottom,
    sticky:document.querySelector("#layout")?.classList.contains("sticky"),
    stageHeight:rect(".experiment")?.height,plotWidth:rect("#plane")?.width
  }
}
function contrast(){
  const css=getComputedStyle(document.querySelector(".pilot"));
  function lum(token){
    const color=token.startsWith("#")?token:css.getPropertyValue("--"+token).trim();
    const channels=color.slice(1).match(/../g).map(c=>parseInt(c,16)/255);
    return channels.map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((total,v,i)=>total+v*[.2126,.7152,.0722][i],0);
  }
  function ratio(a,b){
    const x=lum(a),y=lum(b);
    return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
  }
  const min=(fg,bg)=>Math.min(...fg.flatMap(a=>bg.map(b=>ratio(a,b))));
  const chip=document.querySelector("tbody th");
  if(chip){
    const label="#"+getComputedStyle(chip).color.match(/\d+/g).slice(0,3).map(x=>(+x).toString(16).padStart(2,"0")).join("");
    return min([label],["stage","grid"]);
  }
  const katex=[...document.querySelectorAll(".katex")].map(el=>"#"+getComputedStyle(el).color.match(/\d+/g).slice(0,3).map(x=>(+x).toString(16).padStart(2,"0")).join(""));
  return {
    text:Math.min(min(["heading","body","secondary","muted","link"],["page","surface"]),min(["math","label","ridge","lasso","ols","reference"],["stage"])),
    graphics:min(["axis","ridge","lasso","ols","reference"],["stage"]),
    track:min(["track"],["page","surface"]),equations:min(katex,["page"])
  };
}
const routes=[
  "/lab/ridge-lasso-geometry","/","/lab/bayes-base-rate","/lab/bias-variance-cv",
  "/linear-algebra/learn/vectors","/linear-algebra/systems","/videos",
  "/linear-algebra","/data-science","/daily",
  "/linear-algebra/start","/linear-algebra/challenges","/linear-algebra/python","/linear-algebra/applications",
  "/drill/bayes-arena","/drill/correlation-calibration","/drill/transformation-detective","/drill/regularization-geometry-arena"
];
const allPilotHttpRoutes=[
  ...routes,
  "/drill/classification-metrics-arena","/drill/confidence-interval-arena","/drill/eda-detective",
  "/drill/eigen-intuition","/drill/fdr-correction-arena","/drill/generalization-arena",
  "/drill/hypothesis-decision-arena","/drill/least-squares-arena","/drill/optimization-conditioning-arena",
  "/drill/pca-variance-arena","/drill/projection-challenge","/drill/rank-nullity-arena"
];
const screens=[[390,844],[320,480],[360,800],[1280,720],[1366,768],[1536,768],[1440,900]];
async function audit(){
  const target=await command("Target.createTarget",{url:"about:blank"});
  ({sessionId}=await command("Target.attachToTarget",{targetId:target.targetId,flatten:true}));
  await command("Page.enable");
  await command("Runtime.enable");
  await command("Network.enable");
  await command("Network.setBlockedURLs",{urls:["https://*"]});
  await command("Emulation.setEmulatedMedia",{features:[{name:"prefers-color-scheme",value:"light"}]});
  for(const [index,route] of routes.entries()){
    await viewport(390,844);
    await open(route);
    await shot("pilot-"+index);
    for(const theme of ["light","dark"]){
      await setTheme(theme);
      if(index===5){
        const contrastRatio=await read(contrast);
        console.log(theme,"matrix row contrast",contrastRatio);
        assert.ok(contrastRatio>=4.5);
      }
      if(!index){
        const c=await read(contrast);
        console.log(theme,c);
        assert.ok(c.text>=4.5&&c.graphics>=3&&c.track>=3&&c.equations>=12);
      }
      for(const [w,h] of screens){
        await viewport(w,h);
        const m=await read(metrics);
        assert.equal(m.overflow,0,route+" overflow at "+w);
        if(m.minLabel)assert.ok(m.minLabel>=12);
        if(m.hit)assert.ok(m.hit.every(v=>v>=43.99));
        if(!index){
          console.log(theme,w,m.plotTop,m.sliderBottom,m.minLabel,m.hit,m.sticky);
          if(w===390)assert.ok(m.plotTop<=220&&m.sliderBottom<=760);
          if(h<800||w<1180)assert.ok(!m.sticky);
          if(w===1440)assert.ok(m.sticky&&m.stageHeight<=h*.82&&m.plotWidth>=500);
          assert.ok(m.sliderBottom<=h);
        }
      }
    }
    await setTheme("light");
    console.log("Layout passed",route);
  }
  await viewport(390,844);
  await open(routes[0]);
  const actions=await read(()=>["#plane","#path","#handle rect"].map(s=>getComputedStyle(document.querySelector(s)).touchAction));
  assert.deepEqual(actions,["pan-y pinch-zoom","pan-y pinch-zoom","none"]);
  await swipe(55,400);
  await swipe(110,520);
  await evaluate('document.querySelector("#handle").focus()');
  await press("ArrowRight",39);
  assert.deepEqual(await read(()=>[document.querySelector("#handle").ariaValueNow,document.querySelector(".row input").value]),["2.45","2.45"]);
  await click("Reset");
  await click("β₂");
  await evaluate('document.querySelector("#penalty").focus()');
  await press("End",35);
  assert.ok((await evaluate('document.querySelector("#answer").textContent')).includes("Correct"));
  await click("Inspect the crossing");
  assert.equal(await evaluate('document.querySelector("output").value'),"(0.60, 0.00)");
  assert.ok(await evaluate('document.querySelector("#path").textContent.includes("Ridge 0.00")'));
  await shot("pilot-crossing");
  await click("Equal weights");await click("Compare the paths");await click("λ max 3.42");
  assert.equal(await evaluate('document.querySelectorAll("output")[1].value'),"(0.00, 0.00)");
  await click("Start challenge");
  await evaluate('(()=>{const p=document.querySelector("#penalty");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(p,"1.4");p.dispatchEvent(new Event("input",{bubbles:true}))})()');
  await pause(140);await click("Check solution");
  assert.ok(await evaluate('document.querySelector("#challenge").textContent.includes("Solved")'));
  await viewport(1440,900);
  await open(routes[0]+"?preset=asym&lambda=3.08&view=paths");
  await setTheme("dark");
  assert.deepEqual(await read(()=>[document.querySelector("#penalty").value,document.querySelector("#path").classList.value]),["3.08","full"]);
  await click("Explore the geometry");
  await evaluate('document.querySelector("#inline").focus()');await press("ArrowRight",39);
  assert.deepEqual(await read(()=>[document.querySelector("#inline").ariaValueNow,document.querySelector("#penalty").value]),["3.09","3.09"]);
  await evaluate('document.querySelectorAll(".spot")[1].focus()');await press("Enter",13);
  assert.equal(await evaluate('document.querySelectorAll(".spot")[1].ariaPressed'),"true");
  await press("Escape",27);
  assert.equal(await evaluate('document.querySelectorAll(".spot")[1].ariaPressed'),"false");
  await command("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
  assert.equal(await evaluate('getComputedStyle(document.querySelector("#handle .halo")).display'),"none");
  for(const type of ["achromatopsia","protanopia","deuteranopia","tritanopia"]){
    await command("Emulation.setEmulatedVisionDeficiency",{type});
    assert.ok(await read(()=>["Ridge","Lasso","OLS"].every(label=>document.querySelector("#plane").textContent.includes(label))));
    await shot("pilot-"+type);
  }
  await command("Emulation.setEmulatedVisionDeficiency",{type:"none"});
  await viewport(720,450);
  assert.equal((await read(metrics)).overflow,0);
  await viewport(390,844);
  await open(routes[5]);
  assert.equal(await evaluate('document.documentElement.dataset.ozTheme'),"dark");
  const matrix=()=>evaluate('document.querySelector("table").innerText');
  const before=await matrix();
  assert.ok(await evaluate('document.querySelector("table").getBoundingClientRect().bottom<844'));
  await click("Apply operation");
  const after=await matrix();
  assert.notEqual(after,before);
  await click("Previous");assert.equal(await matrix(),before);
  await click("Current");assert.equal(await matrix(),after);
  await click("Undo");assert.equal(await matrix(),before);
  await click("Redo");assert.equal(await matrix(),after);
  await open(routes[4]);
  await evaluate('document.querySelector("#handle").focus()');
  for(const code of [39,39,40,40])await press(code===39?"ArrowRight":"ArrowDown",code);
  await click("Check");
  assert.ok(await read(()=>document.body.innerText.includes("Tip (7, -1)")));
  await open(routes[3]+"?mode=leakage&seed=study");
  assert.ok(await read(()=>document.body.innerText.includes("Seed study")&&document.body.innerText.includes("Held-out")));
  await open(routes[2]+"?p=0.001&sens=0.99&fpr=0.01");
  await click("Only alarms");
  assert.ok(await read(()=>document.body.innerText.includes("9.01639%")));
  await open("/");
  await evaluate('document.querySelector("#penalty").focus()');await press("ArrowRight",39);
  const href=await evaluate('document.querySelector(".cta").getAttribute("href")');
  await open(href);
  assert.equal(await evaluate('document.querySelector("#penalty").value'),"1.01");
  await command("Emulation.setScriptExecutionDisabled",{value:true});
  for(const [i,route] of allPilotHttpRoutes.entries()){
    const html=await (await fetch(base+route)).text();
    const body=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,"");
    assert.ok(body.includes('class="pilot"'),route+" missing .pilot");
    assert.ok(body.includes("<h1"),route+" missing h1");
    assert.doesNotMatch(body,/Loading |katex-error/,route+" loading or katex-error");
    if(i<5||i===7)assert.ok(body.includes("<svg")&&/class="frame(\s|")/.test(body),route);
    if(i===5)assert.ok(body.includes("Augmented matrix"));
  }
  assert.deepEqual(errors,[]);
  console.log("Passed 252 layout combinations, interaction checks and 30 pre-rendered pilot routes.");
}

try{
  const url=await new Promise((resolve,reject)=>{
    edge.once("error",reject);
    edge.stderr.on("data",s=>{
      const match=s.toString().match(/ws:\/\/\S+/);
      if(match)resolve(match[0]);
    });
  });
  ws=new WebSocket(url);
  ws.onmessage=event=>{
    const msg=JSON.parse(event.data);
    if(msg.method==="Runtime.exceptionThrown")errors.push(msg.params.exceptionDetails.exception?.description);
    const callback=waiting.get(msg.id);
    if(!callback)return;
    waiting.delete(msg.id);
    if(msg.error)callback.reject(new Error(msg.error.message));else callback.resolve(msg.result);
  };
  await once(ws,"open");
  await audit();
}finally{
  if(ws?.readyState===1)void command("Browser.close");
  const closed=once(edge,"exit");
  const timeout=setTimeout(()=>edge.kill(),3000);
  if(edge.exitCode===null&&edge.pid)await closed;
  clearTimeout(timeout);
  if(profile.startsWith(join(tmpdir(),"arena-review-")))rmSync(profile,{recursive:true,force:true,maxRetries:3});
}

