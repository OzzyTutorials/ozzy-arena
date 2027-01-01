import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { load, setParams, source } from "./render.mjs";

const {
  familyWiseErrorRate,
  bonferroniThreshold,
  holmStepDown,
  benjaminiHochbergStepUp,
  simulateMultipleTesting,
  twoSidedZTestPValue,
  MULTIPLE_TESTING_PRESETS,
  parseMultipleTestingPreset,
  parseMultipleTestingMethod,
} = load("@/lib/multipleTesting");
const { createRng } = load("@/lib/prng");

const near = (actual, expected, tol = 1e-12, label = "") => {
  assert.ok(
    Math.abs(actual - expected) < tol,
    `${label ? label + ": " : ""}${actual} ≠ ${expected} (|diff| = ${Math.abs(actual - expected)})`
  );
};

test("familyWiseErrorRate, bonferroniThreshold, and twoSidedZTestPValue are exact and validated", () => {
  // Classic 20 jellybean trap: 1 - 0.95^20 = 0.6415140775914581
  near(familyWiseErrorRate(20, 0.05), 1 - Math.pow(0.95, 20), 1e-14, "FWER(20, 0.05)");
  near(familyWiseErrorRate(20, 0.05) * 100, 64.2, 0.05, "64.2% display");
  assert.equal(familyWiseErrorRate(1, 0.05), 0.05);
  assert.equal(familyWiseErrorRate(10, 0), 0);
  assert.equal(familyWiseErrorRate(10, 1), 1);

  // Tiny alpha retains precision without 1 - alpha cancellation
  near(familyWiseErrorRate(1000, 1e-12), 1e-9, 1e-15, "tiny alpha FWER");

  near(bonferroniThreshold(20, 0.05), 0.0025, 1e-15, "Bonf(20, 0.05)");
  near(bonferroniThreshold(40, 0.1), 0.0025, 1e-15, "Bonf(40, 0.10)");
  near(bonferroniThreshold(1, 0.05), 0.05, 1e-15, "Bonf(1, 0.05)");
  assert.equal(bonferroniThreshold(5, 0), 0);

  // Two-sided normal z-test p-values
  near(twoSidedZTestPValue(0), 1, 1e-14, "z=0");
  near(twoSidedZTestPValue(1.959963984540054), 0.05, 1e-12, "z=1.96");
  near(twoSidedZTestPValue(-1.959963984540054), 0.05, 1e-12, "z=-1.96");
  assert.equal(twoSidedZTestPValue(Infinity), 0);
  assert.equal(twoSidedZTestPValue(-Infinity), 0);
  assert.ok(twoSidedZTestPValue(10) > 0 && twoSidedZTestPValue(10) < 1e-22, "tail stability at z=10");

  // Domain validation guards
  for (const badM of [0, -1, 1.5, Number.NaN, Infinity]) {
    assert.throws(() => familyWiseErrorRate(badM, 0.05), RangeError);
    assert.throws(() => bonferroniThreshold(badM, 0.05), RangeError);
  }
  for (const badA of [-0.01, 1.01, Number.NaN, Infinity, -Infinity]) {
    assert.throws(() => familyWiseErrorRate(5, badA), RangeError);
    assert.throws(() => bonferroniThreshold(5, badA), RangeError);
  }
  assert.throws(() => twoSidedZTestPValue(Number.NaN), RangeError);
});

test("holmStepDown enforces exact step-down stopping, monotonicity, ties, and m=1", () => {
  // Unsorted input with early stop after rank 1
  const h = holmStepDown([0.04, 0.008, 0.025, 0.03], 0.05);
  // Sorted: 0.008 (idx 1, /4 -> 0.0125 rej, adj=0.032), 0.025 (idx 2, /3 -> 0.0167 stop, adj=0.075),
  //         0.03 (idx 3, adj=max(0.075,0.06)=0.075), 0.04 (idx 0, adj=max(0.075,0.04)=0.075)
  assert.deepEqual(h.rejectedIndices, [1]);
  near(h.adjustedPValues[1], 0.032, 1e-14);
  near(h.adjustedPValues[2], 0.075, 1e-14);
  near(h.adjustedPValues[3], 0.075, 1e-14);
  near(h.adjustedPValues[0], 0.075, 1e-14);
  assert.equal(h.steps.length, 4);

  // m = 1
  assert.deepEqual(holmStepDown([0.04], 0.05).rejectedIndices, [0]);
  assert.deepEqual(holmStepDown([0.06], 0.05).rejectedIndices, []);

  // Ties at exact boundary: p = [0.025, 0.025], alpha = 0.05 -> both rejected
  const tied = holmStepDown([0.025, 0.025], 0.05);
  assert.deepEqual(tied.rejectedIndices, [0, 1]);
  assert.deepEqual(tied.adjustedPValues, [0.05, 0.05]);

  // Monotone cap at 1
  const largeP = holmStepDown([0.4, 0.8, 0.9], 0.05);
  assert.deepEqual(largeP.adjustedPValues, [1, 1, 1]);
  assert.deepEqual(largeP.rejectedIndices, []);

  // Invalid inputs
  assert.throws(() => holmStepDown([], 0.05), RangeError);
  assert.throws(() => holmStepDown([-0.01, 0.2], 0.05), RangeError);
  assert.throws(() => holmStepDown([0.1, 1.01], 0.05), RangeError);
  assert.throws(() => holmStepDown([Number.NaN], 0.05), RangeError);
  assert.throws(() => holmStepDown([0.05], -0.1), RangeError);
  assert.throws(() => holmStepDown([0.05], 1.1), RangeError);
});

test("benjaminiHochbergStepUp handles non-monotone gap, p_(1) > q/m, ties, m=1, k*=0, and k*=m", () => {
  // Case 1: p_(1) > q/m would stop step-down at 0, yet k* = 4 passes!
  // Unsorted input verifying sort stability and originalIndex mapping
  const gapInput = [0.12, 0.028, 0.036, 0.018, 0.026];
  const gap = benjaminiHochbergStepUp(gapInput, 0.05);
  // Thresholds for m=5, q=0.05: [0.01, 0.02, 0.03, 0.04, 0.05]
  assert.equal(gap.kStar, 4);
  assert.deepEqual(gap.rejectedIndices, [1, 2, 3, 4]);
  // Holm rejects 0 here!
  assert.deepEqual(holmStepDown(gapInput, 0.05).rejectedIndices, []);
  // Monotone right-to-left q-values: raw = [0.09, 0.065, 0.04666..., 0.045, 0.12]
  near(gap.qValues[2], 0.045, 1e-14, "rank 4 q-val");
  near(gap.qValues[3], 0.045, 1e-14, "rank 1 inherits min from rank 4");
  near(gap.qValues[0], 0.12, 1e-14, "rank 5 q-val");
  for (const s of gap.steps) {
    assert.equal(s.qValue <= 0.05, s.rejected);
  }

  // Case 2: Middle gap (p_(1) passes, p_(2) and p_(3) fail, p_(4) passes)
  const midGap = benjaminiHochbergStepUp([0.008, 0.024, 0.033, 0.039, 0.088], 0.05);
  assert.equal(midGap.kStar, 4);
  assert.deepEqual(midGap.rejectedIndices, [0, 1, 2, 3]);

  // Case 3: Tied p-values MUST share exact q-value and rejection decision
  const tied = benjaminiHochbergStepUp([0.04, 0.04, 0.2, 0.04, 0.04], 0.05);
  assert.equal(tied.kStar, 4);
  assert.deepEqual(tied.rejectedIndices, [0, 1, 3, 4]);
  for (const idx of [0, 1, 3, 4]) {
    near(tied.qValues[idx], 0.05, 1e-14, `tied idx ${idx}`);
  }
  near(tied.qValues[2], 0.2, 1e-14);

  // Case 4: m = 1
  const singlePass = benjaminiHochbergStepUp([0.03], 0.05);
  assert.equal(singlePass.kStar, 1);
  assert.deepEqual(singlePass.rejectedIndices, [0]);
  near(singlePass.qValues[0], 0.03, 1e-14);

  const singleFail = benjaminiHochbergStepUp([0.08], 0.05);
  assert.equal(singleFail.kStar, 0);
  assert.deepEqual(singleFail.rejectedIndices, []);

  // Case 5: k* = 0 and k* = m and extreme q=0 / q=1
  assert.equal(benjaminiHochbergStepUp([0.2, 0.4, 0.8], 0.05).kStar, 0);
  assert.equal(benjaminiHochbergStepUp([0.016, 0.028, 0.035, 0.044, 0.048], 0.05).kStar, 5);
  assert.equal(benjaminiHochbergStepUp([0, 0.02], 0).kStar, 1);
  assert.equal(benjaminiHochbergStepUp([0.9, 1.0], 1).kStar, 2);

  // Invalid inputs
  assert.throws(() => benjaminiHochbergStepUp([], 0.05), RangeError);
  assert.throws(() => benjaminiHochbergStepUp([0.1, -0.001], 0.05), RangeError);
  assert.throws(() => benjaminiHochbergStepUp([0.1, 1.2], 0.05), RangeError);
  assert.throws(() => benjaminiHochbergStepUp([0.1], -0.01), RangeError);
  assert.throws(() => benjaminiHochbergStepUp([0.1], 1.01), RangeError);
});

test("100 random runs verify qValue <= q <=> rejectBH and Bonferroni ⊆ Holm ⊆ BH when q === alpha", () => {
  const rng = createRng("ds7-invariants-100");

  for (let run = 0; run < 100; run++) {
    const m = rng.int(1, 50);
    const alpha = rng.pick([0.01, 0.05, 0.1, 0.2]);
    const pVals = Array.from({ length: m }, () => {
      // Mix skewed low p-values and uniform p-values to hit gaps & crossings
      const u = rng.next();
      return rng.next() < 0.5 ? u * u * 0.25 : u;
    });

    const bh = benjaminiHochbergStepUp(pVals, alpha);
    const holm = holmStepDown(pVals, alpha);
    const bonfSet = new Set(
      pVals.map((p, i) => (p <= alpha / m ? i : -1)).filter((i) => i >= 0)
    );
    const holmSet = new Set(holm.rejectedIndices);
    const bhSet = new Set(bh.rejectedIndices);

    // Monotone q-value invariants + exact equivalence qValue <= q <=> rejected
    for (let r = 0; r < m; r++) {
      const step = bh.steps[r];
      assert.equal(
        step.qValue <= alpha,
        step.rejected,
        `run ${run} rank ${step.rank}: qValue=${step.qValue} vs rejected=${step.rejected}`
      );
      assert.ok(step.qValue >= 0 && step.qValue <= 1);
      if (r > 0) {
        assert.ok(
          step.qValue >= bh.steps[r - 1].qValue - 1e-15,
          `run ${run}: q-values must be non-decreasing`
        );
      }
    }

    // Strict subset chain Bonferroni ⊆ Holm ⊆ BH when q === alpha
    for (const idx of bonfSet) {
      assert.ok(holmSet.has(idx), `run ${run}: Bonf idx ${idx} missing from Holm`);
    }
    for (const idx of holmSet) {
      assert.ok(bhSet.has(idx), `run ${run}: Holm idx ${idx} missing from BH`);
    }

    // Zero-q random simulation invariants
    const trueEffectsCount = rng.int(0, m);
    const sim = simulateMultipleTesting(`sim-${run}`, {
      m,
      trueEffectsCount,
      effectD: rng.next() * 1.5,
      sampleN: rng.int(8, 80),
      alpha,
      fdrQ: alpha,
    });

    assert.equal(sim.hypotheses.length, m);
    for (let i = 0; i < m; i++) {
      const h = sim.hypotheses[i];
      assert.equal(h.rank, i + 1);
      assert.equal(h.qValue <= alpha, h.rejectBH);
      if (h.rejectBonferroni) assert.ok(h.rejectHolm);
      if (h.rejectHolm) assert.ok(h.rejectBH);
      if (i > 0) assert.ok(h.pValue >= sim.hypotheses[i - 1].pValue);
    }

    for (const methodKey of ["uncorrected", "bonferroni", "holm", "bh"]) {
      const s = sim.summary[methodKey];
      assert.equal(s.tp + s.fp, s.rejections);
      assert.equal(s.tp + s.fn, trueEffectsCount);
      assert.equal(s.fp + s.tn, m - trueEffectsCount);
      assert.equal(s.tp + s.fp + s.fn + s.tn, m);
      near(s.fdp, s.rejections > 0 ? s.fp / s.rejections : 0, 1e-15);
      near(s.empiricalPower, trueEffectsCount > 0 ? s.tp / trueEffectsCount : 0, 1e-15);
    }
  }
});

test("simulateMultipleTesting handles determinism, boundary signal counts, presets, and invalid inputs", () => {
  const jbPreset = MULTIPLE_TESTING_PRESETS["jellybean-20"];
  const genPreset = MULTIPLE_TESTING_PRESETS["genomics-bh"];
  const allPreset = MULTIPLE_TESTING_PRESETS["all-signals"];

  assert.equal(jbPreset.options.m, 20);
  assert.equal(jbPreset.options.trueEffectsCount, 0);
  assert.equal(genPreset.options.m, 40);
  assert.equal(genPreset.options.trueEffectsCount, 8);
  assert.equal(allPreset.options.m, 20);
  assert.equal(allPreset.options.trueEffectsCount, 20);

  const a = simulateMultipleTesting("repeat-me", genPreset.options);
  const b = simulateMultipleTesting("repeat-me", genPreset.options);
  const c = simulateMultipleTesting("different", genPreset.options);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.hypotheses, c.hypotheses);

  // All null: tp = 0, fn = 0, empiricalPower = 0
  const allNull = simulateMultipleTesting("null-only", jbPreset.options);
  for (const k of ["uncorrected", "bonferroni", "holm", "bh"]) {
    assert.equal(allNull.summary[k].tp, 0);
    assert.equal(allNull.summary[k].fn, 0);
    assert.equal(allNull.summary[k].empiricalPower, 0);
  }

  // All signals: fp = 0, tn = 0, fdp = 0
  const allSig = simulateMultipleTesting("sig-only", allPreset.options);
  for (const k of ["uncorrected", "bonferroni", "holm", "bh"]) {
    assert.equal(allSig.summary[k].fp, 0);
    assert.equal(allSig.summary[k].tn, 0);
    assert.equal(allSig.summary[k].fdp, 0);
  }

  // Invalid inputs throw RangeError
  assert.throws(() => simulateMultipleTesting("x", { ...jbPreset.options, m: 0 }), RangeError);
  assert.throws(() => simulateMultipleTesting("x", { ...jbPreset.options, trueEffectsCount: -1 }), RangeError);
  assert.throws(() => simulateMultipleTesting("x", { ...jbPreset.options, trueEffectsCount: 21 }), RangeError);
  assert.throws(() => simulateMultipleTesting("x", { ...jbPreset.options, effectD: Number.NaN }), RangeError);
  assert.throws(() => simulateMultipleTesting("x", { ...jbPreset.options, sampleN: 0 }), RangeError);
  assert.throws(() => simulateMultipleTesting("x", { ...jbPreset.options, alpha: 1.5 }), RangeError);
  assert.throws(() => simulateMultipleTesting("x", { ...jbPreset.options, fdrQ: -0.1 }), RangeError);

  assert.equal(parseMultipleTestingPreset("genomics-bh"), "genomics-bh");
  assert.equal(parseMultipleTestingPreset("all-signals"), "all-signals");
  assert.equal(parseMultipleTestingPreset("unknown"), "jellybean-20");
  assert.equal(parseMultipleTestingMethod("holm", "bh"), "holm");
  assert.equal(parseMultipleTestingMethod("invalid", "bh"), "bh");
});

test("Offline SSR renders DS-7 lab (all 3 presets + stage/embed) and drill with zero KaTeX/NaN/Infinity errors", () => {
  const LabPage = load("@/app/lab/multiple-testing-fdr/page").default;
  const DrillPage = load("@/app/drill/fdr-correction-arena/page").default;

  const labCases = [
    ["", /64\.2%/, /20 Jellybean Tests/, /BH \(i\/m\)q/, /Bonf α\/m/],
    ["preset=jellybean-20", /64\.2%/, /#FF5C8A/i, /Circle = Null/],
    ["preset=genomics-bh", /Genomics Screen/, /40 candidate genes/, /#00FF88/i, /Diamond = Signal/],
    ["preset=all-signals", /All 20 Real Signals/, /20 \/ 20/, /Diamond = Signal/],
    ["preset=genomics-bh&stage=1&embed=1", /data-stage="true"/, /\/drill\/fdr-correction-arena\?embed=1/, /DS-7/],
  ];

  for (const [query, ...patterns] of labCases) {
    setParams(new URLSearchParams(query));
    const html = renderToStaticMarkup(createElement(LabPage));
    assert.doesNotMatch(html, /katex-error/i, `katex-error in lab?${query}`);
    assert.doesNotMatch(html, /\bNaN\b/, `NaN in lab?${query}`);
    assert.doesNotMatch(html, /\bInfinity\b/, `Infinity in lab?${query}`);
    for (const pat of patterns) {
      assert.match(html, pat, `Expected ${pat} in lab?${query}`);
    }
  }

  for (const query of ["", "seed=ds7-check", "stage=1&embed=1"]) {
    setParams(new URLSearchParams(query));
    const html = renderToStaticMarkup(createElement(DrillPage));
    assert.doesNotMatch(html, /katex-error/i, `katex-error in drill?${query}`);
    assert.doesNotMatch(html, /\bNaN\b/, `NaN in drill?${query}`);
    assert.doesNotMatch(html, /\bInfinity\b/, `Infinity in drill?${query}`);
    assert.match(html, /Question 1 \/ 5/);
    assert.match(html, /\/lab\/multiple-testing-fdr\?preset=/);
    if (query.includes("embed=1")) {
      assert.match(html, /embed=1/);
    }
  }

  // Persistence boundary & privacy scan on all 5 DS-7 source files
  const files = [
    "lib/multipleTesting.ts",
    "app/lab/multiple-testing-fdr/layout.tsx",
    "app/lab/multiple-testing-fdr/page.tsx",
    "app/drill/fdr-correction-arena/layout.tsx",
    "app/drill/fdr-correction-arena/page.tsx",
  ];
  for (const file of files) {
    assert.doesNotMatch(
      source(file),
      /localStorage|sessionStorage|document\.cookie|fetch\(|XMLHttpRequest|DMNS|moodle|\.local-only/i,
      `Disallowed token in ${file}`
    );
  }
});
