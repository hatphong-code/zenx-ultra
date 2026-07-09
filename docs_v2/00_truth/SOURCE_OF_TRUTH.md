# ZenX Ultra Documentation Source of Truth

Last reviewed: 2026-07-07  
Status: canonical documentation governance

## Precedence

When two documents disagree, use this order:

1. `ZENX_CANONICAL_ARCHITECTURE.md` — non-negotiable boundaries, ownership and data contracts.
2. `ZENX_ULTRA_MASTER.md` — implemented system reference and current schemas.
3. `ZENX_CANONICAL_ROADMAP.md` — delivery status, dependencies and future sequence.
4. `ZENX_DESIGN_SYSTEM.md` and `ADMIN_SYSTEM_SPEC.md` — domain-specific UI/admin specifications.
5. `../01_sprint/CURRENT_SPRINT.md` — current execution snapshot only.
6. `../01_sprint/HANDOFF.md` — short operational continuation note.
7. `../01_sprint/PROGRESS_CLAUDE.md` — append-only historical log; old status labels are not current truth.
8. Sprint briefs and audits — historical execution inputs unless explicitly marked active.

Production code and deployed Firestore data remain the final evidence of implementation. Documentation must be corrected when it conflicts with verified production behavior.

## Status vocabulary

| Status | Meaning |
|---|---|
| `DONE` | Implemented, verified and deployed where deployment applies. |
| `FOUNDATION` | Core contract/data model exists; user-facing or operational completion remains. |
| `ACTIVE` | The single currently executing scope. |
| `PLANNED` | Approved work with no active implementation. |
| `BLOCKED_DATA` | Requires sufficient real longitudinal data. |
| `BLOCKED_EXTERNAL` | Requires provider approval, credentials, organizer data or legal decision. |
| `DEFERRED` | Intentionally moved to a later product/platform phase. |
| `HISTORICAL` | Retained for traceability; not a current instruction. |

Avoid ambiguous symbols in current or newly reconciled rows. Older delivery-history tables may retain legacy icons for chronology, but the Current Delivery Ledger and reconciled phase rows must use one of the text statuses above.

## Update rule

- Architecture decisions update Architecture first, then Master, Roadmap and Current Sprint.
- Completed implementation updates Master, Roadmap, Current Sprint and Progress Log in the same work unit.
- Historical documents are never silently rewritten as current plans; add a `HISTORICAL` banner.
- `CURRENT_SPRINT.md` must remain concise and contain only the current baseline, active scope, blockers and next sequence.
- Dates use `YYYY-MM-DD`.

## Verified baseline — 2026-07-07

- Race Campaign lifecycle, pre/post-race status semantics and Registered-first planning are live.
- Coach/Training plan continuity preserves completed actuals across cancellation, focus-race and distance changes.
- RSI, Prediction and Checklist evidence audits are live.
- Race-Day feed, offline bundle, checkpoint check-ins and append-only corrections are live.
- Outcome inference, learning baseline, calibration backfill and fueling learning are live.
- APF, Injury Prevention, Race Entry Intelligence, Gear Rotation/TCO and private ZenX Score model are live.
- Race Diary supports private editing, immutable revisions and explicit-consent sharing.
- Race Card supports progressive checkpoint/drop-bag logistics interaction with registry provenance.
- AI Coach Race Week Mode activates for the nearest Registered race at D-7, uses server-owned evidence and cannot rewrite deterministic plans or add unplanned intensity.
- Coach plan generation uses completed rolling 4-week training history as the primary load baseline, treats a single low trail week as normal context rather than capacity loss, consolidates low remaining volume after locked actuals into meaningful sessions, avoids 0.x km micro-run workouts, and lets explicit "too easy / longer long run" review feedback lift guarded non-injury plans within bounded caps.
- Strava OAuth/sync pipeline is live, including non-distance support activities such as WeightTraining/Yoga/Workout for display and support-load signals; sync also performs a 14-day support lookback to recover recent zero-distance support sessions missed by older filters. Garmin/COROS/Suunto production adapters remain `BLOCKED_EXTERNAL`.
- AI Admin import supports evidence-bound race extraction review and non-UTMB service-image extraction/merge into checkpoint service fields.
- Last verified regression: 53 test files, 301 tests passed; production build and encoding checks passed.
