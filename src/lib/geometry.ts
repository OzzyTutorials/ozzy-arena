import type {Pair} from "@/lib/linear";
import {createRng} from "@/lib/prng";

export const geometryPath = "/linear-algebra/inner-products";

export function innerProduct([a, b]: Pair, [x, y]: Pair, weight = 1) {
  return a * x + weight * b * y;
}

// Exact products and classifications for the workshop's integer coordinates and weights.
export function compareVectors(u: Pair, v: Pair, weight: number) {
  if (!Number.isInteger(weight) || weight < 1 || weight > 4) {
    throw new RangeError("Choose a vertical weight from 1 to 4.");
  }
  const dot = innerProduct(u, v, weight);
  const uSquared = innerProduct(u, u, weight);
  const vSquared = innerProduct(v, v, weight);
  const difference: Pair = [u[0] - v[0], u[1] - v[1]];
  const sum: Pair = [u[0] + v[0], u[1] + v[1]];
  const distanceSquared = innerProduct(difference, difference, weight);
  const area = u[0] * v[1] - u[1] * v[0];
  const bothNonzero = uSquared !== 0 && vSquared !== 0;
  return {
    dot, uSquared, vSquared, distanceSquared,
    sumSquared: innerProduct(sum, sum, weight),
    boundSquared: uSquared * vSquared,
    cauchyEquality: area === 0,
    triangleEquality: area === 0 && dot >= 0,
    orthogonal: dot === 0,
    cosine: bothNonzero ? Math.max(-1, Math.min(1, dot / Math.sqrt(uSquared * vSquared))) : null,
    degrees: bothNonzero ? Math.atan2(Math.sqrt(weight) * Math.abs(area), dot) * 180 / Math.PI : null,
  };
}

export function norms([x, y]: Pair) {
  const a = Math.abs(x), b = Math.abs(y);
  return {one: a + b, twoSquared: a * a + b * b, infinity: Math.max(a, b)};
}

export function geometryQuestion(index: number) {
  const rng = createRng("geometry-" + index);
  const a = rng.int(1, 5), b = rng.int(1, 5), w = rng.int(2, 4);
  const u: Pair = [a, -b], v: Pair = [b, a];
  const pair = "(" + a + ", −" + b + ")";
  const other = "(" + b + ", " + a + ")";
  const data = compareVectors(u, v, w);
  switch (index % 5) {
    case 0:
      return {prompt: "Find the dot product of " + pair + " and " + other + ".",
        answer: "0", hint: "Multiply matching entries and add the signed products.",
        reason: "The products " + a*b + " and −" + a*b + " cancel. The two nonzero vectors meet at a right angle."};
    case 1:
      return {prompt: "Using ⟨u,v⟩ = u₁v₁ + " + w + "u₂v₂, find the squared length of " + pair + ".",
        answer: String(data.uSquared), hint: "Evaluate the inner product of the vector with itself.",
        reason: a+"² + "+w+" · "+b+"² = "+data.uSquared+". The length is the square root of this value."};
    case 2:
      return {prompt: "Find the squared Euclidean distance between " + pair + " and " + other + ".",
        answer: String(compareVectors(u,v,1).distanceSquared), hint: "Subtract coordinates first, then square each difference.",
        reason: "The difference has coordinates ("+(a-b)+", "+(-b-a)+"). Its squared length is the sum of those two squares."};
    case 3:
      return {prompt: "What is the L¹ norm of " + pair + "?",
        answer: String(norms(u).one), hint: "Add the absolute values of the entries.",
        reason: "Moving along the two axes takes "+a+" + "+b+" units in total."};
    default:
      return {prompt: "What is the L∞ norm of " + pair + "?",
        answer: String(norms(u).infinity), hint: "Compare the sizes of the entries using their absolute values.",
        reason: "The largest absolute entry is "+norms(u).infinity+"."};
  }
}
