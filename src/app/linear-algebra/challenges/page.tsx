"use client";

import {useState} from "react";
import Link from "next/link";
import {Check,ArrowRight,Lightbulb} from "lucide-react";
import {SearchParamsStage,type ParamsLike} from "@/components/pilot/Common";
import {ShareEmbedBar} from "@/components/shell/ShareEmbedBar";
import {classroomPath} from "@/lib/classroom";
import {grid} from "@/lib/matrices";
import {challengePath,checkConstruction,collection,makeChallenge,readChallenge,topics,
  type Challenge,type Selection} from "@/lib/reasoning";

const button="rounded-lg border border-white/20 text-sm py-2 px-3 hover:border-ozzy-cyan aria-pressed:border-ozzy-cyan aria-pressed:text-ozzy-cyan aria-pressed:bg-ozzy-cyan/10";
const primary="rounded-lg bg-ozzy-cyan px-4 py-2 font-bold text-black";
const cards="ozzy-panel rounded-2xl p-4 sm:p-6 space-y-4";
const names=["Vectors and span","Linear systems","Matrices and maps"];
const keyOf=(s:Selection)=>s.id+"-"+s.variant;
function empty(task:Challenge){
  return {
    choices:task.steps.map(()=>-1),
    matrices:task.fields.map(f=>grid(f.rows,f.cols,()=>"")),
    result:{ok:false,text:""},hints:0,notes:"",review:false,
    checks:task.rubric.map(()=>false),
  };
}
type Draft=ReturnType<typeof empty>;
function completed(d:Draft){
  return d.choices.every(i=>i>=0) && (d.matrices.length===0 || d.result.ok);
}

function Arena({params}:{params:ParamsLike}){
  const query=new URLSearchParams(params.toString());
  const [stage,setStage]=useState(params.get("stage")==="1");
  const [selected,setSelected]=useState<Selection>(()=>readChallenge(query)??{id:"span",variant:0});
  const [warning,setWarning]=useState(!readChallenge(query));
  const [drafts,setDrafts]=useState<Record<string,Draft>>({});
  const {id,variant}=selected;
  const item=collection.find(c=>c.id===id)!;
  const task=makeChallenge(selected);
  const key=keyOf(selected);
  const draft=drafts[key]??empty(task);
  // A negative number stores an incorrect option as -(index + 2). -1 means unanswered.
  function update(patch:Partial<Draft>){
    setDrafts(prev=>({...prev,[key]:{...(prev[key]??empty(task)),...patch}}));
  }
  function choose(next:Selection){
    setWarning(false);setSelected(next);
  }
  function go(path:string){
    return classroomPath(path+(stage?(path.includes("?")?"&":"?")+"stage=1":""),params.get("embed")==="1");
  }
  const done=completed(draft);
  const next=collection[(collection.indexOf(item)+1)%collection.length];
  const back=go("/linear-algebra?topic="+topics[item.topic]);
  const prerequisite=go("/linear-algebra/"+(id==="zero"||id==="interview"?"matrices":topics[item.topic]));
  return <article data-stage={stage} className="mx-auto max-w-6xl pb-12 space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Link href={back} className="text-ozzy-cyan">← {names[item.topic]}</Link>
      <ShareEmbedBar statePath={challengePath(selected,stage)} stageMode={stage} onToggleStageMode={()=>setStage(!stage)}
        resetLabel="Reset case" onReset={()=>{update(empty(task));setWarning(false)}}/>
    </div>
    <header className="space-y-2">
      <p className="font-mono text-sm text-ozzy-cyan">LINEAR ALGEBRA / CHALLENGES</p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold">Reasoning arena</h1>
      <p className="text-ozzy-dim">Build an example, check each step and explain why it works. All problems use real numbers.</p>
    </header>
    {warning && <p role="alert">Invalid challenge link. Showing the first vector case.</p>}
    <div className="grid items-start gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <nav aria-label="Challenge set" className="ozzy-panel rounded-2xl space-y-4 p-4">
        {names.map((name,i)=><div key={name} className="space-y-1">
          <h2 className="text-sm font-semibold text-ozzy-dim mb-2">{name}</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-1 gap-1">
            {collection.filter(c=>c.topic===i).map(c=>{
              const count=[0,1,2].filter(v=>{
                const d=drafts[keyOf({id:c.id,variant:v})];return d && completed(d);
              }).length;
              return <button key={c.id} aria-pressed={id===c.id}
                className={button+" flex text-left items-center justify-between gap-2 border-transparent"}
                onClick={()=>choose({id:c.id,variant:id===c.id?variant:0})}>
                {c.title}<span className={"text-xs font-mono "+(count===3?"text-ozzy-green":"text-ozzy-dim")}>{count}/3</span>
              </button>;
            })}
          </div>
        </div>)}
        <p className="border-t border-white/15 pt-3 text-sm text-ozzy-dim">Counts show cases with correct structured answers. Written proofs are self-reviewed. Drafts stay in this page until you leave or reload.</p>
      </nav>
      <div key={key} className="min-w-0 space-y-4">
        <section className={cards}>
          <div className="flex gap-3 flex-wrap items-center justify-between">
            <span className="text-sm text-ozzy-green font-mono">Level {item.level} · {item.kind}</span>
            <div className="flex flex-wrap gap-2">{[0,1,2].map(v=>{
              const d=drafts[keyOf({id,variant:v})];
              return <button key={v} className={button+" inline-flex gap-1 items-center"} aria-pressed={v===variant} onClick={()=>choose({id,variant:v})}>
                Case {v+1}{d && completed(d) && <Check size={15} aria-label="Structured answers correct"/>}
              </button>;
            })}</div>
          </div>
          <h2 className="text-2xl font-bold">{item.title}</h2>
          <p className="text-lg">{task.prompt}</p>
          <div className="rounded-xl bg-black/70 p-4 space-y-2 font-mono text-ozzy-cyan">
            {task.given.map(line=><p className="whitespace-pre-wrap" key={line}>{line}</p>)}
          </div>
          {task.steps.map((step,i)=>{
            if(draft.choices.slice(0,i).some(c=>c<0))return null;
            const stored=draft.choices[i],chosen=stored>=0?stored:stored===-1?-1:-stored-2;
            return <fieldset className="space-y-2" key={i}>
              <legend className="font-semibold pb-2">{i+1}. {step.prompt}</legend>
              {step.options.map((o,j)=><button key={j} className={button+" block w-full text-left"} aria-pressed={chosen===j}
                onClick={()=>{
                  if(chosen===j)return;
                  update({choices:draft.choices.map((old,k)=>k<i?old:k===i?(o.correct?j:-j-2):-1),result:{ok:false,text:""}});
                }}>{o.label}</button>)}
              <p role="status" className={stored>=0?"text-ozzy-green":"text-[#ffbf87]"}>{chosen>=0 && (stored>=0?"Correct. ":"Try again. ")+step.options[chosen].feedback}</p>
            </fieldset>;
          })}
          {task.verify && draft.choices.every(i=>i>=0) && <form className="space-y-3" onSubmit={e=>{
            e.preventDefault();update({result:checkConstruction(task,draft.matrices)});
          }}>
            <h3 className="font-semibold">{id==="count"?"Give a third solution guaranteed by p and q.":id==="repair"?"Replace the incorrect row at the first error.":"Test your construction"}</h3>
            <p className="text-sm text-ozzy-dim">Use integers, decimals or fractions such as −2/3. Up to 16 characters per entry.</p>
            <div className="flex flex-wrap gap-5">
              {task.fields.map((f,k)=><fieldset key={f.label} className="min-w-0">
                <legend className="mb-2 text-sm text-ozzy-cyan font-mono">{f.label} · {f.rows} × {f.cols}</legend>
                <div className="grid border-x-2 border-white/50 p-2 gap-2" style={{gridTemplateColumns:"repeat("+f.cols+", minmax(0, 5rem))"}}>
                  {draft.matrices[k].map((row,i)=>row.map((value,j)=>
                    <div key={i+"-"+j} className={f.augmented && j===f.cols-1?"border-l border-ozzy-cyan pl-2":""}>
                      <input maxLength={16} value={value} aria-label={f.label+" row "+(i+1)+" column "+(j+1)}
                        className="bg-black rounded-md border border-white/30 focus:border-ozzy-cyan font-mono w-full min-w-0 text-center py-2"
                        onChange={e=>{
                          const matrices=draft.matrices.map((g,h)=>h===k?g.map((r,a)=>a===i?r.map((x,b)=>b===j?e.target.value:x):r):g);
                          update({matrices,result:{ok:false,text:""}});
                        }}/>
                    </div>))}
                </div>
              </fieldset>)}
            </div>
            <button className={primary}>Check answer</button>
            <p role="status" className={draft.result.ok?"text-ozzy-green":"text-[#ffbf87]"}>{draft.result.text && (draft.result.ok?"Correct. ":"")+draft.result.text}</p>
          </form>}
          <div className="border-t border-white/15 pt-4 flex flex-wrap items-center gap-4">
            <button className={button+" flex items-center gap-2"} onClick={()=>update({hints:(draft.hints+1)%(task.hints.length+1)})}>
              <Lightbulb size={16}/>{draft.hints===0?"Show a hint":draft.hints===task.hints.length?"Hide hints":"Next hint"}
            </button>
            <Link className="text-ozzy-cyan underline text-sm" href={prerequisite}>Review the topic →</Link>
          </div>
          {task.hints.slice(0,draft.hints).map((hint,i)=><p className="border-l-2 border-ozzy-cyan pl-3" key={hint}>Hint {i+1} · {hint}</p>)}
        </section>
        <section className={cards}>
          <h2 className="text-lg font-bold">Explain your reasoning</h2>
          <label className="block space-y-3">
            <span>{task.write}</span>
            <textarea aria-label="Your explanation" className="block w-full rounded-xl border border-white/25 bg-black p-3" rows={4} maxLength={4000}
              placeholder="Write your argument here or work on paper." value={draft.notes}
              onChange={e=>update({notes:e.target.value,checks:task.rubric.map(()=>false)})}/>
          </label>
          <p className="text-sm text-ozzy-dim">Your explanation stays in this tab. There is no automatic proof grading. Copied links include only the problem and display mode.</p>
          <button className={button} aria-expanded={draft.review} onClick={()=>update({review:!draft.review})}>
            {draft.review?"Hide worked solution":"Compare with a worked solution"}
          </button>
          {draft.review && <div className="space-y-3 border-t border-white/15 pt-4">
            {task.solution.map(s=><p key={s}>{s}</p>)}
            <h3 className="font-semibold text-ozzy-green">Self-review checklist</h3>
            {task.rubric.map((r,i)=><label key={r} className="flex items-start gap-3">
              <input className="mt-1 size-4 shrink-0" type="checkbox" checked={draft.checks[i]}
                onChange={e=>update({checks:draft.checks.map((old,j)=>i===j?e.target.checked:old)})}/>{r}
            </label>)}
            {draft.checks.every(Boolean) && <p role="status">Self-review complete. Try explaining the argument again without looking.</p>}
          </div>}
        </section>
        <div className="flex flex-wrap justify-between gap-4 items-center">
          <span className="text-sm text-ozzy-green">{done?"Structured answers correct":""}</span>
          <button className={button+" flex gap-2 items-center"} onClick={()=>{
            choose(variant<2?{id,variant:variant+1}:{id:next.id,variant:0});
            window.scrollTo(0,0);
          }}>{variant<2?"Next case":next.title}<ArrowRight size={16}/></button>
        </div>
      </div>
    </div>
  </article>;
}

export default function ReasoningPage(){
  return <SearchParamsStage className="wave2 challenges-hub" render={(params)=><Arena key={params.toString()} params={params}/>}/>;
}
