import Link from "next/link";
import { QrStudio } from "@/components/math/QrStudio";
import { MathTex } from "@/components/math/MathTex";
import { qrPath } from "@/lib/qr";

export const metadata = {
  title: "Gram–Schmidt orthogonalization and QR factorization",
  description:
    "Construct orthonormal bases step by step, compare reduced and full QR factorizations, and test CGS, MGS, and Householder numerical stability.",
  alternates: { canonical: qrPath },
};

export default function QrPage() {
  return (
    <article className="mx-auto max-w-6xl space-y-6 pb-12">
      <header className="space-y-3">
        <Link href="/linear-algebra/learn" className="text-sm text-ozzy-cyan">
          ← Linear algebra study guides
        </Link>
        <h1 className="font-display text-3xl font-bold sm:text-4xl">
          Gram–Schmidt and QR factorization
        </h1>
        <p className="max-w-4xl text-lg">
          How do we turn an arbitrary basis into an orthonormal basis without changing its span? Subtracting projections yields Gram–Schmidt and encodes the change of basis directly as <strong>A = QR</strong>.
        </p>
      </header>

      <details className="border-l-2 border-ozzy-cyan pl-4 max-w-4xl">
        <summary className="cursor-pointer text-ozzy-cyan">
          Level 1 · Core intuition &amp; sign ambiguity
        </summary>
        <p className="mt-2 text-sm text-ozzy-dim">
          Each step keeps the component of the next column perpendicular to all previous unit directions. If a column is zero or lies in the existing span, its residual is zero—skipping normalization prevents division by zero. Also remember: flipping the sign of both qⱼ and row j of R produces an equally valid QR factorization.
        </p>
      </details>

      <QrStudio />

      <section className="max-w-4xl space-y-4">
        <h2 className="text-xl font-semibold">Level 2 · Reduced vs Full QR and Uniqueness</h2>
        <MathTex
          tex={String.raw`A = \hat{Q}\hat{R} \quad (\hat{Q} \in \mathbb{R}^{m\times n},\ \hat{R} \in \mathbb{R}^{n\times n} \text{ upper triangular})`}
          display
        />
        <p className="text-sm">
          If A has full column rank (<MathTex tex={String.raw`m \ge n`} />), then enforcing positive diagonal entries{" "}
          <MathTex tex={String.raw`R_{ii} > 0`} /> makes the reduced QR factorization unique. In full QR,{" "}
          <MathTex tex={String.raw`Q`} /> is square orthogonal (<MathTex tex={String.raw`m \times m`} />) and the extra{" "}
          <MathTex tex={String.raw`m - n`} /> rows of <MathTex tex={String.raw`R`} /> are zeros.
        </p>
        <details>
          <summary className="cursor-pointer text-ozzy-green">
            Level 4 · Why MGS does NOT eliminate all numerical instability
          </summary>
          <p className="mt-2 text-sm">
            Classical Gram–Schmidt loses orthogonality rapidly when columns are nearly dependent because rounding errors in earlier projections are subtracted together. Modified Gram–Schmidt subtracts each projection from the updated residual immediately, improving behavior on moderately ill-conditioned problems—yet its orthogonality error still grows roughly like{" "}
            <MathTex tex={String.raw`\kappa_2(A)\varepsilon_{\mathrm{mach}}`} />. Householder reflections maintain orthogonality near machine epsilon independent of <MathTex tex={String.raw`\kappa_2(A)`} />.
          </p>
        </details>
        <div className="flex flex-wrap gap-4 text-ozzy-cyan underline">
          <Link href="/linear-algebra/orthogonality">Review orthogonality</Link>
          <Link href="/linear-algebra/least-squares">Next: Least squares &amp; approximation →</Link>
          <Link href="/linear-algebra/python">Download projections-qr.ipynb →</Link>
        </div>
      </section>
    </article>
  );
}
