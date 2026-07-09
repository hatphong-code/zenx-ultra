# SPRINT BRIEF — D4-INT-S3: Replace Manual-Log UX

> **Status: `HISTORICAL` — completed 2026-06-03.** This brief records the original proposal. The proposed dev-mode AI bypass was rejected; current provider provenance and AI policy are defined by `../00_truth/ZENX_CANONICAL_ARCHITECTURE.md`. Do not execute this brief as written.

**Phase:** D4-INT — Device & Strava Integration  
**Sprint:** S3 — Replace Manual-Log UX  
**Depends on:** D4-INT-S2 ✅ DONE 2026-06-03  
**Final status:** `DONE` 2026-06-03

---

## Mục tiêu

Đổ 400 Strava activities đang nằm trong `users/{uid}/activities/` ra UI.  
Kết nối `activities` collection vào Signal Engine qua **devMode firewall**.  
Manual entry giữ làm fallback khi chưa kết nối thiết bị.

---

## Prerequisites ✅

| Item | Status |
|------|--------|
| `users/{uid}/activities/` — 400 Strava docs, schema đúng (`provider`, `aiAllowed:false`, `dedupeKey`, `distanceKm`, `elevationGainM`, `movingTimeSec`, `avgHr`, `startDate`) | ✅ S2 done |
| `providerPolicy.js` — có sẵn, cần thêm `aiAllowedDev` | ✅ S2 done |
| `activityTransform.js` — transform Strava→ZenX có sẵn, cần thêm `computeWeeklyAggregates` | ✅ S2 done |
| `integrationDb.js` — S2 additions có sẵn, cần thêm read functions | ✅ S2 done |
| `signalEngine.js`, `predictionEngine.js`, `askCoach` | ✅ Không đổi |

---

## DevMode Firewall — Quyết định kiến trúc cốt lõi

### Lý do cần flag này

Strava terms cấm AI/ML use (`aiAllowed: false`). Tuy nhiên trong giai đoạn development với data cá nhân (zero public users), ta cần chạy toàn bộ pipeline end-to-end để build và validate đúng architecture.

`aiAllowedDev: true` cho phép Strava data đi qua Signal Engine trong môi trường dev. Khi `npm run build` (production), Vite set `import.meta.env.DEV = false` → flag tự tắt, Strava bị block hoàn toàn.

### Tại sao kiến trúc này không cần thay đổi khi Garmin về

```
providerPolicy.js:
  garmin: { rank: 1, aiAllowed: true }   ← production OK, không cần devOverride
  strava: { rank: 4, aiAllowed: false, aiAllowedDev: true }  ← dev only

isAiAllowedForContext(provider):
  DEV=true  → Strava PASS, Garmin PASS
  DEV=false → Strava BLOCK, Garmin PASS  (production behavior đúng)
```

Khi Garmin approval về: thêm 1 entry vào `providerPolicy.js`. Không đổi gì khác.

### CF boundary

`stravaSync` CF **không có** `aiAllowedDev` flag — nó chỉ ingest, không làm AI/ML. Flag chỉ tồn tại ở client-side consumers (Signal Engine, Prediction, AI Coach).

---

## Data Flow

```
activities/{provider_activityId}     (đã có — S2)
        ↓
getActivitiesForSignal(db, uid)
  filter: isAiAllowedForContext(provider)
  DEV:  Strava ✓  Garmin ✓  manual ✓
  PROD: Strava ✗  Garmin ✓  manual ✓
        ↓
computeWeeklyAggregates(activities[])    ← pure function
  → [{ weekId, weeklyKm, verticalGain, longestRunDuration,
       sessionCount, avgHr, source }]
        ↓
writeWeeklySignalsFromActivities(db, uid, aggregates[])
  → weeklySignals/{weekId}
  → fields: ...existing..., source, syncedFromActivities: true
        ↓
Signal Engine  (không đổi — đọc weeklySignals như cũ)
        ↓
Prediction Engine + AI Coach  (không đổi)
```

---

## Files thay đổi

| File | Action | Nội dung |
|------|--------|----------|
| `src/lib/integrations/providerPolicy.js` | EDIT | Thêm `aiAllowedDev: true` cho strava; thêm `isAiAllowedForContext(provider)` dùng `import.meta.env.DEV` |
| `src/lib/integrations/activityTransform.js` | EDIT | Thêm `computeWeeklyAggregates(activities[])` — pure function, nhóm theo `weekId` (ISO week), tính `weeklyKm`, `verticalGain`, `longestRunDuration`, `sessionCount`, `avgHr`, `source` |
| `src/lib/db/integrationDb.js` | EDIT | Thêm `getActivitiesForDisplay(db, uid, limitN)` và `getActivitiesForSignal(db, uid)` với `isAiAllowedForContext` filter |
| `src/lib/db/trainingDb.js` | EDIT | Thêm `writeWeeklySignalsFromActivities(db, uid, aggregates[])` — merge rule: skip nếu `manualOverride:true`, ghi đè nếu `syncedFromActivities:true` hoặc chưa có |
| `src/pages/TrainingPage.jsx` | EDIT | Section "Activity History" mới; weekly summary từ activities nếu connected; manual form là fallback; source badge |
| `src/lib/i18n/en.js` + `vi.js` | EDIT | Strings: `syncedFrom`, `manualEntry`, `activityHistory`, `weekSummary`, source badge labels |

**Không đổi:** `signalEngine.js`, `predictionEngine.js`, `fuelingEngine.js`, `checklistEngine.js`, `askCoach` CF, `stravaSync` CF, `raceEngine.js`

---

## Thiết kế chi tiết

### `isAiAllowedForContext(provider)` — firewall duy nhất

```js
// providerPolicy.js
export function isAiAllowedForContext(provider) {
  const policy = getProviderPolicy(provider);
  if (policy.aiAllowed) return true;
  if (import.meta.env.DEV && policy.aiAllowedDev) return true;
  return false;
}
```

Hàm này là điểm duy nhất trong toàn codebase kiểm soát AI/ML eligibility. Không có nơi nào khác được check `aiAllowed` trực tiếp.

### `computeWeeklyAggregates(activities[])` — pure function

```js
// Input:  ZenX activity[] đã filter qua isAiAllowedForContext
// Output: [{ weekId, weeklyKm, verticalGain, longestRunDuration,
//            sessionCount, avgHr, source }]
// weekId: getWeekId(startDate) → "2026-W22"
// source: "strava" | "garmin" | "mixed" | "manual"
// Chỉ tính activityType: Run, TrailRun, Hike, Walk
```

### `writeWeeklySignalsFromActivities` — merge rule

```
Nếu weeklySignals/{weekId}.manualOverride === true  → skip (manual wins)
Nếu chưa có doc                                     → ghi mới
Nếu doc có syncedFromActivities === true             → ghi đè (fresher sync)
Nếu doc là manual thường (không có manualOverride)  → ghi đè (sync > manual)
```

Khi runner tự edit Weekly Signal Form → set `manualOverride: true` trên doc → sync không bao giờ ghi đè.

### TrainingPage — layout

```
┌─────────────────────────────────────────┐
│  Weekly Signal                          │
│  [Form ẩn nếu tuần đó đã có sync data] │
├─────────────────────────────────────────┤
│  Activity History        [last 4 weeks] │
│  ─────────────────────────────────────  │
│  Jun 01  TrailRun  15.2km  D+423m  1:30 │  ← badge "Strava" #FC4C02
│  May 30  Run       10.0km  D+120m  0:58 │  ← badge "Strava"
│  May 28  Hike       8.5km  D+650m  2:15 │  ← badge "Strava"
│  ...                                    │
├─────────────────────────────────────────┤
│  [Connect Strava / Garmin shortcut]     │  ← chỉ hiện khi chưa connect
└─────────────────────────────────────────┘
```

Source badge:
- `"strava"` → màu `#FC4C02` (Strava orange), label "Strava", sub-note "Display only" (production)
- `"garmin"` → màu `#005EB8` (Garmin blue), label "Garmin [device]"
- `"manual"` → màu T.glacier, label "Manual"
- Trong DEV mode: Strava badge không hiện "Display only" note

---

## Sync trigger

`writeWeeklySignalsFromActivities` được gọi ở 2 nơi:

1. **Sau mỗi lần sync thành công** — StravaConnect `handleSync()` gọi sau khi CF trả `ok: true`
2. **TrainingPage mount** — nếu connected + `lastSyncAt` trong vòng 7 ngày + `weeklySignals` tuần hiện tại chưa có

Không background sync, không cron job — on-demand only.

---

## Constraints

1. `signalEngine.js` **không đổi** — đọc `weeklySignals` như cũ, không biết gì về `activities`
2. `aiAllowedDev` chỉ trong `providerPolicy.js` client-side — CF không có flag này
3. `manualOverride` field bảo vệ data nhập tay — runner edit form thủ công → set `true`
4. Activity History chỉ hiện canonical activities (`duplicateOf === null`)
5. Composite Firestore index đã có từ S2: `duplicateOf ASC + startDate DESC`

---

## Definition of Done

- [ ] TrainingPage hiển thị danh sách activities 4 tuần gần nhất
- [ ] Weekly signals tính từ activities + ghi vào `weeklySignals`
- [ ] Signal Engine output không thay đổi (readiness, fatigue vẫn đúng)
- [ ] `import.meta.env.DEV = false` (production build) → Strava không vào signal pipeline
- [ ] Manual entry form vẫn hoạt động khi chưa connect
- [ ] Source badge đúng trên mỗi activity row
- [ ] `manualOverride: true` không bị ghi đè bởi sync

---

## Không làm trong S3

- `fitParser.js` — S4
- Garmin/COROS adapter — S4
- Xóa `aiAllowedDev` flag — D5+ (khi Garmin live, flag vô nghĩa)
- Behavior/Pattern Engine — cần 3–4 tuần data tích lũy sau khi S3 deploy
- Webhook real-time sync — S4

---

## Files cần upload khi mở chat S3

| File | Lý do |
|------|-------|
| `PROGRESS_CLAUDE.md` | S2 entry đã cập nhật |
| `CURRENT_SPRINT.md` | S3 active |
| `TrainingPage.jsx` | File chính cần edit |
| `trainingDb.js` | Cần thêm writeWeeklySignalsFromActivities |
| `providerPolicy.js` | Cần thêm aiAllowedDev + isAiAllowedForContext |
| `activityTransform.js` | Cần thêm computeWeeklyAggregates |
| `integrationDb.js` | S2 final version — cần thêm read functions |
| `signalEngine.js` | Read-only reference — để confirm không đổi gì |
| `en.js` / `vi.js` | i18n additions |

---

*Last updated: 2026-06-03*
