import Link from "next/link";
import {Library} from "@/components/math/GuidePractice";
import {library,levels,guides} from "@/lib/guides";
import {foundationsPath} from "@/lib/foundations";
import {SITE_URL} from "@/lib/site";
import {YOUTUBE_CHANNEL_URL} from "@/lib/catalog";

const title="Learn linear algebra with worked examples and interactive labs";
const description="Explore vectors, linear systems, matrices and transformations. Choose a guided path, test a prediction, try a Python experiment or build a counterexample.";
export const metadata={title,description,alternates:{canonical:library},
  openGraph:{title,description,url:library,type:"website"},twitter:{title,description,card:"summary_large_image"}};
export default function Learn(){
  const schema={"@context":"https://schema.org","@type":"ItemList",name:title,
    itemListElement:guides.map((g,i)=>({"@type":"ListItem",position:i+1,name:g.title,url:SITE_URL+g.path}))};
  return <article className="guide learn-hub mx-auto max-w-6xl space-y-8 pb-12">
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,"\\u003c")}}/>
    <Link href="/linear-algebra" className="text-ozzy-cyan">← Linear algebra workshops</Link>
    <header className="space-y-4 max-w-4xl">
      <p className="font-mono text-ozzy-green">LINEAR ALGEBRA / STUDY GUIDES</p>
      <h1 className="font-display font-bold text-4xl sm:text-5xl">Learn linear algebra</h1>
      <p className="text-lg">{description}</p>
      <Link className="inline-block py-2 text-ozzy-cyan underline" href={foundationsPath}>Find your starting point with five questions →</Link>
    </header>
    <nav aria-label="Choose a starting level" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {[guides[0].path,guides[2].path,guides[4].path,"/linear-algebra/challenges"].map((url,i)=>
        <Link key={url} href={url} className="border-l-2 border-ozzy-cyan px-4 py-2 hover:bg-ozzy-cyan/10">
          <span className="font-bold text-ozzy-cyan">{levels[i]} →</span>
          <span className="mt-1 block text-sm">{["Trace your first vector","Solve by elimination","Reconstruct a hidden object","Build proofs and counterexamples"][i]}</span>
        </Link>)}
    </nav>
    <Library/>
    <section className="space-y-2 border-l-2 border-ozzy-green pl-4">
      <h2 className="text-2xl font-semibold">After matrices and maps</h2>
      <Link className="text-ozzy-cyan underline" href="/linear-algebra/determinants">Determinants · signed area, volume and cofactors →</Link>
      <p>Drag the edges of a unit square, predict the effect of a row operation and test when a system has a unique solution.</p>
      <Link className="block text-ozzy-cyan underline" href="/linear-algebra/factorization">Elementary matrices and LU factorization →</Link>
      <p>Track row swaps and reuse triangular factors to solve new systems.</p>
      <Link className="block text-ozzy-cyan underline" href="/linear-algebra/markov-chains">Markov chains and transition matrices →</Link>
      <p>Follow probability through a network and test whether it settles down.</p>
      <Link className="block text-ozzy-cyan underline" href="/linear-algebra/vector-spaces">Vector spaces, subspaces and counterexamples →</Link>
      <p>Test closure, compare polynomials with matrices and prove when two subspaces form a subspace under union.</p>
      <Link className="block text-ozzy-cyan underline" href="/linear-algebra/bases">Linear independence, bases, coordinates and dimension →</Link>
      <p>Find a redundant vector, build a basis and compare two coordinate grids.</p>
      <Link className="block text-ozzy-cyan underline" href="/linear-algebra/fundamental-subspaces">Four fundamental subspaces and rank–nullity →</Link>
      <p>Find inputs that share an output and prove why some targets are unreachable.</p>
      <Link className="block text-ozzy-cyan underline" href="/linear-algebra/applications">Applications and Python experiments →</Link>
      <p>Change one parameter, defend your prediction and compare the result with a Python experiment.</p>
      <Link className="block text-ozzy-cyan underline" href="/linear-algebra/inner-products">Inner products, norms and similarity →</Link>
      <p>Compare vector angles and explore three ways to measure distance.</p>
      <Link className="block text-ozzy-cyan underline" href="/linear-algebra/orthogonality">Orthogonality and projections →</Link>
      <p>Discover closest-point projections, compare orthogonal vs oblique matrices and bridge Row(A) ⊥ N(A).</p>
      <Link className="block text-ozzy-cyan underline" href="/linear-algebra/qr-factorization">Gram–Schmidt and QR factorization →</Link>
      <p>Construct orthonormal bases step by step and compare CGS, MGS and Householder numerical stability.</p>
      <Link className="block text-ozzy-cyan underline" href="/linear-algebra/least-squares">Least squares and approximation →</Link>
      <p>Fit lines, polynomials and weighted sensor models while comparing normal equations against QR.</p>
      <Link className="block text-ozzy-cyan underline" href="/linear-algebra/eigenvalues">Eigenvalues, eigenvectors and diagonalization →</Link>
      <p>Compare algebraic and geometric multiplicity, construct A = PDP⁻¹ and explore matrix dynamics.</p>
      <Link className="block text-ozzy-cyan underline" href="/linear-algebra/spectral-theorem">Symmetric matrices, spectral theorem and quadratic forms →</Link>
      <p>Analyze level curves, principal axes, definiteness, Rayleigh quotients and Cholesky factorization.</p>
      <Link className="block text-ozzy-cyan underline" href="/linear-algebra/svd">Singular Value Decomposition and pseudoinverses →</Link>
      <p>Explore low-rank Eckart–Young compression, image storage tradeoffs and Moore–Penrose axioms.</p>
      <Link className="block text-ozzy-cyan underline" href="/linear-algebra/pca">Principal Component Analysis →</Link>
      <p>Connect SVD and covariance eigendecomposition, scaling, scree plots and reconstruction error.</p>
    </section>
    <section className="space-y-3 border-t border-white/15 pt-6">
      <h2 className="text-2xl font-semibold">Learning pathways by goal</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-sm">
        <div className="rounded-xl bg-black/50 p-4 border border-white/10 space-y-1">
          <h3 className="font-semibold text-ozzy-cyan">Complete beginners</h3>
          <p className="text-ozzy-dim">Start at Prerequisite check → Vectors → Span → Systems → Matrix products → Transformations.</p>
        </div>
        <div className="rounded-xl bg-black/50 p-4 border border-white/10 space-y-1">
          <h3 className="font-semibold text-ozzy-cyan">University mathematics</h3>
          <p className="text-ozzy-dim">Determinants → Vector spaces → Bases → Fundamental subspaces → Orthogonality → Eigenvalues → Spectral theorem.</p>
        </div>
        <div className="rounded-xl bg-black/50 p-4 border border-white/10 space-y-1">
          <h3 className="font-semibold text-ozzy-cyan">Computer Science</h3>
          <p className="text-ozzy-dim">Transformations → LU &amp; pivoting → Markov chains → QR stability → Least squares → SVD compression.</p>
        </div>
        <div className="rounded-xl bg-black/50 p-4 border border-white/10 space-y-1">
          <h3 className="font-semibold text-ozzy-green">ML &amp; Data Science</h3>
          <p className="text-ozzy-dim">Inner products → Orthogonality → Least squares → Quadratic forms → SVD &amp; pseudoinverses → PCA.</p>
        </div>
        <div className="rounded-xl bg-black/50 p-4 border border-white/10 space-y-1">
          <h3 className="font-semibold text-ozzy-green">Advanced mathematics</h3>
          <p className="text-ozzy-dim">Counterexamples → Weighted projections → Defective matrices → Repeated eigenspaces → Eckart–Young uniqueness.</p>
        </div>
        <div className="rounded-xl bg-black/50 p-4 border border-white/10 space-y-1">
          <h3 className="font-semibold text-ozzy-coral">Technical interviews</h3>
          <p className="text-ozzy-dim">Challenges → QR vs normal equations → Eigenvalue traps → Cholesky hypotheses → SVD/PCA drills.</p>
        </div>
      </div>
    </section>
    <section className="space-y-3">
      <h2 className="font-semibold text-2xl">From a video to an experiment</h2>
      <p>Pause before the result. Predict what changes, then test your prediction with the matching example.</p>
      <div className="flex flex-wrap gap-4 text-ozzy-cyan underline">
        {[1,4,7].map(i=><Link key={i} href={guides[i].path+"#experiment"}>{guides[i].topic}</Link>)}
        <Link href="/videos">Video Companion Labs</Link>
        <a href={YOUTUBE_CHANNEL_URL} target="_blank" rel="noopener noreferrer">Ozzy Tutorials on YouTube</a>
      </div>
    </section>
  </article>;
}
