export function summarizeMode1Evidence(result = {}) {
  const fieldEvidence = Array.isArray(result?.evidence?.fieldEvidence)
    ? result.evidence.fieldEvidence
    : [];
  const importantPrefixes = [
    "raceEvent.countryCode",
    "raceEvent.organizer",
    "edition.eventStartDate",
    "edition.eventEndDate",
    "distances.",
  ];
  const reviewItems = fieldEvidence.filter(item => item?.reviewRequired || Number(item?.confidence ?? 1) < 0.7);
  const coveredImportant = new Set(
    fieldEvidence
      .map(item => String(item?.field || ""))
      .filter(field => importantPrefixes.some(prefix => field.startsWith(prefix)))
  );
  return {
    sourceType: result?.evidence?.sourceType || "unknown",
    sourceLabel: result?.evidence?.sourceLabel || "",
    totalEvidence: fieldEvidence.length,
    reviewCount: reviewItems.length,
    lowConfidenceCount: fieldEvidence.filter(item => Number(item?.confidence ?? 1) < 0.7).length,
    importantCoverage: coveredImportant.size,
    reviewItems,
    reviewRequired: Boolean(result?.confidence?.reviewRequired) || reviewItems.length > 0,
  };
}

export function summarizeServiceMerge(summary = {}) {
  const safeSummary = summary && typeof summary === "object" ? summary : {};
  const extracted = Number(safeSummary.extracted || 0);
  const matched = Number(safeSummary.matchedCount || 0);
  const unmatchedRows = Array.isArray(safeSummary.unmatchedRows) ? safeSummary.unmatchedRows : [];
  const matchRatio = extracted > 0 ? matched / extracted : 0;
  return {
    extracted,
    matched,
    unmatched: unmatchedRows.length,
    matchRatio,
    zeroMatchBlocked: extracted > 0 && matched === 0,
    warning: extracted > 0 && matched > 0 && unmatchedRows.length > 0,
    healthy: extracted > 0 && matched > 0 && unmatchedRows.length === 0,
  };
}

export function summarizeGearMatrixPreview(preview = {}) {
  const racePlans = Array.isArray(preview.racePlans) ? preview.racePlans : [];
  const unmappedRows = Array.isArray(preview.unmappedRows) ? preview.unmappedRows : [];
  const lowConfidenceRows = unmappedRows.filter(row => Number(row?.mapping?.confidence ?? 0) > 0 && Number(row?.mapping?.confidence ?? 0) < 0.75);
  const affectedRaces = racePlans.filter(plan => Array.isArray(plan.changes) && plan.changes.length > 0);
  return {
    rows: Number(preview?.stats?.rows || 0),
    affectedRaceCount: affectedRaces.length,
    changeCount: affectedRaces.reduce((sum, plan) => sum + (plan.changes?.length || 0), 0),
    unmappedCount: unmappedRows.length,
    lowConfidenceCount: lowConfidenceRows.length,
    canApply: unmappedRows.length === 0 && affectedRaces.length > 0,
  };
}
