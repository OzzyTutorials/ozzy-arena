import Link from "next/link";
import {MarkovStudio} from "@/components/math/MarkovStudio";
import {markovPath} from "@/lib/markov";

export const metadata={
  title:"Markov chains, transition matrices and stationary distributions",
  description:"Predict the next state of a service, check transition probabilities, and compare convergence with two-state and three-state cycles.",
  alternates:{canonical:markovPath}
};

export default function MarkovPage(){
  return <article className="mx-auto max-w-6xl space-y-5 pb-12">
    <header className="space-y-3">
      <Link className="text-ozzy-cyan text-sm" href="/linear-algebra/learn">← Linear algebra study guides</Link>
      <h1 className="font-display text-3xl sm:text-4xl font-bold">Markov chains</h1>
      <p className="text-lg text-ozzy-dim max-w-3xl">Predict a distribution one step at a time. We use column vectors, so pₖ₊₁ = Tpₖ and pₖ = Tᵏp₀. Entry Tᵢⱼ gives the probability of moving from state j to state i.</p>
    </header>
    <MarkovStudio/>
    <section className="space-y-3 max-w-4xl">
      <h2 className="font-semibold text-xl">Find equilibrium with a linear system</h2>
      <p>A stationary probability vector solves (T − I)π = 0 with nonnegative entries that sum to 1. The rows of T − I sum to the zero vector because T is column stochastic. The equations are dependent.</p>
      <p>For the Service preset, keep one balance equation and replace the other with normalization. Solve −π₁ + 3π₂ = 0 and π₁ + π₂ = 1. The result (3/4, 1/4)ᵀ remains fixed after one step. For the Frozen preset, both balance equations vanish and normalization alone does not determine a unique answer.</p>
      <div className="flex flex-wrap gap-4 text-ozzy-cyan underline">
        <Link href="/linear-algebra/systems?matrix=-1,3,0;1,1,1&mode=Guided">Reduce the equilibrium equations →</Link>
        <Link href="/lab/eigen-explorer?preset=markov">Sweep the λ = 1 eigenvector in Eigen Explorer →</Link>
        <Link href="/linear-algebra/learn/matrix-multiplication">Review matrix products</Link>
        <Link href="/linear-algebra/factorization">Explore LU and permutations</Link>
        <Link href="/linear-algebra/vector-spaces">Are probability vectors a subspace?</Link>
      </div>
    </section>
  </article>;
}
