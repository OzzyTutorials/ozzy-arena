"use client";

import Link from "next/link";
import {useState} from "react";
import {Download} from "lucide-react";
import {SearchParamsStage,type ParamsLike} from "@/components/pilot/Common";
import {classroomPath} from "@/lib/classroom";
import {ShareEmbedBar} from "@/components/shell/ShareEmbedBar";

const labs=[
  {
    id:"vectors", title:"Vectors and arrays", tools:"NumPy · Matplotlib", topic:"vectors",
    aim:"Move a robot by combining two directions. Trace its endpoint and see what changes when both controls point along the same line.",
    code:"u = np.array([2, 1])\nv = np.array([-1, 2])\nA = np.column_stack((u, v))\nc = np.array([2, 1])",
    prompt:"What is the shape of A @ c?",
    choices:["(2, 1)","(2,)","(2, 2)"],correct:1,
    reasons:["A two-dimensional column would require c[:, None]. Here c has just one axis.",
      "Two rows give two entries. Multiplying by a one-dimensional array returns a one-dimensional result, [3, 4].",
      "A * c would scale each column by broadcasting. The @ operator also sums the products along the matching dimension."],
    change:"Set parallel to True and try to reach (3, 4). Explain why changing the coefficients cannot help."
  },
  {
    id:"scanner",title:"Scanner and pivots",tools:"SymPy · NumPy",topic:"systems",
    aim:"Build an augmented matrix, verify the exact pivots and compare a noisy reconstruction with a least-squares fit.",
    code:"A = sp.Matrix([[1, 1, 0],\n               [0, 1, 1],\n               [1, 1, 0]])\nb = sp.Matrix([7, 5, 8])",
    prompt:"Which zero-based pivot indices will A.row_join(b).rref() report?",
    choices:["(0, 1)","(0, 1, 2)","(0, 1, 3)"],correct:2,
    reasons:["Those are the pivots of A alone. Subtract row one from row three and inspect the final column.",
      "The third pair repeats the first. It cannot add a third independent coefficient row.",
      "Rows one and three require the same sum to equal both 7 and 8. The difference produces a pivot in the augmented column at index 3."],
    change:"Change the offset to zero. Compare the residuals, then try a negative offset."
  },
  {
    id:"transformations",title:"Maps and sensitivity",tools:"NumPy · SymPy · Matplotlib",topic:"transformations",
    aim:"Transform a polygon in two orders, undo the maps and compare exact and floating-point calculations near a singular matrix.",
    code:"R = np.array([[0, -1], [1, 0]])\nS = np.array([[1, 1], [0, 1]])\nx = np.array([1, 0])",
    prompt:"Which expression rotates x first and then shears it?",
    choices:["S @ R @ x","R @ S @ x","S * R @ x"],correct:0,
    reasons:["R sends (1, 0) to (0, 1). S then sends it to (1, 1). Associativity gives S @ (R @ x).",
      "This applies the shear to x first. On this input it leaves (1, 0) unchanged, then the rotation gives (0, 1).",
      "The asterisk multiplies corresponding entries. Use @ to compose linear maps."],
    change:"Try the origin as your probe, then compare both matrices. Shrink the gap in the sensitivity experiment."
  }
];
const dir="/linear-algebra/notebooks/";
function PythonLab({params}:{params:ParamsLike}){
  const [stage,setStage]=useState(params.get("stage")==="1");
  const [lab,select]=useState(()=>labs.find(l=>l.id===params.get("lab"))??labs[0]);
  const [choice,answer]=useState(-1);
  const path="/linear-algebra/python?lab="+lab.id+(stage?"&stage=1":"");
  function link(target:string){
    return classroomPath(target+(stage?(target.includes("?")?"&":"?")+"stage=1":""),params.get("embed")==="1");
  }
  return <article className="mx-auto max-w-5xl space-y-6 pb-12" data-stage={stage}>
    <div className="flex flex-wrap justify-between gap-3 items-center">
      <Link className="text-ozzy-cyan" href={link("/linear-algebra?topic="+lab.topic)}>← {lab.topic==="systems"?"Systems and elimination":lab.topic==="vectors"?"Vectors and span":"Matrices and transformations"}</Link>
      <ShareEmbedBar statePath={path} stageMode={stage} onToggleStageMode={()=>setStage(!stage)} onReset={()=>answer(-1)}/>
    </div>
    <header className="space-y-2">
      <p className="text-ozzy-cyan text-sm font-mono">LINEAR ALGEBRA / COMPUTATIONAL EXPERIMENTS</p>
      <h1 className="text-3xl font-display font-bold sm:text-4xl">Python laboratories</h1>
      <p>Make a prediction here. Download the notebook to run and edit the Python code on your computer.</p>
    </header>
    <nav className="grid gap-2 sm:grid-cols-3" aria-label="Choose a notebook">{labs.map((item,i)=>
      <button key={item.id} className="rounded-xl border border-white/20 py-3 px-4 text-left aria-pressed:border-ozzy-cyan aria-pressed:bg-ozzy-cyan/10 hover:border-ozzy-cyan"
        aria-pressed={item===lab} onClick={()=>{select(item);answer(-1)}}>
        <span className="text-ozzy-cyan font-mono">0{i+1}</span> {item.title}
      </button>)}</nav>
    <div className="grid gap-4 md:grid-cols-2">
      <section className="ozzy-panel rounded-2xl p-5 space-y-4">
        <h2 className="font-bold text-2xl">{lab.title}</h2>
        <p className="text-ozzy-green text-sm">{lab.tools}</p>
        <p>{lab.aim}</p>
        <pre className="rounded-lg bg-black p-3 text-sm overflow-x-auto text-ozzy-cyan">{(lab.id==="scanner"?"import sympy as sp":"import numpy as np")+"\n\n"+lab.code}</pre>
        <a download href={dir+lab.id+".ipynb"} className="inline-flex items-center gap-2 rounded-lg bg-ozzy-cyan text-black font-semibold px-4 py-3">
          <Download size={18}/> Download notebook
        </a>
        <p className="sm:hidden text-xs font-mono text-ozzy-dim">Desktop Python asset (.ipynb) — download on a computer with JupyterLab.</p>
      </section>
      <section className="ozzy-panel rounded-2xl p-5 space-y-4">
        <h2 className="text-xl font-bold">Predict before running</h2>
        <p>{lab.prompt}</p>
        <div className="flex flex-wrap gap-2">{lab.choices.map((v,i)=><button key={v} aria-pressed={choice===i}
          className="border border-white/25 rounded-lg px-3 py-2 font-mono hover:border-ozzy-green aria-pressed:border-ozzy-green aria-pressed:text-ozzy-green" onClick={()=>answer(i)}>{v}</button>)}</div>
        <p role="status">{choice>=0 && (choice===lab.correct?"Correct. ":"Try again. ")+lab.reasons[choice]}</p>
        <p className="border-t border-white/15 pt-4"><strong className="text-ozzy-green">Experiment. </strong>{lab.change}</p>
        <Link className="inline-block text-ozzy-cyan underline" href={link("/linear-algebra/"+lab.id)}>Try the interactive lab →</Link>
      </section>
    </div>
    <section className="ozzy-panel rounded-xl p-5 space-y-2">
      <h2 className="font-bold text-xl">More Python experiments</h2>
      <p>Investigate graphics and compression, flows and sensors, recommendation scores and features, or ranking and LU.</p>
      <Link className="text-ozzy-cyan underline" href="/linear-algebra/applications">Explore integrated applications and notebooks →</Link>
    </section>
    <section className="ozzy-panel rounded-xl p-5 space-y-3">
      <h2 className="font-bold text-xl">Phase III notebooks · Geometry, Spectral Theory &amp; Data Science</h2>
      <p className="text-sm text-ozzy-dim">Six additional reproducible notebooks with verification assertions and zero precomputed outputs.</p>
      <p className="sm:hidden text-xs font-mono text-ozzy-dim">Desktop Python asset (.ipynb) — download on a computer with JupyterLab.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {[
          ["projections-qr", "Orthogonal projections & QR stability"],
          ["least-squares", "Least squares, WLS & conditioning"],
          ["eigen-dynamics", "Eigenvalues & Markov dynamics"],
          ["spectral-quadratic", "Spectral theorem, forms & Cholesky"],
          ["svd-pseudoinverse", "SVD compression & pseudoinverses"],
          ["pca-reduction", "PCA, scaling & scikit-learn check"],
        ].map(([id, title]) => (
          <a key={id} download href={dir + id + ".ipynb"} className="flex items-center justify-between gap-2 rounded-lg border border-white/20 bg-black/40 px-3 py-2 text-sm hover:border-ozzy-cyan">
            <span>{title}</span>
            <span className="font-mono text-xs text-ozzy-cyan">{id}.ipynb</span>
          </a>
        ))}
      </div>
    </section>
    <details className="ozzy-panel rounded-xl p-5 space-y-3">
      <summary className="cursor-pointer font-bold">Run locally with JupyterLab</summary>
      <p>Already have the listed packages? Open the downloaded .ipynb in JupyterLab with a Python 3 kernel. Use Shift + Enter to run each cell in order.</p>
      <p>For a fresh setup, save the <a className="text-ozzy-cyan underline" href={dir+"requirements.txt"} download>tested requirements file</a> alongside your notebooks. In that folder, using Python 3.13 in a dedicated environment, run these commands.</p>
      <pre className="rounded-lg p-3 bg-black overflow-auto text-sm">{"python -m pip install -r requirements.txt\npython -m jupyter lab"}</pre>
      <p>Installation needs package access. Once installed, all experiments run offline using synthetic examples. The notebooks contain no precomputed outputs.</p>
    </details>
  </article>;
}

export default function PythonPage(){
  return <SearchParamsStage className="wave2 python-hub" render={(params)=><PythonLab key={params.toString()} params={params}/>}/>;
}
