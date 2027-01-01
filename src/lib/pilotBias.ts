import {BIAS_VARIANCE_PRESETS,type BiasVariancePresetId} from "@/lib/biasVariance";
import {readDecimal,readSlider} from "@/lib/classroom";
type CvFocus="leaky"|"clean"|"both";
function isPresetId(val: string | null): val is BiasVariancePresetId {
  return (
    val !== null &&
    Object.prototype.hasOwnProperty.call(BIAS_VARIANCE_PRESETS, val)
  );
}
export function readExperiment(query: URLSearchParams) {
  const rawPreset = query.get("preset");
  const presetId: BiasVariancePresetId = isPresetId(rawPreset)
    ? rawPreset
    : "overfit-wiggly";
  const base = BIAS_VARIANCE_PRESETS[presetId];

  const degree = Math.round(readSlider(query.get("deg"), 0, 11, 1, base.degree));
  const sampleN = Math.round(readSlider(query.get("n"), 6, 32, 1, base.sampleN));
  const noiseSd = readSlider(query.get("sigma"), 0, 0.8, 0.05, base.noiseSd);
  const rawLambda = readDecimal(query.get("lambda") ?? "");
  const ridgeLambda =
    rawLambda !== null && rawLambda >= 0 && rawLambda <= 5
      ? Number(rawLambda.toFixed(3))
      : base.ridgeLambda;

  const cvN = Math.round(readSlider(query.get("cvN"), 24, 56, 4, base.nSamples));
  const nNoiseFeatures = Math.round(
    readSlider(query.get("p"), 15, 120, 5, base.nNoiseFeatures)
  );
  const topK = Math.round(readSlider(query.get("topK"), 2, 12, 1, base.topK));
  const folds = Math.round(readSlider(query.get("folds"), 3, 8, 1, base.folds));

  const rawView = query.get("cvView");
  const cvFocus: CvFocus =
    rawView === "leaky" || rawView === "clean" || rawView === "both"
      ? rawView
      : "both";

  const rawSeed = query.get("seed");
  const seed =
    rawSeed && /^[a-z0-9_-]{1,20}$/i.test(rawSeed) ? rawSeed : "bv1";

  return {
    leakage:query.has("mode")?query.get("mode")==="leakage":base.mode==="cv",
    presetId,
    degree,
    sampleN,
    noiseSd,
    ridgeLambda,
    cvN,
    nNoiseFeatures,
    topK,
    folds,
    cvFocus,
    seed,
    stageMode: query.get("stage") === "1",
    embed: query.get("embed") === "1",
  };
}