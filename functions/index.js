// ZenX Ultra — Cloud Functions v2.1
// functions/index.js
//
// Exports:
//   askCoach   — Anthropic proxy (existing)
//   getWeather — OpenWeather proxy (new, P2)

const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const logger = require("firebase-functions/logger");

const anthropicKey    = defineSecret("ANTHROPIC_API_KEY");
const openWeatherKey  = defineSecret("OPENWEATHER_API_KEY");

// ── CORS helper ───────────────────────────────────────────────────────────────
function setCORS(res) {
  res.set("Access-Control-Allow-Origin",  "https://zenx-ultra.web.app");
  res.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type,Authorization");
}

// ── askCoach (existing — keep as-is) ─────────────────────────────────────────
exports.askCoach = onRequest(
  { secrets: [anthropicKey], region: "asia-southeast1" },
  async (req, res) => {
    setCORS(res);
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
        body: JSON.stringify({
          model: "claude-sonnet-4-5",
          max_tokens,
          system,
          messages,
        }),
      });
      const data = await response.json();
      res.json(data);
    } catch (err) {
      logger.error("askCoach error", err);
      res.status(500).json({ error: err.message });
    }
  }
);

// ── generatePlan ──────────────────────────────────────────────────────────────
// POST /generatePlan
// Body: { system, weekId, athleteContext }
// Returns: Anthropic response with structured weekly plan
exports.generatePlan = onRequest(
  { secrets: [anthropicKey], region: "asia-southeast1" },
  async (req, res) => {
    setCORS(res);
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
        body: JSON.stringify({
          model: "claude-sonnet-4-5",
          max_tokens,
          system,
          messages,
        }),
      });
      const data = await response.json();
      res.json(data);
    } catch (err) {
      logger.error("generatePlan error", err);
      res.status(500).json({ error: err.message });
    }
  }
);

// ── getWeather (new) ──────────────────────────────────────────────────────────
// GET /getWeather?city=<city>&raceDate=<YYYY-MM-DD>
//
// Logic:
//   raceDate missing or today         → current weather
//   raceDate within 7 days (future)   → 5-day forecast (3h intervals), pick closest noon
//   raceDate > 7 days or past         → current weather as baseline
//                                        (OWM free tier has no historical)
exports.getWeather = onRequest(
  { secrets: [openWeatherKey], region: "asia-southeast1" },
  async (req, res) => {
    setCORS(res);
    if (req.method === "OPTIONS") return res.status(204).send("");

    const { city, raceDate } = req.query;

    if (!city) {
      return res.status(400).json({ error: "city is required" });
    }

    const apiKey  = openWeatherKey.value();
    const baseUrl = "https://api.openweathermap.org/data/2.5";
    const units   = "metric";

    // Determine mode
    const now        = new Date();
    const raceDt     = raceDate ? new Date(raceDate) : null;
    const daysUntil  = raceDt
      ? Math.round((raceDt.setHours(12,0,0,0) - now.getTime()) / 86400000)
      : null;

    const useForecast = daysUntil !== null && daysUntil >= 1 && daysUntil <= 7;

    try {
      let data, mode;

      if (useForecast) {
        // 5-day / 3-hour forecast — free tier supports this
        const url = `${baseUrl}/forecast?q=${encodeURIComponent(city)}&units=${units}&appid=${apiKey}`;
        const raw = await fetch(url);
        if (!raw.ok) throw new Error(`OWM forecast ${raw.status}: ${await raw.text()}`);
        data = await raw.json();
        mode = "forecast";
      } else {
        // Current weather
        const url = `${baseUrl}/weather?q=${encodeURIComponent(city)}&units=${units}&appid=${apiKey}`;
        const raw = await fetch(url);
        if (!raw.ok) throw new Error(`OWM current ${raw.status}: ${await raw.text()}`);
        data = await raw.json();
        mode = "current";
      }

      logger.info("getWeather", { city, mode, daysUntil });
      res.json({ mode, daysUntil, data });

    } catch (err) {
      logger.error("getWeather error", { city, err: err.message });

      // Handle OWM city-not-found gracefully
      if (err.message.includes("404")) {
        return res.status(404).json({ error: "city_not_found", city });
      }
      res.status(500).json({ error: err.message });
    }
  }
);