# ZENX_CONTEXT.md

Context ngắn dùng để mở phiên làm việc mới với ZenX Ultra.

Last updated: 2026-07-14

---

## 1. Founder context

Hà Thanh Phong — Founder ZenX Ultra.

Không phải developer theo nghĩa truyền thống; là người thiết kế kiến trúc sản phẩm, engine logic và trải nghiệm dựa trên thực chiến ultra trail.

Nguyên tắc làm việc:

- Architecture-first, không feature-first.
- Mỗi thay đổi phải có lý do tồn tại và không phá đường scale sau này.
- Engine/data logic phải traceable; không chấp nhận “cảm giác đúng”.
- AI là lớp giải thích/cố vấn, không phải lớp quyết định thay deterministic engine.

## 2. ZenX Ultra là gì

ZenX Ultra là Human Performance Intelligence System cho ultra trail runners.

Không phải fitness tracker, không phải chatbot, không phải dashboard data. Hệ thống cốt lõi là deterministic engine stack:

- Race/RSI
- Prediction
- Coach/Training
- Athlete Profile
- Fueling
- Gear
- Checklist
- Outcome learning/calibration

Triết lý: Stillness in Motion · System over Emotion.

## 3. Trạng thái sản phẩm hiện tại

Production: `https://ultra.zenx.asia`

Đã hoàn thiện và deploy:

- Race campaign architecture, Registered-first training focus và pre/post-race status semantics.
- AI Coach Race Week Mode D-7 cho race đã đăng ký.
- Coach plan continuity khi cancel/change focus/change race distance.
- Strava OAuth/sync, bao gồm support activities như Strength/WeightTraining/Yoga/Workout.
- Strength focus bổ sung từ Dashboard và Training History.
- Athlete Profile v2: declared/learned/effective layers, completeness guard, module detail UX.
- Admin Config: General, Milestones, Dashboard, Permissions, Integrations, DataLog, Registry, Import Profiles, Affiliate foundation.
- AI Admin Import: evidence-bound race extraction và non-UTMB service-image merge.
- UI foundation: two-font design system, spacing/type tokens, `SectionLabel`, semantic primitives, stricter design-token audit.

Deferred/blocked:

- PDF Export: deferred by product decision.
- Garmin/COROS/Suunto adapters: blocked by provider approvals/credentials.
- Behavior/Season/ML feature store: blocked by representative longitudinal data.
- Production affiliate tracking/payment: requires legal/partner/payment decisions and server-side proxy.

## 4. Documentation read order

Use this order when resuming work:

1. `docs_v2/00_truth/SOURCE_OF_TRUTH.md`
2. `docs_v2/01_sprint/CURRENT_SPRINT.md`
3. `docs_v2/01_sprint/HANDOFF.md`
4. Relevant file under `docs_v2/00_truth/` or `docs_v2/03_modules/`

Treat `docs_v2/_archive` and old sprint briefs as historical only.

## 5. Implementation rules

- Engine logic never lives in UI components.
- Firestore reads/writes never live inside pure engines.
- API keys/secrets never live in client code.
- User-facing UI uses canonical CSS tokens and shared primitives.
- Admin UI uses Admin/Topo Atlas primitives/tokens.
- Build, design audit and encoding check must pass before deploy.

## 6. Current UI foundation decisions

- User-facing fonts: `Noto Serif Display` for display/page titles; `Hanken Grotesk` for body, UI, labels, controls and data.
- `SectionLabel` is canonical:
  - section-level/default: thin inline accent-gradient rule.
  - `variant="group"`: marker-left in-card group label.
  - `variant="underline"`: experimental fallback only.
- First-level subtabs use underline navigation; inactive text uses `--z-label`, active text/underline uses `--z-accent`.
- Avoid new page-local uppercase label styles when `SectionLabel`, `Kicker`, `MetricLabel`, `StatusBadge` or `TabBar` applies.

---

Maintained for working context. Canonical truth remains in `docs_v2/00_truth`.
