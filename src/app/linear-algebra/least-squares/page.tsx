import Link from "next/link";
import { LeastSquaresStudio } from "@/components/math/LeastSquaresStudio";
import { MathTex } from "@/components/math/MathTex";
import { leastSquaresPath } from "@/lib/leastSquares";

export const metadata = {
  title: "Least squares, regression and QR conditioning",
  description:
    "Solve overdetermined and rank-deficient linear systems, fit lines and polynomials, and compare explicit normal equations against Householder QR.",
  alternates: { canonical: leastSquaresPath },
};

export default function LeastSquaresPage() {
  return (
    <article className="mx-auto max-w-6xl space-y-6 pb-12">
      <header className="space-y-3">
        <Link href="/linear-algebra/learn" className="text-sm text-ozzy-cyan">
          ← Linear algebra study guides
        </Link>
        <h1 className="font-display text-3xl font-bold sm:text-4xl">
          Least squares and approximation
        </h1>
        <p className="max-w-4xl text-lg">
          When an overdetermined system <strong>Ax = b</strong> has no exact solution, we minimize{" "}
          <strong>‖b − Ax‖₂²</strong>—projecting <strong>b</strong> orthogonally onto the column space{" "}
          <strong>Col(A)</strong>.
        </p>
      </header>

      <details className="border-l-2 border-ozzy-cyan pl-4 max-w-4xl">
        <summary className="cursor-pointer text-ozzy-cyan">
          Level 1 · Why residuals are perpendicular to every feature column
        </summary>
        <p className="mt-2 text-sm text-ozzy-dim">
          The residual r = b − Ax̂ must satisfy Aᵀr = 0, placing it in the left null space N(Aᵀ). The fitted vector b̂ = Ax̂ is always unique. The coefficient vector x̂ is unique if and only if A has full column rank.
        </p>
      </details>

      <LeastSquaresStudio />

      <section className="max-w-4xl space-y-4">
        <h2 className="text-xl font-semibold">Level 2 · Normal Equations vs QR Factorization</h2>
        <MathTex
          tex={String.raw`A^T A \hat{x} = A^T b \quad \Longleftrightarrow \quad \hat{R}\hat{x} = \hat{Q}^T b`}
          display
        />
        <p className="text-sm">
          While the normal equations are conceptually concise, explicitly forming and inverting{" "}
          <MathTex tex={String.raw`A^T A`} /> squares the condition number:{" "}
          <MathTex tex={String.raw`\kappa_2(A^T A) = \kappa_2(A)^2`} />. Production numerical libraries solve full-rank least squares with Householder QR and rank-deficient problems with SVD.
        </p>
        <div className="flex flex-wrap gap-4 text-ozzy-cyan underline">
          <Link href="/lab/least-squares-geometry">Open synchronized 2D/3D bridge lab →</Link>
          <Link href="/drill/least-squares-arena">Practise least squares drill →</Link>
          <Link href="/linear-algebra/qr-factorization">Review Gram–Schmidt &amp; QR</Link>
          <Link href="/linear-algebra/eigenvalues">Next: Eigenvalues &amp; diagonalization →</Link>
        </div>
      </section>
    </article>
  );
}
