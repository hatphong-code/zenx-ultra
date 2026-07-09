const DAY_INDEX = { mon: 0, tue: 1, wed: 2, thu: 3, fri: 4, sat: 5, sun: 6 };

function num(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toDate(value) {
  if (!value) return null;
  const date = value?.toDate ? value.toDate() : new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

function distanceKm(race = {}) {
  return Math.max(0, num(race._snapshot?.distanceKm ?? race.structure?.distanceKm ?? race.distanceKm, 0));
}

function canonicalStatus(race = {}, outcome = null) {
  if (outcome?.status) return outcome.status === "completed" ? "finished" : outcome.status;
  if (race.outcome?.status) return race.outcome.status;
  return race.status === "completed" ? "finished" : race.status;
}

function baseRecoveryDays(km) {
  if (km >= 160) return 21;
  if (km >= 100) return 14;
  if (km >= 70) return 10;
  if (km > 42) return 7;
  return 5;
}

function dnfCompletionRatio(race, outcome, details) {
  const evidenceRatio = num(outcome?.evidence?.distanceRatio, -1);
  if (evidenceRatio >= 0) return Math.min(1, evidenceRatio);
  const stoppedKm = num(details?.dnfKm, -1);
  const targetKm = distanceKm(race);
  return stoppedKm >= 0 && targetKm > 0 ? Math.min(1, stoppedKm / targetKm) : 0.5;
}

function healthRecoveryDays(status, details = {}) {
  if (details.healthStatus === "injury_serious") return 28;
  if (details.healthStatus === "injury_minor") return 10;
  if (details.healthStatus === "sore_but_ok") return 3;
  if (status === "dns" && details.dnsReason === "injury") return 14;
  if (status === "dns" && details.dnsReason === "illness") return 7;
  if (status === "dnf" && ["health", "health_issue"].includes(details.dnfRootCause)) return 14;
  return 0;
}

export function buildPostRaceTransitionAssessment({
  fromRace = {},
  toRace = {},
  outcome = null,
  outcomeDetails = {},
  seasonBridge = null,
  now = new Date(),
} = {}) {
  const status = canonicalStatus(fromRace, outcome);
  if (!["finished", "dnf", "dns"].includes(status)) return null;
  const resolvedDetails = {
    ...outcomeDetails,
    dnfRootCause: outcomeDetails.dnfRootCause ?? fromRace.dnfReason ?? null,
    dnsReason: outcomeDetails.dnsReason ?? fromRace.dnsReason ?? null,
  };
  const km = distanceKm(fromRace);
  const raceDate = toDate(fromRace.raceDate ?? fromRace._snapshot?.startDate);
  const today = toDate(now) ?? new Date();
  const daysSinceOutcome = raceDate ? Math.max(0, Math.floor((today - raceDate) / 86400000)) : 0;
  const healthDays = healthRecoveryDays(status, resolvedDetails);
  const completionRatio = status === "finished" ? 1 : status === "dnf" ? dnfCompletionRatio(fromRace, outcome ?? fromRace.outcome, resolvedDetails) : 0;
  let recoveryDays = 0;
  if (status === "finished") recoveryDays = Math.max(baseRecoveryDays(km), healthDays);
  if (status === "dnf") recoveryDays = Math.max(Math.ceil(baseRecoveryDays(km) * Math.max(0.35, completionRatio)), healthDays);
  if (status === "dns") recoveryDays = healthDays;
  const remainingRecoveryDays = Math.max(0, recoveryDays - daysSinceOutcome);
  const bridgeMode = seasonBridge?.mode ?? "full_rebuild";
  const phase = remainingRecoveryDays > 0
    ? "recovery_lock"
    : ["recovery_only", "compressed_bridge", "short_rebuild"].includes(bridgeMode)
      ? "bridge_build"
      : "normal_build";
  const maxLoadFactor = phase === "recovery_lock"
    ? remainingRecoveryDays > 7 ? 0.3 : 0.45
    : bridgeMode === "recovery_only" ? 0.5
      : bridgeMode === "compressed_bridge" ? 0.7
        : bridgeMode === "short_rebuild" ? 0.85
          : 1;
  const raceLoad = status === "dns" ? "none"
    : km * completionRatio >= 100 ? "extreme"
      : km * completionRatio >= 50 ? "high"
        : km * completionRatio >= 20 ? "moderate"
          : "low";

  return {
    version: "post_race_transition_v1",
    fromRaceId: fromRace.id ?? null,
    toRaceId: toRace.id ?? seasonBridge?.toRaceId ?? null,
    outcomeStatus: status,
    outcomeSource: outcome?.source ?? fromRace.outcome?.source ?? "legacy",
    assessedAt: today.toISOString(),
    raceLoad,
    completionRatio: Math.round(completionRatio * 100) / 100,
    prescribedRecoveryDays: recoveryDays,
    daysSinceOutcome,
    remainingRecoveryDays,
    phase,
    bridgeMode,
    maxLoadFactor,
    guardrails: {
      preserveLockedActuals: true,
      futurePrescriptionOnly: true,
      intensityAllowed: phase === "normal_build",
      longRunAllowed: phase === "normal_build" || (phase === "bridge_build" && maxLoadFactor >= 0.85),
      duplicatePeakAllowed: seasonBridge?.duplicatePeakAllowed === true && phase === "normal_build",
      maxActiveSessions: phase === "recovery_lock" ? (remainingRecoveryDays > 7 ? 2 : 3) : null,
    },
    evidence: {
      raceDistanceKm: km,
      healthStatus: resolvedDetails.healthStatus ?? null,
      dnfRootCause: resolvedDetails.dnfRootCause,
      dnsReason: resolvedDetails.dnsReason,
      seasonBridge,
    },
  };
}

export function applyPostRaceTransitionToMacroPlan(macroPlan, assessment) {
  if (!assessment || !macroPlan?.weeks?.length || assessment.phase === "normal_build") return macroPlan;
  const recoveryWeeks = assessment.phase === "recovery_lock"
    ? Math.max(1, Math.ceil(assessment.remainingRecoveryDays / 7))
    : 0;
  const weeks = macroPlan.weeks.map((week, index) => {
    const inRecovery = index < recoveryWeeks;
    if (!inRecovery && assessment.phase !== "bridge_build") return week;
    const factor = inRecovery ? assessment.maxLoadFactor : Math.max(assessment.maxLoadFactor, 0.65);
    return {
      ...week,
      phase: inRecovery ? "Recovery" : week.phase,
      block: inRecovery ? "Recovery" : week.block,
      plannedKm: Math.round(num(week.plannedKm) * factor * 10) / 10,
      plannedVertM: Math.round(num(week.plannedVertM) * factor),
      longRunKm: assessment.guardrails.longRunAllowed ? Math.round(num(week.longRunKm) * factor * 10) / 10 : 0,
      longRunVertM: assessment.guardrails.longRunAllowed ? Math.round(num(week.longRunVertM) * factor) : 0,
      focus: inRecovery ? "post-race recovery and load absorption" : week.focus,
      postRaceTransitionApplied: true,
    };
  });
  return {
    ...macroPlan,
    weeks,
    postRaceTransition: assessment,
    strategy: { ...(macroPlan.strategy ?? {}), postRaceTransition: assessment },
  };
}

export function applyPostRaceTransitionToWeeklyBlueprint(blueprint, assessment, { now = new Date() } = {}) {
  if (!assessment || !blueprint?.planItems?.length || assessment.phase === "normal_build") return blueprint;
  const monday = weekMonday(blueprint.targetWeekId);
  const today = toDate(now) ?? new Date();
  today.setHours(0, 0, 0, 0);
  let activeFuture = 0;
  const maxActive = assessment.guardrails.maxActiveSessions ?? 7;
  const planItems = blueprint.planItems.map(item => {
    if (item.locked) return item;
    const itemDate = new Date(monday);
    itemDate.setDate(monday.getDate() + (DAY_INDEX[item.day] ?? 0));
    if (itemDate < today || item.type === "rest") return item;
    activeFuture++;
    if (assessment.phase === "recovery_lock" && activeFuture > maxActive) {
      return { ...item, type: "rest", targetKm: 0, targetDurationMin: 0, targetVertM: 0, intensity: "none", focus: "recovery", note: "Post-race recovery lock: rest or gentle mobility only.", transitionAdjusted: true };
    }
    const run = ["easy", "long", "tempo", "interval"].includes(item.type);
    if (!run) {
      return assessment.phase === "recovery_lock"
        ? { ...item, type: "rest", targetKm: 0, targetDurationMin: 0, targetVertM: 0, intensity: "none", focus: "recovery", note: "Post-race recovery lock: no prescriptive support load.", transitionAdjusted: true }
        : item;
    }
    const targetKm = Math.round(Math.min(num(item.targetKm) * assessment.maxLoadFactor, assessment.phase === "recovery_lock" ? 8 : Infinity) * 10) / 10;
    return {
      ...item,
      type: assessment.guardrails.intensityAllowed ? item.type : "easy",
      targetKm,
      targetDurationMin: Math.round(Math.min(num(item.targetDurationMin) * assessment.maxLoadFactor, assessment.phase === "recovery_lock" ? 60 : Infinity)),
      targetVertM: Math.round(num(item.targetVertM) * assessment.maxLoadFactor),
      intensity: "low",
      focus: assessment.phase === "recovery_lock" ? "recovery" : "bridge_maintenance",
      note: assessment.phase === "recovery_lock" ? "Post-race recovery: conversational effort only; stop if symptoms increase." : "Post-race bridge: maintain capacity without creating a second peak.",
      transitionAdjusted: true,
    };
  });
  return {
    ...blueprint,
    planItems,
    weekTargets: summarize(planItems),
    postRaceTransition: assessment,
    riskFlags: [...new Set([...(blueprint.riskFlags ?? []), `post_race_${assessment.phase}`])],
  };
}

function weekMonday(weekId) {
  const [yearString, weekString] = String(weekId).split("-W");
  const jan4 = new Date(Number(yearString), 0, 4);
  const day = jan4.getDay() || 7;
  jan4.setDate(jan4.getDate() - day + 1 + (Number(weekString) - 1) * 7);
  jan4.setHours(0, 0, 0, 0);
  return jan4;
}

function summarize(items) {
  const runs = items.filter(item => ["easy", "long", "tempo", "interval"].includes(item.type));
  return {
    totalKm: Math.round(runs.reduce((sum, item) => sum + num(item.targetKm), 0) * 10) / 10,
    totalVertM: Math.round(runs.reduce((sum, item) => sum + num(item.targetVertM), 0)),
    sessionCount: items.filter(item => item.type !== "rest").length,
    longRunKm: Math.max(0, ...items.filter(item => item.type === "long").map(item => num(item.targetKm))),
  };
}
