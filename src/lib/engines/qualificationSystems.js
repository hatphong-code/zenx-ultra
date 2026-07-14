// src/lib/engines/qualificationSystems.js
// Qualification systems engine — badge display + athlete aggregation
// v1.1 — D3-S2 (added aggregateAthleteQuals, QUAL_SYSTEMS, UTMB_CAT_COLOR)

import { getQualificationBody } from "./qualificationBodies.js";

// ─── CONSTANTS ────────────────────────────────────────────────────────────────

/**
 * QUAL_SYSTEMS — canonical list of supported qualification systems
 * Used for reference / iteration in UI components
 */
export const QUAL_SYSTEMS = ["utmb", "itra", "atm", "tor", "wtm", "vts", "urs"];

/**
 * UTMB_CAT_COLOR — color per UTMB race category
 * Keys match raceCategory field: "20K" | "50K" | "100K" | "100M"
 */
export const UTMB_CAT_COLOR = {
  "20K":  "var(--z-indigo)",
  "50K":  "var(--z-accent)",
  "100K": "var(--z-amber)",
  "100M": "var(--z-red)",
  "200K+":"var(--z-purple)",
};

// ─── BADGE DISPLAY ────────────────────────────────────────────────────────────

/**
 * getQualBadges — converts race qualifications[] → badge display objects
 *
 * @param {Array} qualifications — [{body, value, notes}]
 * @returns {Array} badges — [{system, label, subLabel, color, icon}]
 *
 * Example:
 *   { system:"utmb", label:"3 Stones", subLabel:"UTMB", color:"var(--z-qual-utmb)", icon:"◆" }
 *   { system:"itra", label:"500 pts",  subLabel:"ITRA",  color:"var(--z-qual-itra)", icon:"▲" }
 *   { system:"vts",  label:"VTS",      subLabel:null,    color:"var(--z-red)", icon:"●" }
 */
export function getQualBadges(qualifications) {
  if (!Array.isArray(qualifications) || qualifications.length === 0) return [];

  return qualifications
    .map(q => {
      const body = getQualificationBody(q.body);
      if (!body) return null;

      let label, subLabel;
      if (body.hasNumericValue && q.value != null) {
        label    = `${q.value} ${body.valueUnit}`;
        subLabel = body.shortName;
      } else {
        label    = body.shortName;
        subLabel = null;
      }

      return {
        system:   body.id,
        label,
        subLabel,
        color:    body.color,
        icon:     body.icon,
        notes:    q.notes ?? null,
      };
    })
    .filter(Boolean);
}

// ─── ATHLETE AGGREGATION ──────────────────────────────────────────────────────

/**
 * aggregateAthleteQuals — aggregate qualification data across all user's races
 *
 * Reads races from users/{uid}/races — only "completed" races contribute.
 * Qualifications sourced from race._snapshot.qualifications[].
 *
 * @param {Array} races — user race docs from Firestore
 * @returns {object} aggregated qualification data per system
 *
 * Return shape:
 * {
 *   completedRaceCount: number,
 *   utmb: { stonesTotal: number, races: [{name, stones, category, year}] },
 *   itra: { pointsMax: number,   races: [{name, points, rating, year}] },
 *   atm:  { pointsTotal: number, races: [{name, points, tier, year}] },
 *   tor:  { pointsTotal: number, races: [{name, series, points, year}] },
 *   wtm:  { count: number,       races: [{name, year}] },
 * }
 */
export function aggregateAthleteQuals(races) {
  const result = {
    completedRaceCount: 0,
    utmb: { stonesTotal: 0, races: [] },
    itra: { pointsMax: 0,   races: [] },
    atm:  { pointsTotal: 0, races: [] },
    tor:  { pointsTotal: 0, races: [] },
    wtm:  { count: 0,       races: [] },
  };

  if (!Array.isArray(races)) return result;

  const completed = races.filter(r => r.status === "completed");
  result.completedRaceCount = completed.length;

  for (const race of completed) {
    const quals = race._snapshot?.qualifications ?? race.qualifications ?? [];
    if (!quals.length) continue;

    // Extract race display name + year
    const name = race._snapshot?.name ?? race.name ?? "Unknown Race";
    const year = _extractYear(race);
    const category = race._snapshot?.raceCategory ?? null;

    for (const q of quals) {
      switch (q.body) {

        case "utmb": {
          const stones = q.value ?? 0;
          if (stones > 0) {
            result.utmb.stonesTotal += stones;
            result.utmb.races.push({ name, stones, category, year });
          }
          break;
        }

        case "itra": {
          const points = q.value ?? 0;
          if (points > 0) {
            // ITRA: track max (best single race), not total
            if (points > result.itra.pointsMax) {
              result.itra.pointsMax = points;
            }
            result.itra.races.push({ name, points, rating: null, year });
          }
          break;
        }

        case "atm": {
          const points = q.value ?? 0;
          if (points > 0) {
            result.atm.pointsTotal += points;
            result.atm.races.push({ name, points, tier: null, year });
          }
          break;
        }

        case "tor": {
          const points = q.value ?? 0;
          if (points > 0) {
            result.tor.pointsTotal += points;
            result.tor.races.push({ name, series: "TOR", points, year });
          }
          break;
        }

        case "wtm": {
          result.wtm.count += 1;
          result.wtm.races.push({ name, year });
          break;
        }

        // vts, urs, aim — membership only, not shown in Dashboard qual panel
        default:
          break;
      }
    }
  }

  return result;
}

// ─── HELPERS ──────────────────────────────────────────────────────────────────

function _extractYear(race) {
  try {
    if (race.raceDate?.toDate) return race.raceDate.toDate().getFullYear();
    if (race.raceDate) return new Date(race.raceDate).getFullYear();
    if (race._snapshot?.startDate) return parseInt(race._snapshot.startDate.slice(0, 4));
  } catch { /* ignore */ }
  return null;
}

/**
 * hasUtmbStones — quick check nếu race có UTMB Running Stones
 */
export function hasUtmbStones(qualifications) {
  return Array.isArray(qualifications) &&
    qualifications.some(q => q.body === "utmb" && q.value != null && q.value > 0);
}

/**
 * getUtmbStones — lấy số Running Stones (null nếu không có)
 */
export function getUtmbStones(qualifications) {
  return qualifications?.find(q => q.body === "utmb")?.value ?? null;
}

/**
 * getQualSummary — text summary cho AI Coach context injection
 * e.g. "UTMB World Series (3 Running Stones), VTS member"
 */
export function getQualSummary(qualifications) {
  if (!Array.isArray(qualifications) || qualifications.length === 0) return null;
  return qualifications
    .map(q => {
      const body = getQualificationBody(q.body);
      if (!body) return null;
      if (body.hasNumericValue && q.value != null) {
        return `${body.name} (${q.value} ${body.valueLabel})`;
      }
      return `${body.name} member`;
    })
    .filter(Boolean)
    .join(", ");
}
