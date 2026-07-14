# ZenX Ultra Documentation Source of Truth

Last reviewed: 2026-07-14
Status: canonical documentation governance

## Precedence

When documents disagree, use this order:

1. ZENX_CANONICAL_ARCHITECTURE.md - non-negotiable boundaries, ownership and data contracts.
2. ZENX_ULTRA_MASTER.md - implemented system reference and current schemas.
3. ZENX_CANONICAL_ROADMAP.md - delivery status, dependencies and future sequence.
4. ZENX_DESIGN_SYSTEM.md and ADMIN_SYSTEM_SPEC.md - domain-specific UI/admin specifications.
5. ../01_sprint/CURRENT_SPRINT.md - current execution snapshot.
6. ../01_sprint/HANDOFF.md - operational continuation note.
7. ../01_sprint/PROGRESS_CLAUDE.md - append-only historical log.
8. Sprint briefs, audits and archived files - historical inputs unless explicitly marked active.

Production code and deployed Firestore data remain the final evidence of implementation. Documentation must be corrected when it conflicts with verified production behavior.

## Status vocabulary

| Status | Meaning |
|---|---|
| DONE | Implemented, verified and deployed where deployment applies. |
| FOUNDATION | Core contract/data model exists; user-facing or operational completion remains. |
| ACTIVE | The single currently executing scope. |
| PLANNED | Approved work with no active implementation. |
| BLOCKED_DATA | Requires sufficient real longitudinal data. |
| BLOCKED_EXTERNAL | Requires provider approval, credentials, organizer data or legal decision. |
| DEFERRED | Intentionally moved to a later product/platform phase. |
| HISTORICAL | Retained for traceability; not a current instruction. |

## Update rule

- Architecture decisions update Architecture first, then Master, Roadmap and Current Sprint.
- Completed implementation updates Master/Roadmap/Current Sprint/Handoff as appropriate.
- Historical documents are not silently rewritten as current plans.
- CURRENT_SPRINT.md stays concise: current baseline, blockers and next sequence.
- Dates use YYYY-MM-DD.

## Verified baseline - 2026-07-14

- Race Campaign lifecycle, pre/post-race status semantics and Registered-first planning are live.
- Coach/Training plan continuity preserves completed actuals across cancellation, focus-race and distance changes.
- RSI, Prediction and Checklist evidence audits are live.
- Race-Day feed, offline bundle, checkpoint check-ins and append-only corrections are live.
- Outcome inference, learning baseline, calibration backfill and fueling learning are live.
- APF, Injury Prevention, Race Entry Intelligence, Gear Rotation/TCO and private ZenX Score model are live.
- Race Diary supports private editing, immutable revisions and explicit-consent sharing.
- Race Card supports progressive checkpoint/drop-bag logistics interaction with registry provenance.
- AI Coach Race Week Mode activates for the nearest Registered race at D-7, uses server-owned evidence and cannot rewrite deterministic plans or add unplanned intensity.
- Coach plan generation uses completed rolling 4-week training history as the primary load baseline, treats a single low trail week as context rather than capacity loss, consolidates low remaining volume after locked actuals into meaningful sessions, avoids 0.x km micro-run workouts, and lets explicit too-easy / longer-long-run review feedback lift guarded non-injury plans within bounded caps.
- Strava OAuth/sync pipeline is live, including non-distance support activities such as WeightTraining/Yoga/Workout for display and support-load signals; sync also performs a 14-day support lookback to recover recent zero-distance support sessions missed by older filters. Garmin/COROS/Suunto production adapters remain BLOCKED_EXTERNAL.
- Dashboard and Training History surface strength activities without focus and let users add muscle-group focus. These support activities feed session/weekly signals.
- AI Admin Import supports evidence-bound race extraction review and non-UTMB service-image extraction/merge into checkpoint service fields.
- Admin Config baseline and polish are live across General, Milestones, Dashboard, Permissions, Integrations, DataLog, Registry, Import Profiles and Affiliate foundation.
- Affiliate tracking/payment remain blocked by legal/partner/payment decisions and must use a server-side proxy.
- Athlete Profile v2 is the canonical Profile tab with declared/learned/effective layers, Profile Completeness Guards, module save return-to-profile behavior, localized enum/status labels and normalized engine inputs.
- UI foundation is active: user-facing surfaces use the canonical two-font system (Noto Serif Display + Hanken Grotesk), CSS tokens, SectionLabel, semantic primitives and strict design-token audit.
- Section-level labels use the inline accent-gradient rule; in-card group labels use marker-left SectionLabel variant="group"; first-level inactive subtabs use --z-label.
- Latest verified checks: design audit, encoding check and production build passed on 2026-07-14.
