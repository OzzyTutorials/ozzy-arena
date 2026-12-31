"use client";

import Link from "next/link";
import {useRef, useState} from "react";
import {ArrowRight, Check, RotateCcw} from "lucide-react";
import {skills, evaluate, reviewIndices, type Attempt} from "@/lib/foundations";
import {bySlug} from "@/lib/guides";

const primary = "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-ozzy-cyan px-5 py-3 font-semibold text-black hover:bg-white";

export function StartingPoint() {
  const [answers, setAnswers] = useState<Attempt[]>([]);
  const [index, setIndex] = useState(0);
  const [variant, setVariant] = useState<0 | 1>(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const skill = skills[index];
  const attempt = answers[index];
  const question = skill?.questions[variant];
  const result = attempt && evaluate(index, attempt);
  const review = reviewIndices(answers);

  function advance(reset = false) {
    if (reset) {
      setAnswers([]);
      setVariant(variant === 0 ? 1 : 0);
    }
    setIndex(reset ? 0 : index + 1);
    requestAnimationFrame(() => heading.current?.focus());
  }

  return <section className="ozzy-panel rounded-2xl p-5 sm:p-8 space-y-5" aria-labelledby="current-skill">
    <noscript>The questions need JavaScript. Use the topic map below to choose a worked example.</noscript>
    <div className="flex items-center gap-4">
      <p className="font-mono text-sm text-ozzy-green">{skill ? `Question ${index+1} of ${skills.length}` : "Review"}</p>
      <div className="flex flex-1 gap-2" aria-hidden="true">
        {skills.map((s,i)=><span key={s.name} className={"h-1.5 flex-1 rounded " +
          (i < answers.length ? "bg-ozzy-green" : i === index ? "bg-ozzy-cyan" : "bg-white/20")}/>)}
      </div>
    </div>
    <h2 ref={heading} id="current-skill" tabIndex={-1} className="scroll-mt-32 text-2xl font-semibold">
      {skill ? skill.name : review.length ? "Where to start" : "Try a reasoning challenge"}
    </h2>
    {skill ? <>
      <fieldset className="min-w-0 space-y-3">
        <legend className="mb-4 text-lg leading-relaxed">{question.prompt}</legend>
        {[...question.choices, "I’m not sure"].map((label,i)=>{
          const choice = i === question.choices.length ? null : i;
          const selected = choice === attempt?.choice;
          return <button key={label} type="button" aria-pressed={selected}
            aria-disabled={!!attempt} tabIndex={attempt && !selected ? -1 : 0}
            onClick={()=>{if (!attempt) setAnswers([...answers, {variant, choice}]);}}
            className="flex w-full items-center gap-3 rounded-xl border border-white/25 bg-black/50 px-4 py-3 text-left enabled:hover:border-ozzy-cyan aria-pressed:bg-ozzy-cyan/10 aria-pressed:border-ozzy-cyan">
            <span className="font-mono text-ozzy-cyan" aria-hidden="true">{choice === null ? "?" : "ABC"[i]}</span>
            {label}{selected && <span className="ml-auto text-sm text-ozzy-cyan">Selected</span>}
          </button>;
        })}
      </fieldset>
      <div role="status" aria-atomic="true">
        {result && <div className="border-l-2 border-ozzy-cyan pl-4 space-y-2">
          <p className="flex gap-2 font-semibold">{result.correct
            ? <><Check aria-hidden="true" className="text-ozzy-green"/>Correct</>
            : "Answer · " + question.choices[question.correct]}</p>
          <p>{result.explanation}</p>
        </div>}
      </div>
      {attempt && <button type="button" className={primary} onClick={()=>advance()}>
        {index === skills.length-1 ? "Show my next steps" : "Next question"} <ArrowRight size={18} aria-hidden="true"/>
      </button>}
    </> : <>
      {review.length ? <>
        <p>Start with the first skill below. Each suggestion follows a question you missed or skipped.</p>
        <ol className="space-y-5">
          {review.map((i,order)=>{
            const topic = skills[i];
            const guide = bySlug(topic.guide)!;
            return <li key={topic.name} className="space-y-2 border-t border-white/20 pt-4">
              <h3 className="font-semibold">{order + 1}. {topic.name}</h3>
              <p>{topic.reminder}</p>
              <details>
                <summary className="cursor-pointer py-2 text-ozzy-green">Practise on paper · {topic.practice[0]}</summary>
                <p className="mt-2">{topic.practice[1]}</p>
              </details>
              <Link className="inline-block py-2 text-ozzy-cyan underline" href={guide.path}>{guide.title}</Link>
            </li>;
          })}
        </ol>
      </> : <>
        <p>You answered all five questions correctly. Try constructing a counterexample and explaining why it works.</p>
        <Link className={primary} href="/linear-algebra/challenges?task=zero">Open reasoning challenges <ArrowRight size={18} aria-hidden="true"/></Link>
      </>}
    </>}
    {answers.length > 0 && <div><button type="button" className="inline-flex items-center gap-2 py-3 text-ozzy-dim underline"
      onClick={()=>advance(true)}><RotateCcw size={16} aria-hidden="true"/>{skill ? "Restart with the other set" : "Try the other set"}</button></div>}
  </section>;
}
