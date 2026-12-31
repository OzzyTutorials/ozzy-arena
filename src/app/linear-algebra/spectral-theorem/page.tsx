import Link from "next/link";
import { SpectralStudio } from "@/components/math/SpectralStudio";
import { MathTex } from "@/components/math/MathTex";
import { spectralPath } from "@/lib/spectral";

export const metadata = {
  title: "Symmetric matrices, spectral theorem and quadratic forms",
  description:
    "Orthogonally diagonalize real symmetric matrices A = QΛQᵀ, classify quadratic forms, explore Rayleigh quotients, and test Cholesky factorization requirements.",
  alternates: { canonical: spectralPath },
};

export default function SpectralTheoremPage() {
  return (
    <article className="mx-auto max-w-6xl space-y-6 pb-12">
      <header className="space-y-3">
        <Link href="/linear-algebra/learn" className="text-sm text-ozzy-cyan">
          ← Linear algebra study guides
        </Link>
        <h1 className="font-display text-3xl font-bold sm:text-4xl">
          Symmetric matrices, spectral theorem and quadratic forms
        </h1>
        <p className="max-w-4xl text-lg">
          Real symmetric matrices always have real eigenvalues and a complete orthonormal basis of eigenvectors—turning every quadratic form into a pure sum of squares along perpendicular principal axes.
        </p>
      </header>

      <SpectralStudio />

      <section className="max-w-4xl space-y-4">
        <h2 className="text-xl font-semibold">The Real Spectral Theorem</h2>
        <MathTex
          tex={String.raw`A = A^T \implies A = Q\Lambda Q^T = \sum_{i=1}^n \lambda_i \mathbf{q}_i \mathbf{q}_i^T, \qquad Q^T Q = I`}
          display
        />
        <p className="text-sm">
          Eigenvectors corresponding to distinct eigenvalues of a symmetric matrix are automatically orthogonal. Within a repeated eigenspace, Gram–Schmidt orthonormalizes any basis. Standard Cholesky factorization{" "}
          <MathTex tex={String.raw`A = LL^T`} /> requires <strong>both</strong> symmetry and strict positive definiteness.
        </p>
        <div className="flex flex-wrap gap-4 text-ozzy-cyan underline">
          <Link href="/linear-algebra/eigenvalues">Review eigenvalues &amp; diagonalization</Link>
          <Link href="/linear-algebra/svd">Next: Singular Value Decomposition →</Link>
          <Link href="/linear-algebra/pca">Jump to PCA</Link>
        </div>
      </section>
    </article>
  );
}
