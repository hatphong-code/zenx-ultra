const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret }       = require("firebase-functions/params");
const https                  = require("https");

const ANTHROPIC_KEY = defineSecret("ANTHROPIC_API_KEY");

/**
 * ZenX Ultra — AI Coach proxy
 * Browser → this function → Anthropic API
 * API key never exposed to client
 */
exports.askCoach = onCall(
  { secrets: [ANTHROPIC_KEY], region: "asia-southeast1", timeoutSeconds: 60 },
  async (request) => {
    // Auth check — must be logged in
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Must be logged in to use AI Coach.");
    }

    const { systemPrompt, messages } = request.data;

    if (!systemPrompt || !messages || !Array.isArray(messages)) {
      throw new HttpsError("invalid-argument", "systemPrompt and messages are required.");
    }

    if (messages.length > 30) {
      throw new HttpsError("invalid-argument", "Too many messages. Max 30.");
    }

    // Debug: confirm secret is loaded
    const keyValue = ANTHROPIC_KEY.value();
    console.log("API key loaded, length:", keyValue?.length ?? 0, "prefix:", keyValue?.substring(0, 14) ?? "null");

    // Call Anthropic
    const body = JSON.stringify({
      model:      "claude-sonnet-4-5",
      max_tokens: 1000,
      system:     systemPrompt,
      messages,
    });

    console.log("Calling Anthropic, messages count:", messages.length);

    const text = await new Promise((resolve, reject) => {
      const req = https.request(
        {
          hostname: "api.anthropic.com",
          path:     "/v1/messages",
          method:   "POST",
          headers: {
            "Content-Type":      "application/json",
            "Content-Length":    Buffer.byteLength(body),
            "x-api-key":         keyValue,
            "anthropic-version": "2023-06-01",
          },
        },
        (res) => {
          console.log("Anthropic status:", res.statusCode);
          let data = "";
          res.on("data", chunk => { data += chunk; });
          res.on("end", () => {
            console.log("Anthropic raw response:", data.substring(0, 300));
            try {
              const parsed = JSON.parse(data);
              if (parsed.error) {
                console.error("Anthropic API error:", JSON.stringify(parsed.error));
                reject(new HttpsError("internal", parsed.error.message ?? "Anthropic error"));
              } else {
                const text = parsed.content?.map(b => b.text || "").join("") ?? "";
                resolve(text);
              }
            } catch (e) {
              console.error("Parse error:", e.message, "Raw:", data.substring(0, 500));
              reject(new HttpsError("internal", "Failed to parse Anthropic response"));
            }
          });
        }
      );
      req.on("error", e => {
        console.error("HTTPS request error:", e.message, "code:", e.code);
        reject(new HttpsError("internal", e.message));
      });
      req.write(body);
      req.end();
    });

    return { text };
  }
);