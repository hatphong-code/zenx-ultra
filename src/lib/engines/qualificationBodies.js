// src/lib/engines/qualificationBodies.js
// Master registry of race qualification/certification bodies
// Extendable: adding a new body = adding 1 entry here. No schema change needed.
// v1.0 — D3-S2

export const QUALIFICATION_BODIES = {
  utmb: {
    id: "utmb",
    name: "UTMB World Series",
    shortName: "UTMB",
    description: "Ultra-Trail du Mont-Blanc World Series — global trail running circuit",
    website: "https://utmb.world",
    logoUrl: null, // populate when asset available
    color: "var(--z-qual-utmb)",
    accentColor: "var(--z-white)",
    valueLabel: "Running Stones",
    valueUnit: "stones",
    hasNumericValue: true, // e.g. 3 Running Stones
    icon: "◆", // fallback text icon
  },
  itra: {
    id: "itra",
    name: "ITRA",
    shortName: "ITRA",
    description: "International Trail Running Association — global trail race certification",
    website: "https://itra.run",
    logoUrl: null,
    color: "var(--z-qual-itra)",
    accentColor: "var(--z-white)",
    valueLabel: "ITRA Points",
    valueUnit: "pts",
    hasNumericValue: true, // e.g. 500 ITRA points
    icon: "▲",
  },
  vts: {
    id: "vts",
    name: "Vietnam Trail Series",
    shortName: "VTS",
    description: "Vietnam Trail Series — leading trail running series in Vietnam",
    website: null,
    logoUrl: null,
    color: "var(--z-qual-vts)",
    accentColor: "var(--z-white)",
    valueLabel: "VTS Member",
    valueUnit: null,
    hasNumericValue: false, // membership only, no numeric value
    icon: "●",
  },
  urs: {
    id: "urs",
    name: "Ultra Running Series",
    shortName: "URS",
    description: "Ultra Running Series Vietnam",
    website: null,
    logoUrl: null,
    color: "var(--z-qual-urs)",
    accentColor: "var(--z-white)",
    valueLabel: "URS Member",
    valueUnit: null,
    hasNumericValue: false,
    icon: "●",
  },
  aim: {
    id: "aim",
    name: "AIM (Association Internationale des Marathons)",
    shortName: "AIM",
    description: "International Association of Marathons and Distance Races",
    website: "https://aims-worldrunning.org",
    logoUrl: null,
    color: "var(--z-qual-aim)",
    accentColor: "var(--z-white)",
    valueLabel: "AIM Member",
    valueUnit: null,
    hasNumericValue: false,
    icon: "●",
  },
};

// Helper: get body by id
export function getQualificationBody(bodyId) {
  return QUALIFICATION_BODIES[bodyId] ?? null;
}

// Helper: get all bodies as array (for Admin UI dropdowns)
export function getAllQualificationBodies() {
  return Object.values(QUALIFICATION_BODIES);
}

// Helper: format qualification label for display
// e.g. { body: "utmb", value: 3 } → "3 Running Stones"
// e.g. { body: "vts" }           → "VTS Member"
export function formatQualificationLabel(qual) {
  const body = getQualificationBody(qual.body);
  if (!body) return qual.body;
  if (body.hasNumericValue && qual.value != null) {
    return `${qual.value} ${body.valueLabel}`;
  }
  return body.valueLabel;
}
