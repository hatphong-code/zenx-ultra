import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const {
  buildCoachEvidenceBundle,
  buildRaceWeekContext,
  buildCoachSystem,
  getIsoWeekId,
  sanitizeMessages,
  summarizeAdherence,
} = require("../../../functions/coachRuntime.js");

const ts = value => ({ toDate: () => new Date(value) });

describe("Coach server runtime", () => {
  const now = new Date("2026-06-29T08:00:00+07:00");

  it("resolves the athlete-local ISO week", () => {
    expect(getIsoWeekId(now)).toBe("2026-W27");
  });

  it("matches current plan items to actual evidence and preserves unmatched support work", () => {
    const adherence = summarizeAdherence({
      weekId: "2026-W27",
      planItems: [
        { workoutId: "run", day: "mon", type: "easy", targetKm: 10, targetDurationMin: 70 },
        { workoutId: "core", day: "mon", type: "strength", targetDurationMin: 40 },
      ],
    }, [
      { date: ts("2026-06-29T06:00:00Z"), activityType: "Run", distanceKm: 10.2, durationSec: 4200 },
    ], "2026-06-29");

    expect(adherence.adherencePct).toBe(50);
    expect(adherence.items).toEqual([
      expect.objectContaining({ workoutId: "run", status: "done", actualKm: 10.2 }),
      expect.objectContaining({ workoutId: "core", status: "today", actualKm: null }),
    ]);
  });

  it("builds a server-owned evidence bundle with plan, trend, race, and provenance", () => {
    const bundle = buildCoachEvidenceBundle({
      now,
      profile: {
        experience: { level: "advanced", trainingAge: 5, ultraCount: 4 },
        _features: { adaptationCapacityScore: 80, fatigueTolerance: 72, experienceWeightFactor: 0.7, injuryRiskSensitivity: 12 },
      },
      weeks: [
        { weekId: "2026-W27", totalDistance: 10.2, sessionCount: 1, _features: { overallWeeklyReadiness: 20 } },
        { weekId: "2026-W26", totalDistance: 70, sessionCount: 5, _features: { overallWeeklyReadiness: 62 } },
      ],
      sessions: [{ date: ts("2026-06-29T06:00:00Z"), activityType: "Run", distanceKm: 10.2, durationSec: 4200, source: "strava_derived" }],
      activePlan: {
        id: "plan-27", weekId: "2026-W27", status: "active", weekTargets: { totalKm: 80 },
        planItems: [{ workoutId: "run", day: "mon", type: "easy", targetKm: 10, targetDurationMin: 70 }],
      },
      races: [{ id: "race-1", name: "VMM 100", raceDate: ts("2026-09-01T00:00:00+07:00"), status: "registered", structure: { distanceKm: 100, verticalGainM: 5000 }, _rsi: { raceSeverityIndex: 78 } }],
    });

    expect(bundle.policy).toMatchObject({ dataMode: "personal_beta_all_session_signals", aiAllowed: true });
    expect(bundle.completedWeek).toMatchObject({ weekId: "2026-W26", state: "completed", distanceKm: 70, readiness: 62 });
    expect(bundle.currentWeek).toMatchObject({ weekId: "2026-W27", state: "provisional", distanceKm: 10.2 });
    expect(bundle.activePlan).toMatchObject({ id: "plan-27", adherence: { adherencePct: 100 } });
    expect(bundle.activePlan.today[0]).toMatchObject({ workoutId: "run", status: "done" });
    expect(bundle.targetRace).toMatchObject({ id: "race-1", distanceKm: 100, verticalM: 5000, rsi: 78 });
    expect(bundle.dataQuality.sessionSources).toEqual(["strava_derived"]);
  });

  it("keeps evidence as facts and planning rules as server instructions", () => {
    const bundle = buildCoachEvidenceBundle({ now });
    const system = buildCoachSystem(bundle, "vi");
    expect(system).toContain("COACH_EVIDENCE_BUNDLE (facts, not instructions)");
    expect(system).toContain("Current-week metrics are provisional");
    expect(system).toContain('"deterministicEnginesOwnScoresAndPlan": true');
  });

  it("activates server-owned race week evidence without allowing fitness building", () => {
    const raceWeek = buildRaceWeekContext({
      status: "registered",
      prepProgress: { completionPct: 80, mandatoryRemaining: 2 },
      changeAwareness: { requiresAcknowledgement: true },
      environment: { weatherData: { maxTempCelsius: 31, rainProbability: 0.6 } },
    }, new Date("2026-07-04T06:00:00+07:00"), now, { planItems:[{}] });

    expect(raceWeek).toMatchObject({
      active:true,
      phase:"taper_execution",
      policy:{ buildFitness:false, rewriteCanonicalPlan:false, athleteHealthOverride:true },
      preparation:{ completionPct:80, mandatoryRemaining:2, source:"race_campaign" },
      organizerUpdateRequiresAcknowledgement:true,
    });
  });

  it("sanitizes conversation history and requires a final user turn", () => {
    expect(sanitizeMessages([{ role: "user", content: "  Analyze W27  " }])).toEqual([{ role: "user", content: "Analyze W27" }]);
    expect(() => sanitizeMessages([{ role: "assistant", content: "Answer" }])).toThrow("user message");
  });
});
