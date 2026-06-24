import viLocale from "./vi";
import enLocale from "./en";

const coachLocale = (lang = "en") => (lang === "vi" ? viLocale : enLocale).coach;

function localizeDay(day, lang = "en") {
  return coachLocale(lang).planDays[day] ?? "N/A";
}

export function localizePlanNote(note, lang = "en") {
  if (!note) return "";
  const notes = coachLocale(lang).planNotes;
  const exact = {
    "Full rest or mobility. Protect freshness before loading.": notes.fullRest,
    "Strength: hips, calves, posterior chain, trunk stability.": notes.strength,
    "Core and strength support: trunk stability, hips, calves, posterior chain.": notes.strength,
    "Low-impact aerobic cross-train. Keep it conversational.": notes.crossTrain,
    "Easy aerobic run. Keep HR controlled and finish fresh.": notes.easy,
    "Easy aerobic run with gentle climbing. Keep HR controlled; D+ can be treadmill 12-18%.": notes.easyClimb,
    "Easy trail / D+ top-up. Hike climbs if needed; treadmill 12-18% or extra time-on-feet is acceptable.": notes.easyTopup,
    "Controlled hill pickups. Use runnable climbs or treadmill 12-18%; keep mechanics clean.": notes.hillPickup,
    "Aerobic hill tempo. Accumulate D+ without racing; treadmill 12-18% is acceptable.": notes.hillTempo,
    "Short controlled pickups. Keep mechanics clean; stop before strain.": notes.pickup,
    "Controlled tempo block. Moderate effort, no racing.": notes.tempo,
    "Reduced long run. Keep effort easy; cut short if soreness rises.": notes.reducedLong,
    "Race-specific long run with D+. Prefer trail; treadmill 12-18% or added time-on-feet can replace missing climbing.": notes.raceLong,
    "Specific endurance validation. Stay aerobic and avoid late surges.": notes.peakLong,
    "Long aerobic progression. Steady effort, fuel early.": notes.long,
    "Rest or short mobility only.": notes.rest,
    "Rest or mobility. Volume consolidated into more meaningful ultra-specific runs.": notes.consolidatedRest,
    "Completed before plan generation; locked into this week's plan.": notes.lockedActual,
  };
  let result = exact[note] ?? note;
  result = result.replace("Rest day reserved from athlete availability.", notes.availabilityRest);
  result = result.replace(/Moved from ([A-Z]{3}) to respect athlete availability\./, (_, day) =>
    notes.movedAvailability(localizeDay(day.toLowerCase(), lang))
  );
  return result;
}
