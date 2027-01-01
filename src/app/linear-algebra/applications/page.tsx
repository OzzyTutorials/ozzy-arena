import Link from "next/link";
import {ApplicationStudio} from "@/components/math/ApplicationStudio";
import {applicationsPath} from "@/lib/applications";

export const metadata={
  title:"Linear algebra applications and Python experiments",
  description:"Explore graphics, sensor networks, compression, recommendation scores, ranking and numerical sensitivity through eight worked cases and four Python notebooks.",
  alternates:{canonical:applicationsPath}
};

export default function ApplicationsPage(){
  return <article className="wave2 apps-hub mx-auto max-w-6xl space-y-5 pb-12">
    <header className="space-y-3">
      <Link href="/linear-algebra/learn" className="text-ozzy-cyan text-sm">← Linear algebra study guides</Link>
      <h1 className="font-display text-3xl sm:text-4xl font-bold">Linear algebra in eight applications</h1>
      <p>Choose a case and make a prediction. Change one input, explain the result and test your reasoning in Python. All examples use synthetic data.</p>
    </header>
    <ApplicationStudio/>
  </article>;
}
