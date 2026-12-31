import Link from "next/link";
import {GeometryStudio} from "@/components/math/GeometryStudio";
import {MathTex} from "@/components/math/MathTex";
import {geometryPath} from "@/lib/geometry";

export const metadata = {
  title: "Inner products, norms and cosine similarity",
  description: "Compare vectors, angles and three distance measures. Explore weighted inner products and practise with exact feedback.",
  alternates: {canonical: geometryPath},
};

export default function InnerProductsPage() {
  return <article className="mx-auto max-w-6xl space-y-5 pb-12">
    <header className="space-y-3">
      <Link href="/linear-algebra/learn" className="text-sm text-ozzy-cyan">← Linear algebra study guides</Link>
      <h1 className="font-display text-3xl font-bold sm:text-4xl">Inner products and norms</h1>
      <p className="max-w-4xl text-lg">An inner product measures how vectors align. It also gives a notion of length, angle and perpendicularity. Change the inner product or the norm and see which comparisons change.</p>
    </header>
    <GeometryStudio/>
    <section className="max-w-4xl space-y-4">
      <h2 className="text-xl font-semibold">From inner product to geometry</h2>
      <p>The dot product multiplies matching coordinates and adds the products. Over the real numbers, an inner product is a symmetric bilinear function with ⟨u,u⟩ positive for every nonzero u. Bilinearity means either input can be distributed across a sum and scaled out.</p>
      <MathTex tex={String.raw`\|u\|=\sqrt{\langle u,u\rangle},\quad d(u,v)=\|u-v\|`} display/>
      <p>Two vectors are orthogonal exactly when their inner product is zero. For nonzero vectors, dividing the inner product by both lengths gives the cosine of their angle. Dividing a nonzero vector by its own length gives a unit vector. An orthonormal set consists of pairwise orthogonal unit vectors.</p>
      <details>
        <summary className="cursor-pointer text-ozzy-cyan">Why cosine similarity stays between −1 and 1</summary>
        <p className="mt-2">For v nonzero, substitute t = ⟨u,v⟩/⟨v,v⟩ into ⟨u − tv,u − tv⟩ ≥ 0 and multiply by ⟨v,v⟩. This gives |⟨u,v⟩|² ≤ ⟨u,u⟩⟨v,v⟩. Equality means u = tv. If v is zero both sides vanish. Expanding ‖u + v‖² and bounding the cross term by 2‖u‖‖v‖ proves the triangle inequality.</p>
      </details>
      <details>
        <summary className="cursor-pointer text-ozzy-cyan">What makes a function a norm?</summary>
        <p className="mt-2">A norm is nonnegative, vanishes only at zero, scales by the absolute value of a scalar, and satisfies the triangle inequality. L¹ sums the absolute coordinates. L² takes the square root of their squared sum. L∞ uses the largest absolute coordinate.</p>
        <p className="mt-2">Every inner product gives a norm. The converse can fail. For u = (1, 0) and v = (0, 1), the L¹ squared lengths of u + v and u − v sum to 8, while twice the squared lengths of u and v sum to 4. Expanding inner products would force these two sums to agree.</p>
      </details>
      <p>In text similarity, multiplying a document vector by a positive scalar preserves its cosine with another nonzero vector. It can change their Euclidean distance. For high-dimensional vectors, try the existing angle experiment. <Link className="text-ozzy-cyan underline" href="/lab/orthogonality-projections?tab=highdim">Explore high-dimensional angles →</Link></p>
      <div className="flex flex-wrap gap-4">
        <Link className="text-ozzy-cyan underline" href="/linear-algebra/fundamental-subspaces">Review the four fundamental subspaces</Link>
        <Link className="text-ozzy-green underline" href="/linear-algebra/orthogonality">Next: Orthogonality and projections →</Link>
      </div>
    </section>
  </article>;
}
