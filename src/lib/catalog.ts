export type TrackId = "linear-algebra" | "data-science" | "bridge";

export interface ArenaModule {
  id: string;
  track: TrackId;
  trackLabel: string;
  title: string;
  subtitle: string;
  status: "live" | "coming-soon";
  phaseLabel: string;
  labPath?: string;
  drillPath?: string;
  drillSlug?: string;
  skills: string[];
  videoTieIn?: string;
  youtubeUrl: string;
}

export const YOUTUBE_CHANNEL_URL = "https://www.youtube.com/@OzzyTutorials";

export const ARENA_MODULES: ArenaModule[] = [
  // Track A: Linear Algebra
  {
    id: "LA-1",
    track: "linear-algebra",
    trackLabel: "Linear Algebra",
    title: "2D Linear Transformations & Determinants",
    subtitle:
      "Drag basis vectors directly on the plane, watch area scale by |det(A)|, spot orientation flips, and explore Arnold's Cat Map.",
    status: "live",
    phaseLabel: "Live · Interactive",
    labPath: "/lab/matrix-transformations",
    drillPath: "/drill/transformation-detective",
    drillSlug: "transformation-detective",
    skills: ["Basis Vectors", "Signed Area det(A)", "Shear & Rotation", "Singularity"],
    videoTieIn: "Companion to Arnold's Cat Map Short",
    youtubeUrl: YOUTUBE_CHANNEL_URL,
  },
  {
    id: "LA-2",
    track: "linear-algebra",
    trackLabel: "Linear Algebra",
    title: "Linear Systems, Column Space & Rank Collapse",
    subtitle:
      "Sync the Row Picture and Column Picture of Ax = b, watch 2D span collapse into a 1D line, and verify Rank-Nullity + 3x3 RREF.",
    status: "live",
    phaseLabel: "Live · Interactive",
    labPath: "/lab/rank-and-systems",
    drillPath: "/drill/rank-nullity-arena",
    drillSlug: "rank-nullity-arena",
    skills: ["Column Space", "Rank-Nullity", "0 / 1 / ∞ Solutions", "3x3 RREF"],
    videoTieIn: "Companion to CT Scanner Linear Systems Short",
    youtubeUrl: YOUTUBE_CHANNEL_URL,
  },
  {
    id: "LA-3",
    track: "linear-algebra",
    trackLabel: "Linear Algebra",
    title: "Eigenvalues, Eigenvectors & Matrix Powers",
    subtitle:
      "Sweep a unit vector until Av locks colinear with v (neon green lock!) and trace dynamical trajectories A^k v.",
    status: "live",
    phaseLabel: "Live · Interactive",
    labPath: "/lab/eigen-explorer",
    drillPath: "/drill/eigen-intuition",
    drillSlug: "eigen-intuition",
    skills: ["Invariant Directions", "Trace & Det", "Complex Rotations", "Matrix Powers"],
    videoTieIn: "Companion to Eigenvectors & PageRank Short",
    youtubeUrl: YOUTUBE_CHANNEL_URL,
  },
  {
    id: "LA-4",
    track: "linear-algebra",
    trackLabel: "Linear Algebra",
    title: "Orthogonality, Projections & High-Dim Angles",
    subtitle:
      "Explore orthogonal projections (e ⊥ u) and simulate how 1,500 random vector pairs concentrate around 90° in high dimensions.",
    status: "live",
    phaseLabel: "Live · Interactive",
    labPath: "/lab/orthogonality-projections",
    drillPath: "/drill/projection-challenge",
    drillSlug: "projection-challenge",
    skills: ["Projections", "Orthogonal Residuals", "Cosine Similarity", "High-Dim Geometry"],
    videoTieIn: "Companion to Almost-Orthogonal Short",
    youtubeUrl: YOUTUBE_CHANNEL_URL,
  },

  // Track B: Data Science
  {
    id: "DS-1",
    track: "data-science",
    trackLabel: "Data Science",
    title: "EDA, Distributions, Skewness & Summary-Stat Traps",
    subtitle:
      "Drag an outlier to pull Mean away from Median, uncover identical-mean shape traps, and run a 5,000-sample Central Limit Theorem engine.",
    status: "live",
    phaseLabel: "Live · Interactive",
    labPath: "/lab/distribution-traps",
    drillPath: "/drill/eda-detective",
    drillSlug: "eda-detective",
    skills: ["Mean vs Median", "Outlier Sensitivity", "CLT Monte Carlo", "Standard Error"],
    videoTieIn: "Companion to Levels of Measurement & EDA Shorts",
    youtubeUrl: "https://www.youtube.com/watch?v=76TYaBFozDc",
  },
  {
    id: "DS-2",
    track: "data-science",
    trackLabel: "Data Science",
    title: "Conditional Probability, Bayes & The Base-Rate Fallacy",
    subtitle:
      "Explore a 1,000-person glowing population grid, test sequential Bayesian updating, and simulate 10,000 trials in real time.",
    status: "live",
    phaseLabel: "Live · Interactive",
    labPath: "/lab/bayes-base-rate",
    drillPath: "/drill/bayes-arena",
    drillSlug: "bayes-arena",
    skills: ["Base-Rate Fallacy", "Precision / PPV", "Sequential Updating", "Natural Frequencies"],
    videoTieIn: "Companion to Base-Rate Fallacy Short",
    youtubeUrl: "https://www.youtube.com/shorts/KK_bEibHUfs",
  },
  {
    id: "DS-3",
    track: "data-science",
    trackLabel: "Data Science",
    title: "Correlation, Leverage Outliers & Regression Residuals",
    subtitle:
      "Drop a single high-leverage outlier to hijack OLS vs. Robust Theil-Sen fit, toggle SSE squares, and calibrate your eye for Pearson r.",
    status: "live",
    phaseLabel: "Live · Interactive",
    labPath: "/lab/correlation-leverage",
    drillPath: "/drill/correlation-calibration",
    drillSlug: "correlation-calibration",
    skills: ["Pearson vs Spearman", "Leverage Points", "OLS vs Robust Fit", "SSE Squares"],
    youtubeUrl: YOUTUBE_CHANNEL_URL,
  },
  {
    id: "DS-4",
    track: "data-science",
    trackLabel: "Data Science",
    title: "Hypothesis Testing, Statistical Power & A/B Peeking",
    subtitle:
      "Manipulate α, MDE, and sample size curves, then run 1,500 A/A peeking simulations to watch false positives explode past 25%.",
    status: "live",
    phaseLabel: "Live · Interactive",
    labPath: "/lab/ab-testing-power",
    drillPath: "/drill/hypothesis-decision-arena",
    drillSlug: "hypothesis-decision-arena",
    skills: ["Statistical Power", "Type I / II Errors", "Sample Size", "A/B Peeking Trap"],
    youtubeUrl: YOUTUBE_CHANNEL_URL,
  },

  // Track C: LA <-> DS Bridge
  {
    id: "BR-1",
    track: "bridge",
    trackLabel: "LA ↔ DS Bridge",
    title: "Least Squares: Residuals ↔ Orthogonal Projection",
    subtitle:
      "Synchronized dual canvas linking Data Science scatter residuals (x, y) directly to Linear Algebra orthogonal projection onto Col(X) in ℝ³.",
    status: "live",
    phaseLabel: "Live · Bridge",
    labPath: "/lab/least-squares-geometry",
    drillPath: "/drill/least-squares-arena",
    drillSlug: "least-squares-arena",
    skills: ["Normal Equations", "Col(X) Projection", "Xᵀe = 0", "R² and the Mean Baseline"],
    youtubeUrl: YOUTUBE_CHANNEL_URL,
  },
  {
    id: "BR-2",
    track: "bridge",
    trackLabel: "LA ↔ DS Bridge",
    title: "SVD & PCA: Eigen-Directions ↔ Maximum Variance",
    subtitle:
      "Rotate a projection axis and compare variance in a population model with variance in a finite sample.",
    status: "live",
    phaseLabel: "Live · Bridge",
    labPath: "/lab/svd-pca-studio",
    drillPath: "/drill/pca-variance-arena",
    drillSlug: "pca-variance-arena",
    skills: ["Population and Empirical Variance", "Principal Components", "Explained Variance", "Trace(Σ)"],
    youtubeUrl: YOUTUBE_CHANNEL_URL,
  },
];
