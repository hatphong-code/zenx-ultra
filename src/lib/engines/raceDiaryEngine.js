function clean(value) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function statusLabel(status, lang) {
  const labels = lang === "vi"
    ? { completed:"Hoàn thành", finished:"Hoàn thành", dnf:"DNF", dns:"DNS" }
    : { completed:"Finished", finished:"Finished", dnf:"DNF", dns:"DNS" };
  return labels[status] ?? status?.toUpperCase() ?? "Outcome";
}

export function buildRaceDiary({ race = {}, outcome = {}, learningSummary = null, lang = "en" } = {}) {
  const status = outcome.status ?? race.outcome?.status ?? race.status;
  if (!["completed", "finished", "dnf", "dns"].includes(status)) return null;
  const distance = race.structure?.distanceKm ?? race._snapshot?.distanceKm ?? race.distanceKm;
  const facts = [
    statusLabel(status, lang),
    Number.isFinite(Number(distance)) ? `${Number(distance)} km` : null,
    clean(outcome.officialFinishTime) ? (lang === "vi" ? `Thời gian ${clean(outcome.officialFinishTime)}` : `Time ${clean(outcome.officialFinishTime)}`) : null,
    Number.isFinite(Number(outcome.dnfKm)) ? `DNF @ ${Number(outcome.dnfKm)} km` : null,
  ].filter(Boolean);
  const reflection = clean(outcome.notes) ?? clean(outcome.dnfNotes) ?? clean(outcome.dnsNotes);
  const learning = learningSummary?.performanceCalibration;
  const calibration = learning?.finishTimeComparable
    ? (lang === "vi"
      ? `So với dự đoán: ${learning.finishTimeErrorHours > 0 ? "+" : ""}${learning.finishTimeErrorHours} giờ.`
      : `Vs prediction: ${learning.finishTimeErrorHours > 0 ? "+" : ""}${learning.finishTimeErrorHours} hours.`)
    : null;
  const title = `${race.name ?? (lang === "vi" ? "Race của tôi" : "My race")} · ${statusLabel(status, lang)}`;
  const lines = [title, facts.join(" · ")];
  if (reflection) lines.push(lang === "vi" ? `Ghi lại: ${reflection}` : `Reflection: ${reflection}`);
  if (calibration) lines.push(calibration);
  return {
    version:"race_diary_v1",
    raceId:race.id ?? null,
    title,
    facts,
    reflection,
    calibration,
    text:lines.join("\n"),
    evidence:{ outcome:true, athleteReflection:Boolean(reflection), learning:Boolean(calibration) },
    visibility:"private",
  };
}

export function prepareRaceDiaryDraft(generated, saved = null) {
  if (!generated) return null;
  return {
    ...generated,
    title:saved?.title?.trim() || generated.title,
    text:saved?.text?.trim() || generated.text,
    revision:Number(saved?.revision ?? 0),
    visibility:"private",
    evidence:{ ...generated.evidence, ...(saved?.evidence ?? {}) },
  };
}

export function buildRaceDiarySharePayload(diary) {
  if (!diary?.text?.trim()) throw new Error("race_diary_text_required");
  return {
    title:String(diary.title ?? "Race Diary").trim().slice(0, 160),
    text:String(diary.text).trim().slice(0, 12000),
  };
}
