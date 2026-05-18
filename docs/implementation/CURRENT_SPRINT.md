# ZENX ULTRA — CURRENT SPRINT
## Last updated: 2026-05-18

---

## PHASE D2 — Intelligence Expansion

| Module | Status | Notes |
|--------|--------|-------|
| P1 · AI Coach API Key Fix | ✅ DONE | Key mới active, Coach hoạt động |
| P2 · Environment Engine   | ⏳ NEXT | OpenWeather API key required |
| P3 · Behavior Engine      | 🔲 BLOCKED | Cần 3-4 tuần data thực tế |
| P4 · Season Engine        | 🔲 PENDING | Cần 2+ races registered |
| P5 · i18n Complete        | 🔲 BACKLOG | |

---

## SYSTEM STATUS

| Component | Status |
|-----------|--------|
| Firebase Hosting | ✅ Live — zenx-ultra.web.app |
| Cloud Functions (askCoach) | ✅ Active — asia-southeast1 |
| Anthropic API Key | ✅ Valid — version 6 |
| Firestore | ✅ Active |
| Auth (Google) | ✅ Active |
| AI Coach | ✅ Working |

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
