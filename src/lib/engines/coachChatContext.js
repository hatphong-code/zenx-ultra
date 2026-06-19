const DAY_ALIASES = {
  mon: ["mon", "monday", "thứ 2", "thu 2"],
  tue: ["tue", "tuesday", "thứ 3", "thu 3"],
  wed: ["wed", "wednesday", "thứ 4", "thu 4"],
  thu: ["thu", "thursday", "thứ 5", "thu 5"],
  fri: ["fri", "friday", "thứ 6", "thu 6"],
  sat: ["sat", "saturday", "thứ 7", "thu 7"],
  sun: ["sun", "sunday", "chủ nhật", "chu nhat", "cn"],
};

const EMPTY_CONTEXT = {
  preferredLongRunDay: null,
  unavailableDays: [],
  preferredSessionCount: null,
  maxWeekdayDurationMin: null,
  maxWeekendDurationMin: null,
  terrainAccess: null,
  strengthAccess: null,
  currentPainOrIllness: null,
  goalNote: null,
  volumePreference: null,
  verticalPreference: null,
  intensityPreference: null,
  recoveryPreference: null,
  confidence: 0,
  sources: [],
};

export function emptyCoachPlanningContext() {
  return { ...EMPTY_CONTEXT, unavailableDays: [], sources: [] };
}

export function extractPlanningContextBlock(text) {
  if (typeof text !== "string") return { visibleText: "", context: null };
  const match = text.match(/<PLANNING_CONTEXT>([\s\S]*?)<\/PLANNING_CONTEXT>/i);
  if (!match) return { visibleText: text.trim(), context: null };
  let context = null;
  try {
    context = normalizePlanningContext(JSON.parse(match[1]));
  } catch {
    context = null;
  }
  return {
    visibleText: text.replace(match[0], "").trim(),
    context,
  };
}

export function inferPlanningContextFromUserText(text) {
  if (typeof text !== "string" || !text.trim()) return null;
  const raw = text.trim();
  const normalized = normalizeText(raw);
  const context = emptyCoachPlanningContext();
  let found = false;
  const clauses = normalized.split(/[.!?;\n]+/).map(value => value.trim()).filter(Boolean);

  const longRunIntent = /(long run|chạy dài|chay dai)/.test(normalized);
  if (longRunIntent) {
    const longRunClause = clauses.find(clause => /(long run|chạy dài|chay dai)/.test(clause)) ?? normalized;
    const day = findDay(longRunClause);
    if (day) {
      context.preferredLongRunDay = day;
      found = true;
    }
  }

  const unavailableIntent = /(không tập|khong tap|không chạy|khong chay|bận|ban |unavailable|cannot train|can't train|can’t train|no training)/;
  if (unavailableIntent.test(normalized)) {
    context.unavailableDays = unique(
      clauses.filter(clause => unavailableIntent.test(clause)).flatMap(findDays)
    );
    found = context.unavailableDays.length > 0 || found;
  }

  const sessions = normalized.match(/(\d)\s*(buổi|buoi|sessions?|days?)\s*(\/|mỗi|moi|per)?\s*(tuần|tuan|week)?/);
  if (sessions) {
    const count = Number(sessions[1]);
    if (count >= 2 && count <= 7) {
      context.preferredSessionCount = count;
      found = true;
    }
  }

  const weekdayDuration = normalized.match(/(?:weekday|ngày thường|ngay thuong)[^\d]{0,20}(\d{2,3})\s*(?:phút|phut|min)/);
  if (weekdayDuration) {
    context.maxWeekdayDurationMin = clamp(Number(weekdayDuration[1]), 20, 240);
    found = true;
  }
  const weekendDuration = normalized.match(/(?:weekend|cuối tuần|cuoi tuan)[^\d]{0,20}(\d{2,3})\s*(?:phút|phut|min)/);
  if (weekendDuration) {
    context.maxWeekendDurationMin = clamp(Number(weekendDuration[1]), 30, 600);
    found = true;
  }

  if (/(không có dốc|khong co doc|no hills?|flat area)/.test(normalized)) {
    context.terrainAccess = "flat_only";
    found = true;
  } else if (/(máy chạy|may chay|treadmill)/.test(normalized)) {
    context.terrainAccess = "treadmill";
    found = true;
  } else if (/(có dốc|co doc|trail access|hills? available)/.test(normalized)) {
    context.terrainAccess = "hills";
    found = true;
  }

  if (/(đau|dau |chấn thương|chan thuong|injur|illness|sick|fever|sốt|sot )/.test(normalized)) {
    context.currentPainOrIllness = raw.slice(0, 240);
    found = true;
  }

  context.volumePreference = preference(normalized,
    /(tăng.*(km|volume|khối lượng)|more volume|too easy|quá nhẹ|qua nhe)/,
    /(giảm.*(km|volume|khối lượng)|less volume|too hard|quá nặng|qua nang)/);
  context.verticalPreference = preference(normalized,
    /(thêm.*(d\+|dốc)|more vert|more climbing)/,
    /(giảm.*(d\+|dốc)|less vert|less climbing)/);
  context.intensityPreference = preference(normalized,
    /(thêm.*(tempo|interval|intensity)|more intensity)/,
    /(giảm.*(tempo|interval|intensity)|less intensity|too much intensity)/);
  context.recoveryPreference = preference(normalized,
    /(thêm.*(recovery|nghỉ|nghi)|more recovery|more rest)/,
    /(ít.*(recovery|nghỉ|nghi)|less recovery)/);
  found = found || Boolean(
    context.volumePreference ||
    context.verticalPreference ||
    context.intensityPreference ||
    context.recoveryPreference
  );

  if (!found) return null;
  context.confidence = 0.72;
  context.sources = ["user_text"];
  return context;
}

export function mergeCoachPlanningContext(base, incoming) {
  const a = normalizePlanningContext(base) ?? emptyCoachPlanningContext();
  const b = normalizePlanningContext(incoming);
  if (!b) return a;
  return {
    ...a,
    ...Object.fromEntries(Object.entries(b).filter(([key, value]) =>
      !["unavailableDays", "sources"].includes(key) && value !== null && value !== undefined && value !== ""
    )),
    unavailableDays: unique([...(a.unavailableDays ?? []), ...(b.unavailableDays ?? [])]),
    sources: unique([...(a.sources ?? []), ...(b.sources ?? [])]),
    confidence: Math.max(Number(a.confidence) || 0, Number(b.confidence) || 0),
  };
}

export function applyPlanningContextToAthlete(athlete, context) {
  const normalized = normalizePlanningContext(context);
  if (!normalized?.preferredLongRunDay) return athlete;
  return {
    ...(athlete ?? {}),
    trainingPreferences: {
      ...(athlete?.trainingPreferences ?? {}),
      preferredLongRunDay: normalized.preferredLongRunDay,
    },
  };
}

export function mergePlanningContextIntoPreferences(preferences, context) {
  const normalized = normalizePlanningContext(context);
  if (!normalized) return preferences;
  const next = { ...(preferences ?? {}) };
  const add = (key, delta, min, max) => {
    next[key] = clamp((Number(next[key]) || 0) + delta, min, max);
  };
  if (normalized.volumePreference === "more") add("volumeToleranceBias", 0.04, -0.10, 0.10);
  if (normalized.volumePreference === "less") add("volumeToleranceBias", -0.05, -0.10, 0.10);
  if (normalized.verticalPreference === "more") add("verticalToleranceBias", 0.04, -0.08, 0.08);
  if (normalized.verticalPreference === "less") add("verticalToleranceBias", -0.04, -0.08, 0.08);
  if (normalized.intensityPreference === "more") add("intensityToleranceBias", 0.04, -0.12, 0.08);
  if (normalized.intensityPreference === "less") add("intensityToleranceBias", -0.08, -0.12, 0.08);
  if (normalized.recoveryPreference === "more") {
    add("volumeToleranceBias", -0.03, -0.10, 0.10);
    add("intensityToleranceBias", -0.05, -0.12, 0.08);
  }
  next.chatPlanningContext = normalized;
  return next;
}

export function planningContextPrompt(context) {
  const normalized = normalizePlanningContext(context);
  return normalized
    ? JSON.stringify(normalized, null, 2)
    : "No planning preferences or constraints captured from chat yet.";
}

function normalizePlanningContext(raw) {
  if (!raw || typeof raw !== "object") return null;
  const day = normalizeDay(raw.preferredLongRunDay);
  return {
    preferredLongRunDay: day,
    unavailableDays: unique((Array.isArray(raw.unavailableDays) ? raw.unavailableDays : []).map(normalizeDay).filter(Boolean)),
    preferredSessionCount: finiteOrNull(raw.preferredSessionCount, 2, 7),
    maxWeekdayDurationMin: finiteOrNull(raw.maxWeekdayDurationMin, 20, 240),
    maxWeekendDurationMin: finiteOrNull(raw.maxWeekendDurationMin, 30, 600),
    terrainAccess: enumOrNull(raw.terrainAccess, ["hills", "treadmill", "flat_only", "mixed"]),
    strengthAccess: enumOrNull(raw.strengthAccess, ["gym", "home", "none"]),
    currentPainOrIllness: stringOrNull(raw.currentPainOrIllness, 240),
    goalNote: stringOrNull(raw.goalNote, 240),
    volumePreference: enumOrNull(raw.volumePreference, ["more", "less", "hold"]),
    verticalPreference: enumOrNull(raw.verticalPreference, ["more", "less", "hold"]),
    intensityPreference: enumOrNull(raw.intensityPreference, ["more", "less", "hold"]),
    recoveryPreference: enumOrNull(raw.recoveryPreference, ["more", "less", "hold"]),
    confidence: clamp(Number(raw.confidence) || 0, 0, 1),
    sources: unique(Array.isArray(raw.sources) ? raw.sources.filter(value => typeof value === "string").slice(0, 8) : []),
  };
}

function findDay(text) {
  return Object.keys(DAY_ALIASES).find(day => DAY_ALIASES[day].some(alias => text.includes(alias))) ?? null;
}

function findDays(text) {
  return Object.keys(DAY_ALIASES).filter(day => DAY_ALIASES[day].some(alias => text.includes(alias)));
}

function normalizeDay(value) {
  if (typeof value !== "string") return null;
  return findDay(normalizeText(value));
}

function normalizeText(value) {
  return String(value).toLowerCase().normalize("NFC");
}

function preference(text, positive, negative) {
  if (positive.test(text)) return "more";
  if (negative.test(text)) return "less";
  return null;
}

function finiteOrNull(value, min, max) {
  const number = Number(value);
  return Number.isFinite(number) ? clamp(Math.round(number), min, max) : null;
}

function enumOrNull(value, allowed) {
  return allowed.includes(value) ? value : null;
}

function stringOrNull(value, maxLength) {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, maxLength) : null;
}

function unique(values) {
  return [...new Set(values)];
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
