interface BayesParams {
  p: number; // Base rate P(A) in [0.001, 0.5]
  sens: number; // Sensitivity P(+|A) in [0.5, 0.999]
  fpr: number; // False positive rate P(+|A^c) in [0.001, 0.25]
}

export const BAYES_PRESETS: { id: string; label: string; params: BayesParams; note: string }[] = [
  {
    id: "short91",
    label: "99% Accurate → 91% Wrong (Short)",
    params: { p: 0.001, sens: 0.99, fpr: 0.01 },
    note: "Exact @OzzyTutorials Short preset: 0.1% base rate + 99% accurate test → only 9.0% true positives (91% false alarms)!",
  },
  {
    id: "disease",
    label: "Rare Disease 1% Trap",
    params: { p: 0.01, sens: 0.99, fpr: 0.05 },
    note: "Classic Base-Rate Fallacy: 99% sensitive test, yet posterior is only ~16.7%!",
  },
  {
    id: "classic50",
    label: "99% Accurate on 1% Base Rate",
    params: { p: 0.01, sens: 0.99, fpr: 0.01 },
    note: "Equal sensitivity & specificity (99%) on 1% prevalence → Posterior = 50%!",
  },
  {
    id: "fraud",
    label: "Credit Fraud 0.2%",
    params: { p: 0.002, sens: 0.95, fpr: 0.02 },
    note: "Why high-recall fraud models still flood analysts with false alerts",
  },
  {
    id: "spam",
    label: "Spam Filter (30%)",
    params: { p: 0.3, sens: 0.94, fpr: 0.03 },
    note: "High base rate makes precision / PPV very high",
  },
];

export function parseBayesParams(sp: URLSearchParams): BayesParams {
  const p = Number(sp.get("p"));
  const sens = Number(sp.get("sens"));
  const fpr = Number(sp.get("fpr"));
  return {
    p: Number.isFinite(p) && p >= 0.001 && p <= 0.5 ? p : 0.001,
    sens: Number.isFinite(sens) && sens >= 0.5 && sens <= 0.999 ? sens : 0.99,
    fpr: Number.isFinite(fpr) && fpr >= 0.001 && fpr <= 0.25 ? fpr : 0.01,
  };
}

