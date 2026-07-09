const DEFAULT_EXPERIENCE = {
  level: "beginner",
  trainingAge: 1,
  ultraCount: 0,
  longestRace: 0,
};

export function normalizeAthleteProfileV2(profile = {}) {
  const physiology = profile.physiology ?? {};
  const experience = {
    ...DEFAULT_EXPERIENCE,
    ...(profile.experienceDeclared ?? {}),
    ...(profile.experience ?? {}),
    ...(profile.experienceEffective ?? {}),
  };
  const gutProfile = profile.gutProfile ?? profile._features?.gutProfile ?? {};
  const availability = profile.availability ?? profile._features?.profileV2?.availability ?? {};
  const injuryProfile = profile.injuryProfile ?? profile._features?.profileV2?.injuryProfile ?? {};
  const strengthProfile = profile.strengthProfile ?? profile._features?.profileV2?.strengthProfile ?? {};
  const footMorphology = profile.footMorphology ?? {};

  return {
    schemaVersion: profile.schemaVersion ?? "athlete_profile_legacy",
    physiology,
    weightKg: Number(physiology.weight ?? profile.weight ?? 65),
    experience,
    experienceLevel: experience.level ?? "beginner",
    availability: {
      maxSessionsPerWeek: numberOrNull(availability.maxSessionsPerWeek),
      maxWeekdayDurationMin: numberOrNull(availability.maxWeekdayDurationMin),
      maxWeekendDurationMin: numberOrNull(availability.maxWeekendDurationMin),
      unavailableDays: Array.isArray(availability.unavailableDays) ? availability.unavailableDays : [],
    },
    injuryProfile: {
      currentStatus: injuryProfile.currentStatus ?? "healthy",
      sensitivity: injuryProfile.sensitivity ?? "normal",
      watchAreas: Array.isArray(injuryProfile.watchAreas) ? injuryProfile.watchAreas : [],
    },
    gutProfile: {
      gelTolerance: gutProfile.gelTolerance ?? null,
      realFoodRaceOk: gutProfile.realFoodRaceOk ?? true,
      preferredSplit: gutProfile.preferredSplit ?? null,
      liquidCarbsOk: gutProfile.liquidCarbsOk ?? true,
      primaryFuelType: gutProfile.primaryFuelType ?? null,
      gutIssues: Array.isArray(gutProfile.gutIssues) ? gutProfile.gutIssues : [],
      sensitivity: gutProfile.sensitivity ?? inferGutSensitivity(gutProfile),
    },
    footMorphology,
    strengthProfile: {
      strengthAccess: strengthProfile.strengthAccess ?? null,
      priorityFocus: Array.isArray(strengthProfile.priorityFocus) ? strengthProfile.priorityFocus : [],
      targetSessionsPerWeek: numberOrNull(strengthProfile.targetSessionsPerWeek),
    },
    privacy: profile.privacy ?? {},
  };
}

export function buildProfileCompleteness(profile = {}) {
  const p = normalizeAthleteProfileV2(profile);
  const checks = [
    ["physiology", !!p.physiology.height && !!p.physiology.weight && !!p.physiology.age],
    ["experience", !!p.experience.level && p.experience.trainingAge != null],
    ["availability", p.availability.maxSessionsPerWeek != null],
    ["injury_health", !!p.injuryProfile.currentStatus],
    ["fueling_gut", !!p.gutProfile.gelTolerance || !!p.gutProfile.primaryFuelType],
    ["foot_gear", !!p.footMorphology.footWidth && !!p.footMorphology.archType],
    ["strength", !!p.strengthProfile.strengthAccess],
  ];
  const complete = checks.filter(([, ok]) => ok).map(([id]) => id);
  const missing = checks.filter(([, ok]) => !ok).map(([id]) => id);
  return {
    version: "profile_completeness_v1",
    score: Math.round((complete.length / checks.length) * 100),
    complete,
    missing,
    confidencePenalty: Math.min(18, missing.length * 3),
  };
}

export function buildFuelingAthleteInput(profile = {}, overrides = {}) {
  const p = normalizeAthleteProfileV2(profile);
  return {
    weight: p.weightKg,
    gutProfile: p.gutProfile,
    ultraCount: p.experience.ultraCount ?? 0,
    ...overrides,
  };
}

function numberOrNull(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function inferGutSensitivity(gut = {}) {
  const issues = Array.isArray(gut.gutIssues) ? gut.gutIssues.filter(issue => issue && issue !== "none") : [];
  if (gut.gelTolerance === "none" || issues.length >= 3) return "sensitive";
  if (gut.gelTolerance === "low" || issues.length > 0) return "moderate";
  return "normal";
}
