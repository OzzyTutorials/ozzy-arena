import Link from "next/link";
import { PcaStudio } from "@/components/math/PcaStudio";
import { MathTex } from "@/components/math/MathTex";
import { pcaPath } from "@/lib/pca";

export const metadata = {
  title: "Principal Component Analysis (PCA) and dimensionality reduction",
  description:
    "Discover principal directions geometrically, compare centering and standardization, connect covariance eigenvalues to SVD singular values, and analyze reconstruction error.",
  alternates: { canonical: pcaPath },
};

export default function PcaPage() {
  return (
    <article className="mx-auto max-w-6xl space-y-6 pb-12">
      <header className="space-y-3">
        <Link href="/linear-algebra/learn" className="text-sm text-ozzy-cyan">
          ← Linear algebra study guides
        </Link>
        <h1 className="font-display text-3xl font-bold sm:text-4xl">
          Principal Component Analysis
        </h1>
        <p className="max-w-4xl text-lg">
          PCA combines inner products, projections, orthogonal diagonalization, and SVD to find the orthogonal directions capturing the most variance in centered synthetic data.
        </p>
      </header>

      <PcaStudio />

      <section className="max-w-4xl space-y-4">
        <h2 className="text-xl font-semibold">Covariance and SVD Agree Exactly</h2>
        <MathTex
          tex={String.raw`X_c = U\Sigma V^T \implies C = \frac{1}{d} X_c^T X_c = V\left(\frac{\Sigma^2}{d}\right)V^T, \qquad d \in \{n - 1,\ n\}`}
          display
        />
        <p className="text-sm">
          The right singular vectors <MathTex tex={String.raw`V`} /> are the principal directions (unique only up to sign flip when eigenvalues are distinct). The common divisor{" "}
          <MathTex tex={String.raw`d`} /> cancels in explained-variance ratios. Remember: PCA is unsupervised—high variance does not guarantee predictive power or causal meaning.
        </p>
        <div className="flex flex-wrap gap-4 text-ozzy-cyan underline">
          <Link href="/linear-algebra/svd">Review SVD &amp; pseudoinverses</Link>
          <Link href="/lab/svd-pca-studio">Open synchronized SVD/PCA cloud →</Link>
          <Link href="/drill/pca-variance-arena">Practise PCA variance drill →</Link>
          <Link href="/linear-algebra/applications">Next: Integrated applications &amp; Python →</Link>
        </div>
      </section>
    </article>
  );
}
