// Topic prerequisites, not enrolment rules. Each guide remains directly accessible.
export const foundationsPath = "/linear-algebra/start";
export const prerequisites: Record<string, string[]> = {
  vectors: [],
  span: ["vectors"],
  elimination: [],
  "free-variables": ["elimination"],
  reconstruction: ["free-variables"],
  "matrix-multiplication": ["vectors"],
  transpose: ["matrix-multiplication"],
  composition: ["matrix-multiplication", "span"],
  inverses: ["matrix-multiplication", "elimination"],
};

type Question = {
  prompt: string;
  choices: [string, string, string];
  correct: number;
  reasons: [string, string, string];
  solution: string;
};
type Skill = {
  name: string;
  guide: string;
  reminder: string;
  practice: [string, string];
  questions: [Question, Question];
};

export const skills: Skill[] = [
  {
    name: "Algebra", guide: "elimination",
    practice: ["Solve 3x − 2 = 5.", "Add 2 and divide by 3. This gives x = 7/3. Check that 3(7/3) − 2 = 5."],
    reminder: "Apply the same operation to both sides. Substitute your result in the original equation.",
    questions: [
      {
        prompt: "Solve x/2 − 3 = 1.",
        choices: ["2", "8", "−4"], correct: 1,
        reasons: ["Dividing 4 by 2 halves it again.", "You undid both operations.", "To cancel −3, add 3 to each side."],
        solution: "Adding 3 gives x/2 = 4. Double both sides to get x = 8. Check that 8/2 − 3 = 1.",
      },
      {
        prompt: "Solve (x + 1)/3 = −2.",
        choices: ["−7", "−5", "−9"], correct: 0,
        reasons: ["You undid the division before subtracting 1.", "Subtract 1 to undo the addition.", "The entire numerator is divided by 3."],
        solution: "Multiply by 3 to get x + 1 = −6. Subtract 1 to get −7. Indeed, (−7 + 1)/3 = −2.",
      },
    ],
  },
  {
    name: "Coordinates", guide: "vectors",
    practice: ["Find the move from (−1, 4) to (2, 0).", "Subtract the start from the finish to get (3, −4). This moves three right and four down."],
    reminder: "A displacement is the finish minus the start. Check it by adding it to the starting point.",
    questions: [
      {
        prompt: "A drone moves from (2, −1) to (−1, 3). Which vector describes its move?",
        choices: ["(−1, 3)", "(3, −4)", "(−3, 4)"], correct: 2,
        reasons: ["That is the destination.", "That would take the drone back.", "Both signed changes agree."],
        solution: "The changes are −1 − 2 = −3 and 3 − (−1) = 4. Adding (−3, 4) to (2, −1) gives (−1, 3).",
      },
      {
        prompt: "Start at (−3, 2) and move by (4, −5). Where do you land?",
        choices: ["(4, −5)", "(1, −3)", "(−7, 7)"], correct: 1,
        reasons: ["That is the change in position.", "You added corresponding components.", "That subtracts the move."],
        solution: "The new coordinates are −3 + 4 = 1 and 2 − 5 = −3.",
      },
    ],
  },
  {
    name: "Equations", guide: "free-variables",
    practice: ["Can x + y = 1 and −x − y = 1 both hold?", "Adding gives 0 = 2, so no solution exists. If the last constant were −1, every pair (t, 1 − t) would work."],
    reminder: "Reduce the whole equation. A row saying 0 = 0 adds no restriction. A row saying 0 = 1 rules out every solution.",
    questions: [
      {
        prompt: "Over the real numbers, how many pairs solve both x + 2y = 3 and 2x + 4y = 7?",
        choices: ["None", "Exactly one", "Infinitely many"], correct: 0,
        reasons: ["You spotted a contradiction.", "Two equations need not meet at one point.", "The left sides scale together, but the constants do not."],
        solution: "Double the first equation to get 2x + 4y = 6. Subtracting gives 0 = 1, so no pair works.",
      },
      {
        prompt: "Over the real numbers, how many pairs solve both x − y = 2 and 3x − 3y = 6?",
        choices: ["Exactly one", "None", "Infinitely many"], correct: 2,
        reasons: ["The second equation repeats the first.", "Subtracting three times the first gives 0 = 0.", "One variable can vary freely."],
        solution: "For every real t, the pair (2 + t, t) works. The second equation is three times the first.",
      },
    ],
  },
  {
    name: "Matrix products", guide: "matrix-multiplication",
    practice: ["Multiply the row [1, −2] by the column (3, 4).", "A 1 × 2 times a 2 × 1 gives a 1 × 1 matrix. Its entry is 1 × 3 − 2 × 4 = −5."],
    reminder: "A row and a column need the same number of entries. Multiply matching entries and add. For example, (2, 1) dotted with (3, −1) gives 6 − 1 = 5.",
    questions: [
      {
        prompt: "A has 3 rows and 2 columns. B has 2 rows and 4 columns. What is the shape of AB?",
        choices: ["2 × 2", "3 × 4", "4 × 3"], correct: 1,
        reasons: ["Two is the length of each dot product.", "You kept the outer dimensions.", "The rows come from the left factor."],
        solution: "Each of the 3 rows of A pairs with all 4 columns of B. Each output entry adds two products.",
      },
      {
        prompt: "If A is 2 × 3 and B is 4 × 2, which products exist?",
        choices: ["Only AB", "Both", "Only BA"], correct: 2,
        reasons: ["AB would pair 3 entries with 4.", "Matching outer dimensions do not make AB possible.", "You checked the inner dimensions twice."],
        solution: "BA pairs rows of length 2 with columns of length 2 and gives a 4 × 3 result. AB has incompatible inner dimensions.",
      },
    ],
  },
  {
    name: "Reasoning", guide: "inverses",
    practice: ["Find two inputs with equal outputs under (x, y) ↦ (x − y, 0).", "For example, (0, 0) and (1, 1) both give (0, 0). Adding the same number to both coordinates preserves their difference."],
    reminder: "One counterexample disproves an always claim. To rule out an inverse, show two different inputs with the same output.",
    questions: [
      {
        prompt: "A map sends (x, y) to (x + y, 0). Which pair proves that the original input cannot always be recovered?",
        choices: ["(1, 0) and (0, 1)", "(1, 0) and (1, 0)", "(0, 0) and (1, 1)"], correct: 0,
        reasons: ["You found a collision.", "The two inputs must differ.", "The sums are 0 and 2, so these outputs differ."],
        solution: "Both (1, 0) and (0, 1) give (1, 0). A single inverse cannot send that output back to both inputs.",
      },
      {
        prompt: "A map sends (x, y) to (0, 2y). Which pair proves it has no inverse?",
        choices: ["(0, 1) and (0, 2)", "(3, −1) and (0, −1)", "(1, 1) and (1, 1)"], correct: 1,
        reasons: ["Their second coordinates give different outputs.", "You changed a coordinate that the map discards.", "Repeating an input gives no evidence of lost information."],
        solution: "The distinct inputs (3, −1) and (0, −1) both give (0, −2). The output carries no information about x.",
      },
    ],
  },
];

export type Attempt = {choice: number | null; variant: 0 | 1};
export function evaluate(index: number, attempt: Attempt) {
  const question = skills[index].questions[attempt.variant];
  const {choice} = attempt;
  return {
    correct: choice === question.correct,
    explanation: (choice === null ? "" : question.reasons[choice] + " ") + question.solution,
  };
}

// Do not infer readiness from an incomplete set or treat a skip as a success.
export function reviewIndices(answers: Attempt[]) {
  return skills.flatMap((_, i) => answers[i] && evaluate(i, answers[i]).correct ? [] : [i]);
}
