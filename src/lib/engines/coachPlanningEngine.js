import { assessPlanExecution } from "./executionAssessmentEngine";
import { assessAthleteLevel, buildMacroPlan, getMacroWeekForWeekId, recalibrateMacroPlan } from "./macroPlanEngine";
import { buildWeeklyPlanBlueprint } from "./planEngine";
import { buildRacePlanningCalendar } from "./multiRacePlanningEngine";
import { applyPostRaceTransitionToMacroPlan, applyPostRaceTransitionToWeeklyBlueprint } from "./postRaceTransitionEngine";
import { normalizeAthleteProfileV2 } from "./profileFeatureAdapter";
import { getRacePlanningStatus } from "../domain/raceCampaign";

export function buildCoachPlanningModule({
  athlete = null,
  weekly = null,
  weeklySignals = [],
  sessionSignals = [],
  races = [],
  targetRace = null,
  targetWeekId,
  blockResult = null,
  coachPreferences = null,
  planningContext = null,
  activePlan = null,
  macroPlanOverride = null,
  postRaceTransition = null,
  maxWeeks = 16,
} = {}) {
  if (!targetWeekId) {
    throw new Error("targetWeekId is required to build a coach planning module");
  }

  const engineAthlete = athlete
    ? { ...athlete, experience: normalizeAthleteProfileV2(athlete).experience }
    : null;
  const race = targetRace ?? selectTargetRace(races);
  const planningCalendar = buildRacePlanningCalendar({ races, primaryRace: race });
  const completedWeeklySignals = (weeklySignals ?? []).filter(w => w?.weekId && w.weekId !== targetWeekId);
  const levelAssessment = assessAthleteLevel({
    athlete: engineAthlete,
    weeklySignals: completedWeeklySignals,
    sessionSignals,
    races,
  });
  const canReuseMacro = macroPlanOverride?.weeks?.some(week => week.weekId === targetWeekId);
  const baseMacroPlan = canReuseMacro
    ? {
        ...macroPlanOverride,
        levelAssessment,
        planningLevel: levelAssessment.planningLevel,
      }
    : buildMacroPlan({
        athlete: engineAthlete,
        weeklySignals: completedWeeklySignals,
        sessionSignals,
        races,
        targetRace: race,
        levelAssessment,
        startWeekId: targetWeekId,
        maxWeeks,
      });
  const macroSignals = planningContextToMacroSignals(planningContext);
  const existingRevisionSignals = [...new Set(baseMacroPlan?.revision?.signals ?? [])].sort();
  const requestedRevisionSignals = [...macroSignals].sort();
  const alreadyCalibratedFromSameIntake =
    existingRevisionSignals.length === requestedRevisionSignals.length &&
    existingRevisionSignals.every((signal, index) => signal === requestedRevisionSignals[index]);
  const chatRevisedMacroPlan = macroSignals.length && !alreadyCalibratedFromSameIntake
    ? recalibrateMacroPlan(baseMacroPlan, {
        signals: macroSignals,
        note: planningContext?.goalNote ?? "Calibrated from AI Coach planning intake.",
      })
    : null;
  const unconstrainedMacroPlan = chatRevisedMacroPlan
    ? {
        ...chatRevisedMacroPlan,
        strategy: {
          ...(chatRevisedMacroPlan.strategy ?? {}),
          preferredLongRunDay: planningContext?.preferredLongRunDay ?? baseMacroPlan.strategy?.preferredLongRunDay,
          chatPlanningContext: planningContext,
        },
      }
    : baseMacroPlan;
  const macroPlan = applyPostRaceTransitionToMacroPlan(unconstrainedMacroPlan, postRaceTransition);
  const macroWeek = getMacroWeekForWeekId(macroPlan, targetWeekId) ?? macroPlan.weeks?.[0] ?? null;
  const executionAssessment = activePlan?.planItems?.length
    ? assessPlanExecution({
        planItems: activePlan.planItems,
        weekId: activePlan.weekId ?? targetWeekId,
        sessionSignals,
      })
    : null;
  const baseWeeklyBlueprint = buildWeeklyPlanBlueprint({
    athlete: engineAthlete,
    weekly,
    weeklySignals: completedWeeklySignals,
    blockResult,
    targetRace: race,
    targetWeekId,
    sessionSignals,
    coachPreferences,
    planningContext,
    macroWeek,
    levelAssessment,
    executionAssessment,
  });
  const weeklyBlueprint = applyPostRaceTransitionToWeeklyBlueprint(baseWeeklyBlueprint, postRaceTransition);

  return {
    version: "coach_planning_module_v3",
    status: "draft",
    targetWeekId,
    targetRace: macroPlan.targetRace,
    planningCalendar,
    postRaceTransition,
    levelAssessment,
    macroPlan,
    currentMacroWeek: macroWeek,
    executionAssessment,
    weeklyBlueprint,
    relationship: buildWeekRelationship({ macroWeek, weeklyBlueprint }),
    timeline: buildTimeline(macroPlan, targetWeekId),
    rationale: buildRationale({ macroPlan, macroWeek, weeklyBlueprint, levelAssessment, executionAssessment, planningCalendar, postRaceTransition }),
    contracts: {
      parent: "macroPlan",
      child: "weeklyBlueprint",
      grandchild: "planItems",
      sourceOfTruth: "deterministic_engine",
      seasonParent: "planningCalendar",
      transitionGuardrail: "postRaceTransition",
    },
  };
}

function planningContextToMacroSignals(context) {
  if (!context || typeof context !== "object") return [];
  const signals = [];
  if (context.volumePreference === "more") signals.push("more_volume");
  if (context.volumePreference === "less") signals.push("less_volume");
  if (context.verticalPreference === "more") signals.push("more_vert");
  if (context.verticalPreference === "less") signals.push("less_vert");
  if (context.recoveryPreference === "more") signals.push("more_recovery");
  if (context.currentPainOrIllness) signals.push("less_volume", "more_recovery");
  return [...new Set(signals)];
}

function buildWeekRelationship({ macroWeek, weeklyBlueprint }) {
  const targets = weeklyBlueprint?.weekTargets ?? {};
  const macroKm = num(macroWeek?.plannedKm, 0);
  const macroVertM = num(macroWeek?.plannedVertM, 0);
  const weeklyKm = num(targets.totalKm, 0);
  const weeklyVertM = num(targets.totalVertM, 0);
  return {
    macroWeekId: macroWeek?.weekId ?? weeklyBlueprint?.targetWeekId ?? null,
    macroPhase: macroWeek?.phase ?? macroWeek?.block ?? weeklyBlueprint?.block ?? "Base",
    weeklyPlanRole: describeWeeklyRole(macroWeek, weeklyBlueprint),
    macroTargetKm: round1(macroKm),
    adjustedTargetKm: round1(weeklyKm),
    kmDelta: round1(weeklyKm - macroKm),
    kmDeltaPct: macroKm > 0 ? Math.round(((weeklyKm - macroKm) / macroKm) * 100) : 0,
    macroTargetVertM: Math.round(macroVertM),
    adjustedTargetVertM: Math.round(weeklyVertM),
    vertDeltaM: Math.round(weeklyVertM - macroVertM),
    vertDeltaPct: macroVertM > 0 ? Math.round(((weeklyVertM - macroVertM) / macroVertM) * 100) : 0,
    adjustmentDirection: weeklyKm > macroKm * 1.04
      ? "above_macro"
      : weeklyKm < macroKm * 0.96
      ? "below_macro"
      : "on_macro",
  };
}

function buildTimeline(macroPlan, targetWeekId) {
  const weeks = macroPlan?.weeks ?? [];
  const currentIndex = Math.max(0, weeks.findIndex(w => w.weekId === targetWeekId));
  const windowStart = Math.max(0, currentIndex - 1);
  const windowEnd = Math.min(weeks.length, currentIndex + 4);
  return {
    totalWeeks: weeks.length,
    currentIndex,
    currentMacroWeek: weeks[currentIndex]?.macroWeek ?? 1,
    weeksToRace: macroPlan?.horizon?.weeksToRace ?? weeks.length,
    visibleWeeks: weeks.slice(windowStart, windowEnd).map(w => ({
      weekId: w.weekId,
      macroWeek: w.macroWeek,
      phase: w.phase,
      plannedKm: w.plannedKm,
      plannedVertM: w.plannedVertM,
      longRunKm: w.longRunKm,
      focus: w.focus,
      isCurrent: w.weekId === targetWeekId,
    })),
  };
}

function buildRationale({ macroPlan, macroWeek, weeklyBlueprint, levelAssessment, executionAssessment, planningCalendar, postRaceTransition }) {
  const inputs = weeklyBlueprint?.engineInputs ?? {};
  const relationship = buildWeekRelationship({ macroWeek, weeklyBlueprint });
  const reasons = [];
  if (macroWeek) {
    reasons.push(`Macro ${macroWeek.phase} week ${macroWeek.macroWeek}: ${macroWeek.focus}.`);
  }
  if (levelAssessment) {
    reasons.push(`Planning level ${levelAssessment.planningLevel}; self ${levelAssessment.selfDeclaredLevel}, inferred ${levelAssessment.inferredLevel}, confidence ${levelAssessment.confidence}/100.`);
  }
  if (weeklyBlueprint?.riskFlags?.length) {
    reasons.push(`Risk guardrails active: ${weeklyBlueprint.riskFlags.join(", ")}.`);
  }
  if (executionAssessment?.summary?.capacityEvidence && !executionAssessment?.summary?.underCapacity) {
    reasons.push("Execution history shows capacity evidence, so the weekly child can preserve or progress load.");
  }
  if (executionAssessment?.summary?.underCapacity) {
    reasons.push("Execution history shows uncompensated under-capacity, so the weekly child should hold or reduce load.");
  }
  if (inputs.verticalModel?.raceVertPerKm) {
    reasons.push(`Vertical target follows race specificity at ${inputs.verticalModel.raceVertPerKm}m/km.`);
  }
  if (relationship.adjustmentDirection !== "on_macro") {
    reasons.push(`Weekly target is ${Math.abs(relationship.kmDeltaPct)}% ${relationship.adjustmentDirection === "above_macro" ? "above" : "below"} macro because tactical readiness/history adjusted the parent target.`);
  }
  if (planningCalendar?.nextConstraint) {
    const constraint = planningCalendar.nextConstraint;
    reasons.push(`Next registered race is ${constraint.gapDays} days after the primary; bridge mode ${constraint.mode} with ${constraint.minimumRecoveryDays} minimum recovery days.`);
  }
  if (postRaceTransition) {
    reasons.push(`Post-race transition ${postRaceTransition.phase}: ${postRaceTransition.remainingRecoveryDays} recovery days remain; future load capped at ${Math.round(postRaceTransition.maxLoadFactor * 100)}%.`);
  }
  return {
    summary: reasons.slice(0, 4).join(" "),
    reasons,
    safetyPosition: weeklyBlueprint?.riskLevel ?? "normal",
    macroStrategy: macroPlan?.strategy?.principles ?? [],
  };
}

function describeWeeklyRole(macroWeek, weeklyBlueprint) {
  const phase = macroWeek?.phase ?? weeklyBlueprint?.block ?? "Base";
  if (phase === "Recovery") return "absorb_previous_load";
  if (phase === "Taper") return "reduce_fatigue_preserve_rhythm";
  if (phase === "Peak") return "race_specific_validation";
  if (phase === "Build") return "progress_volume_and_specificity";
  return "build_aerobic_foundation";
}

function selectTargetRace(races = []) {
  return races.find(r => getRacePlanningStatus(r) === "registered")
    ?? races.find(r => getRacePlanningStatus(r) === "target")
    ?? races[0]
    ?? null;
}

function round1(value) {
  return Math.round(num(value, 0) * 10) / 10;
}

function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}
