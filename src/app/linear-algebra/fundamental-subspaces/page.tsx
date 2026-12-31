import Link from "next/link";
import {FundamentalStudio} from "@/components/math/FundamentalStudio";
import {fundamentalPath} from "@/lib/fundamental";

export const metadata={
  title:"Four fundamental subspaces and rank–nullity",
  description:"Explore column space, row space, kernel and left null space. Test membership, compare bases and find inputs that produce the same output.",
  alternates:{canonical:fundamentalPath}
};

export default function FundamentalPage(){
  return <article className="mx-auto max-w-6xl space-y-5 pb-12">
    <header className="space-y-3">
      <Link href="/linear-algebra/learn" className="text-ozzy-cyan text-sm">← Linear algebra study guides</Link>
      <h1 className="font-display text-3xl sm:text-4xl font-bold">Four fundamental subspaces and rank–nullity</h1>
      <p className="max-w-4xl text-lg">A real m × n matrix sends an input with n coordinates to an output with m coordinates. Its rank r counts independent output directions. There are n − r independent directions in which the input can vary without changing the output.</p>
      <p className="font-mono text-ozzy-cyan">rank(A) + nullity(A) = n</p>
    </header>
    <details className="pl-4 border-l-2 border-ozzy-cyan max-w-4xl">
      <summary className="cursor-pointer text-ozzy-cyan">Start here · Two questions on each side of A</summary>
      <ul className="list-disc pl-5 space-y-2 mt-3">
        <li>Which input directions do the rows measure? Row(A) is the span of the rows, viewed as vectors with n entries.</li>
        <li>Which inputs disappear? The kernel N(A) consists of all solutions to Ax = 0.</li>
        <li>Which outputs can we reach? The image Col(A) is the span of the columns, vectors with m entries.</li>
        <li>Which constraints do all outputs satisfy? Every y in the left null space N(Aᵀ) gives a condition yᵀb = 0 on reachable b.</li>
      </ul>
    </details>
    <FundamentalStudio/>
    <section className="space-y-3 max-w-4xl">
      <h2 className="text-xl font-semibold">Why the dimensions add up</h2>
      <p>If A has r pivots, its r nonzero reduced rows form a basis of Row(A). In the reduced matrix the pivot columns are independent unit vectors spanning its column space. Row operations are reversible, so exactly the same column relations hold in A. The corresponding original columns form a basis of Col(A).</p>
      <details>
        <summary className="text-ozzy-cyan cursor-pointer">Prove rank–nullity using free variables</summary>
        <p className="mt-2">In Ax = 0 each of the n − r free coordinates can be chosen independently. Pivot coordinates are then determined linearly. Give each free coordinate a turn being 1 with the others 0. The resulting solutions span by linearity and are independent by inspecting their free coordinates. This proves dim N(A) = n − r. Apply the same argument to Aᵀ, whose rank is also r, to get dim N(Aᵀ) = m − r.</p>
      </details>
      <details>
        <summary className="text-ozzy-cyan cursor-pointer">Why does a left null vector expose an impossible target?</summary>
        <p className="mt-2">If Ax = b and Aᵀy = 0, then yᵀb = yᵀAx = 0. Conversely, N(Aᵀ) consists exactly of the vectors perpendicular to every column. In a finite-dimensional real inner product space, taking the perpendicular complement twice returns the original subspace. Thus b belongs to Col(A) exactly when it is perpendicular to every vector of N(Aᵀ). Checking a basis suffices.</p>
        <p className="mt-2">For the Wide example, every output is a multiple of (1, 2). The left null vector (−2, 1) has dot product −2 with (1, 0), ruling out that target. For (3, 6), one input is (3, 0, 0). Add any vector in the two-dimensional kernel to get another solution.</p>
      </details>
      <h2 className="text-xl font-semibold">Where these spaces appear</h2>
      <div className="space-y-2">
        <p><Link className="underline text-ozzy-cyan" href="/lab/orthogonality-projections">Orthogonal projection</Link> splits an input into a row-space component and a null-space component. Only the first affects Ax.</p>
        <p>In <Link className="underline text-ozzy-cyan" href="/lab/least-squares-geometry">least squares</Link> the closest reachable output is the projection of b onto Col(A). The residual b − Ax lies in N(Aᵀ) at a minimum.</p>
        <p>In <Link className="underline text-ozzy-cyan" href="/lab/svd-pca-studio">SVD and PCA</Link> the rank of a centered data matrix counts the nonzero singular values. Keeping fewer directions trades exact reconstruction for compression.</p>
      </div>
      <div className="flex gap-4 flex-wrap underline text-ozzy-cyan">
        <Link href="/linear-algebra/applications#flow">Try a network flow experiment →</Link>
        <Link href="/linear-algebra/inner-products">Explore inner products and norms →</Link>
        <Link href="/linear-algebra/bases">Review bases</Link>
        <Link href="/linear-algebra/systems">Practise elimination</Link>
        <Link href="/lab/rank-and-systems">Compare systems</Link>
      </div>
    </section>
  </article>;
}
