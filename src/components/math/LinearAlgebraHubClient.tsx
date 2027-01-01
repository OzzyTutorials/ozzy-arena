"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Printer } from "lucide-react";
import { ShareEmbedBar } from "@/components/shell/ShareEmbedBar";
import { classroomPath, readNumbers } from "@/lib/classroom";
import { foundationsPath } from "@/lib/foundations";
import { applyMatrix, type Pair } from "@/lib/linear";
import { pilots } from "@/lib/pilots";

const topics = ["vectors","systems","transformations"];
const units = [
  {
    title: "Vectors and span",
    question: "Can two controls reach the target?",
    aim: "Combine vectors and explain which targets are reachable.",
    task: "A robot moves along u = (2, 1) and v = (−1, 2). Choose coefficients to reach b = (3, 4). Then replace v with (4, 2). Can any real coefficients still work?",
    paper: [
      "Solve 2x − 3 = 5. Sketch the axes and plot (−1, 2). Which quadrant contains it?",
      "Write one equation for each coordinate of su + tv = b. Find s and t and verify the result by adding the two scaled vectors.",
      "Use v = (4, 2). Describe the span by an equation and test b against it. Why is trying all the slider settings insufficient to prove your claim?"
    ],
    fallback: "Draw u = (2, 1) and v = (−1, 2). Follow two copies of u, then one of v. For v = (4, 2), every reachable point satisfies y = x/2. The target does not.",
    check: "If both controls are parallel, do more steps give a second direction?",
    answer: "No. Every linear combination stays on the same line through the origin.",
    links: [["Inspect this system", "/lab/rank-and-systems?a=2,-1,1,2&b=3,4"]],
  },
  {
    title: "Systems and elimination",
    question: "When does a measurement add information?",
    aim: "Use pivots to distinguish a unique solution, infinitely many solutions and inconsistency.",
    task: "Keep x + 2y = 3 as the first equation. Compare three possible second equations, 2x + 4y = 6, 2x + 4y = 7 and 2x + 3y = 5. Predict each solution count before reducing.",
    paper: [
      "Write and row reduce all three augmented matrices. Record the operations, including any pivot in the augmented column.",
      "For each case, give the ranks of A and [A | b], the nullity of A and the number of solutions. Explain how the ranks support your verdict.",
      "Write each nonempty solution set in full and verify it by substitution. For any empty set, identify the contradictory row."
    ],
    fallback: "Subtract twice the first row from the second. With 6 you get 0 = 0 and (x, y) = (3 − 2t, t). With 7 you get 0 = 1, a contradiction. Replace the second row by 2x + 3y = 5 to obtain the unique solution (1, 1).",
    check: "Does a zero determinant prove that a system has no solution?",
    answer: "No. A singular square system is consistent exactly when b belongs to the column space. If consistent it has free variables.",
    links: [["Redundant rows", "/lab/rank-and-systems?a=1,2,2,4&b=3,6"],["Contradiction", "/lab/rank-and-systems?a=1,2,2,4&b=3,7"],["Unique solution", "/lab/rank-and-systems?a=1,2,2,3&b=3,5"],["Solution count practice", "/drill/rank-nullity-arena?seed=systems-basics"]],
  },
  {
    title: "Matrices and transformations",
    question: "Does the order of two transformations matter?",
    aim: "Predict images from columns, compose maps and reason about invertibility.",
    task: "Let R(x, y) = (−y, x) be a quarter turn and S(x, y) = (x + y, y) a shear. Apply the maps to (1, 0) in both orders. Explain why both products can be invertible and different.",
    paper: [
      "Compute SR and RS on both (1, 0) and (0, 1). Use the images as columns to write each product matrix.",
      "Calculate both determinants. Recover (1, 0) from its image under SR by undoing the maps in the correct order.",
      "A third map sends (x, y) to (2x + y, x + y/2). Compare the images of (1, −2) and (0, 0). What does this prove about invertibility?"
    ],
    fallback: "SR has columns (1, 1) and (−1, 0). RS has columns (0, 1) and (−1, 1). Both determinants are 1. Undo SR by applying S⁻¹(x, y) = (x − y, y) first, then R⁻¹(x, y) = (y, −x). The third map sends (1, −2) and the origin to the same point, so it has no inverse.",
    check: "Where does the second coordinate vector go under a matrix A?",
    answer: "Multiplication by (0, 1) selects the second column of A. In a product, the rightmost matrix acts first.",
    links: [["Rotate then shear", "/lab/matrix-transformations?m=1,-1,1,0&x=1,0"],["Shear then rotate", "/lab/matrix-transformations?m=0,-1,1,1&x=1,0"],["Collapse to a line", "/lab/matrix-transformations?m=2,1,1,0.5&x=1,-2"],["Transformation practice", "/drill/transformation-detective?seed=composition-basics"]],
  }
];

const LA_DIRECTORY = [
  {
    phase: "Phase I · Foundations & Systems",
    description: "Vectors, row reduction, matrix products, planar maps, and reconstruction.",
    links: [
      ["Find your starting point · 5 questions", foundationsPath],
      ["Browse all study guides and learning paths", "/linear-algebra/learn"],
      ["Vectors & span", "/linear-algebra/vectors"],
      ["Systems & RREF", "/linear-algebra/systems"],
      ["Matrices & transpose", "/linear-algebra/matrices"],
      ["Transformations", "/linear-algebra/transformations"],
      ["CT scanner", "/linear-algebra/scanner"],
    ],
  },
  {
    phase: "Phase II · Structural Linear Algebra",
    description: "Determinants, factorizations, Markov chains, subspaces, bases, and rank–nullity.",
    links: [
      ["Explore determinants · area and volume", "/linear-algebra/determinants"],
      ["Elementary matrices and LU", "/linear-algebra/factorization"],
      ["Markov chains", "/linear-algebra/markov-chains"],
      ["Vector spaces and subspaces", "/linear-algebra/vector-spaces"],
      ["Independence, bases and coordinates", "/linear-algebra/bases"],
      ["Four fundamental subspaces and rank–nullity", "/linear-algebra/fundamental-subspaces"],
      ["Reasoning challenges", "/linear-algebra/challenges"],
    ],
  },
  {
    phase: "Phase III · Geometry, Spectral & Data",
    description: "Inner products, QR, least squares, spectral theory, SVD, PCA, and Python notebooks.",
    links: [
      ["Inner products, norms and similarity", "/linear-algebra/inner-products"],
      ["Orthogonality and projections", "/linear-algebra/orthogonality"],
      ["Gram–Schmidt and QR", "/linear-algebra/qr-factorization"],
      ["Least squares", "/linear-algebra/least-squares"],
      ["Eigenvalues & diagonalization", "/linear-algebra/eigenvalues"],
      ["Spectral theorem & quadratic forms", "/linear-algebra/spectral-theorem"],
      ["SVD & pseudoinverses", "/linear-algebra/svd"],
      ["PCA", "/linear-algebra/pca"],
      ["Applications and Python experiments", "/linear-algebra/applications"],
      ["Python notebooks", "/linear-algebra/python"],
    ],
  },
] as const;

function VectorPlane({coeff, parallel, onChange, onParallel, cinema = false}: {
  coeff: Pair; parallel: boolean; onChange: (pair: Pair) => void; onParallel: (value: boolean) => void; cinema?: boolean;
}) {
  const [s,t] = coeff;
  const sum = applyMatrix([2,parallel ? 4 : -1,1,2],coeff);
  const reached = sum[0] === 3 && sum[1] === 4;
  const extent = Math.max(6,Math.abs(2*s),Math.abs(sum[0]),Math.abs(sum[1]));
  const scale = 145 / extent;
  const segment = (x: number, y: number, a: number, b: number, color: string, dashed = false) =>
    <line x1={x*scale} y1={-y*scale} x2={a*scale} y2={-b*scale} stroke={color}
      strokeWidth={cinema ? "3.2" : "4"} strokeDasharray={dashed ? "8 4" : undefined} strokeLinecap="round" />;
  const svg = (
    <svg viewBox="-185 -185 370 370" role="img" aria-label={"Vector sum " + sum.join(", ") + ". Target 3, 4."}
      className={cinema ? "la-svg" : "mx-auto aspect-square w-full max-w-[450px] rounded-xl border border-white/15 bg-black"}>
      {Array.from({length:2*extent+1},(_,i)=>i-extent).map(i=>
        <g key={i} stroke={i ? (cinema ? "var(--grid)" : "#10313b") : (cinema ? "var(--axis)" : "#889bb5")} strokeWidth={i ? 0.9 : 1.5}>
          <line x1={i*scale} x2={i*scale} y1={-160} y2={160}/>
          <line y1={i*scale} y2={i*scale} x1={-160} x2={160}/>
        </g>)}
      <g fill={cinema ? "var(--label)" : "#adbed9"} fontSize={cinema ? "16" : "13"}>
        <text x={153} y={20}>x</text><text x={9} y={-152}>y</text>
        <text x={scale} y={19}>1</text><text x={-16} y={-scale}>1</text>
      </g>
      {parallel && <line x1="-160" y1="80" x2="160" y2="-80" stroke={cinema ? "var(--reference)" : "#adbed9"} strokeDasharray="4 5" strokeWidth={cinema ? "1.6" : "1"}/>}
      {segment(0,0,2*s,s,cinema ? "var(--ridge)" : "#00d9ff")}
      {segment(2*s,s,sum[0],sum[1],cinema ? "var(--lasso)" : "#00ff88",true)}
      <circle cx={3*scale} cy={-4*scale} r="10" fill="none" stroke={cinema ? "var(--ols)" : "#ff5c8a"} strokeWidth="3"/>
      <text x={3*scale+13} y={-4*scale+5} fill={cinema ? "var(--ols)" : "#ff92ae"} fontSize={cinema ? "16" : "14"}>b</text>
      <circle cx={sum[0]*scale} cy={-sum[1]*scale} r="5.5" fill={cinema ? "var(--math)" : "white"}/>
    </svg>
  );
  if (cinema) {
    return (
      <div className="la-plane-grid">
        <div className="frame la-plane">{svg}</div>
        <div className="la-controls">
          <p className="la-formula">Goal · s u + t v = b</p>
          <label className="la-check">
            <input type="checkbox" checked={parallel} onChange={e=>onParallel(e.target.checked)}/>
            Make v parallel to u
          </label>
          {(["s","t"] as const).map((name,i)=>
            <label className="la-slider-row" key={name}>
              <span className="la-slider-head">
                <span>{i ? "Dashed · v = " + (parallel ? "(4, 2)" : "(−1, 2)") : "Solid · u = (2, 1)"}</span>
                <b>{name} = {coeff[i]}</b>
              </span>
              <input aria-label={"Coefficient " + name} type="range" min="-3" max="3" step="1"
                value={coeff[i]}
                onChange={e=>onChange(i ? [s,Number(e.target.value)] : [Number(e.target.value),t])}/>
            </label>)}
          <p className="fine">Try integer steps from −3 to 3. The full span allows any real coefficients.</p>
          <p className="la-status" role="status">
            Sum = ({sum.join(", ")})<br/>
            {reached ? "Target reached. Explain why." : "Still needed = (" + (3-sum[0]) + ", " + (4-sum[1]) + ")"}
          </p>
        </div>
      </div>
    );
  }
  return (
    <div className="grid items-center gap-5 lg:grid-cols-2">
      {svg}
      <div className="space-y-5">
        <p className="font-mono">Goal · s u + t v = b</p>
        <label className="flex items-center gap-3"><input type="checkbox" checked={parallel}
          onChange={e=>onParallel(e.target.checked)} className="h-5 w-5"/>Make v parallel to u</label>
        {(["s","t"] as const).map((name,i)=>
          <label className="block" key={name}>
            <span className={i ? "text-ozzy-green" : "text-ozzy-cyan"}>
              {i ? "Dashed · v = " + (parallel ? "(4, 2)" : "(−1, 2)") : "Solid · u = (2, 1)"}
            </span>
            <span className="float-right font-mono">{name} = {coeff[i]}</span>
            <input aria-label={"Coefficient " + name} type="range" min="-3" max="3" step="1"
              className={i ? "ozzy-slider ozzy-slider-green" : "ozzy-slider"} value={coeff[i]}
              onChange={e=>onChange(i ? [s,Number(e.target.value)] : [Number(e.target.value),t])}/>
          </label>)}
        <p className="text-ozzy-dim text-sm">Try integer steps from −3 to 3. The full span allows any real coefficients.</p>
        <p className="rounded-xl bg-black p-4 font-mono" role="status">
          Sum = ({sum.join(", ")})<br/>
          {reached ? "Target reached. Explain why." : "Still needed = (" + (3-sum[0]) + ", " + (4-sum[1]) + ")"}
        </p>
      </div>
    </div>
  );
}

function Course({ params }: { params: URLSearchParams }) {
  const topic = topics.indexOf(params.get("topic") ?? "");
  const week = topic >= 0 ? topic+1 : params.get("week") === "3" ? 3 : params.get("week") === "2" ? 2 : 1;
  const data = units[week-1];
  const embed = params.get("embed") === "1";
  const numbers = readNumbers(params.get("coeff"),2,3);
  const [coeff,setCoeff] = useState<Pair>(numbers?.every(Number.isInteger) ? [numbers[0],numbers[1]] : [1,0]);
  const [parallel,setParallel] = useState(params.get("parallel") === "1");
  const [stage,setStage] = useState(params.get("stage") === "1");
  const [preview,setPreview] = useState(false);
  const lesson = week === 1 ? [week,...coeff,Number(parallel)].join(",") : String(week);
  function activityLink(url: string) {
    const target = week === 1 && parallel ? "/lab/rank-and-systems?a=2,4,1,2&b=3,4" : url;
    const [base,queryStr] = target.split("?");
    const query = new URLSearchParams(queryStr);
    query.set("lesson",lesson);
    if (stage) query.set("stage","1");
    return classroomPath(base + "?" + query,embed);
  }
  const path = "/linear-algebra?topic=" + topics[week-1] + (week === 1 ? "&coeff="+coeff.join(",")+"&parallel="+Number(parallel) : "") + (stage ? "&stage=1" : "");

  if (pilots) {
    return (
      <article className="course la-hub mx-auto max-w-6xl space-y-5" data-stage={stage}>
        <div className="eyebrow print:hidden">Linear Algebra · Interactive Curriculum</div>
        <nav aria-label="Choose a topic" className="la-tabs print:hidden">
          {units.map((unit,i)=><Link key={unit.title} href={classroomPath("/linear-algebra?topic="+topics[i]+(stage?"&stage=1":""),embed)}
            aria-current={week===i+1?"page":undefined}>{unit.title}</Link>)}
        </nav>

        <section className="la-unit">
          <p className="fine">{data.title}</p>
          <h1>{data.question}</h1>
          <p className="la-aim">{data.aim}</p>
          <p>{data.task}</p>
          {week === 1 && <VectorPlane coeff={coeff} parallel={parallel} onChange={setCoeff} onParallel={setParallel} cinema/>}
          <div className="set print:hidden">
            {data.links.map(([label,url],idx)=><Link key={label} href={activityLink(url)} className={idx === 0 ? "cta" : undefined}>{label} →</Link>)}
          </div>
        </section>

        {week===1 && <section className="la-section">
          <p className="fine">Interactive lab</p>
          <h2>Explore vectors</h2>
          <p>Move an arrow, combine two directions or test whether a target is reachable. Try a guided problem below or build your own.</p>
          <div className="set">
            {["foundations","span"].map((mode,i)=><Link key={mode} href={classroomPath("/linear-algebra/vectors?mode="+mode+(stage?"&stage=1":""),embed)}>
              {i?"Investigate span":"Start with vectors"} →</Link>)}
          </div>
        </section>}

        {week===2 && <section className="la-section">
          <p className="fine">Interactive workshop</p>
          <h2>Learn Gaussian elimination</h2>
          <p>Choose each row operation, check your arithmetic and explore every solution. Try a scanner reconstruction or find the first error in a reduction.</p>
          <div className="set">
            <Link href={classroomPath("/linear-algebra/systems"+(stage?"?stage=1":""),embed)}>Open workshop →</Link>
          </div>
        </section>}

        {week===3 && <>
          <section className="la-section">
            <p className="fine">Transformation studio</p>
            <h2>Transform, compare and undo</h2>
            <p>Follow basis vectors, apply two maps in opposite orders and find out when an input can be recovered.</p>
            <div className="set">
              {["basis","composition","inverses"].map((view,i)=>
                <Link key={view} href={classroomPath("/linear-algebra/transformations?view="+view+(stage?"&stage=1":""),embed)}>{["Basis images","Compare orders","Build an inverse"][i]} →</Link>)}
            </div>
          </section>
          <section className="la-section">
            <p className="fine">Interactive workshop</p>
            <h2>Matrix arithmetic and transpose</h2>
            <p>Trace a product one entry at a time, compare AB with BA and discover why transpose reverses the factors.</p>
            <div className="set">
              <Link href={classroomPath("/linear-algebra/matrices"+(stage?"?stage=1":""),embed)}>Open matrix workshop →</Link>
            </div>
          </section>
        </>}

        <section className="la-section print:hidden">
          <h2>Computational experiments</h2>
          <p>{["Test vector sums and array shapes in NumPy.","Reconstruct a hidden object from pair sums and check its pivots in SymPy.","Compare the paths of a shape under two compositions and test sensitivity."][week-1]}</p>
          <div className="set">
            {week===2 && <Link href={classroomPath("/linear-algebra/scanner"+(stage?"?stage=1":""),embed)}>Open scanner lab →</Link>}
            <Link href={classroomPath("/linear-algebra/python?lab="+["vectors","scanner","transformations"][week-1]+(stage?"&stage=1":""),embed)}>Explore Python notebooks →</Link>
          </div>
        </section>

        <section className="la-section">
          <h2>Check your reasoning</h2>
          <p>{data.check}</p>
          <div className="set">
            <Link href={classroomPath("/linear-algebra/challenges?task="+["span","count","map"][week-1]+"&case=1"+(stage?"&stage=1":""),embed)}>Open reasoning arena →</Link>
          </div>
          <details><summary>Check your explanation</summary><p>{data.answer}</p></details>
          <details><summary>Show worked solution</summary><p>{data.fallback}</p></details>
          <div className="set">
            <button type="button" aria-expanded={preview} aria-controls="worksheet"
              onClick={()=>setPreview(!preview)}>{preview ? "Hide worksheet" : "Preview student worksheet"}</button>
            <button type="button" onClick={()=>window.print()}>
              <Printer size={18} aria-hidden="true"/>Print worksheet without answers
            </button>
          </div>
        </section>

        <section id="worksheet" aria-label="Student worksheet" className={preview ? "worksheet" : "worksheet hidden"}>
          <div className="flex flex-wrap justify-between gap-2 border-b-2 border-current pb-2 text-sm font-bold">
            <span>Linear algebra · Practice</span><span>Ungraded practice</span>
          </div>
          <h2 className="my-3 text-2xl font-bold">{data.title}</h2>
          <p className="mb-3">Name _______________________ &nbsp; Date ______________</p>
          <p>{data.task}</p>
          <ol className="list-decimal pl-5">
            {data.paper.map(prompt=><li key={prompt}>{prompt}<div aria-hidden="true" className="workspace-lines"/></li>)}
          </ol>
          <p className="border-t border-current pt-2"><strong>Exit question</strong> · {data.check}</p>
        </section>

        {week === 1 && <section className="la-section">
          <details><summary>Entry diagnostic and Python warm-up</summary>
            <p>On paper, solve 2x − 3 = 5, plot (−1, 2), then predict 2u + v for the original vectors. Check the last result in Python.</p>
            <pre className="la-code">{`import numpy as np
u = np.array([2, 1])
v = np.array([-1, 2])
A = np.column_stack((u, v))
print(A.shape, A @ [2, 1])`}</pre>
            <p>Check for x = 4, a point in quadrant II and the vector (3, 4). Explain why A has two columns.</p>
          </details>
        </section>}

        <div className="actions print:hidden">
          <ShareEmbedBar statePath={path} stageMode={stage} onToggleStageMode={()=>setStage(!stage)}
            onReset={week===1 ? ()=>{setCoeff([1,0]);setParallel(false);} : undefined}/>
        </div>

        {!embed && <section className="pathways print:hidden" aria-label="Full Linear Algebra curriculum">
          <h2>Full Linear Algebra curriculum</h2>
          <div className="pathwayGrid">
            {LA_DIRECTORY.map(group=><div key={group.phase}>
              <h3>{group.phase}</h3>
              <p>{group.description}</p>
              <nav className="pathwayLinks" aria-label={group.phase}>
                {group.links.map(([label,href])=><Link key={href} href={href}>{label}</Link>)}
              </nav>
            </div>)}
          </div>
        </section>}
      </article>
    );
  }

  return (
    <article className="course mx-auto max-w-6xl space-y-5" data-stage={stage}>
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <span className="font-mono text-sm text-ozzy-cyan">LINEAR ALGEBRA</span>
        <ShareEmbedBar statePath={path} stageMode={stage} onToggleStageMode={()=>setStage(!stage)}
          onReset={week===1 ? ()=>{setCoeff([1,0]);setParallel(false);} : undefined}/>
      </div>
      <nav aria-label="Choose a topic" className="grid gap-2 sm:grid-cols-3 print:hidden">
        {units.map((unit,i)=><Link key={unit.title} href={classroomPath("/linear-algebra?topic="+topics[i]+(stage?"&stage=1":""),embed)}
          aria-current={week===i+1?"page":undefined}
          className="rounded-xl border border-white/20 bg-black p-3 text-ozzy-dim aria-[current=page]:border-ozzy-cyan aria-[current=page]:text-ozzy-cyan">
          {unit.title}</Link>)}
      </nav>
      {!embed && <div className="flex flex-wrap gap-x-6 gap-y-2 print:hidden">
        <Link href={foundationsPath} className="text-ozzy-green underline">Find your starting point · 5 questions</Link>
        <Link href="/linear-algebra/determinants" className="text-ozzy-cyan underline">Explore determinants · area and volume →</Link>
        <Link href="/linear-algebra/factorization" className="text-ozzy-cyan underline">Elementary matrices and LU →</Link>
        <Link href="/linear-algebra/markov-chains" className="text-ozzy-cyan underline">Markov chains →</Link>
        <Link href="/linear-algebra/vector-spaces" className="text-ozzy-cyan underline">Vector spaces and subspaces →</Link>
        <Link href="/linear-algebra/bases" className="text-ozzy-cyan underline">Independence, bases and coordinates →</Link>
        <Link href="/linear-algebra/fundamental-subspaces" className="text-ozzy-cyan underline">Four fundamental subspaces and rank–nullity →</Link>
        <Link href="/linear-algebra/applications" className="text-ozzy-cyan underline">Applications and Python experiments →</Link>
        <Link href="/linear-algebra/inner-products" className="text-ozzy-cyan underline">Inner products, norms and similarity →</Link>
        <Link href="/linear-algebra/orthogonality" className="text-ozzy-cyan underline">Orthogonality and projections →</Link>
        <Link href="/linear-algebra/qr-factorization" className="text-ozzy-cyan underline">Gram–Schmidt and QR →</Link>
        <Link href="/linear-algebra/least-squares" className="text-ozzy-cyan underline">Least squares →</Link>
        <Link href="/linear-algebra/eigenvalues" className="text-ozzy-cyan underline">Eigenvalues &amp; diagonalization →</Link>
        <Link href="/linear-algebra/spectral-theorem" className="text-ozzy-cyan underline">Spectral theorem &amp; quadratic forms →</Link>
        <Link href="/linear-algebra/svd" className="text-ozzy-cyan underline">SVD &amp; pseudoinverses →</Link>
        <Link href="/linear-algebra/pca" className="text-ozzy-cyan underline">PCA →</Link>
        <Link href="/linear-algebra/learn" className="inline-flex items-center gap-2 text-ozzy-cyan underline">Browse all study guides and learning paths <ArrowRight size={16}/></Link>
      </div>}
      {week===3 && <section className="rounded-2xl border border-ozzy-green/30 bg-gradient-to-br from-ozzy-green/10 to-transparent p-5 sm:p-7">
        <p className="text-sm font-mono text-ozzy-green">TRANSFORMATION STUDIO</p>
        <h2 className="mt-2 text-3xl font-bold">Transform, compare and undo</h2>
        <p className="my-3 text-ozzy-dim">Follow basis vectors, apply two maps in opposite orders and find out when an input can be recovered.</p>
        <div className="flex flex-wrap gap-3">{["basis","composition","inverses"].map((view,i)=>
          <Link key={view} className="inline-flex items-center gap-2 rounded-lg bg-ozzy-green px-4 py-3 font-semibold text-black"
            href={classroomPath("/linear-algebra/transformations?view="+view+(stage?"&stage=1":""),embed)}>{["Basis images","Compare orders","Build an inverse"][i]} <ArrowRight size={17}/></Link>)}</div>
      </section>}
      {week===3 && <section className="rounded-2xl border border-ozzy-cyan/30 bg-gradient-to-br from-ozzy-cyan/10 to-transparent p-5 sm:p-7">
        <p className="text-sm font-mono text-ozzy-cyan">INTERACTIVE WORKSHOP</p>
        <h2 className="mt-2 text-3xl font-bold">Matrix arithmetic and transpose</h2>
        <p className="my-3 max-w-2xl text-ozzy-dim">Trace a product one entry at a time, compare AB with BA and discover why transpose reverses the factors.</p>
        <Link className="inline-flex items-center gap-2 rounded-lg bg-ozzy-cyan px-4 py-3 font-semibold text-black"
          href={classroomPath("/linear-algebra/matrices"+(stage?"?stage=1":""),embed)}>Open matrix workshop <ArrowRight size={17}/></Link>
      </section>}
      {week===2 && <section className="rounded-2xl border border-ozzy-cyan/30 bg-gradient-to-br from-ozzy-cyan/10 to-transparent p-5 sm:p-7">
        <p className="text-sm font-mono text-ozzy-cyan">INTERACTIVE WORKSHOP</p>
        <h2 className="mt-2 text-3xl font-bold">Learn Gaussian elimination</h2>
        <p className="my-3 max-w-2xl text-ozzy-dim">Choose each row operation, check your arithmetic and explore every solution. Try a scanner reconstruction or find the first error in a reduction.</p>
        <Link className="inline-flex items-center gap-2 rounded-lg bg-ozzy-cyan px-4 py-3 font-semibold text-black"
          href={classroomPath("/linear-algebra/systems"+(stage?"?stage=1":""),embed)}>Open workshop <ArrowRight size={17}/></Link>
      </section>}
      {week===1 && <section className="rounded-2xl border border-ozzy-cyan/30 bg-gradient-to-br from-ozzy-cyan/10 to-transparent p-5 sm:p-7">
        <p className="text-sm font-mono text-ozzy-cyan">INTERACTIVE LAB</p>
        <h2 className="mt-2 text-3xl font-bold">Explore vectors</h2>
        <p className="my-3 max-w-2xl text-ozzy-dim">Move an arrow, combine two directions or test whether a target is reachable. Try a guided problem below or build your own.</p>
        <div className="flex flex-wrap gap-3">
          {["foundations","span"].map((mode,i)=><Link key={mode} href={classroomPath("/linear-algebra/vectors?mode="+mode+(stage?"&stage=1":""),embed)}
            className="flex items-center gap-2 rounded-lg bg-ozzy-cyan px-4 py-3 font-semibold text-black">
            {i?"Investigate span":"Start with vectors"} <ArrowRight size={17}/></Link>)}
        </div>
      </section>}
      <section className="ozzy-panel rounded-2xl p-5 space-y-5">
        <div>
          <p className="text-ozzy-cyan">{data.title}</p>
          <h1 className="my-2 font-display text-2xl font-bold sm:text-3xl">{data.question}</h1>
          <p className="text-ozzy-dim">{data.aim}</p>
        </div>
        <p className="max-w-3xl">{data.task}</p>
        {week === 1 && <VectorPlane coeff={coeff} parallel={parallel} onChange={setCoeff} onParallel={setParallel}/>}
        <div className="flex flex-wrap gap-3 print:hidden">
          {data.links.map(([label,url])=><Link key={label}
            href={activityLink(url)}
            className="flex items-center gap-2 rounded-lg bg-ozzy-cyan px-4 py-3 font-semibold text-black">
            {label}<ArrowRight size={17}/></Link>)}
        </div>
      </section>
      <section className="ozzy-panel rounded-2xl p-5 space-y-3 print:hidden">
        <h2 className="text-xl font-bold">Computational experiments</h2>
        <p>{["Test vector sums and array shapes in NumPy.","Reconstruct a hidden object from pair sums and check its pivots in SymPy.","Compare the paths of a shape under two compositions and test sensitivity."][week-1]}</p>
        <div className="flex flex-wrap gap-4">
          {week===2 && <Link className="text-ozzy-green underline" href={classroomPath("/linear-algebra/scanner"+(stage?"?stage=1":""),embed)}>Open scanner lab →</Link>}
          <Link className="text-ozzy-cyan underline" href={classroomPath("/linear-algebra/python?lab="+["vectors","scanner","transformations"][week-1]+(stage?"&stage=1":""),embed)}>Explore Python notebooks →</Link>
        </div>
      </section>
      <section className="ozzy-panel rounded-2xl p-5 space-y-3">
        <h2 className="text-xl font-bold">Check your reasoning</h2>
        <p>{data.check}</p>
        <Link className="inline-flex items-center gap-2 rounded-lg bg-ozzy-green text-black font-semibold py-2 px-4"
          href={classroomPath("/linear-algebra/challenges?task="+["span","count","map"][week-1]+"&case=1"+(stage?"&stage=1":""),embed)}>
          Open reasoning arena <ArrowRight size={16}/>
        </Link>
        <details><summary className="cursor-pointer text-ozzy-green">Check your explanation</summary><p>{data.answer}</p></details>
        <details><summary className="cursor-pointer text-ozzy-cyan">Show worked solution</summary><p>{data.fallback}</p></details>
        <div className="flex flex-wrap gap-4">
          <button className="text-ozzy-cyan underline" aria-expanded={preview} aria-controls="worksheet"
            onClick={()=>setPreview(!preview)}>{preview ? "Hide worksheet" : "Preview student worksheet"}</button>
          <button className="inline-flex items-center gap-2 text-ozzy-cyan" onClick={()=>window.print()}>
            <Printer size={18}/>Print worksheet without answers
          </button>
        </div>
      </section>
      <section id="worksheet" aria-label="Student worksheet" className={preview ? "worksheet" : "worksheet hidden"}>
        <div className="flex flex-wrap justify-between gap-2 border-b-2 border-current pb-2 text-sm font-bold">
          <span>Linear algebra · Practice</span><span>Ungraded practice</span>
        </div>
        <h2 className="my-3 text-2xl font-bold">{data.title}</h2>
        <p className="mb-3">Name _______________________ &nbsp; Date ______________</p>
        <p>{data.task}</p>
        <ol className="list-decimal pl-5">
          {data.paper.map(prompt=><li key={prompt}>{prompt}<div aria-hidden="true" className="workspace-lines"/></li>)}
        </ol>
        <p className="border-t border-current pt-2"><strong>Exit question</strong> · {data.check}</p>
      </section>
      {week === 1 && <section className="ozzy-panel rounded-2xl p-5 space-y-3">
        <details><summary className="cursor-pointer text-ozzy-cyan">Entry diagnostic and Python warm-up</summary>
          <p className="mt-3">On paper, solve 2x − 3 = 5, plot (−1, 2), then predict 2u + v for the original vectors. Check the last result in Python.</p>
          <pre className="my-3 overflow-auto rounded-xl bg-black p-4 text-sm text-ozzy-green">{`import numpy as np
u = np.array([2, 1])
v = np.array([-1, 2])
A = np.column_stack((u, v))
print(A.shape, A @ [2, 1])`}</pre>
          <p>Check for x = 4, a point in quadrant II and the vector (3, 4). Explain why A has two columns.</p>
        </details>
      </section>}
    </article>
  );
}

function CourseWithParams() {
  const params = useSearchParams();
  return <Course params={params} />;
}

export function LinearAlgebraHubClient() {
  return (
    <Suspense fallback={<Course params={new URLSearchParams()} />}>
      <CourseWithParams />
    </Suspense>
  );
}
