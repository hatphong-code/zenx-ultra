// ZenX Ultra — Cloud Functions v2.3
// functions/index.js

const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const logger = require("firebase-functions/logger");

const anthropicKey    = defineSecret("ANTHROPIC_API_KEY");
const openWeatherKey  = defineSecret("OPENWEATHER_API_KEY");

// ── CORS helper ───────────────────────────────────────────────────────────────
const ALLOWED_ORIGINS = [
  "https://zenx-ultra.web.app",
  "https://zenx.asia",
  "http://localhost:5173",
  "http://localhost:3000",
];

function setCORS(req, res) {
  const origin = req.headers.origin;
  if (ALLOWED_ORIGINS.includes(origin)) {
    res.set("Access-Control-Allow-Origin", origin);
  }
  res.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type,Authorization");
}

// ── askCoach ──────────────────────────────────────────────────────────────────
exports.askCoach = onRequest(
  { secrets: [anthropicKey], region: "asia-southeast1" },
  async (req, res) => {
    setCORS(req, res);
    if (req.method === "OPTIONS") return res.status(204).send("");
    try {
      const { messages, system, max_tokens = 1000 } = req.body;
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key":    anthropicKey.value(),
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({ model: "claude-sonnet-4-5", max_tokens, system, messages }),
      });
      res.json(await response.json());
    } catch (err) {
      logger.error("askCoach error", err);
      res.status(500).json({ error: err.message });
    }
  }
);

// ── generatePlan ──────────────────────────────────────────────────────────────
exports.generatePlan = onRequest(
  { secrets: [anthropicKey], region: "asia-southeast1" },
  async (req, res) => {
    setCORS(req, res);
    if (req.method === "OPTIONS") return res.status(204).send("");
    try {
      const { system, messages, max_tokens = 1500 } = req.body;
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key":    anthropicKey.value(),
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({ model: "claude-sonnet-4-5", max_tokens, system, messages }),
      });
      res.json(await response.json());
    } catch (err) {
      logger.error("generatePlan error", err);
      res.status(500).json({ error: err.message });
    }
  }
);

// ── getWeather ────────────────────────────────────────────────────────────────
// GET /getWeather?city=<city>&raceDate=<YYYY-MM-DD>
//
// Strategy: ALWAYS use /forecast (5d/3h) endpoint
//   - Race within 5 days  → pick entries closest to race date → actual forecast
//   - Race > 5 days or no date → pick next 24h entries → real daily min/max
//
// Why: /weather current only returns a single temp point (temp_min == temp_max == temp).
// /forecast gives 3h intervals → we can extract true daily min/max from 24h window.
// Athletes need day/night temp range for race planning regardless of how far out.
exports.getWeather = onRequest(
  { secrets: [openWeatherKey], region: "asia-southeast1" },
  async (req, res) => {
    setCORS(req, res);
    if (req.method === "OPTIONS") return res.status(204).send("");

    const { city, raceDate } = req.query;
    if (!city) return res.status(400).json({ error: "city is required" });

    const apiKey  = openWeatherKey.value();
    const baseUrl = "https://api.openweathermap.org/data/2.5";
    const units   = "metric";

    const now       = new Date();
    const raceDt    = raceDate ? new Date(raceDate) : null;
    const daysUntil = raceDt
      ? Math.round((raceDt.setHours(12, 0, 0, 0) - now.getTime()) / 86400000)
      : null;

    try {
      // Always use /forecast — gives 3h intervals for 5 days
      const url = `${baseUrl}/forecast?q=${encodeURIComponent(city)}&units=${units}&appid=${apiKey}`;
      const raw = await fetch(url);
      if (!raw.ok) {
        const txt = await raw.text();
        if (raw.status === 404) return res.status(404).json({ error: "city_not_found", city });
        throw new Error(`OWM forecast ${raw.status}: ${txt}`);
      }
      const data = await raw.json();
      const list = data.list ?? [];

      // Determine target window
      const useRaceDate = daysUntil !== null && daysUntil >= 0 && daysUntil <= 5;
      let targetEntries;
      let mode;

      if (useRaceDate) {
        // Forecast mode: entries within ±12h of race date noon
        const noonTs = raceDt.getTime();
        const sorted = [...list].sort((a, b) =>
          Math.abs(a.dt * 1000 - noonTs) - Math.abs(b.dt * 1000 - noonTs)
        );
        targetEntries = sorted.slice(0, 8); // ~24h window
        mode = "forecast";
      } else {
        // Baseline mode: next 24h from now (8 entries × 3h = 24h)
        // This gives real daily min/max for the location right now
        targetEntries = list.slice(0, 8);
        mode = "current"; // still "current" semantically — used as climate baseline
      }

      // Extract min/max/avg from target window
      const temps  = targetEntries.map(e => e.main?.temp      ?? 25);
      const minTemp = Math.round(Math.min(...temps) * 10) / 10;
      const maxTemp = Math.round(Math.max(...temps) * 10) / 10;
      const avgTemp = Math.round((temps.reduce((s, v) => s + v, 0) / temps.length) * 10) / 10;

      logger.info("getWeather", { city, mode, daysUntil, minTemp, maxTemp });

      // Return both the processed summary AND raw forecast list
      // so parseOpenWeatherForecast in environmentEngine can work normally
      res.json({
        mode,
        daysUntil,
        // Augmented summary for RacePage to use directly
        summary: { minTemp, maxTemp, avgTemp },
        // Full forecast data — passed to parseOpenWeatherForecast as normal
        data,
      });

    } catch (err) {
      logger.error("getWeather error", { city, err: err.message });
      if (err.message.includes("404")) {
        return res.status(404).json({ error: "city_not_found", city });
      }
      res.status(500).json({ error: err.message });
    }
  }
);
// ── generatePostRacePlan ──────────────────────────────────────────────────────
exports.generatePostRacePlan = onRequest(
  { secrets: [anthropicKey], region: "asia-southeast1" },
  async (req, res) => {
    setCORS(req, res);
    if (req.method === "OPTIONS") return res.status(204).send("");
    if (req.method !== "POST")   return res.status(405).json({ error: "Method Not Allowed" });

    try {
      const { raceOutcome, athlete, weekly, lang } = req.body;
      if (!raceOutcome) return res.status(400).json({ error: "raceOutcome required" });

      const isVi = lang === "vi";

      const systemPrompt = `You are ZenX Ultra AI Coach generating a POST-RACE RECOVERY AND RETURN-TO-TRAINING PLAN.

Philosophy: "System over Emotion" · "Stillness in Motion"
Respond in ${isVi ? "Vietnamese" : "English"}.

CRITICAL RULES:
- Base ALL recommendations on the race outcome data provided below.
- Acknowledge what happened (finish, DNF, DNS) before prescribing anything.
- Recovery timeline MUST match race distance and athlete health status.
- Be specific: days, intensities, volume targets.
- Flag any injury or health signals FIRST.
- Do NOT fabricate data. If data is missing, note it.

RACE OUTCOME:
- Race: ${raceOutcome.raceName ?? "Unknown race"}
- Distance: ${raceOutcome.raceDistanceKm ?? "N/A"}km · D+: ${raceOutcome.raceVerticalM ?? "N/A"}m
- Status: ${raceOutcome.status?.toUpperCase() ?? "UNKNOWN"}
${raceOutcome.status === "completed" ? `
- Official Finish Time: ${raceOutcome.officialFinishTime ?? "not recorded"}
- Health Status Post-Race: ${raceOutcome.healthStatus ?? "not recorded"}
- Fueling Assessment: ${raceOutcome.fuelingAssessment ?? "not recorded"}
- Injury Notes: ${raceOutcome.injuryNotes ?? "none"}
- Rating: ${raceOutcome.rating ?? "not rated"} / 5
- Notes: ${raceOutcome.notes ?? "none"}` : ""}
${raceOutcome.status === "dnf" ? `
- DNF at km: ${raceOutcome.dnfKm ?? "unknown"}
- Root Cause: ${raceOutcome.dnfRootCause ?? "not specified"}
- DNF Notes: ${raceOutcome.dnfNotes ?? "none"}` : ""}
${raceOutcome.status === "dns" ? `
- DNS Reason: ${raceOutcome.dnsReason ?? "not specified"}
- DNS Notes: ${raceOutcome.dnsNotes ?? "none"}` : ""}

ATHLETE ENGINE OUTPUTS:
- Adaptation Capacity: ${athlete?._features?.adaptationCapacityScore ?? "N/A"} / 100
- Fatigue Tolerance: ${athlete?._features?.fatigueTolerance ?? "N/A"} / 100
- Injury Risk Sensitivity: ${athlete?._features?.injuryRiskSensitivity ?? "N/A"} / 100
- Level: ${athlete?.experience?.level ?? "N/A"} · Training age: ${athlete?.experience?.trainingAge ?? "N/A"}yr

LAST TRAINING WEEK:
- Volume: ${weekly?.totalDistance ?? "N/A"}km · Vertical: ${weekly?.totalVertical ?? "N/A"}m
- Readiness: ${weekly?._features?.overallWeeklyReadiness ?? "N/A"} / 100

OUTPUT FORMAT — return exactly this structure:

## POST-RACE PLAN · ${raceOutcome.raceName ?? "RACE"}

### OUTCOME ASSESSMENT
[2-3 sentences acknowledging what happened, citing specific data points]

### HEALTH & INJURY FLAGS
[List any flags from health status or injury notes. If none: "No immediate flags."]

### RECOVERY TIMELINE
**Week 1 (Complete Rest):** [specific guidance]
**Week 2 (Active Recovery):** [specific guidance — light movement, no running]
**Week 3 (Return-to-Run):** [specific volume + intensity targets]
**Week 4 (Build-back):** [targets if no flags, or extended recovery if injured]

### NEXT RACE READINESS
- Earliest return to full training: [timeframe]
- Next race recommendation: [type + distance range]
- Key focus before next race: [1-2 specific items based on outcome]

### COACH NOTE
[1-2 sentences citing at least one specific data point from outcome.]`;

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type":      "application/json",
          "x-api-key":         anthropicKey.value(),
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model:      "claude-sonnet-4-5",
          max_tokens: 1500,
          system:     systemPrompt,
          messages: [{
            role:    "user",
            content: isVi
              ? `Tạo kế hoạch phục hồi sau race "${raceOutcome.raceName ?? "race"}".`
              : `Generate the post-race recovery plan for "${raceOutcome.raceName ?? "this race"}".`,
          }],
        }),
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        logger.error("generatePostRacePlan anthropic error", errBody);
        return res.status(502).json({ error: errBody?.error?.message ?? `Anthropic HTTP ${response.status}` });
      }

      const data = await response.json();
      const text = data.content?.[0]?.text;
      if (!text) return res.status(502).json({ error: "Empty response from model" });

      res.json({ content: [{ type: "text", text }] });

    } catch (err) {
      logger.error("generatePostRacePlan error", err);
      res.status(500).json({ error: err.message });
    }
  }
);
// ── extractRaceData ───────────────────────────────────────────────────────────
exports.extractRaceData = onRequest(
  { secrets: [anthropicKey], region: "asia-southeast1" },
  async (req, res) => {
    setCORS(req, res);
    if (req.method === "OPTIONS") return res.status(204).send("");
    if (req.method !== "POST")   return res.status(405).json({ error: "Method Not Allowed" });

    try {
      const { text, knownItemIds, images = [] } = req.body;
      if (!text && (!images || images.length === 0)) {
        return res.status(400).json({ error: "text or images required" });
      }

      const systemPrompt = `You are a race data extraction AI for ZenX Ultra, a trail running intelligence platform.

Extract race information from any input (website text, PDF content, images, JSON, or free text) and return ONLY a valid JSON object matching the ZenX schema exactly. No preamble, no markdown, no explanation — pure JSON only.

ZenX Schema:
{
  "raceEvent": {
    "id": "slug_id (lowercase, underscores, e.g. vmm)",
    "nameShort": "Short name e.g. VMM",
    "nameLong": "Full name",
    "regionId": "one of: tay_bac | bac_trung_bo | dong_bac | tay_nguyen | duyen_hai | other",
    "location": "City, Province",
    "organizer": "Organizer name",
    "orgCode": "slug",
    "website": "URL or null",
    "typicalMonth": number or null,
    "difficultyTier": "B | A | S | SS",
    "tags": ["array", "of", "strings"],
    "characterNotes": "Brief character description"
  },
  "edition": {
    "editionId": "raceid_year e.g. vmm_2026",
    "displayName": "VMM 2026",
    "announcedDate": "YYYY-MM-DD or null",
    "currentRaceDate": "YYYY-MM-DD or null",
    "status": "announced | active | completed | cancelled",
    "postponedFrom": "YYYY-MM-DD or null",
    "notes": "string or null",
    "raceBookVersion": "v1"
  },
  "distances": [
    {
      "key": "distance key e.g. 42k | 100m | 250k",
      "distanceKm": number,
      "elevationGain": number,
      "totalCutoffHrs": number,
      "terrainType": "technical | moderate | runnable",
      "isMultiDay": boolean,
      "mandatoryGear": [
        { "itemId": "from known list", "penaltyType": "dsq | time" }
      ],
      "recommendedGear": ["itemId1", "itemId2"]
    }
  ],
  "confidence": {
    "overall": 0-100,
    "notes": "What was uncertain or assumed"
  }
}

Known gear itemIds (ONLY use these):
${knownItemIds || "headlamp, backup_headlamp, emergency_blanket, whistle, first_aid_kit, emergency_medicine, phone, gps_watch, power_bank, backup_battery, jacket, thermal_layer, thermal_pants, gaiter, cap, gloves, hydration_vest, soft_flask, water_1l, water_1_5l, water_2l, electrolyte, nutrition, trekking_pole, race_vest, cup, sunscreen, anti_chafe, blister_kit, spare_laces"}

Rules:
- If a field cannot be determined, use null (not empty string)
- difficultyTier: B=beginner/easy, A=intermediate/hard, S=very hard/elite, SS=extreme
- Distance keys: 42km→"42k", 100miles→"100m", 250km→"250k"
- mandatoryGear: only items explicitly required (DSQ or time penalty)
- recommendedGear: items strongly suggested but not penalized
- Map gear to closest known itemId only. If no match, omit.
- confidence.overall: 0-100
- confidence.notes: fields guessed or uncertain`;

      // Build message content — text + images
      const userContent = [];

      // Add images first (better context for Claude)
      for (const img of images) {
        if (!img.base64 || !img.mediaType) continue;
        userContent.push({
          type: "image",
          source: { type: "base64", media_type: img.mediaType, data: img.base64 },
        });
      }

      // Add text
      const textContent = text?.trim()
        ? `Extract race data from the following:\n\n${text}`
        : "Extract all race data visible in the image(s) above.";
      userContent.push({ type: "text", text: textContent });

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type":      "application/json",
          "x-api-key":         anthropicKey.value(),
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model:      "claude-sonnet-4-5",
          max_tokens: 2000,
          system:     systemPrompt,
          messages: [{ role: "user", content: userContent }],
        }),
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        logger.error("extractRaceData anthropic error", errBody);
        return res.status(502).json({ error: errBody?.error?.message ?? `Anthropic HTTP ${response.status}` });
      }

      const data = await response.json();
      const rawText = data.content?.[0]?.text ?? "";
      const clean = rawText.replace(/```json|```/g, "").trim();

      try {
        JSON.parse(clean);
      } catch {
        logger.error("extractRaceData: model returned non-JSON", { rawText: rawText.slice(0, 200) });
        return res.status(502).json({ error: "Model returned non-JSON response", raw: rawText.slice(0, 300) });
      }

      res.json({ result: clean });

    } catch (err) {
      logger.error("extractRaceData error", err);
      res.status(500).json({ error: err.message });
    }
  }
);