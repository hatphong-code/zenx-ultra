import { describe, expect, it } from "vitest";
import { assessAthleteLevel, buildMacroPlan, getMacroWeekForWeekId, recalibrateMacroPlan } from "./macroPlanEngine";

const ADVANCED_HISTORY = [
  { weekId: "2026-W24", totalDistance: 50, totalVertical: 900, longestRunKm: 18 },
  { weekId: "2026-W23", totalDistance: 58, totalVertical: 1500, longestRunKm: 24 },
  { weekId: "2026-W22", totalDistance: 64, totalVertical: 2400, longestRunKm: 28 },
  { weekId: "2026-W21", totalDistance: 52, totalVertical: 1300, longestRunKm: 20 },
  { weekId: "2026-W20", totalDistance: 70, totalVertical: 2800, longestRunKm: 30 },
];

const RACES = [
  {
    id: "vmm70",
    name: "VMM 70K",
    status: "completed",
    structure: { distanceKm: 70, verticalGainM: 3500 },
  },
  {
    id: "dalat100",
    name: "Dalat Ultra 100K",
    status: "completed",
    structure: { distanceKm: 100, verticalGainM: 4200 },
  },
  {
    id: "ccc",
    name: "UTMB CCC",
    status: "target",
    raceDate: new Date(2026, 8, 6),
    structure: { distanceKm: 100, verticalGainM: 6100 },
  },
];

describe("assessAthleteLevel", () => {
  it("uses real race and training evidence over an understated self level", () => {
    const assessment = assessAthleteLevel({
      athlete: { experience: { level: "Intermediate" } },
      weeklySignals: ADVANCED_HISTORY,
      races: RACES,
    });

    expect(assessment.selfDeclaredLevel).toBe("intermediate");
    expect(assessment.planningLevel).toBe("advanced");
    expect(assessment.confidence).toBeGreaterThanOrEqual(55);
    expect(assessment.mismatch).toBe("under_declared");
    expect(assessment.flags).toContain("hundred_k_finisher");
    expect(assessment.basis.peakWeeklyKm).toBe(70);
  });

  it("stays conservative when a claimed advanced athlete lacks enough evidence", () => {
    const assessment = assessAthleteLevel({
      athlete: { experience: { level: "Advanced" } },
      weeklySignals: [{ weekId: "2026-W24", totalDistance: 18, totalVertical: 120, longestRunKm: 7 }],
      races: [],
    });

    expect(assessment.planningLevel).not.toBe("advanced");
    expect(assessment.flags).toContain("needs_more_data");
    expect(assessment.flags).toContain("self_level_overstated");
  });
});

describe("buildMacroPlan", () => {
  it("builds a race-oriented macro trajectory instead of isolated weekly guesses", () => {
    const levelAssessment = assessAthleteLevel({
      athlete: { experience: { level: "Intermediate" }, trainingPreferences: { preferredLongRunDay: "sun" } },
      weeklySignals: ADVANCED_HISTORY,
      races: RACES,
    });
    const macro = buildMacroPlan({
      athlete: { experience: { level: "Intermediate" }, trainingPreferences: { preferredLongRunDay: "sun" } },
      weeklySignals: ADVANCED_HISTORY,
      races: RACES,
      targetRace: RACES[2],
      levelAssessment,
      startWeekId: "2026-W25",
      maxWeeks: 12,
    });

    expect(macro.version).toBe("macro_plan_v1");
    expect(macro.planningLevel).toBe("advanced");
    expect(macro.weeks).toHaveLength(12);
    expect(macro.strategy.preferredLongRunDay).toBe("sun");
    expect(macro.strategy.peakWeeklyKm).toBeGreaterThan(macro.strategy.baselineKm);
    expect(macro.strategy.peakWeeklyVertM).toBeGreaterThan(macro.strategy.baselineVertM);
    expect(macro.weeks.some(w => w.phase === "Recovery")).toBe(true);
    expect(macro.weeks.some(w => w.phase === "Peak")).toBe(true);
    expect(macro.weeks.at(-1).phase).toBe("Taper");
    expect(Math.max(...macro.weeks.map(w => w.plannedVertM))).toBeGreaterThan(2000);
  });

  it("can resolve the tactical macro week for weekly plan generation", () => {
    const macro = buildMacroPlan({
      athlete: { experience: { level: "Advanced" } },
      weeklySignals: ADVANCED_HISTORY,
      races: RACES,
      targetRace: RACES[2],
      startWeekId: "2026-W25",
      maxWeeks: 8,
    });

    const week = getMacroWeekForWeekId(macro, "2026-W28");
    expect(week.weekId).toBe("2026-W28");
    expect(week.phase).toBe("Recovery");
    expect(week.plannedKm).toBeLessThan(macro.weeks[2].plannedKm);
  });

  it("recalibrates the full cycle without mutating the source plan", () => {
    const macro = buildMacroPlan({
      athlete: { experience: { level: "Advanced" } },
      weeklySignals: ADVANCED_HISTORY,
      races: RACES,
      targetRace: RACES[2],
      startWeekId: "2026-W25",
      maxWeeks: 12,
    });
    const revised = recalibrateMacroPlan(macro, {
      signals: ["more_volume", "more_vert", "longer_long_runs", "more_recovery", "longer_taper"],
      note: "Build a more specific CCC cycle.",
    });

    expect(revised.version).toBe("macro_plan_v2");
    expect(revised.weeks).toHaveLength(macro.weeks.length);
    expect(revised.strategy.peakWeeklyKm).toBeGreaterThan(macro.strategy.peakWeeklyKm);
    expect(revised.strategy.peakWeeklyVertM).toBeGreaterThan(macro.strategy.peakWeeklyVertM);
    expect(Math.max(...revised.weeks.map(w => w.longRunKm))).toBeGreaterThan(Math.max(...macro.weeks.map(w => w.longRunKm)));
    expect(revised.weeks.filter(w => w.phase === "Recovery").length).toBeGreaterThanOrEqual(macro.weeks.filter(w => w.phase === "Recovery").length);
    expect(revised.weeks.at(-2).phase).toBe("Taper");
    expect(macro.version).toBe("macro_plan_v1");
  });
});
