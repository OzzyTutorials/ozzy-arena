// Compare decimal values, allowing equivalent spellings such as .30 and 3e-1.
// A binary conversion that loses a significant digit could change a pivot.
function normalizedDecimal(raw: string) {
  const [mantissa, exponent = "0"] = raw.toLowerCase().split("e");
  const [whole, fraction = ""] = mantissa.replace(/^[+-]/, "").split(".");
  const digits = (whole + fraction).replace(/^0+/, "");
  if (!digits) return "0";
  const significant = digits.replace(/0+$/, "");
  const scale = Number(exponent) - fraction.length + digits.length - significant.length;
  return (mantissa.startsWith("-") ? "-" : "") + significant + "e" + scale;
}

export function readDecimal(raw: string): number | null {
  const text = raw.trim();
  if (text.length > 32 || !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) return null;
  const value = Number(text);
  return Number.isFinite(value) && normalizedDecimal(text) === normalizedDecimal(String(value)) ? value : null;
}

export function integerAnswer(raw: string, expected: number) {
  return Number.isSafeInteger(expected) && readDecimal(raw) === expected;
}

export function readNumbers(raw: string | null, count: number, limit: number): number[] | null {
  if (!raw || raw.length > count * 32) return null;
  const values = raw.split(",").map(readDecimal);
  return values.length === count && values.every((x): x is number =>
    x !== null && Math.abs(x) <= limit && (x === 0 || Math.abs(x) >= 1e-15)) ? values : null;
}

export function readSlider(raw: string | null, min: number, max: number, step: number, fallback: number) {
  const value = raw === null ? null : readDecimal(raw);
  if (value === null || value < min || value > max) return fallback;
  const position = (value - min) / step;
  return Math.abs(position - Math.round(position)) < 1e-8 ? value : fallback;
}

export function classroomPath(path: string, embed: boolean) {
  const [base, query] = path.split("?");
  const params = new URLSearchParams(query);
  if (embed) params.set("embed", "1");
  else params.delete("embed");
  return params.size ? base + "?" + params.toString() : base;
}

export function labReturnPath(path: string, from: string | undefined, stage: boolean, embed: boolean) {
  const query = new URLSearchParams(from);
  if (stage) query.set("stage", "1");
  else query.delete("stage");
  return classroomPath(path + "?" + query, embed);
}

// Accept legacy numeric lesson tokens, but always link to a known public topic.
export function lessonLink(lesson: string | null, stage: boolean, embed: boolean) {
  if (!lesson) return null;
  const week = lesson.split(",")[0];
  const title = week === "1" ? "vectors" : week === "2" ? "systems" : "transformations";
  const query = new URLSearchParams({topic:title});
  if (week === "1") {
    const values = readNumbers(lesson,4,3);
    if (!values?.every(Number.isInteger) || ![0,1].includes(values[3])) return null;
    query.set("coeff", values.slice(1,3).join(","));
    query.set("parallel", String(values[3]));
  } else if (lesson !== "2" && lesson !== "3") return null;
  if (stage) query.set("stage","1");
  return {title, href:classroomPath("/linear-algebra?" + query, embed)};
}
