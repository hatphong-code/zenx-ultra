import { getProviderPolicy } from "./providerPolicy";

const SUPPORTED_ACTIVITY_TYPES = new Set(["Run", "TrailRun", "Hike", "Walk"]);

export function normalizeProviderActivity(provider, raw = {}) {
  const policy = getProviderPolicy(provider);
  const providerId = String(raw.providerId ?? raw.id ?? "").trim();
  const startDate = raw.startDate ?? raw.start_date ?? null;
  const distanceKm = Number(raw.distanceKm ?? (Number(raw.distanceM ?? raw.distance) / 1000));
  if (!providerId) throw new Error("provider_activity_id_required");
  if (!startDate || !Number.isFinite(new Date(startDate).getTime())) throw new Error("provider_activity_start_date_required");
  if (!Number.isFinite(distanceKm) || distanceKm < 0) throw new Error("provider_activity_distance_invalid");
  const activityType = SUPPORTED_ACTIVITY_TYPES.has(raw.activityType) ? raw.activityType : "Run";
  return {
    schemaVersion:"provider_activity_v1",
    provider,
    providerId,
    providerRank:policy.rank,
    providerDisplayName:policy.displayName,
    activityType,
    startDate:new Date(startDate).toISOString(),
    startDateLocal:raw.startDateLocal ?? raw.start_date_local ?? null,
    distanceKm:Math.round(distanceKm * 100) / 100,
    elevationGainM:Number.isFinite(Number(raw.elevationGainM ?? raw.total_elevation_gain)) ? Math.round(Number(raw.elevationGainM ?? raw.total_elevation_gain)) : null,
    movingTimeSec:Number.isFinite(Number(raw.movingTimeSec ?? raw.moving_time)) ? Math.round(Number(raw.movingTimeSec ?? raw.moving_time)) : null,
    deviceModel:raw.deviceModel ?? raw.device_name ?? null,
    aiAllowed:policy.aiAllowed === true,
    attributionRequired:policy.attributionRequired === true,
    provenance:{ pipeline:provider, sourceActivityId:providerId, normalizedBy:"provider_adapter_v1" },
  };
}

export function providerActivationReadiness(provider, credentials = {}) {
  const policy = getProviderPolicy(provider);
  const credentialReady = Boolean(credentials.clientId && credentials.clientSecret);
  const approvalReady = policy.needsApproval ? credentials.approved === true : true;
  return {
    provider,
    ready:credentialReady && approvalReady,
    credentialReady,
    approvalReady,
    blockedBy:!credentialReady ? "credentials" : !approvalReady ? "provider_approval" : null,
  };
}
