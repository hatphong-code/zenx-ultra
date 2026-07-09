// ZenX Ultra — Gear Engine v1.1 (Shoes + Trail Poles)
import { clamp } from "../utils";
import { normalizeAthleteProfileV2 } from "./profileFeatureAdapter";

// ── Shoe features ─────────────────────────────────────────────────────────────
export function computeShoeFeatures(shoe = {}, athleteProfile = null) {
  const athlete = normalizeAthleteProfileV2(athleteProfile ?? {});
  const { lifecycle = {}, geometry = {}, terrainProfile = {} } = shoe;

  const km     = lifecycle.totalKm        ?? 0;
  const vertM  = lifecycle.totalVerticalM ?? 0;
  const target = lifecycle.targetLifespanKm ?? 700;

  // Vertical adds extra wear: 1000m vert ≈ 15km equivalent
  const effectiveKm = Math.round(km + (vertM / 1000) * 15);
  const shoeLifecycleRemainingScore = clamp(Math.round((1 - effectiveKm / target) * 100));

  const replacementWarningLevel =
    shoeLifecycleRemainingScore <=  0  ? "replace_now"  :
    shoeLifecycleRemainingScore <= 15  ? "replace_soon" :
    shoeLifecycleRemainingScore <= 30  ? "monitor"      : "ok";

  const terrainCompatibilityScore = Math.round(
    (terrainProfile.trailTechnical ?? 50) * 0.35 +
    (terrainProfile.mountain        ?? 50) * 0.30 +
    (terrainProfile.trailEasy       ?? 70) * 0.20 +
    (terrainProfile.mud             ?? 40) * 0.15
  );

  // Fit vs athlete foot morphology
  let fitSuitabilityScore = 75;
  if (athlete?.footMorphology) {
    const { footWidth, archType } = athlete.footMorphology;
    const widthMatrix = {
      narrow:       { narrow: 95, standard: 80, wide: 60, "extra-wide": 40 },
      standard:     { narrow: 70, standard: 95, wide: 85, "extra-wide": 65 },
      wide:         { narrow: 45, standard: 75, wide: 95, "extra-wide": 90 },
      "extra-wide": { narrow: 30, standard: 55, wide: 85, "extra-wide": 98 },
    };
    const shoeToebox = geometry.toebox ?? "standard";
    const wScore     = widthMatrix[footWidth]?.[shoeToebox] ?? 70;
    const archBonus  = archType === "flat" ? ((geometry.drop ?? 8) < 6 ? -10 : 5)
                     : archType === "high" ? ((geometry.drop ?? 8) > 6 ? -5  : 5) : 5;
    fitSuitabilityScore = clamp(wScore + archBonus);
  }

  const lugDepthRequirementIndex = clamp(Math.round((geometry.lugDepth ?? 3) / 6 * 100));
  const toeBoxSafetyScore        = { narrow: 70, standard: 85, wide: 95, "extra-wide": 100 }[geometry.toebox ?? "standard"] ?? 85;
  const raceReadinessFlag        = shoeLifecycleRemainingScore > 20 && fitSuitabilityScore > 70 && terrainCompatibilityScore > 60;

  return {
    fitSuitabilityScore:          Math.round(fitSuitabilityScore),
    terrainCompatibilityScore,
    shoeLifecycleRemainingScore,
    replacementWarningLevel,
    lugDepthRequirementIndex,
    toeBoxSafetyScore,
    raceReadinessFlag,
    effectiveKm,
    gearType: "shoe",
  };
}

// ── Trail Pole features ───────────────────────────────────────────────────────
export function computePoleFeatures(pole = {}, athleteProfile = null) {
  const athlete = normalizeAthleteProfileV2(athleteProfile ?? {});
  const { lifecycle = {}, specs = {} } = pole;

  const km     = lifecycle.totalKm        ?? 0;
  const vertM  = lifecycle.totalVerticalM ?? 0;
  const target = lifecycle.targetLifespanKm ?? 1200; // poles last longer than shoes

  // Tip wear: vert is primary wear factor for poles
  const effectiveKm  = Math.round(km + (vertM / 1000) * 25);
  const tipWearIndex = clamp(Math.round((effectiveKm / target) * 100)); // 0=new, 100=worn out
  const lifecycleRemainingScore = clamp(100 - tipWearIndex);

  const replacementWarningLevel =
    lifecycleRemainingScore <=  0  ? "replace_now"  :
    lifecycleRemainingScore <= 15  ? "replace_soon" :
    lifecycleRemainingScore <= 30  ? "monitor"      : "ok";

  // Pole suitability: match terrain + athlete weight
  const weight       = athlete.weightKg ?? 70;
  const weightFactor = weight > 80 ? 0.9 : weight < 55 ? 1.1 : 1.0;

  // Carbon poles better for lighter runners on technical terrain
  // Aluminum more durable for heavier runners
  const materialScore = {
    carbon:   specs.material === "carbon"   ? 95 : 75,
    aluminum: specs.material === "aluminum" ? 85 : 80,
  }[specs.material] ?? 80;

  const poleSuitabilityScore = clamp(Math.round(materialScore * weightFactor));

  // Adjustable poles better for variable terrain
  const terrainAdaptScore = specs.lengthType === "adjustable" ? 90 : 70;

  const raceReadinessFlag = lifecycleRemainingScore > 20 && poleSuitabilityScore > 65;

  return {
    poleSuitabilityScore,
    tipWearIndex,
    lifecycleRemainingScore,
    replacementWarningLevel,
    terrainAdaptScore,
    raceReadinessFlag,
    effectiveKm,
    gearType: "pole",
  };
}

// ── Warning message helper ────────────────────────────────────────────────────
export function getWarningMessage(level, t) {
  const map = {
    replace_now:  t.gear.replaceNow,
    replace_soon: t.gear.replaceSoon,
    monitor:      t.gear.monitor,
  };
  return map[level] ?? null;
}

export function computeGearRotationAdvisor({ shoes = [], poles = [], race = null, athleteProfile = null } = {}) {
  const raceTechnicality = Number(race?.structure?.technicalityIndex ?? race?._rsi?.technicalityIndex ?? 5);
  const raceTerrain = raceTechnicality >= 7 ? "trailTechnical" : raceTechnicality >= 4 ? "mountain" : "trailEasy";
  const shoeRankings = shoes.filter(shoe => !shoe.lifecycle?.isRetired).map(shoe => {
    const features = computeShoeFeatures(shoe, athleteProfile);
    const terrainScore = Number(shoe.terrainProfile?.[raceTerrain] ?? features.terrainCompatibilityScore);
    const raceFitScore = clamp(Math.round(terrainScore * .4 + features.fitSuitabilityScore * .3 + features.shoeLifecycleRemainingScore * .3));
    const purchasePrice = Number(shoe.purchase?.price ?? shoe.purchasePrice);
    const costPerKm = Number.isFinite(purchasePrice) && purchasePrice > 0 && features.effectiveKm > 0 ? Math.round((purchasePrice / features.effectiveKm) * 100) / 100 : null;
    return {
      id:shoe.id, name:[shoe.brand, shoe.model].filter(Boolean).join(" "), gearType:"shoe",
      raceFitScore, lifecycleRemaining:features.shoeLifecycleRemainingScore,
      eligibleForRace:features.shoeLifecycleRemainingScore > 20 && raceFitScore >= 60,
      replacementIntent:features.shoeLifecycleRemainingScore <= 20,
      costPerKm,
    };
  }).sort((a, b) => b.raceFitScore - a.raceFitScore);
  const poleRankings = poles.filter(pole => !pole.lifecycle?.isRetired).map(pole => {
    const features = computePoleFeatures(pole, athleteProfile);
    return {
      id:pole.id, name:[pole.brand, pole.model].filter(Boolean).join(" "), gearType:"pole",
      raceFitScore:clamp(features.poleSuitabilityScore * .65 + features.lifecycleRemainingScore * .35),
      lifecycleRemaining:features.lifecycleRemainingScore,
      eligibleForRace:features.raceReadinessFlag,
      replacementIntent:features.lifecycleRemainingScore <= 20,
    };
  }).sort((a, b) => b.raceFitScore - a.raceFitScore);
  return {
    version:"gear_rotation_v1",
    raceId:race?.id ?? null,
    primaryShoe:shoeRankings.find(item => item.eligibleForRace) ?? null,
    backupShoe:shoeRankings.filter(item => item.eligibleForRace)[1] ?? null,
    primaryPole:poleRankings.find(item => item.eligibleForRace) ?? null,
    shoeRankings,
    poleRankings,
    replacementIntents:[...shoeRankings, ...poleRankings].filter(item => item.replacementIntent),
  };
}
