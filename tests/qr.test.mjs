import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { load, setParams } from "./render.mjs";

const {
  QR_PRESETS,
  qrFactorize,
  stabilityExperiment,
  gradeQrCandidate,
  qrQuestion,
} = load("@/lib/qr");

test("All QR methods satisfy Q^T Q ≈ I, QR ≈ A, and upper-triangular R across rectangular presets", () => {
  for (const [name, A] of Object.entries(QR_PRESETS)) {
    for (const method of ["cgs", "mgs", "householder"]) {
      for (const mode of ["reduced", "full"]) {
        const res = qrFactorize(A, method, mode);
        assert.ok(res.orthogonalityError < 1e-11, `${name} ${method} ${mode} ortho=${res.orthogonalityError}`);
        assert.ok(res.reconstructionError < 1e-11, `${name} ${method} ${mode} recon=${res.reconstructionError}`);
        assert.equal(res.isUpperTriangular, true, `${name} ${method} ${mode} upperTri`);
        assert.ok(res.Q.flat().every(Number.isFinite));
        assert.ok(res.R.flat().every(Number.isFinite));
      }
    }
  }
});

test("Zero and rank-deficient matrices never divide by zero or produce NaN", () => {
  const zero = qrFactorize(QR_PRESETS.Zero, "mgs", "reduced");
  assert.equal(zero.rank, 0);
  assert.equal(zero.fullColumnRank, false);

  const dep = qrFactorize(QR_PRESETS.Dependent, "cgs", "full");
  assert.equal(dep.rank, 1);
  assert.equal(dep.fullColumnRank, false);
  assert.ok(dep.frames.some((f) => f.action === "dependent-skip"));
  assert.ok(dep.reconstructionError < 1e-12);
});

test("Invariant-based QR grading accepts sign-flipped equivalent valid factorizations", () => {
  const A = QR_PRESETS["3×2 Tall"];
  const hh = qrFactorize(A, "householder", "reduced");
  assert.equal(gradeQrCandidate(A, hh.Q, hh.R).ok, true);

  // Flip sign of column 0 in Q and row 0 in R
  const Qflip = hh.Q.map((row) => [-row[0], row[1]]);
  const Rflip = hh.R.map((row, i) => (i === 0 ? row.map((v) => -v) : row));
  assert.equal(gradeQrCandidate(A, Qflip, Rflip).ok, true);

  // Corrupt R lower triangle
  const Rbad = hh.R.map((row, i) => (i === 1 ? [1, row[1]] : row));
  assert.equal(gradeQrCandidate(A, hh.Q, Rbad).ok, false);
});

test("Stability benchmark exposes CGS loss of orthogonality on Lauchli and MGS loss on Hilbert", () => {
  const lauchli = stabilityExperiment(-8, "lauchli");
  const cgsErr = lauchli.results.find((r) => r.method === "cgs").orthogonalityError;
  const hhErr = lauchli.results.find((r) => r.method === "householder").orthogonalityError;
  assert.ok(cgsErr > 1e-2, `Expected CGS loss on Lauchli eps=1e-8, got ${cgsErr}`);
  assert.ok(hhErr < 1e-13, `Expected Householder stability, got ${hhErr}`);

  const hilbert = stabilityExperiment(6, "hilbert");
  const mgsHilbert = hilbert.results.find((r) => r.method === "mgs").orthogonalityError;
  const hhHilbert = hilbert.results.find((r) => r.method === "householder").orthogonalityError;
  assert.ok(mgsHilbert > 1e-10, `Expected MGS loss on 6x6 Hilbert, got ${mgsHilbert}`);
  assert.ok(hhHilbert < 1e-12, `Expected Householder precision on Hilbert, got ${hhHilbert}`);
});

test("QR practice questions and SSR rendering succeed cleanly", () => {
  for (let i = 0; i < 16; i++) {
    const q = qrQuestion(i);
    assert.ok(q.prompt && q.answer && q.hint && q.reason);
  }
  setParams(new URLSearchParams());
  const html = renderToStaticMarkup(createElement(load("@/app/linear-algebra/qr-factorization/page").default));
  assert.match(html, /<h1[^>]*>Gram–Schmidt and QR factorization<\/h1>/);
  assert.doesNotMatch(html, /katex-error|NaN|Infinity|DMNS|moodle|\.local-only/i);
});
