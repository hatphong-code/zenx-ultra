// ZenX Ultra — Shared utilities

export function getWeekId(date = new Date()) {
  const d   = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const y0  = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const wk  = Math.ceil((((d - y0) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(wk).padStart(2, "0")}`;
}

export function addWeeks(date = new Date(), weeks = 0) {
  const d = new Date(date);
  d.setDate(d.getDate() + weeks * 7);
  return d;
}

export function getNextWeekId(date = new Date()) {
  return getWeekId(addWeeks(date, 1));
}

export function getPreviousWeekId(date = new Date()) {
  return getWeekId(addWeeks(date, -1));
}

export function normalizeScore(raw, min = 0, max = 100) {
  return Math.max(0, Math.min(100, Math.round(((raw - min) / (max - min)) * 100)));
}

export function toNum(v) {
  const n = parseFloat(v);
  return isNaN(n) ? 0 : n;
}

export function clamp(val, min = 0, max = 100) {
  return Math.max(min, Math.min(max, val));
}
