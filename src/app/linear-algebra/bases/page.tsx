import Link from "next/link";
import {BasisStudio} from "@/components/math/BasisStudio";
import {basesPath} from "@/lib/bases";

export const metadata={
  title:"Linear independence, basis, coordinates and dimension",
  description:"Construct dependence relations, build bases for subspaces, compare coordinate grids and practise dimension arguments with exact feedback.",
  alternates:{canonical:basesPath}
};

export default function BasesPage(){
  return <article className="mx-auto max-w-6xl space-y-5 pb-12">
    <header className="space-y-3">
      <Link href="/linear-algebra/learn" className="text-ozzy-cyan text-sm">← Linear algebra study guides</Link>
      <h1 className="font-display text-3xl sm:text-4xl font-bold">Linear independence, basis and dimension</h1>
      <p className="text-lg max-w-4xl">A list of vectors is linearly independent if the only way to combine them to get zero is to use all zero coefficients. A basis is an independent list that spans the target space.</p>
    </header>
    <details className="border-l-2 border-ozzy-cyan pl-4 max-w-4xl">
      <summary className="text-ozzy-cyan cursor-pointer">Start here · What do these four ideas measure?</summary>
      <ul className="list-disc pl-5 space-y-2 mt-3">
        <li>Independence asks if any vector can be built from the others. If even one can, the list is dependent.</li>
        <li>A basis contains enough vectors to reach every member of the space and has no redundant vectors.</li>
        <li>Coordinates are the unique coefficients in a chosen ordered basis. For example, 2(1, 1) + 1(1, −1) = (3, 1), so (3, 1) has coordinates (2, 1) in that order.</li>
        <li>The dimension of a finite-dimensional space is the number of vectors in any basis. A plane through the origin in ℝ³ has dimension 2 even though its points have three entries.</li>
      </ul>
    </details>
    <BasisStudio/>
    <section className="space-y-3 max-w-4xl">
      <h2 className="text-xl font-semibold">Why every basis has the same size</h2>
      <p>In a finite-dimensional real vector space, an independent list cannot be longer than a spanning list. Apply this comparison in both directions to two bases. Their lengths must agree.</p>
      <details>
        <summary className="cursor-pointer text-ozzy-cyan">Proof by exchange</summary>
        <div className="space-y-2 mt-3">
          <p>Begin with a spanning list of n vectors. Take the first vector in an independent list and express it using that spanning list. Some coefficient must be nonzero because the new vector is nonzero. Solve for the corresponding old vector and replace it with the new one. The list still spans.</p>
          <p>Repeat in order. Each new vector must use at least one remaining old vector with nonzero coefficient. Otherwise it would lie in the span of the previously inserted vectors, contradicting independence. At most n replacements are possible.</p>
          <p>The empty list is independent and spans only the zero space. Its length is 0, so the same comparison holds in that case.</p>
        </div>
      </details>
      <details>
        <summary className="cursor-pointer text-ozzy-cyan">When does counting alone settle the question?</summary>
        <p className="mt-2">In dimension n, more than n vectors must be dependent, and fewer than n cannot span. With exactly n, independence or spanning alone suffices to prove a basis. Otherwise one could extend the independent list by a missing vector or shorten the spanning list by removing a redundant one, contradicting the comparison above.</p>
      </details>
      <details>
        <summary className="cursor-pointer text-ozzy-cyan">Computing example · redundant features</summary>
        <p className="mt-2">Suppose a table contains feature columns for total minutes, active minutes and idle minutes, with total = active + idle in every row. Coefficients (1, −1, −1) give the zero column. Removing total preserves the span. Adding any multiple of this relation to a set of model weights leaves its predictions on this table unchanged.</p>
      </details>
      <div className="flex flex-wrap gap-4 text-ozzy-cyan underline">
        <Link href="/linear-algebra/learn/span">Review span</Link>
        <Link href="/linear-algebra/vector-spaces">Test subspaces</Link>
        <Link href="/linear-algebra/systems">Practise elimination</Link>
        <Link href="/linear-algebra/determinants">Explore invertibility</Link>
        <Link href="/linear-algebra/fundamental-subspaces">Explore the four fundamental subspaces →</Link>
      </div>
    </section>
  </article>;
}
