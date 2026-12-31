import Link from "next/link";
import {SpaceStudio} from "@/components/math/SpaceStudio";
import {spacesPath} from "@/lib/spaces";

export const metadata={
  title:"Vector spaces, subspaces and counterexamples",
  description:"Test closure in the plane, combine polynomials and matrices, and construct proofs and counterexamples over the real numbers.",
  alternates:{canonical:spacesPath}
};

export default function SpacesPage(){
  return <article className="mx-auto max-w-6xl space-y-5 pb-12">
    <header className="space-y-3">
      <Link className="text-ozzy-cyan text-sm" href="/linear-algebra/learn">← Linear algebra study guides</Link>
      <h1 className="font-display text-3xl sm:text-4xl font-bold">Vector spaces and subspaces</h1>
      <p className="text-lg max-w-4xl">A subspace is a subset that is itself a vector space with the same operations. Over ℝ, check that it contains zero, that adding any two members stays inside, and that every real multiple of a member stays inside.</p>
    </header>
    <details className="rounded-lg border-l-2 border-ozzy-cyan pl-4 max-w-4xl">
      <summary className="cursor-pointer text-ozzy-cyan">Start here · What makes a real vector space?</summary>
      <div className="space-y-3 mt-3">
        <p>A real vector space V is a nonempty set with addition and multiplication by real scalars. For every u, v, w in V and all real a, b, the following laws hold.</p>
        <ul className="space-y-2 list-disc pl-5">
          <li>Closure gives u + v ∈ V and av ∈ V.</li>
          <li>Addition commutes and associates. We have u + v = v + u and (u + v) + w = u + (v + w).</li>
          <li>One zero vector satisfies v + 0 = v for every v. Each v has an additive inverse −v with v + (−v) = 0.</li>
          <li>The scalar identity gives 1v = v. Scalar products satisfy a(bv) = (ab)v.</li>
          <li>Both distributive laws hold. We have a(u + v) = au + av and (a + b)v = av + bv.</li>
        </ul>
        <p>In ℝ², addition and scaling act on each coordinate. In a space of matrices the zero vector is a zero matrix. Each law must hold for every allowed input.</p>
        <p>For example, 0v = (0 + 0)v = 0v + 0v. Adding the inverse of 0v to both sides gives 0v = 0. Then v + (−1)v = (1 − 1)v = 0, so (−1)v is the additive inverse of v.</p>
      </div>
    </details>
    <SpaceStudio/>
    <section className="max-w-4xl space-y-3">
      <h2 className="text-xl font-semibold">Why three checks are enough</h2>
      <p>If W inherits its operations from V, identities such as distributivity already hold. Closure keeps the results inside W. Multiplication by −1 supplies additive inverses and the ambient zero supplies the identity.</p>
      <p>Equivalently, W must be nonempty and contain αu + βv whenever u, v ∈ W and α, β ∈ ℝ. Select (α, β) = (0, 0), (1, 1) and (c, 0) to recover the three checks. Conversely, scale both members and add the results.</p>
      <details><summary className="cursor-pointer text-ozzy-green">Why require a member first?</summary>
        <p className="mt-2">An empty set has no inputs to violate a closure statement. It also has no zero vector. In contrast, the set containing only zero is a genuine subspace.</p>
      </details>
      <div className="flex flex-wrap gap-4 text-ozzy-cyan underline">
        <Link href="/linear-algebra/learn/span">Review span</Link>
        <Link href="/linear-algebra/systems">Explore solution sets</Link>
        <Link href="/linear-algebra/markov-chains">Compare probability vectors</Link>
        <Link href="/linear-algebra/bases">Build a basis →</Link>
      </div>
    </section>
  </article>;
}
