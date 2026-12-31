import Link from "next/link";
import { DeterminantStudio } from "@/components/math/DeterminantStudio";
import { determinantPath } from "@/lib/determinants";

export const metadata = {
  title: "Determinants in 2D and 3D | Signed area, volume and cofactors",
  description: "Move the columns of a matrix, predict orientation and trace cofactor expansions. Practise determinant rules and solve systems with Cramer’s rule.",
  alternates: {canonical: determinantPath},
};

export default function Determinants() {
  return <article className="mx-auto max-w-6xl space-y-5 pb-12">
    <header className="space-y-3">
      <Link className="text-ozzy-cyan text-sm" href="/linear-algebra/learn">← Linear algebra study guides</Link>
      <h1 className="font-display text-3xl sm:text-4xl font-bold">Determinants</h1>
      <p className="max-w-3xl text-ozzy-dim text-lg">The determinant of a real square matrix measures signed scaling. Its magnitude tells you how much area or volume changes. Its sign tells you what happens to orientation.</p>
    </header>
    <DeterminantStudio/>
    <section className="space-y-3 max-w-4xl">
      <h2 className="font-semibold text-xl">From geometry to the general definition</h2>
      <p>For an n × n matrix the determinant is the unique function of its columns that is linear in each column separately, vanishes when two columns coincide and equals 1 on the identity. In one dimension det [a] = a. A rectangular matrix has no ordinary determinant.</p>
      <details><summary className="cursor-pointer text-ozzy-cyan">How the permutation formula gives this function</summary>
        <div className="space-y-2 mt-3">
          <p>Choose one entry in every row and every column. Multiply them and give the product a plus sign for an even permutation and a minus sign for an odd one. Sum over all choices.</p>
          <p>Each product contains just one entry per column, so the sum is linear in each. Equal columns pair up products of opposite signs. Only the diagonal product survives on I. Conversely, expand columns in the standard basis. Terms with repeats vanish and swapping columns negates the value by multilinearity and alternation. This forces exactly the signed sum.</p>
          <p>For two columns (a, c) and (b, d), the two products give ad − bc.</p>
        </div>
      </details>
      <details><summary className="cursor-pointer text-ozzy-cyan">Why does zero mean singular?</summary>
        <p className="mt-3">Dependent columns let us write one column as a combination of the others. Expansion in that column leaves only terms with repeats, or a zero column. Conversely independent columns form a basis, so A has an inverse. Then det A times det A⁻¹ is 1, ruling out zero.</p>
      </details>
      <div className="flex flex-wrap gap-4 text-ozzy-cyan underline">
        <Link href="/linear-algebra/learn/span">Review span</Link>
        <Link href="/linear-algebra/systems">Practise elimination</Link>
        <Link href="/linear-algebra/transformations?view=inverses">Build an inverse</Link>
        <Link href="/linear-algebra/factorization">Trace LU factorization →</Link>
      </div>
    </section>
  </article>;
}
