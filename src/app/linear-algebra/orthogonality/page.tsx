import Link from "next/link";
import { ProjectionStudio } from "@/components/math/ProjectionStudio";
import { MathTex } from "@/components/math/MathTex";
import { projectionsPath } from "@/lib/projections";

export const metadata = {
  title: "Orthogonality, projections and orthogonal complements",
  description:
    "Discover the closest point on a line, decompose vectors orthogonally, distinguish orthogonal from oblique projection matrices, and connect to the four fundamental subspaces.",
  alternates: { canonical: projectionsPath },
};

export default function OrthogonalityPage() {
  return (
    <article className="mx-auto max-w-6xl space-y-6 pb-12">
      <header className="space-y-3">
        <Link href="/linear-algebra/learn" className="text-sm text-ozzy-cyan">
          ← Linear algebra study guides
        </Link>
        <h1 className="font-display text-3xl font-bold sm:text-4xl">
          Orthogonality and projections
        </h1>
        <p className="max-w-4xl text-lg">
          What is the closest point in a subspace to a target vector? Dropping a perpendicular decomposes every vector into a component inside the subspace and an orthogonal residual that minimizes Euclidean distance.
        </p>
      </header>

      <details className="border-l-2 border-ozzy-cyan pl-4 max-w-4xl">
        <summary className="cursor-pointer text-ozzy-cyan">
          Level 1 · Intuitive start &amp; common misconception check
        </summary>
        <p className="mt-2 text-sm text-ozzy-dim">
          Think of a shadow cast straight down onto a line or plane. The direction vector u must be nonzero when dividing by uᵀu; projecting onto the zero subspace {"{0}"} gives 0 directly. Also note that any matrix with P² = P is a projection, yet only symmetric ones (or W-self-adjoint ones under a weighted inner product) project orthogonally.
        </p>
      </details>

      <ProjectionStudio />

      <section className="max-w-4xl space-y-4">
        <h2 className="text-xl font-semibold">Level 2 · Best Approximation &amp; Projection Matrices</h2>
        <p>
          For a nonzero direction <strong>u</strong>, the orthogonal projection of <strong>v</strong> onto span{"{u}"} is:
        </p>
        <MathTex
          tex={String.raw`\operatorname{proj}_{\mathbf{u}}(\mathbf{v}) = \frac{\mathbf{u}^T \mathbf{v}}{\mathbf{u}^T \mathbf{u}}\mathbf{u}, \qquad \mathbf{u}^T(\mathbf{v} - \operatorname{proj}_{\mathbf{u}}(\mathbf{v})) = 0`}
          display
        />
        <p>
          For any subspace W with orthonormal basis columns Q, the projection matrix is simply{" "}
          <MathTex tex={String.raw`P = QQ^T`} />. If A has full column rank, then{" "}
          <MathTex tex={String.raw`A^T A`} /> is invertible and{" "}
          <MathTex tex={String.raw`P = A(A^T A)^{-1}A^T`} /> satisfies both{" "}
          <MathTex tex={String.raw`P^2 = P`} /> and <MathTex tex={String.raw`P^T = P`} />.
        </p>
        <details>
          <summary className="cursor-pointer text-ozzy-cyan">
            Proof of the Best Approximation Theorem (via Pythagoras)
          </summary>
          <p className="mt-2 text-sm">
            Let <MathTex tex={String.raw`\hat{v} \in W`} /> satisfy{" "}
            <MathTex tex={String.raw`v - \hat{v} \in W^\perp`} />. For any{" "}
            <MathTex tex={String.raw`w \in W`} />, the difference{" "}
            <MathTex tex={String.raw`\hat{v} - w`} /> lies in W and is therefore orthogonal to{" "}
            <MathTex tex={String.raw`v - \hat{v}`} />. By Pythagoras,{" "}
            <MathTex tex={String.raw`\|v - w\|^2 = \|v - \hat{v}\|^2 + \|\hat{v} - w\|^2 \ge \|v - \hat{v}\|^2`} />
            , with strict inequality whenever <MathTex tex={String.raw`w \ne \hat{v}`} />.
          </p>
        </details>
        <details>
          <summary className="cursor-pointer text-ozzy-green">
            Level 4 · Weighted geometry vs ordinary symmetry
          </summary>
          <p className="mt-2 text-sm">
            With positive-definite inner-product matrix W, orthogonality means{" "}
            <MathTex tex={String.raw`x^T W y = 0`} />. The W-orthogonal projector onto Col(A) (full column rank) is{" "}
            <MathTex tex={String.raw`P = A(A^T W A)^{-1} A^T W`} />. It satisfies{" "}
            <MathTex tex={String.raw`WP = P^T W`} /> (self-adjoint in W), which differs from ordinary symmetry{" "}
            <MathTex tex={String.raw`P^T = P`} /> whenever W is not a scalar multiple of I.
          </p>
        </details>
        <div className="flex flex-wrap gap-4 text-ozzy-cyan underline">
          <Link href="/lab/orthogonality-projections">Open 2D/High-Dim angle lab →</Link>
          <Link href="/drill/projection-challenge">Practise projection drill →</Link>
          <Link href="/linear-algebra/inner-products">Review inner products</Link>
          <Link href="/linear-algebra/qr-factorization">Next: Gram–Schmidt &amp; QR →</Link>
        </div>
      </section>
    </article>
  );
}
