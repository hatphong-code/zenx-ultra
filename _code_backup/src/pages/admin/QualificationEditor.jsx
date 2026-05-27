// src/pages/admin/QualificationEditor.jsx
// v1.1 — light theme (adminTokens)

import { useState } from "react";
import { getAllQualificationBodies, getQualificationBody, formatQualificationLabel } from "../../lib/engines/qualificationBodies";
import { ADMIN_COLORS, ADMIN_S, getQualBadgeStyle } from "./adminTokens";

export default function QualificationEditor({ qualifications = [], onChange }) {
  const bodies = getAllQualificationBodies();
  const [newBody, setNewBody] = useState(bodies[0]?.id ?? "utmb");
  const [newValue, setNewValue] = useState("");
  const [newNotes, setNewNotes] = useState("");

  const selectedBody = getQualificationBody(newBody);

  function handleAdd() {
    if (!newBody) return;
    const entry = {
      body: newBody,
      value: selectedBody?.hasNumericValue && newValue !== "" ? Number(newValue) : null,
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
    <div style={{ marginTop: 14 }}>
      {/* Header */}
      <div style={{
        fontSize: 10, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase",
        color: ADMIN_COLORS.textMuted, marginBottom: 8,
      }}>
        Qualifications
      </div>

      {/* Existing qualifications */}
      {qualifications.length === 0 ? (
        <div style={{
          fontSize: 12, color: ADMIN_COLORS.textSubtle, fontStyle: "italic",
          padding: "8px 0 10px",
        }}>
          No qualifications — race is not certified by any body.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 5, marginBottom: 10 }}>
          {qualifications.map((q, idx) => {
            const body = getQualificationBody(q.body);
            const badgeStyle = getQualBadgeStyle(q.body);
            return (
              <div key={idx} style={{
                display: "flex", alignItems: "center", gap: 8,
                background: ADMIN_COLORS.surfaceBase,
                border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
                borderRadius: 6, padding: "7px 10px",
                boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
              }}>
                <span style={{
                  ...ADMIN_S.badge, ...badgeStyle,
                  fontSize: 10, padding: "2px 8px",
                }}>
                  {body?.icon ?? "●"} {body?.shortName ?? q.body}
                </span>
                <span style={{ fontSize: 12, color: ADMIN_COLORS.textSecondary, flex: 1, fontWeight: 500 }}>
                  {formatQualificationLabel(q)}
                </span>
                {q.notes && (
                  <span style={{ fontSize: 11, color: ADMIN_COLORS.textSubtle, flex: 1 }}>{q.notes}</span>
                )}
                <button
                  onClick={() => handleRemove(idx)}
                  style={{
                    background: "none", border: "none", color: ADMIN_COLORS.textSubtle,
                    cursor: "pointer", fontSize: 13, padding: "2px 4px",
                    borderRadius: 4, lineHeight: 1, flexShrink: 0,
                    transition: "color 0.1s",
                  }}
                  title="Remove"
                >✕</button>
              </div>
            );
          })}
        </div>
      )}

      {/* Add form */}
      <div style={{
        background: ADMIN_COLORS.surfaceSunken,
        border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
        borderRadius: 6, padding: "10px 12px",
      }}>
        <div style={{
          fontSize: 10, fontWeight: 600, color: ADMIN_COLORS.textMuted,
          letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 8,
        }}>
          + Add Qualification
        </div>
        <div style={{ display: "flex", gap: 6, marginBottom: 6, flexWrap: "wrap" }}>
          <select
            style={{ ...ADMIN_S.select, flex: "1 1 160px", minWidth: 0, fontSize: 12 }}
            value={newBody}
            onChange={e => { setNewBody(e.target.value); setNewValue(""); }}
          >
            {bodies.map(b => (
              <option key={b.id} value={b.id}>{b.shortName} — {b.name}</option>
            ))}
          </select>

          {selectedBody?.hasNumericValue && (
            <input
              style={{ ...ADMIN_S.input, width: 80, flexShrink: 0, fontSize: 12 }}
              type="number"
              min={0}
              placeholder={selectedBody.valueUnit ?? "value"}
              value={newValue}
              onChange={e => setNewValue(e.target.value)}
              title={selectedBody.valueLabel}
            />
          )}

          <input
            style={{ ...ADMIN_S.input, flex: "1 1 140px", minWidth: 0, fontSize: 12 }}
            type="text"
            placeholder="Notes (optional)"
            value={newNotes}
            onChange={e => setNewNotes(e.target.value)}
          />

          <button
            style={{ ...ADMIN_S.btn, ...ADMIN_S.btnPrimary, flexShrink: 0, fontSize: 12 }}
            onClick={handleAdd}
          >
            Add
          </button>
        </div>
        {selectedBody && (
          <div style={{ fontSize: 11, color: ADMIN_COLORS.textSubtle }}>
            {selectedBody.description}
            {selectedBody.hasNumericValue && ` · ${selectedBody.valueLabel}`}
          </div>
        )}
      </div>
    </div>
  );
}