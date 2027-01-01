import Link from "next/link";
import {StartingPoint} from "@/components/math/StartingPoint";
import {foundationsPath, prerequisites} from "@/lib/foundations";
import {bySlug, guides, library} from "@/lib/guides";

export const metadata = {
  title: "Linear algebra prerequisite check",
  description: "Try five ungraded questions on algebra, coordinates, equations, matrix products and reasoning. Choose your next worked example.",
  alternates: {canonical: foundationsPath},
};

export default function StartPage() {
  return <article className="wave2 start-hub mx-auto max-w-3xl space-y-7 pb-12">
    <Link className="text-ozzy-cyan" href={library}>← All study guides</Link>
    <header className="space-y-3">
      <p className="text-sm font-mono text-ozzy-green">LINEAR ALGEBRA / FOUNDATIONS</p>
      <h1 className="text-3xl sm:text-4xl font-display font-bold">Find your starting point</h1>
      <p className="text-ozzy-dim">Try five ungraded questions over the real numbers. Choose an answer for immediate feedback. Your answers stay on this page and clear on reload.</p>
      <a className="inline-block py-2 text-ozzy-cyan underline" href="#path">Skip to the topic map ↓</a>
    </header>
    <StartingPoint/>
    <section id="path" tabIndex={-1} aria-labelledby="map-title" className="scroll-mt-32 space-y-4">
      <h2 id="map-title" className="text-2xl font-semibold">Topic map</h2>
      <p>Choose any guide. The suggested preparation shows what you will use and where to practise it.</p>
      <ol className="divide-y divide-white/20">
        {guides.map(g=><li key={g.slug} className="grid gap-2 py-4 sm:grid-cols-2">
          <Link className="font-semibold text-ozzy-cyan underline" href={g.path}>{g.topic}</Link>
          <div className="space-y-1">
            <p className="text-ozzy-dim">{g.prior}</p>
            {prerequisites[g.slug].map(id=>{
              const prior = bySlug(id)!;
              return <Link className="block py-1 underline" href={prior.path} key={id}>Review · {prior.topic}</Link>;
            })}
          </div>
        </li>)}
      </ol>
      <p>After span, elimination and inverses, <Link className="text-ozzy-cyan underline" href="/linear-algebra/determinants">explore determinants →</Link></p>
      <p>Build on elimination with <Link className="text-ozzy-cyan underline" href="/linear-algebra/factorization">elementary matrices and LU →</Link></p>
      <p>Apply matrix products to probability with <Link className="text-ozzy-cyan underline" href="/linear-algebra/markov-chains">Markov chains →</Link></p>
      <p>After span and linear combinations, <Link className="text-ozzy-cyan underline" href="/linear-algebra/vector-spaces">test subspaces and build proofs →</Link></p>
      <p>After subspaces and elimination, <Link className="text-ozzy-cyan underline" href="/linear-algebra/bases">build bases and change coordinates →</Link></p>
      <p>After bases, <Link className="text-ozzy-cyan underline" href="/linear-algebra/fundamental-subspaces">explore the four fundamental subspaces →</Link></p>
      <p>For applied practice, <Link className="text-ozzy-cyan underline" href="/linear-algebra/applications">try integrated applications in Python →</Link></p>
      <p>Continue into Phase III with <Link className="text-ozzy-cyan underline" href="/linear-algebra/inner-products">inner products</Link>, <Link className="text-ozzy-cyan underline" href="/linear-algebra/orthogonality">orthogonality</Link>, <Link className="text-ozzy-cyan underline" href="/linear-algebra/qr-factorization">QR</Link>, <Link className="text-ozzy-cyan underline" href="/linear-algebra/least-squares">least squares</Link>, <Link className="text-ozzy-cyan underline" href="/linear-algebra/eigenvalues">eigenvalues</Link>, <Link className="text-ozzy-cyan underline" href="/linear-algebra/spectral-theorem">spectral theorem</Link>, <Link className="text-ozzy-cyan underline" href="/linear-algebra/svd">SVD</Link>, and <Link className="text-ozzy-cyan underline" href="/linear-algebra/pca">PCA</Link>.</p>
    </section>
  </article>;
}
