"use client";
import {MathTex} from "@/components/math/MathTex";
import {Actions,NumberField,type QueryProps} from "@/components/pilot/Common";
import {NAMES,num,RidgeStage} from "@/components/pilot/RidgeStage";
import {tidy,validQ,type Surface} from "@/lib/pilotMath";

export {Home} from "@/components/pilot/HomePilot";

export function RidgeLab({params,home=false}:QueryProps&{home?:boolean}){
  return <RidgeStage params={params} home={home} renderReading={({
    state,cap,task,stage,toggleStage,choice,predict,verdict,clearVerdict,penalty,reveal,load,replace,warning,warn,kkt,url,spotlight,inlineRef,isEmbed,
  })=>{
    const {q,l}=state;
    return <div className="reading">
 <section id="predict"><h2>Which coefficient disappears first?</h2>
 <p>Make a prediction for Lasso as λ rises from zero.</p>
 <div className="choose">{NAMES.map((x,i)=><button key={x} aria-pressed={choice===i} onClick={()=>{predict(i);penalty(0);clearVerdict();reveal()}}>{x}</button>)}</div>
 <p id="answer" role="status">{verdict||(choice>=0?"Now raise λ to test your prediction.":"")}</p></section>
 <section><h2>Watch where the contours touch</h2>
 <p>The double ring marks the least-squares fit. Each dotted or dashed contour joins points with equal loss. Drag OLS to move their center.</p>
 <p>Change <span id="inline" role="slider" tabIndex={0} aria-label="Scrub lambda" aria-valuemin={0} aria-valuemax={cap} aria-valuenow={l} aria-valuetext={"Penalty "+num(l)}
 onPointerDown={e=>{inlineRef.current=[e.clientX,l];e.currentTarget.setPointerCapture(e.pointerId)}}
 onLostPointerCapture={()=>{inlineRef.current=null}}
 onPointerMove={e=>{if(inlineRef.current)penalty(tidy(inlineRef.current[1]+(e.clientX-inlineRef.current[0])*.01))}}
 onKeyDown={e=>{if(["Home","End","ArrowLeft","ArrowDown","ArrowRight","ArrowUp"].includes(e.key)){e.preventDefault();penalty(e.key==="Home"?0:e.key==="End"?cap:tidy(l+(["ArrowLeft","ArrowDown"].includes(e.key)?-.01:.01)))}}}>↔ λ {num(l)}</span><button id="adjust" onClick={reveal}>Adjust λ</button> and compare the {spotlight("normal","Ridge normal")} with the {spotlight("cone","Lasso normal cone")}. The circle turns smoothly. At a diamond tip, a whole fan of directions can hold the same coordinate at zero.</p>
 <details><summary>Why a whole interval works</summary>
 <p>Write a for the OLS point. Both fits minimize the same loss plus a penalty.</p>
 <MathTex display className="eq" tex={"L(b)=\\tfrac12(b-a)^\\top Q(b-a)"}/>
 <p>Ridge adds <MathTex tex={"\\lambda\\|b\\|_2^2/2"}/>. Lasso adds <MathTex tex={"\\lambda\\|b\\|_1"}/>. Each drawn constraint uses the radius of its own fitted point.</p>
 <MathTex display className="eq" tex={"-\\nabla L(\\hat{\\boldsymbol\\beta})\\in\\lambda\\,\\partial\\|\\hat{\\boldsymbol\\beta}\\|_1"}/>
 <p>At (b, 0) with b positive, the subdifferential is a line segment.</p>
 <MathTex display className="eq" tex={"\\partial\\|(b,0)\\|_1=\\{(1,t): |t|\\le1\\}"}/>
 <p>The second gradient component may lie anywhere between −λ and λ. Scaling the segment by all nonnegative multipliers sweeps out the normal cone of the radius-b ball C.</p>
 <MathTex display className="eq" tex={"N_C(b,0)=\\{(u,v):u\\ge |v|\\}"}/>
 <p>Current maximum optimality violation {kkt.toExponential(2)}.</p></details>
 <details><summary>Change the quadratic surface</summary>
 <div className="set"><button onClick={()=>load("orthonormal-soft")}>Orthonormal</button><button onClick={()=>load("collinear-split")}>Collinear</button><button onClick={()=>load("diamond-corner")}>Corner lock</button></div>
 {!task&&<div className="row">{q.map((v,i)=><label key={i}>{["Q₁₁","Q₁₂","Q₂₂"][i]}<NumberField label={"Matrix entry "+i} value={v} min={i===1?-4:.2} max={4} onChange={v=>{const next:Surface=[...q];next[i]=v;if(validQ(next))replace({...state,q:next});else warn("Keep Q positive semidefinite. Reduce the off-diagonal magnitude.")}}/></label>)}</div>}<p role="status">{warning}</p></details>
 </section>
 <section id="tasks"><h2>Test the limits</h2>
 <div className="case"><h3>Can Ridge ever hit exact zero?</h3>
 <p>With OLS (1, −0.2) and correlation 0.5, Ridge gives (0.60, 0.00) at λ = 0.50. Move just either side. Does the sign change? Compare that single crossing with the hatched Lasso interval.</p>
 <button onClick={()=>load("cross")}>Inspect the crossing</button></div>
 <div className="case"><h3>90% correlated predictors</h3><p>Start at λ = 0.95 with unequal weights. What happens as you pass 3.08? Try equal weights (1.5, 1.5) and check whether both vanish together at λ = 3.42.</p>
 <div className="set"><button onClick={()=>load("asym")}>Unequal weights</button><button onClick={()=>load("sym")}>Equal weights</button></div></div>
 <div className="case"><h3>Keep just the second feature</h3><p>On a fresh surface, find a penalty that sets β₁ to zero while β₂ stays positive.</p><button className="primary" onClick={()=>load("task")}>Start challenge</button></div>
 <Actions path={url} stage={stage} embed={isEmbed} toggle={toggleStage} reset={()=>load("")} drill="/drill/regularization-geometry-arena"/>
 </section></div>
  }}/>
}
