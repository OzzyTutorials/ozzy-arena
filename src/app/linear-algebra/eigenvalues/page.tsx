import Link from "next/link";
import { EigenStudio } from "@/components/math/EigenStudio";
import { MathTex } from "@/components/math/MathTex";
import { eigenPath } from "@/lib/eigen";

export const metadata = {
  title: "Eigenvalues, eigenvectors and diagonalization",
  description:
    "Discover invariant directions, compare algebraic and geometric multiplicity, diagonalize A = PDP⁻¹ when possible, and investigate matrix dynamics and counterexamples.",
  alternates: { canonical: eigenPath },
};

export default function EigenvaluesPage() {
  return (
    <article className="mx-auto max-w-6xl space-y-6 pb-12">
      <header className="space-y-3">
        <Link href="/linear-algebra/learn" className="text-sm text-ozzy-cyan">
          ← Linear algebra study guides
        </Link>
        <h1 className="font-display text-3xl font-bold sm:text-4xl">
          Eigenvalues, eigenvectors and diagonalization
        </h1>
        <p className="max-w-4xl text-lg">
          Which nonzero directions stay on their own line when a linear map acts? Those invariant directions reveal the long-term behavior of repeated transformations.
        </p>
      </header>

      <details className="border-l-2 border-ozzy-cyan pl-4 max-w-4xl">
        <summary className="cursor-pointer text-ozzy-cyan">
          Level 1 · Core definition &amp; two classic traps
        </summary>
        <p className="mt-2 text-sm text-ozzy-dim">
          A scalar λ is an eigenvalue of A if there exists a <strong>nonzero</strong> vector v with Av = λv. Trap 1: 0 is never an eigenvector, though λ = 0 is a valid eigenvalue whenever A is singular. Trap 2: repeated eigenvalues do NOT automatically make a matrix defective (consider 2I).
        </p>
      </details>

      <EigenStudio />

      <section className="max-w-4xl space-y-4">
        <h2 className="text-xl font-semibold">Level 2 · Multiplicity and Diagonalizability</h2>
        <MathTex
          tex={String.raw`A = PDP^{-1} \iff \sum_{\lambda} \operatorname{GM}(\lambda) = n \quad (\text{over the chosen field } \mathbb{R} \text{ or } \mathbb{C})`}
          display
        />
        <p className="text-sm">
          Counted with algebraic multiplicity, the sum of all eigenvalues equals{" "}
          <MathTex tex={String.raw`\operatorname{tr}(A)`} /> and their product equals{" "}
          <MathTex tex={String.raw`\det(A)`} />. Real rotations have complex conjugate eigenvalues and cannot be diagonalized over ℝ, even though they diagonalize over ℂ.
        </p>
        <div className="flex flex-wrap gap-4 text-ozzy-cyan underline">
          <Link href="/lab/eigen-explorer">Open interactive unit-circle Eigen Explorer →</Link>
          <Link href="/drill/eigen-intuition">Practise Eigenvalues drill →</Link>
          <Link href="/linear-algebra/markov-chains">Reconnect to Markov chains</Link>
          <Link href="/linear-algebra/spectral-theorem">Next: Symmetric matrices &amp; spectral theorem →</Link>
        </div>
      </section>
    </article>
  );
}
