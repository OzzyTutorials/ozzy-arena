import {useState} from "react";
import {grade,puzzle} from "@/lib/matrices";

export function MatrixPractice(){
  const [seed,setSeed]=useState(0);
  const [entry,setEntry]=useState("");
  const [feedback,setFeedback]=useState<{ok:boolean;text:string}|null>(null);
  const [reveal,setReveal]=useState(false);
  const [score,setScore]=useState(0);
  const task=puzzle(seed);
  const locked=feedback?.ok || reveal;
  function submit(raw:string){
    if(locked)return;
    const result=grade(task,raw);
    setEntry(raw);
    setFeedback(result);
    if(result.ok)setScore(score+1);
  }
  function start(next:number){
    setSeed(next);setFeedback(null);setReveal(false);setEntry("");
    if(!next)setScore(0);
  }
  const btn="rounded-lg border border-white/25 px-4 py-2 hover:border-ozzy-cyan aria-pressed:text-ozzy-cyan disabled:opacity-50";
  return <section className="ozzy-panel mx-auto max-w-3xl rounded-2xl p-5 space-y-5 sm:p-8">
    <div className="flex flex-wrap justify-between gap-2 text-sm text-ozzy-dim">
      <span>Question {seed+1}</span><span>Solved before reveal · {score}</span>
    </div>
    <h2 className="text-xl font-semibold">{task.question}</h2>
    <p className="rounded-xl bg-black p-4 font-mono text-lg text-ozzy-cyan whitespace-pre-wrap">{task.given}</p>
    {task.choices?<div className="flex flex-wrap gap-2">
      {task.choices.map(c=><button key={c} className={btn} aria-pressed={entry===c} disabled={locked} onClick={()=>submit(c)}>{c}</button>)}
    </div>:<form className="flex flex-wrap items-center gap-3" onSubmit={e=>{e.preventDefault();submit(entry)}}>
      <label>Answer <input className="ml-2 w-36 rounded-lg border border-white/25 bg-black p-2 font-mono" value={entry} maxLength={64}
        disabled={locked} onChange={e=>{setEntry(e.target.value);setFeedback(null)}}/></label>
      <button disabled={locked} className={btn}>Check answer</button>
    </form>}
    <p role="status" className={feedback?.ok?"text-ozzy-green":"text-ozzy-dim"}>
      {reveal?"Answer · "+task.answer+". "+task.explain:feedback?.text??"Predict first. Use a hint if you get stuck."}
    </p>
    <div className="flex flex-wrap items-center gap-3">
      {!locked && <><button className={btn} onClick={()=>setFeedback({ok:false,text:task.hint})}>Hint</button>
        <button className={btn} onClick={()=>setReveal(true)}>Show solution</button></>}
      <button className="rounded-lg bg-ozzy-cyan px-4 py-2 font-semibold text-black" onClick={()=>start(seed+1)}>Next question →</button>
      <button className="text-sm text-ozzy-dim underline" onClick={()=>start(0)}>Restart</button>
    </div>
    <p className="text-sm text-ozzy-dim">Each bracketed list is a row. Enter exact fractions such as 3/4 or equivalent decimals. Your score lasts for this session.</p>
  </section>;
}
