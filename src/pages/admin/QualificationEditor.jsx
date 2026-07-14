// src/pages/admin/QualificationEditor.jsx
// v2.0 — dark theme (adminTokens.topo)
// Drop-in replacement: same imports, same props, same exports.
// Only visual treatment changes. Behavior is identical to v1.1.

import { useState } from "react";
import {
  getAllQualificationBodies,
  getQualificationBody,
  formatQualificationLabel,
} from "../../lib/engines/qualificationBodies";
import {
  ADMIN_COLORS,
  ADMIN_S,
  ADMIN_SHADOW,
  ADMIN_TYPE,
  getQualBadgeStyle,
} from "./adminTokens";

export default function QualificationEditor({ qualifications = [], onChange }) {
  const bodies = getAllQualificationBodies();
  const [newBody, setNewBody] = useState(bodies[0]?.id ?? "utmb");
  const [newValue, setNewValue] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [hoverIdx, setHoverIdx] = useState(null);
  const [removeHoverIdx, setRemoveHoverIdx] = useState(null);

  const selectedBody = getQualificationBody(newBody);

  function handleAdd() {
    if (!newBody) return;
    const entry = {
      body: newBody,
      value:
        selectedBody?.hasNumericValue && newValue !== ""
          ? Number(newValue)
          : null,
      notes: newNotes.trim() || null,
    };
    onChange([...qualifications, entry]);
    setNewValue("");
    setNewNotes("");
  }

  function handleRemove(idx) {
    onChange(qualifications.filter((_, i) => i !== idx));
  }

  return (
    <div style={{ marginTop: "var(--z-space-35)" }}>
      {/* ─── HEADER ─────────────────────────────────────────── */}
      <div
        style={{
          ...ADMIN_TYPE.caption,
          color: ADMIN_COLORS.textMuted,
          marginBottom: "var(--z-space-2)",
          display: "flex",
          alignItems: "center",
          gap: "var(--z-space-2)",
        }}
      >
        <span>Qualifications</span>
        {qualifications.length > 0 && (
          <span style={ADMIN_S.countPill}>{qualifications.length}</span>
        )}
      </div>

      {/* ─── LIST ───────────────────────────────────────────── */}
      {qualifications.length === 0 ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "var(--z-space-25)",
            padding: "var(--z-space-3) var(--z-space-35)",
            marginBottom: "var(--z-space-25)",
            background: ADMIN_COLORS.surfaceSunken,
            border: `1px dashed ${ADMIN_COLORS.surfaceBorder}`,
            borderRadius: "var(--z-radius-sm)",
            color: ADMIN_COLORS.textSubtle,
            fontSize: 12,
            fontStyle: "italic",
          }}
        >
          <MountainGlyph color={ADMIN_COLORS.textDisabled} size={14} />
          <span>No qualifications — race is not certified by any body.</span>
        </div>
      ) : (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "var(--z-space-15)",
            marginBottom: "var(--z-space-25)",
          }}
        >
          {qualifications.map((q, idx) => {
            const body = getQualificationBody(q.body);
            const badgeStyle = getQualBadgeStyle(q.body);
            const isHover = hoverIdx === idx;
            const isRemoveHover = removeHoverIdx === idx;
            return (
              <div
                key={idx}
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "var(--z-space-25)",
                  background: isHover
                    ? ADMIN_COLORS.surfaceRaised
                    : ADMIN_COLORS.surfaceBase,
                  border: `1px solid ${
                    isHover
                      ? ADMIN_COLORS.borderStrong
                      : ADMIN_COLORS.surfaceBorder
                  }`,
                  borderRadius: "var(--z-radius-sm)",
                  padding: "var(--z-space-2) var(--z-space-25)",
                  boxShadow: ADMIN_SHADOW.sm,
                  transition:
                    "background 0.12s, border-color 0.12s",
                }}
              >
                <span
                  style={{
                    ...ADMIN_S.badge,
                    ...badgeStyle,
                    fontSize: 10,
                    padding: "var(--z-space-05) var(--z-space-2)",
                    flexShrink: 0,
                  }}
                >
                  {body?.icon ?? "▲"}{" "}
                  {body?.shortName ?? q.body.toUpperCase()}
                </span>

                <span
                  style={{
                    fontSize: 12,
                    color: ADMIN_COLORS.textPrimary,
                    fontWeight: 500,
                    fontFamily: ADMIN_TYPE.fontFamily,
                    whiteSpace: "nowrap",
                  }}
                >
                  {formatQualificationLabel(q)}
                </span>

                {q.notes && (
                  <span
                    style={{
                      fontSize: 11,
                      color: ADMIN_COLORS.textMuted,
                      flex: 1,
                      minWidth: 0,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      paddingLeft: "var(--z-space-1)",
                      borderLeft: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
                    }}
                    title={q.notes}
                  >
                    {q.notes}
                  </span>
                )}
                {!q.notes && <span style={{ flex: 1 }} />}

                <button
                  onClick={() => handleRemove(idx)}
                  onMouseEnter={() => setRemoveHoverIdx(idx)}
                  onMouseLeave={() => setRemoveHoverIdx(null)}
                  style={{
                    background: isRemoveHover
                      ? ADMIN_COLORS.accentRedBg
                      : "transparent",
                    border: `1px solid ${
                      isRemoveHover
                        ? ADMIN_COLORS.accentRedBorder
                        : "transparent"
                    }`,
                    color: isRemoveHover
                      ? ADMIN_COLORS.accentRed
                      : ADMIN_COLORS.textSubtle,
                    cursor: "pointer",
                    fontSize: 12,
                    padding: "var(--z-space-1) var(--z-space-15)",
                    borderRadius: "var(--z-radius-sm)",
                    lineHeight: 1,
                    flexShrink: 0,
                    transition:
                      "background 0.12s, color 0.12s, border-color 0.12s",
                    fontFamily: ADMIN_TYPE.fontMono,
                  }}
                  title="Remove qualification"
                  aria-label="Remove qualification"
                >
                  ✕
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* ─── ADD FORM ───────────────────────────────────────── */}
      <div
        style={{
          background: ADMIN_COLORS.surfaceSunken,
          border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
          borderRadius: "var(--z-radius-sm)",
          padding: "var(--z-space-25) var(--z-space-3)",
        }}
      >
        <div
          style={{
            ...ADMIN_TYPE.caption,
            color: ADMIN_COLORS.textMuted,
            marginBottom: "var(--z-space-2)",
            display: "flex",
            alignItems: "center",
            gap: "var(--z-space-15)",
          }}
        >
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: 14,
              height: 14,
              borderRadius: "var(--z-radius-sm)",
              background: ADMIN_COLORS.accentAmberBg,
              color: ADMIN_COLORS.accentAmber,
              fontFamily: ADMIN_TYPE.fontMono,
              fontSize: 11,
              fontWeight: 700,
              lineHeight: 1,
            }}
          >
            +
          </span>
          Add Qualification
        </div>

        <div
          style={{
            display: "flex",
            gap: "var(--z-space-15)",
            marginBottom: "var(--z-space-2)",
            flexWrap: "wrap",
          }}
        >
          <select
            style={{
              ...ADMIN_S.select,
              flex: "1 1 180px",
              minWidth: 0,
              fontSize: 12,
              height: 32,
              padding: "var(--z-space-0) var(--z-space-25)",
            }}
            value={newBody}
            onChange={(e) => {
              setNewBody(e.target.value);
              setNewValue("");
            }}
          >
            {bodies.map((b) => (
              <option key={b.id} value={b.id}>
                {b.shortName} — {b.name}
              </option>
            ))}
          </select>

          {selectedBody?.hasNumericValue && (
            <input
              style={{
                ...ADMIN_S.input,
                width: 84,
                flexShrink: 0,
                fontSize: 12,
                height: 32,
                padding: "var(--z-space-0) var(--z-space-25)",
                fontFamily: ADMIN_TYPE.fontMono,
                textAlign: "center",
              }}
              type="number"
              min={0}
              placeholder={selectedBody.valueUnit ?? "value"}
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              title={selectedBody.valueLabel}
            />
          )}

          <input
            style={{
              ...ADMIN_S.input,
              flex: "1 1 160px",
              minWidth: 0,
              fontSize: 12,
              height: 32,
              padding: "var(--z-space-0) var(--z-space-25)",
            }}
            type="text"
            placeholder="Notes (optional)"
            value={newNotes}
            onChange={(e) => setNewNotes(e.target.value)}
          />

          <button
            style={{
              ...ADMIN_S.btn,
              ...ADMIN_S.btnPrimary,
              flexShrink: 0,
              fontSize: 12,
              height: 32,
              padding: "var(--z-space-0) var(--z-space-4)",
            }}
            onClick={handleAdd}
            onMouseEnter={(e) =>
              (e.currentTarget.style.filter = "brightness(1.08)")
            }
            onMouseLeave={(e) =>
              (e.currentTarget.style.filter = "brightness(1)")
            }
          >
            Add
          </button>
        </div>

        {selectedBody && (
          <div
            style={{
              fontSize: 11,
              color: ADMIN_COLORS.textSubtle,
              lineHeight: 1.5,
              fontFamily: ADMIN_TYPE.fontFamily,
            }}
          >
            {selectedBody.description}
            {selectedBody.hasNumericValue && (
              <span
                style={{
                  marginLeft: 6,
                  paddingLeft: "var(--z-space-15)",
                  borderLeft: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
                  color: ADMIN_COLORS.textMuted,
                  fontFamily: ADMIN_TYPE.fontMono,
                  fontSize: 10,
                  letterSpacing: "0.04em",
                }}
              >
                {selectedBody.valueLabel}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Inline mountain glyph (for empty state) ────────────────────
function MountainGlyph({ color = "currentColor", size = 14 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0 }}
    >
      <path d="M3 20l5-9 4 7 3-5 6 7H3z" />
    </svg>
  );
}
