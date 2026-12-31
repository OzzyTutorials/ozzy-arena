import type { SeededRng } from "./prng";

interface RankDrillQuestion {
  id: number;
  kind: "classify" | "critical-k";
  prompt: string;
  tex: string;
  options?: ("0" | "1" | "∞")[];
  correctAnswer: string;
  rank: number;
  nullity: number;
  rrefTex: string;
  explanation: string;
}

export function generateRankQuestions(rng: SeededRng): RankDrillQuestion[] {
  const out: RankDrillQuestion[] = [];

  for (let i = 0; i < 5; i++) {
    if (i % 2 === 0) {
      // Classify 0 / 1 / ∞ solutions
      const mode = rng.pick(["0", "1", "∞"] as const);
      const a = rng.pick([1, 2, 3]);
      const b = rng.pick([-2, -1, 1, 2]);
      const mult = rng.pick([2, 3]);

      if (mode === "1") {
        const c = a * mult;
        const d = b * mult + rng.pick([-2, 1, 2]);
        const b1 = rng.int(-4, 4);
        const b2 = rng.int(-4, 4);
        out.push({
          id: i + 1,
          kind: "classify",
          prompt: "How many solutions does this linear system Ax = b have?",
          tex: `\\left[\\begin{array}{cc|c} ${a} & ${b} & ${b1} \\\\ ${c} & ${d} & ${b2} \\end{array}\\right]`,
          options: ["0", "1", "∞"],
          correctAnswer: "1",
          rank: 2,
          nullity: 0,
          rrefTex: `\\text{rank}(A) = 2,\\quad \\text{nullity}(A) = 0,\\quad \\det(A) = ${
            a * d - b * c
          } \\neq 0`,
          explanation:
            "Both columns are linearly independent (full rank 2), so the two lines intersect at exactly one point.",
        });
      } else if (mode === "0") {
        const c = a * mult;
        const d = b * mult;
        const b1 = rng.pick([1, 2, 3]);
        const b2 = b1 * mult + rng.pick([-2, 1, 3]);
        out.push({
          id: i + 1,
          kind: "classify",
          prompt: "How many solutions does this linear system Ax = b have?",
          tex: `\\left[\\begin{array}{cc|c} ${a} & ${b} & ${b1} \\\\ ${c} & ${d} & ${b2} \\end{array}\\right]`,
          options: ["0", "1", "∞"],
          correctAnswer: "0",
          rank: 1,
          nullity: 1,
          rrefTex: `R_2 - ${mult}R_1 \\implies \\begin{bmatrix} 0 & 0 & \\big| & ${
            b2 - mult * b1
          } \\end{bmatrix} \\text{ (Contradiction)}`,
          explanation: `Row 2 of A is ${mult}× Row 1, but ${b2} ≠ ${mult}×${b1}. The lines are parallel and never meet (b ∉ Col(A)).`,
        });
      } else {
        const c = a * mult;
        const d = b * mult;
        const b1 = rng.pick([-2, 1, 2, 3]);
        const b2 = b1 * mult;
        out.push({
          id: i + 1,
          kind: "classify",
          prompt: "How many solutions does this linear system Ax = b have?",
          tex: `\\left[\\begin{array}{cc|c} ${a} & ${b} & ${b1} \\\\ ${c} & ${d} & ${b2} \\end{array}\\right]`,
          options: ["0", "1", "∞"],
          correctAnswer: "∞",
          rank: 1,
          nullity: 1,
          rrefTex: `R_2 - ${mult}R_1 \\implies \\begin{bmatrix} 0 & 0 & \\big| & 0 \\end{bmatrix},\\quad \\text{rank}(A)=1,\\; \\text{nullity}(A)=1`,
          explanation: `Equation 2 is an exact ${mult}× multiple of Equation 1. The system has 1 free variable, giving infinitely many solutions along a line.`,
        });
      }
    } else {
      // Find critical k for infinite solutions
      const a = rng.pick([1, 2, 3]);
      const b = rng.pick([-3, -1, 2, 4]);
      const mult = rng.pick([2, 3, -2]);
      const b1 = rng.pick([1, 2, 3, -2]);
      const k = b1 * mult;
      out.push({
        id: i + 1,
        kind: "critical-k",
        prompt:
          "Find the exact value of k so that this rank-deficient system has INFINITELY MANY solutions (rather than 0 solutions).",
        tex: `\\left[\\begin{array}{cc|c} ${a} & ${b} & ${b1} \\\\ ${a * mult} & ${
          b * mult
        } & k \\end{array}\\right]`,
        correctAnswer: String(k),
        rank: 1,
        nullity: 1,
        rrefTex: `R_2 = ${mult}R_1 \\implies k = (${mult})(${b1}) = ${k}`,
        explanation: `Because row 2 of A equals ${mult}× row 1, consistency requires k = ${mult} × ${b1} = ${k}. Any other k yields 0 solutions.`,
      });
    }
  }
  return out;
}

interface DrillQuestion {
  id: number;
  kind: "det-visual" | "singularity-k" | "apply-vector";
  prompt: string;
  tex: string;
  matrix: { a: number; b: number; c: number; d: number };
  probe?: { x: number; y: number };
  answerLabel: string;
  correctValue: number;
  explanationTex: string;
  explanationText: string;
}

export function generateQuestions(rng: SeededRng): DrillQuestion[] {
  const questions: DrillQuestion[] = [];

  for (let i = 0; i < 5; i++) {
    const kindIndex = i % 3;
    if (kindIndex === 0) {
      // Visual signed determinant from basis vectors
      const a = rng.pick([-3, -2, -1, 1, 2, 3]);
      const b = rng.pick([-2, -1, 0, 1, 2]);
      const c = rng.pick([-2, -1, 0, 1, 2]);
      const d = rng.pick([-3, -2, -1, 1, 2, 3]);
      const det = a * d - b * c;
      questions.push({
        id: i + 1,
        kind: "det-visual",
        prompt:
          "Look at the transformed basis vectors î' (cyan) and ĵ' (green) below. Compute the signed determinant det(A).",
        tex: `\\hat{\\imath}' = \\begin{bmatrix} ${a} \\\\ ${c} \\end{bmatrix}, \\quad \\hat{\\jmath}' = \\begin{bmatrix} ${b} \\\\ ${d} \\end{bmatrix}`,
        matrix: { a, b, c, d },
        answerLabel: "det(A) =",
        correctValue: det,
        explanationTex: `\\det(A) = (${a})(${d}) - (${b})(${c}) = ${det}`,
        explanationText:
          det === 0
            ? "The columns are collinear, collapsing 2D space onto a 1D line (area = 0)."
            : det < 0
            ? `Area scales by |${det}| = ${Math.abs(det)}, and orientation reverses because det(A) < 0.`
            : `Area scales by ${det}× with orientation preserved.`,
      });
    } else if (kindIndex === 1) {
      // Find k so matrix is singular (det = 0)
      const scale = rng.pick([-2, 2, 3]);
      const a = rng.pick([1, 2, -1, -2]);
      const c = rng.pick([1, 2, 3, -1, -2]);
      const b = a * scale;
      const k = c * scale;
      questions.push({
        id: i + 1,
        kind: "singularity-k",
        prompt:
          "Find the exact value of k that causes rank collapse (det(A) = 0, making A non-invertible).",
        tex: `A = \\begin{bmatrix} ${a} & ${b} \\\\ ${c} & k \\end{bmatrix}`,
        matrix: { a, b, c, d: k },
        answerLabel: "k =",
        correctValue: k,
        explanationTex: `(${a})k - (${b})(${c}) = 0 \\implies k = ${k}`,
        explanationText: `When k = ${k}, column 2 equals ${scale} × column 1, collapsing the plane into a single line.`,
      });
    } else {
      // Compute first coordinate of Ax
      const a = rng.pick([-2, -1, 1, 2, 3]);
      const b = rng.pick([-2, -1, 1, 2]);
      const c = rng.pick([-1, 0, 1, 2]);
      const d = rng.pick([-2, 1, 2]);
      const x = rng.pick([-2, -1, 1, 2, 3]);
      const y = rng.pick([-2, -1, 1, 2]);
      const outX = a * x + b * y;
      questions.push({
        id: i + 1,
        kind: "apply-vector",
        prompt:
          "Compute the x-coordinate (first entry) of the transformed vector Ax.",
        tex: `A = \\begin{bmatrix} ${a} & ${b} \\\\ ${c} & ${d} \\end{bmatrix}, \\quad \\mathbf{x} = \\begin{bmatrix} ${x} \\\\ ${y} \\end{bmatrix}`,
        matrix: { a, b, c, d },
        probe: { x, y },
        answerLabel: "(Ax)₁ =",
        correctValue: outX,
        explanationTex: `A\\mathbf{x} = ${x}\\begin{bmatrix}${a}\\\\${c}\\end{bmatrix} + ${y}\\begin{bmatrix}${b}\\\\${d}\\end{bmatrix} = \\begin{bmatrix}${outX}\\\\${
          c * x + d * y
        }\\end{bmatrix}`,
        explanationText: `The first entry is a·x + b·y = (${a})(${x}) + (${b})(${y}) = ${outX}.`,
      });
    }
  }
  return questions;
}
