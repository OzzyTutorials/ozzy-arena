import { ARENA_MODULES } from "@/lib/catalog";
import { SITE_URL } from "@/lib/site";
import { VERIFIED_VIDEOS } from "@/lib/videos";

interface RouteSchemaSpec {
  name: string;
  description: string;
  teaches: string[];
  learningResourceType: string;
}

const PROVIDER = {
  "@type": "Organization",
  name: "Ozzy Tutorials",
  url: SITE_URL,
};

const COLLECTION_PAGES: Record<string, { name: string; description: string }> = {
  "/data-science": {
    name: "Data Science, Probability & Statistical Intuition Labs",
    description:
      "Interactive visual laboratories and seeded drills for exploratory data analysis, Central Limit Theorem, Bayes' theorem, leverage outliers, statistical power, A/B peeking, least squares, and PCA.",
  },
  "/linear-algebra": {
    name: "Linear Algebra Interactive Workshops & Visual Curriculum",
    description:
      "Explore vectors, elimination, matrices, determinants, vector spaces, orthogonality, QR, least squares, eigenvalues, spectral theorem, SVD, PCA, applications, and Python notebooks.",
  },
};

const STATIC_LEARNING_RESOURCES: Record<string, RouteSchemaSpec> = {
  "/daily": {
    name: "Daily Intuition Challenge — 3-Round Quantitative Warm-Up",
    description:
      "A seeded daily 3-round quantitative challenge rotating across linear algebra, Bayesian base-rate calibration, sampling error, A/B sample size, and PCA explained variance.",
    teaches: ["Determinants & Eigenvalues", "Bayesian Calibration", "Statistical Intuition"],
    learningResourceType: "Practice problem set",
  },
  "/linear-algebra/start": {
    name: "Linear Algebra Prerequisite Check & Topic Map",
    description:
      "An optional five-question diagnostic check with worked feedback and a full visual map of the nine introductory linear algebra study guides.",
    teaches: ["Linear Algebra Prerequisites", "Systems & Dimensions", "Study Pathways"],
    learningResourceType: "Self-assessment",
  },
  "/linear-algebra/vectors": {
    name: "Vectors, Linear Combinations & Span Playground",
    description:
      "Combine vectors with exact rational coefficients, test reachability and span collapse, and switch between geometric arrows and displacement views.",
    teaches: ["Vectors", "Linear Combinations", "Span"],
    learningResourceType: "Interactive simulation",
  },
  "/linear-algebra/systems": {
    name: "Linear Systems, Row Operations & RREF Workshop",
    description:
      "Practice exact Gaussian elimination, back-substitution, free variables, parametric solution families, and error debugging on 1–4 equations.",
    teaches: ["Gaussian Elimination", "RREF", "Solution Families"],
    learningResourceType: "Interactive simulation",
  },
  "/linear-algebra/matrices": {
    name: "Matrix Arithmetic, Products & Transpose Workshop",
    description:
      "Explore 1×1 to 4×4 matrix multiplication and transposes with exact fractions, cell-by-cell dot-product traces, and independent practice.",
    teaches: ["Matrix Multiplication", "Transpose", "Associativity"],
    learningResourceType: "Interactive simulation",
  },
  "/linear-algebra/determinants": {
    name: "Determinants: Signed Area, Volume & Cofactors",
    description:
      "Drag unit square edges, test row-operation effects, inspect 3D coplanarity and cofactor expansions, and connect determinant zero to singularity.",
    teaches: ["Determinants", "Signed Area & Volume", "Cofactor Expansion"],
    learningResourceType: "Interactive simulation",
  },
  "/linear-algebra/factorization": {
    name: "Elementary Matrices & LU Factorization (PA = LU)",
    description:
      "Track row exchanges step by step, compare EA vs AE, and reuse triangular factors L and U to solve multiple right-hand sides.",
    teaches: ["Elementary Matrices", "LU Factorization", "Partial Pivoting"],
    learningResourceType: "Interactive simulation",
  },
  "/linear-algebra/markov-chains": {
    name: "Markov Chains & Stochastic Transition Matrices",
    description:
      "Trace state distributions over time, inspect exact transition tables alongside plots, and explore convergence versus alternating cycles.",
    teaches: ["Markov Chains", "Transition Matrices", "Steady State"],
    learningResourceType: "Interactive simulation",
  },
  "/linear-algebra/vector-spaces": {
    name: "Vector Spaces, Subspaces & Counterexamples",
    description:
      "Test closure under addition and scalar multiplication, inspect zero-vector membership, and construct exact counterexamples for non-subspaces.",
    teaches: ["Vector Spaces", "Subspace Closure", "Counterexamples"],
    learningResourceType: "Interactive simulation",
  },
  "/linear-algebra/bases": {
    name: "Linear Independence, Bases, Coordinates & Dimension",
    description:
      "Build minimal spanning sets, detect linear dependence with exact witnesses, and translate vectors between coordinate systems.",
    teaches: ["Linear Independence", "Bases", "Change of Coordinates"],
    learningResourceType: "Interactive simulation",
  },
  "/linear-algebra/fundamental-subspaces": {
    name: "Four Fundamental Subspaces & Rank–Nullity",
    description:
      "Inspect column space, null space, row space, and left null space side by side with exact elimination traces and dimension bookkeeping.",
    teaches: ["Column Space", "Null Space", "Rank-Nullity Theorem"],
    learningResourceType: "Interactive simulation",
  },
  "/linear-algebra/applications": {
    name: "Integrated Linear Algebra Applications (16 Cases)",
    description:
      "Explore eight structural Phase II cases and eight Phase III geometry, spectral, and data-science case studies with prediction prompts and notebooks.",
    teaches: ["Applied Linear Algebra", "Conditioning", "Compression & Ranking"],
    learningResourceType: "Case study",
  },
  "/linear-algebra/inner-products": {
    name: "Inner Products, Norms, Angles & Similarity",
    description:
      "Compare Euclidean, weighted, and cosine similarity geometries, verify inner-product axioms, and interpret norms as distance measures.",
    teaches: ["Inner Products", "Norms", "Cosine Similarity"],
    learningResourceType: "Interactive simulation",
  },
  "/linear-algebra/orthogonality": {
    name: "Orthogonality, Projections & Orthogonal Complements",
    description:
      "Discover closest-point projections, decompose vectors orthogonally, compare orthogonal vs oblique projection matrices, and bridge Row(A) ⊥ N(A).",
    teaches: ["Orthogonality", "Projection Matrices", "Best Approximation"],
    learningResourceType: "Interactive simulation",
  },
  "/linear-algebra/qr-factorization": {
    name: "Gram–Schmidt & QR Factorization Stability",
    description:
      "Build orthonormal bases step by step, inspect full vs reduced QR, and compare classical Gram–Schmidt, modified Gram–Schmidt, and Householder stability.",
    teaches: ["Gram-Schmidt", "QR Factorization", "Numerical Stability"],
    learningResourceType: "Interactive simulation",
  },
  "/linear-algebra/least-squares": {
    name: "Least Squares Approximation & Conditioning",
    description:
      "Fit linear, polynomial, and weighted models, inspect rank-deficient uniqueness, and compare normal equations against QR conditioning.",
    teaches: ["Least Squares", "Normal Equations", "QR Conditioning"],
    learningResourceType: "Interactive simulation",
  },
  "/linear-algebra/eigenvalues": {
    name: "Eigenvalues, Eigenvectors & Diagonalization",
    description:
      "Compare algebraic and geometric multiplicity, construct A = PDP⁻¹, inspect defective matrices, and trace Markov spectral behavior.",
    teaches: ["Eigenvalues", "Diagonalization", "Matrix Dynamics"],
    learningResourceType: "Interactive simulation",
  },
  "/linear-algebra/spectral-theorem": {
    name: "Symmetric Matrices, Spectral Theorem & Quadratic Forms",
    description:
      "Visualize level curves, principal axes, definiteness tests, Rayleigh quotients, and Cholesky factorization criteria for symmetric matrices.",
    teaches: ["Spectral Theorem", "Quadratic Forms", "Definiteness & Cholesky"],
    learningResourceType: "Interactive simulation",
  },
  "/linear-algebra/svd": {
    name: "Singular Value Decomposition & Pseudoinverses",
    description:
      "Decompose matrices into rotation, stretch, and rotation, explore Eckart–Young low-rank compression, and verify Moore–Penrose pseudoinverses.",
    teaches: ["SVD", "Eckart-Young Theorem", "Moore-Penrose Pseudoinverse"],
    learningResourceType: "Interactive simulation",
  },
  "/linear-algebra/pca": {
    name: "Principal Component Analysis (PCA)",
    description:
      "Discover PC1 directions, compare centering vs standardization, verify covariance-vs-SVD equivalence, and inspect scree plots and reconstruction error.",
    teaches: ["PCA", "Explained Variance", "Dimensionality Reduction"],
    learningResourceType: "Interactive simulation",
  },
  "/linear-algebra/transformations": {
    name: "Planar Linear Transformations, Composition & Inverses",
    description:
      "Compare two planar maps, practice basis images, contrast composition orders AB vs BA, and construct exact inverses by row operations.",
    teaches: ["Linear Transformations", "Composition", "Matrix Inverses"],
    learningResourceType: "Interactive simulation",
  },
  "/linear-algebra/scanner": {
    name: "CT Scanner Linear Systems & Sensor Reconstruction",
    description:
      "Select pair-sum rays, perturb a reading with a signed offset, test exact vs inconsistent reconstructions, and export to elimination.",
    teaches: ["Inverse Problems", "Sensor Reconstruction", "Inconsistency"],
    learningResourceType: "Interactive simulation",
  },
  "/linear-algebra/python": {
    name: "Reproducible Linear Algebra Python Notebooks",
    description:
      "Download 13 clean, output-free Jupyter notebooks covering introductory linear algebra, Phase II applications, and Phase III geometry, spectral theory, and PCA.",
    teaches: ["NumPy", "SymPy", "Computational Linear Algebra"],
    learningResourceType: "Computational notebook collection",
  },
  "/linear-algebra/challenges": {
    name: "Linear Algebra Reasoning Challenges (24 Cases)",
    description:
      "Work through 24 anonymous reasoning, debugging, and counterexample cases across eight activities with exact-arithmetic checking and self-review rubrics.",
    teaches: ["Proof & Counterexamples", "Error Diagnosis", "Exact Arithmetic"],
    learningResourceType: "Practice problem set",
  },
};

export function getRouteStructuredData(pathname: string): Record<string, unknown> | null {
  const cleanPath = pathname.replace(/\/+$/, "") || "/";

  // Dedicated schemas already emitted in layout.tsx, learn/page.tsx, and learn/[slug]/page.tsx
  if (
    cleanPath === "/" ||
    cleanPath === "/linear-algebra/learn" ||
    cleanPath.startsWith("/linear-algebra/learn/")
  ) {
    return null;
  }

  if (cleanPath === "/videos") {
    return {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "YouTube Companion Labs & Interactive Experiments",
      url: `${SITE_URL}/videos`,
      itemListElement: VERIFIED_VIDEOS.map((video, index) => ({
        "@type": "ListItem",
        position: index + 1,
        item: {
          "@type": "VideoObject",
          name: video.title,
          description: video.hook,
          thumbnailUrl: [`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`],
          contentUrl: video.youtubeUrl,
          embedUrl: `https://www.youtube.com/embed/${video.id}`,
          uploadDate: video.uploadDate,
          duration: video.duration,
          url: `${SITE_URL}${video.experimentPath}`,
          isAccessibleForFree: true,
          publisher: PROVIDER,
        },
      })),
    };
  }

  const labModule = ARENA_MODULES.find((m) => m.labPath === cleanPath);
  if (labModule) {
    return {
      "@context": "https://schema.org",
      "@type": "LearningResource",
      name: labModule.title,
      description: labModule.subtitle,
      url: `${SITE_URL}${cleanPath}`,
      learningResourceType: "Interactive simulation",
      teaches: labModule.skills,
      inLanguage: "en",
      isAccessibleForFree: true,
      provider: PROVIDER,
    };
  }

  const drillModule = ARENA_MODULES.find((m) => m.drillPath === cleanPath);
  if (drillModule) {
    return {
      "@context": "https://schema.org",
      "@type": "LearningResource",
      name: `${drillModule.title} — Seeded Practice Drill`,
      description: drillModule.subtitle,
      url: `${SITE_URL}${cleanPath}`,
      learningResourceType: "Practice problem set",
      teaches: drillModule.skills,
      inLanguage: "en",
      isAccessibleForFree: true,
      provider: PROVIDER,
    };
  }

  const collection = COLLECTION_PAGES[cleanPath];
  if (collection) {
    return {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: collection.name,
      description: collection.description,
      url: `${SITE_URL}${cleanPath}`,
      inLanguage: "en",
      isAccessibleForFree: true,
    };
  }

  const staticSpec = STATIC_LEARNING_RESOURCES[cleanPath];
  if (staticSpec) {
    return {
      "@context": "https://schema.org",
      "@type": "LearningResource",
      name: staticSpec.name,
      description: staticSpec.description,
      teaches: staticSpec.teaches,
      learningResourceType: staticSpec.learningResourceType,
      url: `${SITE_URL}${cleanPath}`,
      inLanguage: "en",
      isAccessibleForFree: true,
      provider: PROVIDER,
    };
  }

  return null;
}
