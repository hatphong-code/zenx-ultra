// src/components/ui/QualificationBadges.jsx
// Displays qualification badges for a race (UTMB stones, ITRA points, VTS, etc.)
// Used in RacePage race cards and race detail panels
// v1.0 — D3-S2

import { getQualificationBody, formatQualificationLabel } from "../../lib/engines/qualificationBodies";

const S = {
  container: {
    display: "flex",
    flexWrap: "wrap",
    gap: "var(--z-space-15)",
    alignItems: "center",
  },
  badge: (color, size) => ({
    display: "inline-flex",
    alignItems: "center",
    gap: size === "sm" ? 3 : 4,
    background: `color-mix(in srgb, ${color} 9%, transparent)`,
    border: `1px solid color-mix(in srgb, ${color} 25%, transparent)`,
    borderRadius: "var(--z-radius-sm)",
    padding: size === "sm" ? "2px 6px" : "3px 9px",
    fontSize: size === "sm" ? 10 : 11,
    fontWeight: 700,
    color: color,
    letterSpacing: "0.07em",
    whiteSpace: "nowrap",
    lineHeight: 1.4,
  }),
  icon: (size) => ({
    fontSize: size === "sm" ? 9 : 10,
    lineHeight: 1,
  }),
  value: {
    fontVariantNumeric: "tabular-nums",
  },
};

// size: "sm" | "md" (default "md")
export default function QualificationBadges({ qualifications, size = "md" }) {
  if (!qualifications?.length) return null;

  return (
    <div style={S.container}>
      {qualifications.map((q, idx) => {
        const body = getQualificationBody(q.body);
        if (!body) return null;

        return (
          <span
            key={idx}
            style={S.badge(body.color, size)}
            title={q.notes ?? body.description}
          >
            <span style={S.icon(size)}>{body.icon}</span>
            <span style={S.value}>
              {body.hasNumericValue && q.value != null
                ? `${q.value} ${body.valueUnit}`
                : body.shortName}
            </span>
          </span>
        );
      })}
    </div>
  );
}
