import { getRacePlanningStatus } from "../domain/raceCampaign";

function toDate(value) {
  if (!value) return null;
  const date = typeof value.toDate === "function" ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function startOfDay(value) {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
}

function commitment(race = {}) {
  return getRacePlanningStatus(race);
}

function hasOutcome(race = {}) {
  return Boolean(race.outcome?.status) || ["finished", "completed", "dnf", "dns", "cancelled"].includes(race.status);
}

export function resolveRaceWeekRace(races = [], now = new Date()) {
  const today = startOfDay(now);
  return races
    .filter(race => commitment(race) === "registered" && !hasOutcome(race))
    .map(race => ({ race, date: toDate(race.raceDate ?? race._snapshot?.startDate) }))
    .filter(item => item.date && startOfDay(item.date) >= today)
    .sort((a, b) => a.date - b.date)[0] ?? null;
}

export function buildRaceWeekCoachMode({ races = [], activePlan = null, now = new Date() } = {}) {
  const entry = resolveRaceWeekRace(races, now);
  if (!entry) return { active:false, reason:"no_registered_race" };
  const daysUntil = Math.ceil((startOfDay(entry.date) - startOfDay(now)) / 86400000);
  if (daysUntil > 7) return { active:false, reason:"outside_window", raceId:entry.race.id, daysUntil };

  const phase = daysUntil === 0 ? "race_day"
    : daysUntil === 1 ? "race_eve"
      : daysUntil <= 3 ? "final_checks"
        : "taper_execution";
  const focus = {
    taper_execution:["protect_taper", "confirm_logistics", "review_current_plan"],
    final_checks:["protect_recovery", "close_mandatory_gaps", "lock_race_execution"],
    race_eve:["reduce_decisions", "confirm_start_sequence", "protect_sleep"],
    race_day:["execute_offline_plan", "follow_official_updates", "use_health_override"],
  }[phase];

  return {
    version:"race_week_coach_v1",
    active:true,
    raceId:entry.race.id ?? null,
    raceName:entry.race.name ?? entry.race._snapshot?.name ?? "Race",
    raceDate:entry.date.toISOString(),
    daysUntil,
    phase,
    focus,
    planAvailable:Boolean(activePlan?.planItems?.length),
    guardrails:{
      buildFitness:false,
      rewriteCanonicalPlan:false,
      addUnplannedIntensity:false,
      athleteHealthOverride:true,
      officialOrganizerUpdatesOverride:true,
    },
  };
}

export function raceWeekCoachPrompts(mode, lang = "en") {
  if (!mode?.active) return [];
  const vi = {
    taper_execution:["Tôi cần ưu tiên gì trong race week?", "Rà soát taper 48 giờ tới", "Còn quyết định logistics nào chưa khóa?"],
    final_checks:["Rà soát các việc bắt buộc còn thiếu", "Tôi nên bảo vệ recovery thế nào?", "Kiểm tra chiến lược race đã đủ chưa"],
    race_eve:["Checklist tối giản cho tối nay và sáng mai", "Có gì tuyệt đối không nên thay đổi?", "Nhắc lại trình tự trước giờ xuất phát"],
    race_day:["Mở kế hoạch thực thi race day", "Tóm tắt các guardrail quan trọng", "Khi nào tôi phải ưu tiên sức khỏe và dừng lại?"],
  };
  const en = {
    taper_execution:["What should I prioritize this race week?", "Review my next 48 hours of taper", "Which logistics decisions are still open?"],
    final_checks:["Review my remaining mandatory actions", "How should I protect recovery now?", "Is my race execution strategy sufficiently locked?"],
    race_eve:["Give me a minimal tonight-and-morning checklist", "What must I avoid changing now?", "Review my pre-start sequence"],
    race_day:["Open my race-day execution plan", "Summarize the critical guardrails", "When must health override the race plan?"],
  };
  return (lang === "vi" ? vi : en)[mode.phase] ?? [];
}
