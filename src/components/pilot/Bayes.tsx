"use client";
import {useState} from "react";
import {Actions,Range,useBox,type QueryProps} from "@/components/pilot/Common";
import {alarms,clamp} from "@/lib/pilotMath";
import {parseBayesParams,BAYES_PRESETS} from "@/lib/pilotBayes";
import {createRng} from "@/lib/prng";
import {MathTex} from "@/components/math/MathTex";

const fmt=(x:number)=>x.toLocaleString("en-US",{maximumFractionDigits:6});
export function BayesLab({params}:QueryProps){
 const [rates,set]=useState(()=>parseBayesParams(params)),{p,sens,fpr}=rates;
 const [two,repeat]=useState(params.get("repeat")==="1"),[stage,enlarge]=useState(params.get("stage")==="1");
 const [zoom,isolate]=useState(params.get("view")==="alarms");
 const [trial,simulate]=useState("");
 const {tp,fp,fn,tn,total,posterior}=alarms(p,sens,fpr,two);
 const {ref,width:w}=useBox<SVGSVGElement>();
 const share=new URLSearchParams({p:String(p),sens:String(sens),fpr:String(fpr),view:zoom?"alarms":"population",repeat:two?"1":"0",stage:stage?"1":"0"});
 function update(v:typeof rates){set(v);simulate("")}
 function sample(){
  const rng=createRng("bayes-pilot-1");
  let a=0,b=0;
  for(let i=0;i<100000;i++){
   const real=rng.next()<p;
   if(rng.next()<(real?sens:fpr)**(two?2:1)){if(real)a++;else b++}
  }
  simulate(fmt(a)+" true and "+fmt(b)+" false alarms. Observed precision "+(100*a/(a+b)).toFixed(3)+"%.");
 }
 const width=w-32,cell=width/20;
 const chunks=[tp,fn,fp,tn],fills=["var(--lasso)","var(--reference)","url(#false-alarm)","var(--axis)"];
 return <article className="lesson" data-stage={stage}>
 <div className="intro"><div className="eyebrow">Probability / Bayes’ rule</div><h1>When the detector rings, is it right?</h1>
 <p>Count the alarms among 100,000 people. How many come from the group with the condition?</p></div>
 <div className="experiment">
 <div className="panel"><div className="tabs"><button aria-pressed={!zoom} onClick={()=>isolate(false)}>All 100,000</button><button aria-pressed={zoom} onClick={()=>isolate(true)}>Only alarms</button></div>
 <figure className="frame"><svg ref={ref} width="100%" height="288" role="img" aria-label={"Expected counts. True positives "+tp+", false positives "+fp+", false negatives "+fn+", true negatives "+tn}>
 <defs><pattern id="false-alarm" patternUnits="userSpaceOnUse" width="7" height="7"><rect width="7" height="7" fill="var(--ols)"/><path d="M0 7L7 0" stroke="var(--stage)" strokeWidth="2"/></pattern></defs>
 <g fill="var(--math)" fontSize="15">
 <text x="16" y="27">{zoom?"Among positives only":"Each block represents 1,000 people"}</text>
 {!zoom?<>{Array.from({length:100},(_,i)=>chunks.map((v,j)=>{
 const start=chunks.slice(0,j).reduce((a,b)=>a+b,0)/1000-i,left=clamp(start,0,1),right=clamp(start+v/1000,0,1);
 return right>left&&<rect key={j} x={16+i%20*cell+left*(cell-2)} y={42+Math.floor(i/20)*20} width={(right-left)*(cell-2)} height="17" fill={fills[j]}/>
 }))}<text x="16" y="168">{fmt(fn)} missed · {fmt(tn)} correctly cleared</text></>:<text x="16" y="74" fontSize="25">{(100*posterior).toFixed(5)}% true</text>}
 <text x="16" y={zoom?116:202}>{fmt(total)} alarms {two?"after two tests":""}</text>
 <rect x="16" y={zoom?130:215} width={width*posterior} height={zoom?88:28} fill={fills[0]}/>
 <rect x={16+width*posterior} y={zoom?130:215} width={width*(1-posterior)} height={zoom?88:28} fill={fills[2]}/>
 <text x="16" y="269" fill={fills[0]}>{fmt(tp)} true</text><text textAnchor="end" x={w-16} y="269" fill="var(--ols)">{fmt(fp)} false</text></g></svg></figure>
 <p className="note">Solid green counts true alarms. Stripes count false alarms. The lower bar expands all positives to the full width.</p></div>
 <div className="deck"><h2>{fmt(tp)} of {fmt(total)} alarms are true</h2>
 <p aria-live="polite">{(100*posterior).toFixed(5)}% true · {(100*(1-posterior)).toFixed(5)}% false</p>
 <Range label="Base rate" value={p*100} min={.1} max={50} step={.1} unit="%" onChange={v=>update({...rates,p:v/100})}/>
 <Range label="Sensitivity" value={sens*100} min={50} max={99.9} step={.1} unit="%" onChange={v=>update({...rates,sens:v/100})}/>
 <Range label="False-positive rate" value={fpr*100} min={.1} max={25} step={.1} unit="%" onChange={v=>update({...rates,fpr:v/100})}/>
 <button aria-pressed={two} onClick={()=>{repeat(!two);simulate("")}}>Require two positive tests</button></div></div>
 <div className="reading"><section><h2>Change the denominator</h2>
 <p>The false-positive rate uses people without the condition as its denominator. To judge an alarm, keep only those who tested positive{two?" twice":""}.</p>
 <MathTex className="eq" display tex={"P(A\\mid "+(two?"++":"+")+")=\\frac{"+tp+"}{"+tp+"+"+fp+"}"}/>
 <p>These are expected counts. Repeating the test squares both conditional rates only when results are independent given the true condition status.</p>
 <p><a href="https://www.youtube.com/shorts/KK_bEibHUfs" target="_blank" rel="noopener noreferrer">Watch the Short</a> · Its 9.0% is the rounded share of true alarms in the opening example.</p>
 <details><summary>Try other populations or simulate a sample</summary>
 <div className="set">{BAYES_PRESETS.map(x=><button key={x.id} onClick={()=>update(x.params)}>{x.label}</button>)}</div>
 <div className="set"><button onClick={sample}>Sample 100,000 with a fixed seed</button></div><p role="status">{trial}</p></details>
 <Actions path={"/lab/bayes-base-rate?"+share} drill="/drill/bayes-arena" stage={stage} embed={params.get("embed")==="1"} toggle={()=>enlarge(!stage)} reset={()=>{update(parseBayesParams(new URLSearchParams()));repeat(false);isolate(false)}}/>
 </section></div></article>
}
