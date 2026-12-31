import Link from "next/link";
import { SvdStudio } from "@/components/math/SvdStudio";
import { MathTex } from "@/components/math/MathTex";
import { svdPath } from "@/lib/svd";

export const metadata = {
  title: "Singular Value Decomposition (SVD) and pseudoinverses",
  description:
    "Visualize A = UΣVᵀ as rotation, stretch, and rotation. Compress matrices with the Eckart–Young–Mirsky theorem and verify all four Moore–Penrose pseudoinverse conditions.",
  alternates: { canonical: svdPath },
};

export default function SvdPage() {
  return (
    <article className="mx-auto max-w-6xl space-y-6 pb-12">
      <header className="space-y-3">
        <Link href="/linear-algebra/learn" className="text-sm text-ozzy-cyan">
          ← Linear algebra study guides
        </Link>
        <h1 className="font-display text-3xl font-bold sm:text-4xl">
          Singular Value Decomposition and pseudoinverses
        </h1>
        <p className="max-w-4xl text-lg">
          Every real rectangular matrix admits a factorization into orthogonal matrices and nonnegative singular values—revealing rank, conditioning, all four fundamental subspaces, optimal low-rank approximations, and minimum-norm solutions.
        </p>
      </header>

      <SvdStudio />

      <section className="max-w-4xl space-y-4">
        <h2 className="text-xl font-semibold">Eckart–Young–Mirsky Theorem</h2>
        <MathTex
          tex={String.raw`\min_{\operatorname{rank}(B)\le k}\|A - B\|_2 = \sigma_{k+1}, \qquad \min_{\operatorname{rank}(B)\le k}\|A - B\|_F = \sqrt{\sum_{i>k}\sigma_i^2}`}
          display
        />
        <p className="text-sm">
          The truncated SVD <MathTex tex={String.raw`A_k = \sum_{i=1}^k \sigma_i \mathbf{u}_i \mathbf{v}_i^T`} /> achieves both optima simultaneously. It is unique when{" "}
          <MathTex tex={String.raw`\sigma_k > \sigma_{k+1}`} />. Our browser engine computes SVD using one-sided Jacobi rotations directly on A—avoiding the precision loss of forming{" "}
          <MathTex tex={String.raw`A^T A`} />.
        </p>
        <div className="flex flex-wrap gap-4 text-ozzy-cyan underline">
          <Link href="/linear-algebra/spectral-theorem">Review spectral theorem</Link>
          <Link href="/linear-algebra/pca">Next: Principal Component Analysis →</Link>
          <Link href="/lab/svd-pca-studio">Open interactive SVD/PCA cloud →</Link>
        </div>
      </section>
    </article>
  );
}
