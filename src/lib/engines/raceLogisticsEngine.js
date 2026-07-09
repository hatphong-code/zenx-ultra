function numberOrNull(value) {
  const parsed = Number(value);
  return value == null || value === "" || !Number.isFinite(parsed) ? null : parsed;
}

function normalizeServices(cp = {}) {
  const values = new Set(Array.isArray(cp.services) ? cp.services.filter(Boolean) : []);
  if (cp.hasFood === true) values.add("aid_station");
  if (cp.isWaterOnly === true) values.add("drink_supply");
  if (cp.hasDroppingBag === true) values.add("drop_bag");
  return [...values];
}

export function deriveRaceLogistics({ checkpoints = [], lifecyclePhase = "training" } = {}) {
  const rows = checkpoints
    .filter(cp => numberOrNull(cp.kmMark ?? cp.distanceFromStartKm) != null)
    .map((cp, index) => {
      const kmMark = numberOrNull(cp.kmMark ?? cp.distanceFromStartKm);
      const services = normalizeServices(cp);
      const provenance = cp._legacy === true
        ? "legacy"
        : cp._cpDocId || cp.source === "registry" ? "official_registry" : "race_data";
      return {
        key:`${cp.cpLabel ?? cp.code ?? `CP${index + 1}`}_${kmMark}`,
        label:cp.cpLabel ?? cp.code ?? `CP${index + 1}`,
        name:cp.cpName ?? cp.name ?? cp.cpLabel ?? cp.code ?? `CP${index + 1}`,
        kmMark,
        segmentElevGain:numberOrNull(cp.segmentElevGain),
        cotHrsFromStart:numberOrNull(cp.cotHrsFromStart),
        cutoffArrivalDatetime:cp.cutoffArrivalDatetime ?? null,
        hasDroppingBag:cp.hasDroppingBag === true,
        hasFood:cp.hasFood === true || cp.hasServices === true,
        isWaterOnly:cp.isWaterOnly === true || cp.hasServices === false,
        services,
        provenance,
      };
    })
    .sort((a, b) => a.kmMark - b.kmMark);
  const cutoffCount = rows.filter(row => row.cutoffArrivalDatetime || row.cotHrsFromStart != null).length;
  return {
    version:"race_logistics_v1",
    rows,
    summary:{
      checkpointCount:rows.length,
      dropBagCount:rows.filter(row => row.hasDroppingBag).length,
      cutoffCoveragePct:rows.length ? Math.round(cutoffCount / rows.length * 100) : 0,
      officialRegistryCount:rows.filter(row => row.provenance === "official_registry").length,
    },
    detailPriority:["preparation", "race_week", "race_day"].includes(lifecyclePhase) ? "high" : "on_demand",
  };
}

export function filterRaceLogistics(rows = [], filter = "all") {
  if (filter === "drop_bag") return rows.filter(row => row.hasDroppingBag);
  if (filter === "cutoff") return rows.filter(row => row.cutoffArrivalDatetime || row.cotHrsFromStart != null);
  return rows;
}
