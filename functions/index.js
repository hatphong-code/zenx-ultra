// ZenX Ultra  -  Cloud Functions v2.3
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
      // Always use /forecast  -  gives 3h intervals for 5 days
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
        mode = "current"; // still "current" semantically  -  used as climate baseline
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
        // Full forecast data  -  passed to parseOpenWeatherForecast as normal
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

OUTPUT FORMAT  -  return exactly this structure:

## POST-RACE PLAN · ${raceOutcome.raceName ?? "RACE"}

### OUTCOME ASSESSMENT
[2-3 sentences acknowledging what happened, citing specific data points]

### HEALTH & INJURY FLAGS
[List any flags from health status or injury notes. If none: "No immediate flags."]

### RECOVERY TIMELINE
**Week 1 (Complete Rest):** [specific guidance]
**Week 2 (Active Recovery):** [specific guidance  -  light movement, no running]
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
// mode="race"         -  extract event/edition/races from poster (Mode 1)
// mode="checkpoints"  -  extract checkpoint table from image (Mode 2)
exports.extractRaceData = onRequest(
  { secrets: [anthropicKey], region: "asia-southeast1", timeoutSeconds: 120, memory: "512MiB" },
  async (req, res) => {
    setCORS(req, res);
    if (req.method === "OPTIONS") return res.status(204).send("");
    if (req.method !== "POST")   return res.status(405).json({ error: "Method Not Allowed" });

    try {
      const { text, knownItemIds, images = [], mode = "race" } = req.body;
      if (!text && (!images || images.length === 0)) {
        return res.status(400).json({ error: "text or images required" });
      }

      const cpPrompt = "You are a JSON extraction API. Output ONLY a raw JSON array. No text before, no text after, no markdown fences, no explanation. Start your response with [ and end with ].\n\nExtract checkpoint data from the cut-off table.\n\nEach object: { \"id\": \"cp_000\", \"code\": \"START\", \"name\": null, \"order\": 0, \"distanceFromStartKm\": 0, \"segmentDistanceKm\": 0, \"segmentElevGain\": null, \"segmentElevLoss\": null, \"cumulativeElevGain\": null, \"cumulativeElevLoss\": null, \"cutoffArrivalDatetime\": null, \"cutoffDepartureDatetime\": null, \"hasDroppingBag\": false, \"hasRealFood\": false, \"hasServices\": false, \"assistanceAllowed\": true, \"services\": [], \"lat\": null, \"lon\": null, \"elevationM\": null, \"dataSource\": \"ai_parsed\" }\n\nRules:\n- id: cp_ + 3-digit index (cp_000, cp_001...)\n- code: use sequential CP1/CP2... unless source clearly labels differently (A1/W4/etc). Never invent W-prefix from service count.\n- order: 0=START, ascending, last=FINISH\n- distanceFromStartKm: cumulative km from start\n- segmentDistanceKm: distance from previous CP (column 'from last CP/WS', 'inter', 'segment')\n- cutoffArrivalDatetime: ONLY from columns named Cut Off/Cutoff/Barrier/Time limit. NEVER Fastest or Slowest. null if empty.\n- ELEVATION RULES: read column name. Has 'from last CP', 'from last WS', 'from prev', 'segment', 'inter' = per-segment, set segmentElevGain/segmentElevLoss directly (copy value as-is). Has 'cumulative' or 'total' = set cumulativeElevGain/cumulativeElevLoss. Bare 'Elevation Gain/Loss' no qualifier: increasing values = cumulative, fluctuating = per-segment.\n- segmentElevGain: fill directly if per-segment source. null if cumulative source.\n- segmentElevLoss: fill directly if per-segment source. null if cumulative source.\n- cumulativeElevGain: fill if cumulative source. null if per-segment source.\n- cumulativeElevLoss: fill if cumulative source. null if per-segment source.\n- services[]: array of canonical service IDs present at this CP. Map from any service description:\n  \"aid_station\"  -  basic aid, water, electrolyte (Aid-station, Ravitaillement)\n  \"aid_station_warm_meal\"  -  hot food, soup, rice, pasta, real food (Aid-station with warm meal, Repas chaud)\n  \"drop_bag\"  -  spare bag / drop bag (Spare bag, Sac de depot)\n  \"rest_area\"  -  cot, mat, rest area (Rest area, Espace repos)\n  \"medical\"  -  medical, emergency, doctor (Emergency, Medical)\n  \"naak_products\"  -  commercial nutrition gels/bars (Naak, Nutrition produits)\n  \"organisation_bus\"  -  transport out (Organisation bus, Bus)\n  \"wc\"  -  toilets (WC, Toilettes)\n  \"drink_supply\"  -  water/drink only, no food (Drink supply, Eau)\n- hasRealFood: true if services contains \"aid_station_warm_meal\"\n- hasDroppingBag: true if services contains \"drop_bag\"\n- hasServices: true if services array is non-empty\n- Services column with number (+3, +5) means that many services  -  try to identify from context or icons. If only a count with no details, set hasServices:true but leave services:[]\n- CRITICAL: output ONLY the JSON array, nothing else";

      const racePrompt = "You are a race data extraction AI for ZenX Ultra.\n\nExtract race information and return ONLY valid JSON. No preamble, no markdown, no explanation.\n\nSchema: { \"raceEvent\": { \"id\": \"slug\", \"nameShort\": \"VMM\", \"nameLong\": \"Full name\", \"regionId\": \"tay_bac|bac_trung_bo|dong_bac|tay_nguyen|duyen_hai|other\", \"location\": \"City, Province\", \"organizer\": \"Name\", \"orgCode\": \"slug\", \"website\": null, \"typicalMonth\": null, \"difficultyTier\": \"B|A|S|SS\", \"tags\": [], \"characterNotes\": \"\" }, \"edition\": { \"editionId\": \"vmm_2026\", \"displayName\": \"VMM 2026\", \"announcedDate\": null, \"currentRaceDate\": \"YYYY-MM-DD\", \"status\": \"announced\", \"postponedFrom\": null, \"notes\": null, \"raceBookVersion\": \"v1\" }, \"distances\": [{ \"key\": \"100k\", \"distanceKm\": 100, \"elevationGain\": 5000, \"totalCutoffHrs\": 28, \"terrainType\": \"technical\", \"isMultiDay\": false, \"mandatoryGear\": [], \"recommendedGear\": [] }], \"confidence\": { \"overall\": 75, \"notes\": \"\" } }\n\nKnown gear itemIds: " + (knownItemIds || "headlamp, backup_headlamp, emergency_blanket, whistle, first_aid_kit, phone, gps_watch, jacket, hydration_vest, trekking_pole");

      const systemPrompt = mode === "checkpoints" ? cpPrompt : racePrompt;

      function detectMediaType(b64) {
        if (!b64) return "image/jpeg";
        const h = b64.substring(0, 12);
        if (h.startsWith("iVBORw"))  return "image/png";
        if (h.startsWith("/9j/"))    return "image/jpeg";
        if (h.startsWith("R0lGOD")) return "image/gif";
        if (h.startsWith("UklGR"))  return "image/webp";
        return "image/jpeg";
      }

      const userContent = [];
      for (const img of images) {
        if (typeof img === "string" && img.length > 0) {
          userContent.push({ type: "image", source: { type: "base64", media_type: detectMediaType(img), data: img } });
        } else if (img && img.base64) {
          userContent.push({ type: "image", source: { type: "base64", media_type: img.mediaType || detectMediaType(img.base64), data: img.base64 } });
        }
      }
      const textContent = text && text.trim()
        ? (mode === "checkpoints" ? ("Context: " + text) : ("Extract race data from:\n\n" + text))
        : (mode === "checkpoints" ? "Extract all checkpoint data from the image(s)." : "Extract all race data from the image(s).");
      userContent.push({ type: "text", text: textContent });

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": anthropicKey.value(), "anthropic-version": "2023-06-01" },
        body: JSON.stringify({
          model: "claude-sonnet-4-5",
          max_tokens: mode === "checkpoints" ? 8000 : 2000,
          system: systemPrompt,
          messages: [{ role: "user", content: userContent }],
        }),
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        logger.error("extractRaceData anthropic error", errBody);
        return res.status(502).json({ error: errBody.error ? errBody.error.message : ("Anthropic HTTP " + response.status) });
      }

      const data = await response.json();
      const rawText = data.content && data.content[0] ? data.content[0].text : "";
      logger.info("extractRaceData", { mode, chars: rawText.length, first100: rawText.slice(0, 100) });

      // Extract JSON by finding first [ or { and matching last ] or }
      const firstArr = rawText.indexOf("[");
      const firstObj = rawText.indexOf("{");
      let clean;
      if (firstArr !== -1 && (firstObj === -1 || firstArr < firstObj)) {
        const last = rawText.lastIndexOf("]");
        clean = last > firstArr ? rawText.slice(firstArr, last + 1) : rawText;
      } else if (firstObj !== -1) {
        const last = rawText.lastIndexOf("}");
        clean = last > firstObj ? rawText.slice(firstObj, last + 1) : rawText;
      } else {
        clean = rawText.trim();
      }

      let parsed;
      try {
        parsed = JSON.parse(clean);
      } catch (parseErr) {
        logger.error("extractRaceData non-JSON", { mode, rawLen: rawText.length, cleanLast100: clean.slice(-100), err: parseErr.message });
        return res.status(502).json({ error: "Model returned non-JSON response", raw: rawText.slice(0, 500), cleanLast100: clean.slice(-100) });
      }

      const finalClean = JSON.stringify(parsed);
      res.json({ result: finalClean, text: finalClean });

    } catch (err) {
      logger.error("extractRaceData error", err);
      res.status(500).json({ error: err.message });
    }
  }
);