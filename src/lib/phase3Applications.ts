import casesData from "@/content/phase3-applications.json";

export interface Phase3Case {
  slug: string;
  topic: string;
  title: string;
  prior: string;
  definition: string;
  example: string;
  steps: string[];
  application: string;
  question: string;
  correct: number;
  options: [string, string][];
  transfer: string;
  solution: string;
  workshop: string;
  notebook: string;
}

const META: Record<string, { workshop: string; notebook: string }> = {
  "sensor-noise": { workshop: "/linear-algebra/orthogonality", notebook: "projections-qr" },
  "qr-fitting": { workshop: "/linear-algebra/qr-factorization", notebook: "projections-qr" },
  "polynomial-fit": { workshop: "/linear-algebra/least-squares", notebook: "least-squares" },
  "graphics-eigen": { workshop: "/linear-algebra/eigenvalues", notebook: "eigen-dynamics" },
  "markov-spectral": { workshop: "/linear-algebra/eigenvalues", notebook: "eigen-dynamics" },
  "quadratic-axes": { workshop: "/linear-algebra/spectral-theorem", notebook: "spectral-quadratic" },
  "svd-compression": { workshop: "/linear-algebra/svd", notebook: "svd-pseudoinverse" },
  "pca-reduction": { workshop: "/linear-algebra/pca", notebook: "pca-reduction" },
};

export const phase3Books = [
  { id: "projections-qr", title: "Orthogonal projections and QR stability" },
  { id: "least-squares", title: "Least squares, regression and conditioning" },
  { id: "eigen-dynamics", title: "Eigenvalues, diagonalization and Markov dynamics" },
  { id: "spectral-quadratic", title: "Symmetric matrices, quadratic forms and Cholesky" },
  { id: "svd-pseudoinverse", title: "SVD, Eckart–Young compression and pseudoinverses" },
  { id: "pca-reduction", title: "Principal Component Analysis and dimensionality reduction" },
];

export const phase3Cases: Phase3Case[] = (casesData as Omit<Phase3Case, "workshop" | "notebook">[]).map((c) => ({
  ...c,
  options: c.options as [string, string][],
  workshop: META[c.slug].workshop,
  notebook: META[c.slug].notebook,
}));
