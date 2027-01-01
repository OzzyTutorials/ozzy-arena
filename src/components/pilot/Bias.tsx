"use client";
import {useMemo,useState} from "react";
import {Actions,Range,useBox,type QueryProps} from "@/components/pilot/Common";
import {readExperiment} from "@/lib/pilotBias";
import {compareCleanVsLeakyCV,simulateBiasVarianceEnsemble,BIAS_VARIANCE_PRESETS} from "@/lib/biasVariance";
import {randomSeedTag} from "@/lib/prng";
import {MathTex} from "@/components/math/MathTex";
const fmt=(v:number)=>Math.abs(v)<1e-12?0:Number(v.toPrecision(3));
const SUP:Record<string,string>={"-":"⁻","0":"⁰","1":"¹","2":"²","3":"³","4":"⁴","5":"⁵","6":"⁶","7":"⁷","8":"⁸","9":"⁹",".":"·"};
const pow10=(e:number)=>{
 const s=Math.abs(e-Math.round(e))<.05?String(Math.round(e)):e.toFixed(1);
 return "10"+[...s].map(c=>SUP[c]??c).join("");
};
type Series={values:number[];name:string;color:string;dash?:string};
function Plot({label,xs,lines,cloud=[],points,mark,log=false,xlabel}:{label:string;xs:number[];lines:Series[];cloud?:number[][];points?:[number[],number[]];mark?:number;log?:boolean;xlabel:string}){
 const {ref,width:w}=useBox<SVGSVGElement>();
 const transform=(v:number)=>log?Math.log10(Math.max(v,1e-10)):v;
 const all=lines.flatMap(l=>l.values.map(transform));
 const lo=points?-2.2:Math.min(0,...all),hi=points?2.2:Math.max(.01,...all);
 const x=(v:number)=>54+(w-72)*(v-xs[0])/(xs[xs.length-1]-xs[0]);
 const y=(v:number)=>231-183*(transform(v)-lo)/(hi-lo);
 const line=(vs:number[])=>vs.map((v,i)=>x(xs[i])+","+y(v)).join(" ");
 return <figure><figcaption>{label}</figcaption><div className="frame">
 <svg width="100%" height="272" ref={ref} role="img" aria-label={label+". "+lines.map(s=>s.name).join(", ")}>
 <g fontSize="14">{lines.map((s,i)=><text key={i} x={12+i*w/2} y="24" fill={s.color}>{s.dash?"┄ ":"━ "}{s.name}</text>)}</g>
 {[0,.5,1].map(t=>{const v=lo+(hi-lo)*t,px=54+(w-72)*t,py=231-183*t;
 return <g key={t} fontSize="12" fill="var(--label)">
 <path d={"M54 "+py+"H"+(w-18)} stroke="var(--axis)"/>
 <text x="49" y={py+4} textAnchor="end">{log?pow10(v):fmt(v)}</text>
 <text x={px} y="249" textAnchor="middle">{fmt(xs[0]+(xs[xs.length-1]-xs[0])*t)}</text></g>})}
 <text fontSize="13" fill="var(--math)" x={w/2} y="266" textAnchor="middle">{xlabel}</text>
 <path d="M54 48V231" stroke="var(--axis)" strokeWidth="1.75"/>
 <svg x="54" y="48" width={w-71} height="184" overflow="hidden"><g transform="translate(-54 -48)" fill="none">
 {cloud.map((vs,i)=><polyline key={i} points={line(vs)} stroke="var(--label)" strokeOpacity=".28" strokeWidth="1.75"/>)}
 {lines.map(s=><polyline key={s.name} points={line(s.values)} stroke={s.color} strokeWidth="2.6" strokeDasharray={s.dash}/>)}
 {points&&points[0].map((v,i)=><circle key={i} cx={x(v)} cy={y(points[1][i])} r="4" fill="var(--ols)"/>)}
 </g></svg>
 {mark!==undefined&&<><path d={"M"+x(mark)+" 43v189"} stroke="var(--reference)" strokeWidth="2" strokeDasharray="4 3"/>{lines.map(s=><circle key={s.name} cx={x(mark)} cy={y(s.values[mark])} r="5" fill={s.color}/>)}</>}
 </svg></div></figure>
}
export function BiasLab({params}:QueryProps){
 const [s,set]=useState(()=>readExperiment(params));
 const {leakage,degree,sampleN,noiseSd,ridgeLambda,cvN,nNoiseFeatures,topK,folds,seed,stageMode,embed,cvFocus}=s;
 const fit=useMemo(()=>leakage?null:simulateBiasVarianceEnsemble(seed,{degree,sampleN,noiseSd,ridgeLambda,trials:40,evalCount:41,maxDegree:11}),[leakage,seed,degree,sampleN,noiseSd,ridgeLambda]);
 const cv=useMemo(()=>!leakage?null:compareCleanVsLeakyCV(seed,{nSamples:cvN,nNoiseFeatures,topK,folds}),[leakage,seed,cvN,nNoiseFeatures,topK,folds]);
 const p=new URLSearchParams({preset:s.presetId,mode:leakage?"leakage":"fit",seed,deg:String(degree),n:String(sampleN),sigma:String(noiseSd),lambda:String(ridgeLambda),cvN:String(cvN),p:String(nNoiseFeatures),topK:String(topK),folds:String(folds),cvView:cvFocus,stage:stageMode?"1":"0"});
 const line=(name:string,values:number[],dashed=false)=>({name,values,dash:dashed?"7 4":undefined,color:dashed?"var(--lasso)":"var(--ridge)"});
 function control(label:string,key:"degree"|"sampleN"|"noiseSd"|"ridgeLambda"|"cvN"|"nNoiseFeatures"|"topK"|"folds",min:number,max:number,step=1){
   return <Range label={label} min={min} max={max} step={step} value={s[key]} onChange={v=>set({...s,[key]:v})}/>
 }
 return <article className="lesson" data-stage={stageMode}>
 <div className="intro"><div className="eyebrow">Machine learning / Generalization</div><h1>{leakage?"Can noise predict the answer?":"When does a better fit predict worse?"}</h1>
 <p>{leakage?"Compare two ways to select features on identical folds of random data.":"Raise the polynomial degree. Watch how far the fits spread across 40 training sets."}</p></div>
 <div className="tabs">{["Overfitting","CV leakage"].map((t,i)=><button key={t} aria-pressed={leakage===!!i} onClick={()=>set({...s,leakage:!!i})}>{t}</button>)}</div>
 {fit&&<>
 <div className="dual">
 <Plot label="Fits across samples" xlabel="Input x" xs={fit.evalXs} cloud={fit.curves} points={[fit.sampleXs,fit.sampleYs]} lines={[line("Mean fit",fit.meanPredYs),line("True signal",fit.trueYs,true)]}/>
 <div className="primaryRange">{control("Degree","degree",0,11)}</div>
 <Plot label="Mean squared error · log scale" xlabel="Polynomial degree" xs={fit.mseByDegree.map(m=>m.degree)} lines={[line("Test",fit.mseByDegree.map(m=>m.expectedTestMse)),line("Training",fit.mseByDegree.map(m=>m.meanTrainMse),true)]} mark={degree} log/>
 </div>
 <p aria-live="polite">Degree {degree} · Training error {fmt(fit.meanTrainMse)} · Expected test error {fmt(fit.expectedTestMse)}</p>
 <p className="note">Dots show one training sample. Fits outside ±2.2 leave the window. The error axis floors values below 10⁻¹⁰.</p>
 <details><summary>Sample size, noise and Ridge penalty</summary>{control("Observations","sampleN",6,32)}{control("Noise σ","noiseSd",0,.8,.05)}{control("Ridge λ","ridgeLambda",0,5,.001)}</details>
 <section className="reading"><h2>Separate the sources of error</h2>
 <MathTex className="eq" display tex={"\\mathrm{MSE}_{test}=\\mathrm{Bias}^2+\\mathrm{Variance}+\\sigma^2"}/>
 <p>Squared bias {fmt(fit.biasSq)} measures the average fit’s mismatch with the signal. Variance {fmt(fit.variance)} measures the spread of the fits. Noise {fmt(fit.noiseVar)} remains even if you recover the signal.</p>
 <p>Switch to degree 3 without changing the sample. Which term falls most?</p></section></>}
 {cv&&<div className="dual">
 <Plot label="Held-out R² by fold" xlabel="Fold" xs={cv.foldCleanR2s.map((_,i)=>i+1)} lines={[line("Inside fold",cv.foldCleanR2s),line("Before split",cv.foldLeakyR2s,true)].filter((_,i)=>cvFocus==="both"||i===Number(cvFocus==="leaky"))}/>
 <div><h2>Inside each fold {fmt(cv.cleanR2)} · Before splitting {fmt(cv.leakyR2)}</h2>
 <p>All features are noise. Screening with all labels lets the test answers influence the choice. Selecting inside the training fold keeps test labels hidden. One run can favor either method.</p>
 {control("Noise features","nNoiseFeatures",15,120,5)}
 <details><summary>Fold and screening settings</summary>{control("Sample size","cvN",24,56,4)}{control("Selected features","topK",2,12)}{control("Folds","folds",3,8)}
 <div className="set">{(["both","clean","leaky"] as const).map(c=><button key={c} aria-pressed={cvFocus===c} onClick={()=>set({...s,cvFocus:c})}>{c}</button>)}</div></details></div></div>}
 <div className="set">{Object.values(BIAS_VARIANCE_PRESETS).map(v=><button key={v.id} onClick={()=>set({...readExperiment(new URLSearchParams({preset:v.id,seed})),stageMode,embed})}>{v.shortLabel}</button>)}<button onClick={()=>set({...s,seed:randomSeedTag()})}>Resample</button> Seed {seed}</div>
 <Actions path={"/lab/bias-variance-cv?"+p} drill="/drill/generalization-arena" stage={stageMode} embed={embed} toggle={()=>set({...s,stageMode:!stageMode})} reset={()=>set(readExperiment(new URLSearchParams()))}/>
 </article>
}
