# ZENX ULTRA — CURRENT SPRINT
## Last updated: 2026-05-19

---

## PHASE D2 — Intelligence Expansion

| Module | Status | Notes |
|--------|--------|-------|
| P1 · AI Coach API Key Fix | ✅ DONE | Key mới active, Coach hoạt động |
| P2 · Environment Engine   | ✅ DONE | Weather fetch, env features, wired vào RSI + Prediction |
| P3 · Behavior Engine      | 🔲 BLOCKED | Cần 3-4 tuần data thực tế |
| P4 · Season Engine        | 🔲 PENDING | Cần 2+ races registered |
| P5 · i18n Complete        | 🔲 BACKLOG | Không có dependency — có thể làm ngay |

---

## SYSTEM STATUS

| Component | Status |
|-----------|--------|
| Firebase Hosting | ✅ Live — zenx-ultra.web.app |
| Cloud Functions (askCoach) | ✅ Active — asia-southeast1 (recreated as onRequest) |
| Cloud Functions (getWeather) | ✅ Active — asia-southeast1 |
| Anthropic API Key | ✅ Valid — version 6 |
| OpenWeather API Key | ✅ Valid — OPENWEATHER_API_KEY secret version 2 |
| Firestore | ✅ Active |
| Auth (Google) | ✅ Active |
| AI Coach | ✅ Working |
| Environment Engine | ✅ Working — tested Ho Chi Minh City |
---

## NEXT CHAT

**Chat name:** `P2 — Environment Engine`

**Prerequisites:**
- OpenWeather API key (free tier đủ dùng — https://openweathermap.org/api)
- Upload files: `raceEngine.js`, `predictionEngine.js`, `RacePage.jsx`

**Deliverables:**
- `src/lib/engines/environmentEngine.js` — compute thermal stress, humidity load, hydration multiplier
- `src/lib/db/environmentDb.js` — Firestore ops cho environmentSnapshots
- Cloud Function: weather fetch proxy (tránh CORS + hide API key)
- Weather panel trong RacePage → RSI Calc tab
- Wire env features vào `computePrediction()`

**New Firestore collection:**
```
users/{uid}/environmentSnapshots/{raceId}
```
