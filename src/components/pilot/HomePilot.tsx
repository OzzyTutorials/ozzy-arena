"use client";
import Link from "next/link";
import {useState} from "react";
import {RidgeStage} from "@/components/pilot/RidgeStage";
import {useArenaProgress} from "@/lib/progressStore";
import {ARENA_MODULES} from "@/lib/catalog";

const LA_CURRICULUM = [
  {
    phase: "Phase I · Foundations & Systems",
    description: "Build geometric intuition for vectors, elimination, matrix arithmetic, and planar maps.",
    links: [
      ["Start diagnostic", "/linear-algebra/start"],
      ["Study guides", "/linear-algebra/learn"],
      ["Vectors & span", "/linear-algebra/vectors"],
      ["Systems & RREF", "/linear-algebra/systems"],
      ["Matrix arithmetic", "/linear-algebra/matrices"],
      ["Transformations", "/linear-algebra/transformations"],
      ["CT scanner", "/linear-algebra/scanner"],
    ],
  },
  {
    phase: "Phase II · Structural Linear Algebra",
    description: "Move from concrete grids to determinants, factorizations, subspaces, bases, and rank–nullity.",
    links: [
      ["Determinants", "/linear-algebra/determinants"],
      ["LU factorization", "/linear-algebra/factorization"],
      ["Markov chains", "/linear-algebra/markov-chains"],
      ["Vector spaces", "/linear-algebra/vector-spaces"],
      ["Bases & dimension", "/linear-algebra/bases"],
      ["Fundamental subspaces", "/linear-algebra/fundamental-subspaces"],
      ["Reasoning challenges", "/linear-algebra/challenges"],
    ],
  },
  {
    phase: "Phase III · Geometry, Spectral & Data",
    description: "Connect inner products, QR, least squares, spectral theory, SVD, and PCA to real computation.",
    links: [
      ["Inner products", "/linear-algebra/inner-products"],
      ["Orthogonality", "/linear-algebra/orthogonality"],
      ["Gram–Schmidt & QR", "/linear-algebra/qr-factorization"],
      ["Least squares", "/linear-algebra/least-squares"],
      ["Eigenvalues", "/linear-algebra/eigenvalues"],
      ["Spectral theorem", "/linear-algebra/spectral-theorem"],
      ["SVD & pseudoinverse", "/linear-algebra/svd"],
      ["PCA", "/linear-algebra/pca"],
      ["Applications", "/linear-algebra/applications"],
      ["Python notebooks", "/linear-algebra/python"],
    ],
  },
] as const;

export function Home(){
 const [filter,set]=useState("all");
 const {hydrated,summary}=useArenaProgress();
 return <><RidgeStage params={new URLSearchParams()} home/>
 <section className="catalog" id="arena-catalog"><h2>Explore the labs</h2>
 {hydrated&&summary.totalAttempts>0&&<p aria-label="Your local practice progress">On this device · {summary.totalCorrect} of {summary.totalAttempts} correct · {summary.dailyStreak} day streak</p>}
 <div className="set">{Object.entries({all:"All","linear-algebra":"Linear Algebra","data-science":"Data Science",bridge:"Connections"}).map(([id,label])=><button key={id} aria-pressed={id===filter} onClick={()=>set(id)}>{label}</button>)}</div>
 <nav className="set">{["learn","systems","orthogonality","svd","pca","applications","python"].map((s,i)=><Link key={s} href={"/linear-algebra/"+s}>{["Study guides","Systems","Orthogonality","SVD","PCA","Applications","Python"][i]}</Link>)}<Link href="/data-science">Data Science</Link><Link href="/videos">Videos</Link><Link href="/daily">Daily challenge</Link></nav>
 {ARENA_MODULES.filter(x=>filter==="all"||x.track===filter).map(x=><article key={x.id} id={x.id}>
 <div><h3>{x.title}</h3><p>{x.subtitle}</p>{x.videoTieIn&&<a href={x.youtubeUrl} target="_blank" rel="noopener noreferrer">{x.videoTieIn}</a>}</div>
 <div className="set">{x.labPath&&<Link href={x.labPath}>Explore →</Link>}{x.drillPath&&<Link href={x.drillPath}>Practice</Link>}{!x.labPath&&"Coming soon"}</div></article>)}</section>
 <section className="catalog pathways" aria-label="Linear Algebra curriculum">
 <h2>Linear Algebra curriculum</h2>
 <div className="pathwayGrid">{LA_CURRICULUM.map(p=><div key={p.phase}>
 <h3>{p.phase}</h3><p>{p.description}</p>
 <nav className="pathwayLinks" aria-label={p.phase}>{p.links.map(([label,href])=><Link key={href} href={href}>{label}</Link>)}</nav>
 </div>)}</div></section></>
}
