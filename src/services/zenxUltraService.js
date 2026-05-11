/**
 * ZenX Ultra — Intelligence Service Layer v1.0
 * Pure functions: deterministic engines (no side effects)
 * Firestore ops: all user data under /users/{uid}/ultra/
 */

import {
  doc, getDoc, setDoc, addDoc, collection,
  query, orderBy, limit, getDocs, serverTimestamp, updateDoc,
} from "firebase/firestore";
import { db } from "../firebase";

// ── Path helpers ──────────────────────────────────────────────────────────────
const userRef    = (uid) => doc(db, `users/${uid}`);
const profileRef = (uid) => doc(db, `users/${uid}/ultra/profile`);
const sessCol    = (uid) => collection(db, `users/${uid}/ultra/trainingSessions`);
const weekCol    = (uid) => collection(db, `users/${uid}/ultra/weeklySignals`);
const raceCol    = (uid) => collection(db, `users/${uid}/ultra/races`);
const predCol    = (uid) => collection(db, `users/${uid}/ultra/predictions`);

// ── USER ──────────────────────────────────────────────────────────────────────
export async function ensureUserDoc(uid, email, displayName, photoURL) {
  const ref  = userRef(uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, {
      uid, email, displayName, photoURL,
      products: { ultra: true, trade: false },
      preferences: { language: "vi", timezone: "Asia/Ho_Chi_Minh", unitSystem: "metric", theme: "dark" },
      onboardingCompleted: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastActiveAt: serverTimestamp(),
    });
  } else {
    await updateDoc(ref, { lastActiveAt: serverTimestamp() });
  }
}

// ── ATHLETE PROFILE ───────────────────────────────────────────────────────────
export async function getAthleteProfile(uid) {
  const snap = await getDoc(profileRef(uid));
  return snap.exists() ? snap.data() : null;
}

export async function saveAthleteProfile(uid, profileData) {
  const features = computeAthleteFeatures(profileData);
  await setDoc(profileRef(uid), {
    ...profileData,
    _features: features,
    updatedAt: serverTimestamp(),
  }, { merge: true });
  await updateDoc(userRef(uid), { onboardingCompleted: true, updatedAt: serverTimestamp() });
  return features;
}

// ── TRAINING SESSIONS ─────────────────────────────────────────────────────────
export async function addTrainingSession(uid, data) {
  const ref = await addDoc(sessCol(uid), {
    ...data,
    source: data.source ?? "manual",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function getRecentSessions(uid, count = 10) {
  const q    = query(sessCol(uid), orderBy("date", "desc"), limit(count));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

// ── WEEKLY SIGNALS ────────────────────────────────────────────────────────────
export async function saveWeeklySignal(uid, weekId, signalData) {
  const features = computeWeeklyFeatures(signalData);
  const ref      = doc(db, `users/${uid}/ultra/weeklySignals/${weekId}`);
  await setDoc(ref, {
    weekId, ...signalData, _features: features, computedAt: serverTimestamp(),
  }, { merge: true });
  return features;
}

export async function getRecentWeeklySignals(uid, count = 8) {
  const q    = query(weekCol(uid), orderBy("weekId", "desc"), limit(count));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

// ── RACES ─────────────────────────────────────────────────────────────────────
export async function addRace(uid, raceData) {
  const rsi = computeRSI(raceData.structure ?? {}, raceData.environment ?? {});
  const ref = await addDoc(raceCol(uid), {
    ...raceData,
    _rsi: { ...rsi, rsiVersion: "1.0", computedAt: serverTimestamp() },
    status: raceData.status ?? "target",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return { id: ref.id, rsi };
}

export async function getRaces(uid) {
  const q    = query(raceCol(uid), orderBy("raceDate", "asc"));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

// ── PREDICTIONS ───────────────────────────────────────────────────────────────
export async function savePrediction(uid, linkedRaceId, athleteFeatures, weeklyFeatures, rsi, envFeatures = {}) {
  const outputs = computePrediction(athleteFeatures, weeklyFeatures, rsi, envFeatures);
  const ref = await addDoc(predCol(uid), {
    triggeredBy: "manual",
    linkedRaceId,
    predictionDate: serverTimestamp(),
    inputs: { athleteFeatures, weeklyFeatures, rsi, envFeatures },
    outputs,
    predictionVersion: "1.0",
    modelType: "rule_based",
    confidenceScore: outputs.confidenceScore,
    createdAt: serverTimestamp(),
  });
  return { id: ref.id, outputs };
}

// ═══════════════════════════════════════════════════════════════════════════════
// INTELLIGENCE ENGINES — Pure deterministic functions
// ═══════════════════════════════════════════════════════════════════════════════

// ── 1. Athlete Profile Engine ─────────────────────────────────────────────────
export function computeAthleteFeatures(profile) {
  const phy = profile.physiology     ?? {};
  const exp = profile.experience     ?? {};
  const fm  = profile.footMorphology ?? {};
  const inj = profile.injuries       ?? [];

  const bmi      = phy.weight / ((phy.height / 100) ** 2) || 22;
  const bmiScore = bmi >= 18 && bmi <= 26 ? 100
    : bmi < 18 ? 60 : Math.max(40, 100 - (bmi - 26) * 5);

  const lvlMap   = { beginner: 0, intermediate: 20, advanced: 40, elite: 60 };
  const expScore = Math.min(100,
    (exp.trainingAge ?? 1) * 10 +
    (exp.ultraCount  ?? 0) * 5  +
    (lvlMap[exp.level] ?? 0)
  );

  const adaptationCapacityScore = Math.round(bmiScore * 0.3 + expScore * 0.7);

  const fatigueTolerance = Math.min(100, Math.round(
    30 + (exp.ultraCount ?? 0) * 4 +
    ({ beginner: 0, intermediate: 15, advanced: 30, elite: 45 }[exp.level ?? "beginner"])
  ));

  const experienceWeightFactor = parseFloat(Math.min(1,
    (exp.trainingAge ?? 1) / 10 * 0.4 +
    Math.min(1, (exp.ultraCount ?? 0) / 10) * 0.6
  ).toFixed(2));

  const activeInjuries       = inj.filter(i => !i.recoveredAt).length;
  const injuryRiskSensitivity = Math.min(100,
    activeInjuries * 25 +
    ({ beginner: 30, intermediate: 20, advanced: 10, elite: 5 }[exp.level ?? "beginner"])
  );

  const bodyMassImpactMultiplier = parseFloat(((phy.weight ?? 70) / 70).toFixed(2));

  const widthScore = { narrow: 85, standard: 100, wide: 75, "extra-wide": 60 }[fm.footWidth ?? "standard"] ?? 85;
  const archBonus  = { neutral: 10, flat: -5, high: 0 }[fm.archType ?? "neutral"] ?? 5;
  const footMorphologyFitIndex = Math.max(0, Math.min(100, widthScore + archBonus));

  return {
    adaptationCapacityScore,
    fatigueTolerance,
    experienceWeightFactor,
    injuryRiskSensitivity,
    bodyMassImpactMultiplier,
    footMorphologyFitIndex,
  };
}

// ── 2. Training Signal Engine ─────────────────────────────────────────────────
export function computeWeeklyFeatures(sig) {
  const {
    totalDistance = 0, totalVertical = 0, longestRunKm = 0,
    sessionCount = 0, hadBackToBack = false, hadNightRun = false,
    hadStrengthSession = false, fuelingConsistency = 0,
  } = sig;

  const weeklyLoadDensity            = Math.min(100, Math.round((totalDistance / 120) * 60 + (totalVertical / 3000) * 40));
  const verticalStressIndex          = Math.min(100, Math.round(totalVertical / 30));
  const longRunReadinessScore        = Math.min(100, Math.round((longestRunKm / 30) * 100));
  const backToBackExposureScore      = hadBackToBack ? 75 : 0;
  const nightRunAdaptationScore      = hadNightRun   ? 70 : 0;
  const fuelingConsistencyScore      = Math.min(100, Math.round(fuelingConsistency));
  const strengthSupportIndex         = hadStrengthSession ? 80 : 20;
  const technicalTerrainExposureScore= Math.min(100, sessionCount * 12);

  const overallWeeklyReadiness = Math.round(
    weeklyLoadDensity      * 0.25 +
    longRunReadinessScore  * 0.25 +
    verticalStressIndex    * 0.15 +
    fuelingConsistencyScore* 0.15 +
    strengthSupportIndex   * 0.10 +
    (hadNightRun   ? 5 : 0) +
    (hadBackToBack ? 5 : 0)
  );

  return {
    weeklyLoadDensity, verticalStressIndex, longRunReadinessScore,
    backToBackExposureScore, nightRunAdaptationScore,
    fuelingConsistencyScore, strengthSupportIndex,
    technicalTerrainExposureScore, overallWeeklyReadiness,
  };
}

// ── 3. Race Model Engine — RSI v1.0 ──────────────────────────────────────────
export function computeRSI(structure = {}, environment = {}) {
  const {
    distanceKm = 50, verticalGainM = 2000, technicalityIndex = 5,
    cutoffStructure = "moderate", nightExposurePercent = 0,
    altitudeMaxM = 1000, isMultiDay = false, checkpointCount = 5,
  } = structure;

  const {
    maxTempCelsius = 30, humidityPercent = 60, windExposure = "moderate",
  } = environment;

  const distScore = Math.min(100, Math.round(
    distanceKm <= 50  ? (distanceKm / 50) * 40
    : distanceKm <= 100 ? 40 + ((distanceKm - 50)  / 50)  * 30
    : distanceKm <= 200 ? 70 + ((distanceKm - 100) / 100) * 30
    : 100
  ));

  const vertPer100 = (verticalGainM / (distanceKm || 1)) * 100;
  const vertScore  = Math.min(100, Math.round(vertPer100 / 70));
  const techScore  = Math.round((technicalityIndex / 10) * 100);
  const cutoffScore= { relaxed: 20, moderate: 40, strict: 70, extreme: 100 }[cutoffStructure] ?? 40;
  const nightScore = Math.min(100, Math.round(nightExposurePercent * 1.5));

  const altScore = Math.min(100, Math.round(
    altitudeMaxM < 1000 ? 0
    : altitudeMaxM < 2000 ? ((altitudeMaxM - 1000) / 1000) * 20
    : altitudeMaxM < 3500 ? 20 + ((altitudeMaxM - 2000) / 1500) * 50
    : 70 + Math.min(30, ((altitudeMaxM - 3500) / 1500) * 30)
  ));

  const multiDayBonus = isMultiDay ? 15 : 0;

  const thermalStressIndex = Math.min(100, Math.round(
    Math.max(0, maxTempCelsius - 20) * 3 +
    (humidityPercent > 70 ? (humidityPercent - 70) * 0.5 : 0) +
    ({ sheltered: 10, moderate: 0, exposed: -5 }[windExposure] ?? 0)
  ));

  const checkpointComplexityIndex      = Math.min(100, checkpointCount * 8);
  const verticalDistributionComplexity = Math.min(100, Math.round((vertScore + techScore) / 2));

  const raceSeverityIndex = Math.min(100, Math.round(
    distScore   * 0.25 +
    vertScore   * 0.20 +
    techScore   * 0.15 +
    cutoffScore * 0.12 +
    nightScore  * 0.10 +
    thermalStressIndex * 0.10 +
    altScore    * 0.08 +
    multiDayBonus
  ));

  return {
    raceSeverityIndex,
    terrainTechnicalityIndex: techScore,
    checkpointComplexityIndex,
    cutoffPressureIndex: cutoffScore,
    nightExposureRatio: parseFloat((nightExposurePercent / 100).toFixed(2)),
    altitudeStressIndex: altScore,
    verticalDistributionComplexity,
    thermalStressIndex,
    _breakdown: { distScore, vertScore, techScore, cutoffScore, nightScore, altScore },
  };
}

// ── 4. Prediction Engine v1.0 ─────────────────────────────────────────────────
export function computePrediction(athleteFeatures = {}, weeklyFeatures = {}, rsi = {}, envFeatures = {}) {
  const {
    adaptationCapacityScore = 50, fatigueTolerance = 50,
    experienceWeightFactor = 0.5, injuryRiskSensitivity = 30,
  } = athleteFeatures;

  const {
    overallWeeklyReadiness = 40, weeklyLoadDensity = 40, longRunReadinessScore = 40,
  } = weeklyFeatures;

  const { raceSeverityIndex = 50, thermalStressIndex = 20 } = rsi;
  const { hydrationDemandMultiplier = 1 } = envFeatures;

  const readinessScore = Math.round(
    adaptationCapacityScore * 0.30 +
    overallWeeklyReadiness  * 0.35 +
    longRunReadinessScore   * 0.20 +
    fatigueTolerance        * 0.15
  );

  const difficulty = Math.round(
    raceSeverityIndex  * 0.70 +
    thermalStressIndex * 0.30 +
    (hydrationDemandMultiplier - 1) * 20
  );

  const rawProb = Math.max(5, Math.min(98,
    50 +
    (readinessScore - 50) * 0.8 +
    (50 - difficulty)     * 0.5 +
    experienceWeightFactor * 15  -
    injuryRiskSensitivity  * 0.2
  ));

  const finishProbabilityScore = Math.round(rawProb);
  const finishProbabilityBand  =
    finishProbabilityScore >= 85 ? "very_high" :
    finishProbabilityScore >= 70 ? "high"      :
    finishProbabilityScore >= 55 ? "good"      :
    finishProbabilityScore >= 40 ? "moderate"  : "low";

  const fatigueTrajectoryCurrent = Math.min(100, Math.round(100 - readinessScore + weeklyLoadDensity * 0.3));
  const fatigueTrajectoryRaceDay = Math.min(100, Math.round(fatigueTrajectoryCurrent + difficulty * 0.4));

  const riskEscalationSignal =
    finishProbabilityScore < 35 || injuryRiskSensitivity > 70 ? "critical" :
    finishProbabilityScore < 50 || fatigueTrajectoryRaceDay > 80 ? "warning" :
    finishProbabilityScore < 65 ? "watch" : "none";

  const riskFactors = [];
  if (raceSeverityIndex     > 75) riskFactors.push("high_race_severity");
  if (thermalStressIndex    > 60) riskFactors.push("heat_stress");
  if (longRunReadinessScore < 50) riskFactors.push("insufficient_long_run");
  if (injuryRiskSensitivity > 50) riskFactors.push("injury_sensitivity");
  if (weeklyLoadDensity     < 30) riskFactors.push("low_training_volume");
  if (fatigueTrajectoryRaceDay > 80) riskFactors.push("high_race_day_fatigue");

  const confidenceScore = Math.round(
    (Object.keys(weeklyFeatures).length > 2 ? 40 : 0) +
    (Object.keys(athleteFeatures).length > 2 ? 40 : 0) +
    (Object.keys(rsi).length > 2 ? 20 : 0)
  );

  return {
    finishProbabilityScore, finishProbabilityBand,
    fatigueTrajectoryCurrent, fatigueTrajectoryRaceDay,
    riskEscalationSignal, riskFactors, confidenceScore,
    _breakdown: { readinessScore, difficulty },
  };
}

// ── 5. Scoring Engine primitive ───────────────────────────────────────────────
export function normalizeScore(raw, min = 0, max = 100) {
  return Math.max(0, Math.min(100, Math.round(((raw - min) / (max - min)) * 100)));
}

// ── Utility: ISO week ID ──────────────────────────────────────────────────────
export function getWeekId(date = new Date()) {
  const d   = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const y0  = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const wk  = Math.ceil((((d - y0) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(wk).padStart(2, "0")}`;
}
