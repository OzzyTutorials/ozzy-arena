export interface VideoCompanion {
  id: string;
  title: string;
  format: "short" | "video";
  youtubeUrl: string;
  uploadDate: string;
  duration: string;
  topicTag: string;
  hook: string;
  experimentLabel: string;
  experimentPath: string;
  secondaryLabel: string;
  secondaryPath: string;
  verifiedLive: true;
}

export const VERIFIED_VIDEOS: VideoCompanion[] = [
  {
    id: "KK_bEibHUfs",
    title: "Why a 99% Accurate Detector Is Wrong 91% of the Time #shorts",
    format: "short",
    youtubeUrl: "https://www.youtube.com/shorts/KK_bEibHUfs",
    uploadDate: "2026-12-17T22:00:28-08:00",
    duration: "PT1M46S",
    topicTag: "Probability · Bayes",
    hook: "Test a 0.1% base rate against a 99% sensitive, 1% false-positive detector across 1,000 people and watch true positives drop to 9.0%.",
    experimentLabel: "Open 91% False-Alarm Preset",
    experimentPath: "/lab/bayes-base-rate?p=0.001&sens=0.99&fpr=0.01",
    secondaryLabel: "Try Bayes Interview Drill",
    secondaryPath: "/drill/bayes-arena",
    verifiedLive: true,
  },
  {
    id: "76TYaBFozDc",
    title: "Levels of Measurement Explained: Nominal, Ordinal, Interval & Ratio",
    format: "video",
    youtubeUrl: "https://www.youtube.com/watch?v=76TYaBFozDc",
    uploadDate: "2026-12-21T23:00:16-08:00",
    duration: "PT2M26S",
    topicTag: "Data Science · EDA",
    hook: "Connect measurement scales to summary statistics—drag outliers, compare mean vs. median, and run a live Central Limit Theorem simulation.",
    experimentLabel: "Open Distribution Traps Lab",
    experimentPath: "/lab/distribution-traps",
    secondaryLabel: "Try EDA Detective Drill",
    secondaryPath: "/drill/eda-detective",
    verifiedLive: true,
  },
  {
    id: "Y0gJH9dxCYM",
    title: "Can You Launch This Rocket With a Broken Rotate Button? #shorts",
    format: "short",
    youtubeUrl: "https://www.youtube.com/shorts/Y0gJH9dxCYM",
    uploadDate: "2026-12-14T02:29:47-08:00",
    duration: "PT1M0S",
    topicTag: "Linear Algebra · Transformations",
    hook: "See how shears preserve area (det = 1) while bending directions, then test whether combining shear maps commutes with rotations.",
    experimentLabel: "Open Shear Transformation Preset",
    experimentPath: "/lab/matrix-transformations?m=1,1.5,0,1&x=1,1",
    secondaryLabel: "Composition Workshop",
    secondaryPath: "/linear-algebra/transformations?view=composition",
    verifiedLive: true,
  },
  {
    id: "rnK0Qmhzcno",
    title: "The Tusi Couple: Straight Lines Make a Circle? #shorts",
    format: "short",
    youtubeUrl: "https://www.youtube.com/shorts/rnK0Qmhzcno",
    uploadDate: "2026-12-15T11:45:00-08:00",
    duration: "PT1M43S",
    topicTag: "Linear Algebra · Projections",
    hook: "Drag vector v over a reference direction u to isolate its orthogonal projection and perpendicular residual—straight-line shadows from circular motion.",
    experimentLabel: "Open Projection Preset",
    experimentPath: "/lab/orthogonality-projections?u=3,0&v=2,2",
    secondaryLabel: "Orthogonality Workshop",
    secondaryPath: "/linear-algebra/orthogonality",
    verifiedLive: true,
  },
  {
    id: "o-nXxBDz-zg",
    title: "The Smooth Curve That Amplifies Rounding Error by 100× #shorts",
    format: "short",
    youtubeUrl: "https://www.youtube.com/shorts/o-nXxBDz-zg",
    uploadDate: "2026-12-10T04:00:21-08:00",
    duration: "PT1M0S",
    topicTag: "Numerical Computing · Conditioning",
    hook: "Shrink the gap between two nearly parallel rows toward zero and watch a tiny 0.001 rounding perturbation explode the solved output.",
    experimentLabel: "Open Conditioning Case Study",
    experimentPath: "/linear-algebra/applications#sensitivity",
    secondaryLabel: "Least Squares & QR Stability",
    secondaryPath: "/linear-algebra/least-squares",
    verifiedLive: true,
  },
  {
    id: "qvGangPtTSM",
    title: "Can Dropping Needles Reveal Pi? | Buffon’s Needle",
    format: "video",
    youtubeUrl: "https://www.youtube.com/watch?v=qvGangPtTSM",
    uploadDate: "2026-12-19T21:45:19-08:00",
    duration: "PT2M34S",
    topicTag: "Probability · Simulation",
    hook: "Turn geometric probability intuition into Monte Carlo experimentation across our probability, sampling, and CLT sandboxes.",
    experimentLabel: "Explore Data Science Hub",
    experimentPath: "/data-science",
    secondaryLabel: "Try Daily Challenge",
    secondaryPath: "/daily",
    verifiedLive: true,
  },
];
