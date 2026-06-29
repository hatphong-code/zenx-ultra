# ZENX ULTRA — CURRENT SPRINT
## Last updated: 2026-06-29

## D5.2 — Coach Plan Flow + Recovery Context — DONE 2026-06-23

| Module | Status | Notes |
|--------|--------|-------|
| W26 plan flow | DONE | Current/previous week resolution no longer loops through W25 review or duplicates actuals |
| Home -> AI Coach | DONE | Ask AI Coach opens Coach / Chat directly |
| Core/Cross-train completion audit | DONE | Support signals, multi-workout adherence and next-week prescription covered by deterministic tests |
| Recovery data contract | DONE | No daily input required; default sleep 7h and stress 5 |
| Daily recovery exceptions | DONE | User records only insufficient sleep and/or unusually high stress |
| Readiness weighting | DONE | Recovery is penalty-only, no positive bonus, combined penalty capped at 8 points |
| Coach integration | DONE | AI Coach and Coach Plan receive issue-day count and the low-weight recovery contract |
| Fueling evidence semantics | DONE 06-23 | Ordinary meals are assumed normal; only explicit fueling evidence on sessions >=150 min is assessed |
| Overnight exposure semantics | DONE 06-23 | Evening workouts are normal; only sessions reaching 02:00–05:00 count as overnight adaptation |
| Home intelligence semantics | DONE 06-23 | Completed week drives readiness; current week drives progress/recovery; active plan drives today's instruction |
| Coach weekly ordering | DONE 06-23 | Legacy Rest placeholders removed when a same-day workout exists; rows render Mon→Sun with multi-workouts adjacent |
| Home locale + rolling chart | DONE 06-23 | Today Plan note uses Coach localization; 12-week chart always ends at current ISO week |
| Home load insight | DONE 06-29 | Removed static W18/96 km copy; insight now compares the two latest completed weeks and treats W27 as in progress |
| Home contextual actions | DONE 06-29 | Static navigation shortcuts replaced by support-session, upcoming-race and contextual Coach actions with exact deep links |
| Coach Chat precision foundation | DONE 06-29 | Server-owned evidence, Firebase auth/rate limits, Active Plan adherence, structured response and evidence UI |

### D5.2 locked decisions

- Missing recovery input means normal, not missing data.
- Sleep above 7 hours and stress below 5 never add readiness.
- Recovery context cannot independently collapse or override a deterministic Coach Plan.
- Recovery records live at `users/{uid}/recoveryCheckins/{YYYY-MM-DD}` and roll up into weekly signals.
- Training Week Log is the exception-entry surface; users do not maintain weekly sleep/stress sliders.
- Everyday meals and short-session nutrition are outside the weekly fueling score.
- Missing provider fueling data is `unknown`, not `false` or zero.
- Fueling is `not_required` when the week has no run of at least 150 minutes.
- A run beginning after 20:00 but ending before the circadian-low window is an evening session, not night exposure.
- Home must never interpret an incomplete current-week load score as athlete risk/readiness.
- Home readiness uses the latest completed week plus only the bounded current recovery adjustment.
- Current-week distance/vertical remain progress metrics and do not replace the completed-week assessment basis.
- Today's plan is labelled as a prescription, not as a completed activity.
- A day cannot contain both Rest and an active workout in the canonical executable plan.
- Actual activity may match only one canonical plan row; stale Rest placeholders cannot also display it as bonus.
- Home and Coach use the same localization function for structured workout notes.
- The training-load chart always contains the current ISO week, including zero-activity weeks.
- Current-week kilometers are shown as progress; current-week readiness remains unplotted until the week is complete.
- Home load commentary must be derived from dated weekly signals; it must not infer an intentional deload from a distant or hard-coded peak.
- Dashboard actions are state-driven, not a duplicate navigation menu: support logging belongs beside today's plan; race and Coach suggestions are limited to two contextual cards.
- Dashboard never surfaces Gear, recovery check-in or plan generation in contextual actions; those flows already have canonical surfaces.
- Context actions must deep-link to the exact Training form, Race tab/entity or Coach chat draft, and must never auto-save or auto-send.
- Coach Chat client sends only messages, language and structured planning constraints; the server owns evidence retrieval and system instructions.
- Personal-beta policy: all ZenX `sessionSignals`, including provider-derived signals, are `aiAllowed:true` while the product is single-user testing. Provenance remains attached for a future policy change.
- Current-week distance/vertical come from the live session rollup and remain provisional; current-week readiness is never presented as a completed assessment.
- Chat output is schema-constrained and separates answer, evidence, actions, uncertainty, safety and planning context.
- A chat transcript is not an executable Weekly Plan and cannot be saved as one.

---

## PHASE D2 — Intelligence Expansion ✅ COMPLETE — 2026-05-25

---

## PHASE D3 — Pre-Race Intelligence 🔄 ACTIVE

| Module | Status | Notes |
|--------|--------|-------|
| D3-F0a: Race DB Schema + Seed | ✅ DONE 05-25 | Architecture finalized |
| D3-Admin UI | ✅ DONE 05-26 | Full CRUD, AI Import, role management |
| D3-S1: Schema Foundation v3.0 | ✅ DONE 05-26 | races sub-collection, migration script |
| D3-F0b: RaceForm Integration | ✅ DONE 05-26 | Prerequisites: Admin UI & F0a ✅ |
| D3-S2: Qualifications + Data Cleanup | ✅ DONE 05-27 | qualificationBodies, seedRaces v3, QualEditor |
| D3-S3: Engine Migration | ✅ DONE 05-29 | After Admin Fixes |
| D3-S4: User UI Migration | ✅ DONE 05-30 | Build OK, CourseProfile deployed |
| RacePage Weather City Fix | ✅ DONE 05-26 | event.location > startLocation |
| D3-F1: Checklist Engine v1.0 | ✅ DONE 05-25 | Pure engine, no GPX needed |
| D3-F2: Pre-Race Checklist Page UI | ✅ DONE 05-25 | BTC/ZenX badge, priority filter |
| D3-F3: GPX Parser + Race Plan | 🔒 LOCKED | GPX từ BTC 2-4 tuần trước race |
| D3-F4: PDF Export | 🔲 PLANNED | Prerequisites: F2 done ✅ |

---

## PHASE D3 — Admin Redesign (Topo Atlas) ✅ COMPLETE — 2026-05-27

| PR | Scope | Status |
|----|-------|--------|
| PR 1 | Token swap | ✅ DONE 05-27 |
| PR 2 | Topbar + sidebar | ✅ DONE 05-27 |
| PR 3 | Race cards + ElevationProfile | ✅ DONE 05-27 |
| PR 4 | Race drawer | ✅ DONE 05-27 |
| PR 5 | Gear/Users/Import/Seed tabs | ✅ DONE 05-27 |

---

## PHASE D3 — Admin Fixes 🔄 IN PROGRESS — 2026-05-29

| Fix | Status | Notes |
|-----|--------|-------|
| Mục 1: Edit/Delete Event, Edition, Series | ✅ DONE 05-28 | handleDeleteEvent cascade, Series modal |
| Mục 2: Gear Registry CRUD | ✅ DONE 05-29 | AdminGearTab v3.0, adminDb gear functions, firestore.rules, AdminSeedTab seed card |
| Mục 3: Import Mode 1 | ✅ DONE 05-28 | schema transform raceEvent→event |
| Mục 3: Import Mode 2 — Deterministic parser | ✅ DONE 06-01 | Header auto-detect, checkpoint normalization, review validation |
| Mục 3: Import Mode 2 — UTMB service decoder | ✅ DONE 05-28 | +2..+6 tier system |
| Mục 3: Import Mode 2 — Cutoff resolve | ✅ DONE 05-28 | monotonic, timezone-safe |
| Mục 3: Import Mode 3 GPX | ✅ DONE (basic) | Apply to Race Doc, verify flow |
| Mục 4: Race Gear Editor | ✅ DONE 05-29 | GearEditor + GPX inline import in Race Drawer |

### Import Mode 2 — còn lại
- Test với nhiều race formats (VMM, VTM, VTS, CCC timechart)
- `EVENT_SERVICE_PROFILES` mở rộng cho series khác
- Service detail từ image (icon labels) cho non-UTMB races

---

## PHASE D3 — Checklist 2-Source Architecture ✅ DONE 2026-06-01

---

## PHASE D4-INT — Device & Strava Integration 🔄 ACTIVE

> Strategy: **device-first** (Garmin/COROS primary). Strava = bootstrap pipeline + fallback.
> Canonical priority: `garmin > coros > suunto > strava`. Raw provider activity keeps its provider policy; personal-beta ZenX `sessionSignals` are temporarily `aiAllowed:true` for Coach.
> Full decisions + schema: PROGRESS_CLAUDE.md → entry "[D4-INT … Architecture & Compliance Decisions]".

| Module | Status | Notes |
|--------|--------|-------|
| D4-INT-S1: Strava OAuth Connect | ✅ DONE 06-03 | stravaOAuthCallback CF, token schema (CF-only) + rules, Connect/Disconnect UI |
| D4-INT-S2: Activity Sync + Dedup | ✅ DONE 06-03 | stravaSync CF, providerPolicy.js, dedupeKey/duplicateOf, write trainingDb |
| D4-INT-S3: Replace manual-log UX | ✅ DONE 06-03 | activities→sessionSignals→weeklySignals pipeline; Activity History UI; Coach wired |
| D4-INT — Admin Integrations Config | ✅ DONE 06-04 | Provider readiness panel, plug-in ready khi API về |
| D4-INT — Header Auto-sync | ✅ DONE 06-04 | ProviderSyncPill, 15-min throttle, ghost header cleanup |
| D4-INT-S4: FIT Parser + Device Adapters | 🔲 PLANNED | fitParser.js → Garmin → COROS; Webhooks |
| D4 - Training Pipeline Fix | ✅ DONE 06-04 | Manual→pipeline, unified history, Week Log from sessionSignals, Strava AI toggle |


### Locked decisions
- Data model: `users/{uid}/activities/{provider_activityId}` + `provider`/`aiAllowed`/`dedupeKey`/`duplicateOf`
- `sessionSignals/{derivedFromId}` — ZenX-native transform layer, aiAllowed:true, docId idempotent
- `providerPolicy.js` = single source of truth cho AI-gating + dedup priority
- Raw Strava activities retain `aiAllowed:false`; personal single-user beta temporarily permits their ZenX-native `sessionSignals` as `aiAllowed:true` Coach evidence, with provenance preserved.
- AI Coach đọc `sessionSignals` 28 ngày trong authenticated Cloud Function; client không còn dựng canonical evidence hoặc system prompt.
- `manualOverride:true` trên weeklySignal doc → sync không bao giờ ghi đè

### NEXT — D4-INT-S4: FIT Parser + Device Adapters
Prerequisites:
- [ ] Garmin Developer Program approval
- [ ] COROS API application approval
- [ ] Strava subscription active (giữ Standard Tier từ 30/06/2026)

S4 scope (mở chat riêng khi approval về):
- `fitParser.js` — parse FIT binary → ZenX activity schema
- `garminAdapter.js`, `corosAdapter.js` — API-specific transform
- Device sync webhook (Garmin Health API push model)
- `StravaConnect.handleSync()` → trigger `writeSessionSignals` sau mỗi sync (hiện chỉ chạy ở TrainingPage mount)

---

## SYSTEM STATUS — 2026-06-03

| Component | Status |
|-----------|--------|
| Firebase Hosting | ✅ Live — zenx-ultra.web.app |
| Custom Domain | ✅ Live — zenx.asia |
| Cloud Functions (askCoach) | ✅ Active — session context enriched |
| Cloud Functions (getWeather) | ✅ Active v2.3 |
| Cloud Functions (generatePlan) | ✅ Active |
| Cloud Functions (generatePostRacePlan) | ✅ Active v2.4 |
| Cloud Functions (extractRaceData) | ✅ Active |
| Cloud Functions (stravaOAuthCallback) | ✅ Active — D4-INT-S1 |
| Cloud Functions (stravaSync) | ✅ Active — D4-INT-S2 |
| Anthropic API Key | ✅ Valid — version 6 |
| OpenWeather API Key | ✅ Valid — version 2 |
| Firestore + Auth | ✅ Active |
| firestore.rules | ✅ sessionSignals rule added 06-03 |
| firestore.indexes.json | ✅ activities composite index deployed 06-03 |
| activityTransform.js | ✅ + sessionSignal transform + buildSessionContext |
| integrationDb.js | ✅ duplicate import fixed + session signal functions |
| trainingDb.js | ✅ v2.1 + aggregateWeekFromSessionSignals + writeWeeklySignalsFromSessionSignals |
| TrainingPage.jsx | ✅ Activity History + filter 7D/4W/ALL + WeekCard defaultExpanded |
| CoachPage.jsx | ✅ sessionSignals context wired into buildSystem + buildPlanSystem |
| sessionSignals collection | ✅ Live — backfill 60d từ 400 Strava activities |
| weeklySignals (from sessions) | ✅ Live — 8 tuần đã rollup |
| providerPolicy.js | ✅ Unchanged — firewall tuyệt đối |
| gearItems (Firestore) | ✅ 58 items — gearItemRegistry v4.0 |
| Git | ✅ main synced |
| AdminConfigTab.jsx | ✅ Integrations tab added — 4 provider cards, Firestore-backed |
| Dashboard.jsx      | ✅ Auto-sync on mount, ProviderSyncPill, header cleanup |
| LangToggle.jsx     | ✅ Border removed — ghost control |
---

## PHASE D5 — Coach Plan × Training Loop ✅ DONE 2026-06-07

| Module | Status | Notes |
|--------|--------|-------|
| Plan structure — structured planItems JSON | ✅ DONE | buildPlanSystem PLAN_JSON block; client parse + validate; graceful fallback |
| Chat → Plan bridge | ✅ DONE | Bỏ keyword auto-save; explicit save button; generatePlan nhận chat context |
| Active plan store | ✅ DONE | status:active/draft/archived; saveActivePlan + getActivePlan (no composite index) |
| planEngine.js | ✅ DONE | parsePlanItems, stripPlanJson, matchPlanToActuals; upcoming/today/bonus/missed |
| THIS WEEK tab (CoachPage) | ✅ DONE | Active plan + adherence + 7-day grid + expandable rows + pulsing today dot |
| Dashboard Today's Activity | ✅ DONE | Active plan item for today; theme-safe var(--z-t1) |
| Date +1 bug fix | ✅ DONE | activityTransform: startDate (UTC/Z) thay startDateLocal |
| Stale weeklySignal fix | ✅ DONE | writeWeeklySignalsFromSessionSignals: merge live metrics kể cả manualOverride |
| Dashboard live agg | ✅ DONE | liveWeekAgg overlay for current week → 38.2km đúng |
| Training Load chart | ✅ DONE | Y-axis km labels adaptive, 12 weeks, YLABEL_W tight |

### D5 Locked decisions
- `planItems[]` stored in coachPlans, `status:"active"` → single equality query (no composite index)
- `<PLAN_JSON>` block: AI output at end; full response stored for re-parse; display uses stripPlanJson()
- planEngine pure: không có Firestore, không có UI imports
- `upcoming` = future day, `today` = today no activity yet (pulsing dot), `missed` = past day no activity
- Rest day + actuals = `bonus` (shown, not counted in adherence denominator)
- Date source: always `activity.startDate` (UTC/Z) for Timestamp creation

---

## PHASE D5 — D5.x Training Block Engine ✅ DONE 2026-06-19

| Module | Status | Notes |
|--------|--------|-------|
| blockEngine.js | ✅ DONE | Base→Build→Peak→Taper→Race→Recovery detection; completed-week protection; no APF hard dependency |
| Coach block-aware context | ✅ DONE | Deterministic block feeds macro/weekly Coach planning |

Prerequisites: D5 Plan Loop ✅

---

## SYSTEM STATUS — 2026-06-07

| Component | Status |
|-----------|--------|
| Firebase Hosting | ✅ Live — zenx.asia |
| Cloud Functions (askCoach) | ✅ Active |
| Cloud Functions (generatePlan) | ✅ Active — thin Anthropic proxy |
| Cloud Functions (stravaSync) | ✅ Active |
| Anthropic API Key | ✅ Valid |
| Firestore + Auth | ✅ Active |
| planEngine.js | ✅ NEW — src/lib/engines/planEngine.js |
| trainingDb.js | ✅ v2.3 — saveActivePlan, getActivePlan, live re-agg on save |
| CoachPage.jsx | ✅ THIS WEEK tab + expandable rows + Chat→Plan bridge |
| Dashboard.jsx | ✅ Today's Activity + liveWeekAgg + 12-week chart + Y-axis labels |
| TrainingPage.jsx | ✅ Date fix + History refresh + excludes active plan |
| activityTransform.js | ✅ Date fix: startDate (UTC) |
| coachPlans (Firestore) | ✅ planItems[] schema live |
| sessionSignals (Firestore) | ✅ Dates corrected after backfill |
| weeklySignals (Firestore) | ✅ Auto-refresh khi switch History tab |
| ZENX_ULTRA_MASTER.md | ✅ v4.3 — Block Engine dep corrected |
| ZENX_CANONICAL_ROADMAP.md | ✅ v1.2 — D5 ACTIVE + D5.x scheduled |

---

## PHASE D5.1 -- Coach/Training Flow Alignment DONE 2026-06-07

| Module | Status | Notes |
|--------|--------|-------|
| Coach -> Training contract | DONE | Coach authors the weekly plan; Training executes the active weekly plan and records actuals |
| Weekly plan eligibility | DONE | Prevent duplicate active/draft plan per week; Sunday unlocks next week only after final workout is done; Monday 00:00 unlocks the new week |
| Plan creation sources | DONE | Plan can use AI weekly output plus chat context, or be generated without chat context through the same gate |
| Active plan handoff | DONE | Coach active plan becomes Training current-week execution calendar; actuals are matched from sessionSignals |
| Manual session scope | DONE | Session input now accepts only Strength and Cross-train; Run/GPS activities come from provider sync |
| Provider-ready data path | DONE | Strava now; Garmin/COROS later sync activities into the same activities -> sessionSignals -> weeklySignals path |
| Training Overview role | DONE | Overview is execution-focused: today/next workout, adherence, plan target, recent actuals only |
| Coach This Week role | DONE | Coach remains the full plan explanation surface with 7-day structure and detailed adherence |
| Training synced metrics | DONE | Activity cards read distanceKm, movingTimeSec, elevationGainM with legacy fallbacks |
| Bottom nav order | DONE | HOME -> TRAINING -> COACH -> RACE -> GEAR -> PROFILE |
| Profile hydration guard | DONE | Full profiles no longer open the edit wizard on first load; cancel returns to completed profile |
| Training tab label | DONE | Overview subtab label restored via tabOverview i18n key |

### D5.1 Locked decisions
- Coach is the only plan-authoring surface for weekly structure.
- Training must not duplicate Coach's full 7-day plan viewer; it should show execution state and recent actuals.
- Manual Training session is restricted to non-provider activities: Strength and Cross-train.
- GPS/run data should be synced from providers: Strava first, Garmin/COROS later.
- Future device export is a separate phase: Coach plan -> provider/device app -> athlete watch.

### D5.1 Verification
- `npm.cmd run build` PASS
- `npm.cmd test` PASS -- 4 files, 96 tests

---

## PHASE D5.2 -- Coach Plan Draft/Active Flow + Engine Guardrails DONE 2026-06-16

| Module | Status | Notes |
|--------|--------|-------|
| This Week active card cleanup | DONE | Removed misleading `PLAN ->` button from Coach > This Week active plan card |
| Draft delete flow | DONE | Coach > Plan now supports deleting a non-activated draft plan |
| Draft vs active lifecycle | DONE | Plan is official only after `Activate This Plan`; draft can be reviewed, deleted, or regenerated |
| History lifecycle cleanup | DONE | Draft plans are not treated as official plan history; archived/active plans remain the canonical history |
| Current-week locked actuals | DONE | Generate Plan locks completed target-week activities from sessionSignals into the new blueprint |
| Haiku editor role | DONE | Generate Plan can use chat context when present; without chat, engine blueprint remains sufficient |
| Low-readiness guardrail | DONE | Readiness <35 alone becomes moderate risk: no quality intensity, controlled deload, not an automatic heavy volume cut |
| High-risk guardrail | DONE | High deload is reserved for high injury risk, very low readiness, or low readiness combined with high load density/poor long-run readiness |

### D5.2 Locked decisions
- Weekly plan lifecycle is explicit: `draft -> active -> archived`.
- Active plan replacement should happen by generating/reviewing a new draft and activating it.
- Direct active-plan delete/edit is not exposed yet because Training depends on active plan as the current execution source of truth.
- Haiku should mainly edit/explain; deterministic engine owns planItems, weekTargets, locked actuals, and guardrails.
- Ultra base volume should not collapse solely because readiness is low when injury/load signals are controlled.

### D5.2 Verification
- `npm.cmd run test -- --run src/lib/engines/planEngine.test.js` PASS -- 4 tests
- `npm.cmd run test -- --run` PASS -- 5 files, 100 tests
- `npm.cmd run build` PASS
- Firebase Hosting deployed: `https://zenx-ultra.web.app`
- Commit: `59ac94d Refine coach plan review flow`

---

## PHASE D5.3 -- Deterministic Coach Planning + Core/Cross-train Completion ✅ DONE 2026-06-19

| Module | Status | Notes |
|--------|--------|-------|
| Coach planning hierarchy | ✅ DONE | `coachPlanningEngine`: macro plan → tactical weekly blueprint → planItems |
| Macro planning | ✅ DONE | `macroPlanEngine`: athlete level, race-oriented multi-week phases, recalibration |
| Execution assessment | ✅ DONE | Distinguishes capacity, availability, compensation and under-capacity |
| Support signal pipeline | ✅ DONE | Weekly rollup preserves Strength/Core/Cross-train duration, focus, RPE and support load |
| Core prescription | ✅ DONE | Base/Build fills missing Core; Peak uses short maintenance; high support load prevents stacking |
| Cross-train prescription | ✅ DONE | Recovery/high run-risk can use low-impact aerobic substitution; pain/illness blocks prescriptive support |
| Multi-workout day | ✅ DONE | Run and Core/Cross-train on the same day retain separate workout IDs and adherence |
| Next-week adaptation | ✅ DONE | Completed/missed support execution contributes to the next weekly support decision |
| Explainability | ✅ DONE | `engineInputs.supportPrescription` records decision, reason and evidence |
| Coach persistence | ✅ DONE | Level assessments, macro plans, planning modules, reviews and plan calibration have Firestore paths/rules |

### D5.3 Locked decisions
- Deterministic engines own macro targets, weekly targets, workout structure, support prescription and guardrails.
- AI edits/explains the deterministic blueprint; it must not rewrite canonical `planItems` or `weekTargets`.
- Core and Cross-train are first-class plan workouts, not notes attached to run sessions.
- Every workout has stable `workoutId`; multiple workouts may share one calendar day.
- Support work is prescribed from phase + recent support evidence + risk, independently from run distance.
- High support load and current pain/illness prevent additional prescriptive Core/Cross-train stacking.
- Execution assessment separates inability from schedule/availability and recognizes compensated load.

### D5.3 Verification
- `npm test -- --reporter=verbose` PASS — 13 files, 150 tests.
- `npm run build` PASS.
- `git diff --check` PASS.
- No deployment or commit performed in this completion audit.


---

## SESSION 2026-06-10 — zenx.asia Infrastructure + Investor Deck + Athlete Landing

### zenx.asia Domain & Landing ✅ DONE 2026-06-10

| Task | Status | Notes |
|------|--------|-------|
| Firebase project `zenx-asia` setup | ✅ DONE | Separate project cho zenx.asia |
| `firebase.json` + `.firebaserc` | ✅ DONE | Static hosting, no SPA rewrites |
| DNS TXT verify + A Record | ✅ DONE | zenx.asia live |
| `index.html` — marketing landing | ✅ DONE | Bỏ investor sections, nav clean (7 links), favicon linked |
| `deck.html` — investor deck HTML | ✅ DONE | 12 slides, responsive, mobile hamburger drawer |
| `privacy.html` | ✅ DONE | Singapore jurisdiction, PDPA+GDPR, 10 sections |
| `terms.html` | ✅ DONE | Singapore law, AI advisory disclaimer, 13 sections |
| `favicon.svg` | ✅ CONFIRMED | Z mark, green on dark, rx=4 |

### Investor Deck ✅ DONE 2026-06-10

| Asset | Status | Notes |
|-------|--------|-------|
| `deck.html` — HTML scroll deck | ✅ DONE | 12 slides, dark theme, ZenX design system |
| `deck.html` — mobile responsive | ✅ DONE | @media 768px + 480px breakpoints |
| `deck.html` — hamburger drawer | ✅ DONE | Slide-out from right, 10 nav links, CONTACT CTA |
| `ZenX_Ultra_Investor_Deck_2026.pptx` | ✅ DONE | 12 slides, pptxgenjs, Cambria/Calibri |
| `ZenX_Ultra_Investor_Deck_2026.pdf` | ✅ DONE | LibreOffice convert, 247KB |
| Pitch.com deck | ✅ DONE | Imported, slide 1 confirmed live |

### Athlete Pre-Auth Landing ✅ DONE 2026-06-10

| Task | Status | Notes |
|------|--------|-------|
| `AthleteHero.jsx` — Option B | ✅ DONE | Community-focused: 100+ athletes, 47 races, community tags |
| `App.jsx` patch | ✅ DONE | `showHero` state + AthleteHero → Login flow |
| `Login.jsx` patch | ✅ DONE | `skipHero` prop; hero screen Option A (product-focused) |
| Legal links in Login | ✅ DONE | Privacy + Terms `target="_blank"`, `window.close()` |

### User UI Design System Migration 🔄 IN PROGRESS 2026-06-10

| Task | Status | Notes |
|------|--------|-------|
| Theme model lock | ✅ DONE | User-facing app ships exactly Dark = cool/dark and Light = warm/light; no brown/warm-dark product theme |
| Serif font upgrade | ✅ DONE | Official display serif moved to Noto Serif Display with 800 weight for page titles and hero display text |
| Body/UI font baseline | ✅ DONE | `body` now uses `var(--z-font-sans)` / Hanken Grotesk; mono reserved for data, labels, tabs, and metrics |
| UI primitive foundation | ✅ DONE | Added `src/components/ui/primitives.jsx`: PageHeader, TabBar, ZCard, MetricCard, Button, EmptyState, SettingRow |
| UI barrel cleanup | ✅ DONE | `src/components/ui/index.js` is now a JS barrel only; JSX primitives moved out to `.jsx` to avoid Vite import-analysis errors |
| Training UI primitive migration | ✅ DONE | Training page header and subtabs now use PageHeader + TabBar; input/label fonts moved to tokens |
| Gear UI primitive migration | ✅ DONE | Gear page header, subtabs, add button, and empty state now use primitives; gear item emoji removed |
| Profile UI primitive migration | ✅ DONE | Profile stats use MetricCard; settings list uses SettingRow; Devices & sync includes Strava plus Garmin/COROS/Suunto/Apple planned cards |
| Strava integration card UX | ✅ DONE | Reduced visual clutter: sync status in header, auto-sync as setting row, Disconnect as lighter secondary action |
| RacePage header/tabs/action hierarchy | ✅ DONE | PageHeader + TabBar applied; top-level Race actions moved to shared Button/EmptyState; RSI/Predict engine flow untouched |
| RacePage deeper card/body cleanup | ✅ DONE | Cleaned race list cards, RSI read-only summary, and Prediction presentation cards; RSI/Predict engine flow untouched |

### UI Migration Locked decisions
- First-level subtabs use underline tabs, not segmented/pill containers.
- Pill/chip UI is reserved for status, filters, and small toggles only.
- User-facing body text defaults to Hanken Grotesk; DM Mono is a data/label font, not the default app font.
- Avoid emoji/text-symbol icons in product UI where font rendering can break; use icon components or text labels.
- Shared primitives with JSX live in `.jsx`; `index.js` remains a barrel export.

### UI Migration Verification
- `npm.cmd run build` PASS
- `npm.cmd test` PASS -- 4 files, 96 tests
- RacePage header/tabs/action sprint: `npm.cmd run build` PASS; `npm.cmd test` PASS -- 4 files, 96 tests
- RacePage deeper card/body sprint: `npm.cmd run build` PASS; `npm.cmd test` PASS -- 4 files, 96 tests

### Locked decisions — session 2026-06-10
- `zenx.asia` = marketing/investor. `ultra.zenx.asia` = React app. Hai project Firebase riêng.
- `deck.html` hosted tại `zenx.asia/deck.html` — không cần subdomain riêng.
- `privacy.html` + `terms.html` deploy vào `ultra.zenx.asia` (React app public/).
- AthleteHero là Option B (community-focused, file riêng). Login hero là Option A (product-focused, inside Login.jsx).
- Legal links mở `target="_blank"` → `window.close()` để về Login Google.
- `skipHero` prop trên Login.jsx: khi từ AthleteHero → Login thì bỏ qua hero screen.

### NEXT OPTIONS
- [ ] Coach Plan Review/Edit v2 -- structured per-day edit controls before activation, plus regenerate-with-adjustment prompts
- [ ] UI Migration — RacePage visual QA in browser + next tab cleanup
- [ ] D5.x — blockEngine.js (Base/Build/Peak/Taper/Race/Recovery) — prerequisites: D5 ✅
- [ ] D4-INT-S4 — FIT Parser + Device Adapters (chờ Garmin/COROS approval)
- [ ] Node.js runtime upgrade nodejs22 (deadline Oct 2026)
