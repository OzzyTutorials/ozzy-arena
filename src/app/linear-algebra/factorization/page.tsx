import Link from "next/link";
import {FactorStudio} from "@/components/math/FactorStudio";
import {factorPath} from "@/lib/factorization";

export const metadata={
  title:"Elementary matrices and LU factorization with pivoting",
  description:"Trace elimination, track row permutations in PA = LU and solve multiple systems using forward and backward substitution.",
  alternates:{canonical:factorPath}
};

export default function FactorizationPage(){
  return <article className="mx-auto max-w-6xl space-y-5 pb-12">
    <header className="space-y-3">
      <Link className="text-ozzy-cyan text-sm" href="/linear-algebra/learn">← Linear algebra study guides</Link>
      <h1 className="font-display text-3xl sm:text-4xl font-bold">Elementary matrices and LU factorization</h1>
      <p className="text-lg text-ozzy-dim max-w-3xl">Turn row operations into matrix products. Track pivots and reuse the same factors when the target changes.</p>
    </header>
    <FactorStudio/>
    <section className="space-y-3 max-w-4xl">
      <h2 className="font-semibold text-xl">A useful test for invertibility</h2>
      <p>A square matrix is invertible exactly when it is a product of elementary matrices. Every elementary operation has an inverse, so every such product is invertible. Conversely, reducing an invertible A to I gives Eₖ⋯E₁A = I. Undoing those steps writes A = E₁⁻¹⋯Eₖ⁻¹.</p>
      <div className="flex gap-4 flex-wrap text-ozzy-cyan underline">
        <Link href="/linear-algebra/systems">Review elimination</Link>
        <Link href="/linear-algebra/determinants">Review determinants</Link>
        <Link href="/linear-algebra/markov-chains">Explore Markov chains →</Link>
      </div>
    </section>
  </article>;
}
