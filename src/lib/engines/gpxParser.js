/**
 * ZenX Ultra — GPX Parser Engine
 * Version: v1.0 (D3-S1)
 * 
 * Two modes:
 *   1. parseTrackFile(gpxString)   → compute distance, D+, D-, elevation range, coords
 *   2. parseStationsFile(gpxString) → extract waypoints (CPs) with lat/lon/elevation
 * 
 * Pure functions — no Firestore, no side effects.
 * 
 * GPX naming conventions:
 *   Track file:    trackpoints only (<trkpt>) — no waypoints
 *   Stations file: waypoints only (<wpt>) — CPs with code/name
 * 
 * Key insight (from PTS 2024 data):
 *   - gpxDistanceKm = cumulative trackpoint distance (NOT straight-line)
 *   - gpxElevationGain = cumulative D+ (sum of uphill increments, NOT max-min)
 *   - Nominal fields (distanceKm, elevationGain) stay as display values
 */

// ─────────────────────────────────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const EARTH_RADIUS_KM = 6371;

// Minimum elevation gain per step to count (filters GPS noise)
const MIN_ELEV_GAIN_THRESHOLD = 5; // meters

// ─────────────────────────────────────────────────────────────────────────────
// MATH HELPERS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Haversine distance between two lat/lon points (km)
 */
function haversineKm(lat1, lon1, lat2, lon2) {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

function toRad(deg) {
  return deg * (Math.PI / 180);
}

// ─────────────────────────────────────────────────────────────────────────────
// XML PARSER
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Parse GPX string → DOM (browser DOMParser)
 */
function parseGpxXml(gpxString) {
  if (typeof DOMParser === "undefined") {
    throw new Error("DOMParser not available. GPX parsing requires browser environment.");
  }
  const parser = new DOMParser();
  const xml = parser.parseFromString(gpxString, "application/xml");
  const parseError = xml.querySelector("parsererror");
  if (parseError) {
    throw new Error(`Invalid GPX XML: ${parseError.textContent.slice(0, 200)}`);
  }
  return xml;
}

/**
 * Extract text content from first matching element
 */
function getElementText(parent, tagName) {
  const el = parent.querySelector(tagName);
  return el ? el.textContent.trim() : null;
}

// ─────────────────────────────────────────────────────────────────────────────
// TRACK FILE PARSER
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Parse a GPX track file.
 * 
 * @param {string} gpxString - Raw GPX XML string
 * @returns {TrackParseResult}
 * 
 * @typedef {Object} TrackParseResult
 * @property {boolean} success
 * @property {string|null} error
 * @property {number} trackpointCount
 * @property {number} distanceKm          - Cumulative haversine distance
 * @property {number} elevationGain       - Cumulative D+ (meters)
 * @property {number} elevationLoss       - Cumulative D- (meters, positive value)
 * @property {number} minElevation        - Lowest point (m)
 * @property {number} maxElevation        - Highest point (m)
 * @property {number|null} startLat
 * @property {number|null} startLon
 * @property {number|null} finishLat
 * @property {number|null} finishLon
 * @property {number} processingTimeMs
 */
// ─────────────────────────────────────────────────────────────────────────────
// ELEVATION PROFILE SAMPLER
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Sample N evenly-spaced elevation values from a points array.
 * Returns null if no elevation data available.
 * 
 * @param {Array<{lat, lon, ele}>} points
 * @param {number} n - Number of sample points (default 60)
 * @returns {number[]|null}
 */
function sampleElevationProfile(points, n = 60) {
  // Filter to points with elevation
  const withEle = points.filter(p => p.ele != null);
  if (withEle.length < 2) return null;

  const result = [];
  for (let i = 0; i < n; i++) {
    const idx = Math.round((i / (n - 1)) * (withEle.length - 1));
    result.push(Math.round(withEle[idx].ele));
  }
  return result;
}

function computeElevationTotals(points, thresholds = [0, 1, 2, 3, 5, 10]) {
  const totals = Object.fromEntries(thresholds.map(thr => [`threshold${String(thr).replace(".", "_")}m`, {
    gain: 0,
    loss: 0,
  }]));

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    if (prev.ele == null || curr.ele == null) continue;
    const delta = curr.ele - prev.ele;
    thresholds.forEach(thr => {
      const key = `threshold${String(thr).replace(".", "_")}m`;
      if (delta > thr) totals[key].gain += delta;
      else if (delta < -thr) totals[key].loss += Math.abs(delta);
    });
  }

  Object.values(totals).forEach(item => {
    item.gain = Math.round(item.gain);
    item.loss = Math.round(item.loss);
  });
  return totals;
}

function classifyElevationGainConfidence(candidates) {
  const gain2 = candidates?.threshold2m?.gain;
  const gain5 = candidates?.threshold5m?.gain;
  const raw = candidates?.threshold0m?.gain;
  if (!gain5 || !gain2 || !raw) return "unknown";
  if (gain2 / gain5 > 1.5 || raw / gain5 > 2.5) return "low";
  if (gain2 / gain5 > 1.25 || raw / gain5 > 1.75) return "medium";
  return "high";
}

export function parseTrackFile(gpxString) {
  const startTime = Date.now();

  try {
    const xml = parseGpxXml(gpxString);
    const trkpts = xml.querySelectorAll("trkpt");

    if (trkpts.length === 0) {
      return {
        success: false,
        error: "No trackpoints found. Is this a track file (not a stations/waypoints file)?",
        trackpointCount: 0,
      };
    }

    // Extract all points
    const points = [];
    for (const trkpt of trkpts) {
      const lat = parseFloat(trkpt.getAttribute("lat"));
      const lon = parseFloat(trkpt.getAttribute("lon"));
      const eleEl = trkpt.querySelector("ele");
      const ele = eleEl ? parseFloat(eleEl.textContent) : null;

      if (!isNaN(lat) && !isNaN(lon)) {
        points.push({ lat, lon, ele });
      }
    }

    if (points.length < 2) {
      return {
        success: false,
        error: `Only ${points.length} valid trackpoints found. Need at least 2.`,
        trackpointCount: points.length,
      };
    }

    // Compute stats
    let totalDistanceKm = 0;
    let cumulativeGain = 0;
    let cumulativeLoss = 0;
    let minElev = Infinity;
    let maxElev = -Infinity;

    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1];
      const curr = points[i];

      // Distance
      totalDistanceKm += haversineKm(prev.lat, prev.lon, curr.lat, curr.lon);

      // Elevation
      if (prev.ele != null && curr.ele != null) {
        const delta = curr.ele - prev.ele;
        if (delta > MIN_ELEV_GAIN_THRESHOLD) {
          cumulativeGain += delta;
        } else if (delta < -MIN_ELEV_GAIN_THRESHOLD) {
          cumulativeLoss += Math.abs(delta);
        }
      }

      if (curr.ele != null) {
        if (curr.ele < minElev) minElev = curr.ele;
        if (curr.ele > maxElev) maxElev = curr.ele;
      }
    }

    // First point elevation for min/max
    if (points[0].ele != null) {
      if (points[0].ele < minElev) minElev = points[0].ele;
      if (points[0].ele > maxElev) maxElev = points[0].ele;
    }

    const elevationGainCandidates = computeElevationTotals(points);
    const result = {
      success: true,
      error: null,
      trackpointCount: points.length,
      distanceKm: Math.round(totalDistanceKm * 10) / 10,
      elevationGain: Math.round(cumulativeGain),
      elevationLoss: Math.round(cumulativeLoss),
      elevationGainMethod: "threshold5m",
      elevationGainCandidates,
      elevationGainConfidence: classifyElevationGainConfidence(elevationGainCandidates),
      minElevation: minElev === Infinity ? null : Math.round(minElev),
      maxElevation: maxElev === -Infinity ? null : Math.round(maxElev),
      startLat: points[0].lat,
      startLon: points[0].lon,
      finishLat: points[points.length - 1].lat,
      finishLon: points[points.length - 1].lon,
      elevationProfile: sampleElevationProfile(points, 60),
      processingTimeMs: Date.now() - startTime,
    };

    return result;
  } catch (e) {
    return {
      success: false,
      error: e.message,
      trackpointCount: 0,
      processingTimeMs: Date.now() - startTime,
    };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// STATIONS FILE PARSER
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Parse a GPX stations/waypoints file.
 * Extracts checkpoints (CPs) with code, name, lat, lon, elevation.
 * 
 * Waypoint name format conventions supported:
 *   "CP101 - Khiri Kiang Dao Garden Home"  → code="CP101", name="Khiri..."
 *   "A1"                                    → code="A1", name=null
 *   "START"                                 → code="START", name=null
 *   "FINISH"                                → code="FINISH", name=null
 *   "W4 Water Station"                      → code="W4", name="Water Station"
 * 
 * @param {string} gpxString - Raw GPX XML string
 * @returns {StationsParseResult}
 * 
 * @typedef {Object} StationsParseResult
 * @property {boolean} success
 * @property {string|null} error
 * @property {number} waypointCount
 * @property {WaypointData[]} waypoints
 * @property {number} processingTimeMs
 * 
 * @typedef {Object} WaypointData
 * @property {number} index       - Original order in GPX file
 * @property {string} rawName     - Original name from GPX
 * @property {string} code        - Extracted code (e.g., "CP101", "A1", "START")
 * @property {string|null} name   - Human-readable name if present
 * @property {number} lat
 * @property {number} lon
 * @property {number|null} elevationM
 */
export function parseStationsFile(gpxString) {
  const startTime = Date.now();

  try {
    const xml = parseGpxXml(gpxString);
    const wpts = xml.querySelectorAll("wpt");

    if (wpts.length === 0) {
      return {
        success: false,
        error: "No waypoints found. Is this a stations file? Track files use <trkpt>, stations use <wpt>.",
        waypointCount: 0,
        waypoints: [],
        processingTimeMs: Date.now() - startTime,
      };
    }

    const waypoints = [];
    let index = 0;

    for (const wpt of wpts) {
      const lat = parseFloat(wpt.getAttribute("lat"));
      const lon = parseFloat(wpt.getAttribute("lon"));

      if (isNaN(lat) || isNaN(lon)) continue;

      const eleEl = wpt.querySelector("ele");
      const elevationM = eleEl ? Math.round(parseFloat(eleEl.textContent)) : null;

      const nameEl = wpt.querySelector("name");
      const rawName = nameEl ? nameEl.textContent.trim() : "";

      const { code, name } = parseWaypointName(rawName);

      waypoints.push({
        index,
        rawName,
        code,
        name,
        lat,
        lon,
        elevationM,
      });

      index++;
    }

    return {
      success: true,
      error: null,
      waypointCount: waypoints.length,
      waypoints,
      processingTimeMs: Date.now() - startTime,
    };
  } catch (e) {
    return {
      success: false,
      error: e.message,
      waypointCount: 0,
      waypoints: [],
      processingTimeMs: Date.now() - startTime,
    };
  }
}

/**
 * Parse a GPX waypoint name string into { code, name }
 * 
 * Examples:
 *   "CP101 - Khiri Kiang Dao Garden Home" → { code: "CP101", name: "Khiri Kiang Dao Garden Home" }
 *   "A1"                                  → { code: "A1", name: null }
 *   "START"                               → { code: "START", name: null }
 *   "W4 Water Station Chiang Dao"         → { code: "W4", name: "Water Station Chiang Dao" }
 *   "FINISH LINE"                         → { code: "FINISH LINE", name: null }
 */
function parseWaypointName(raw) {
  if (!raw) return { code: "UNKNOWN", name: null };

  const cleaned = raw.trim();

  // Try "CODE - Name" pattern
  const dashSplit = cleaned.match(/^([A-Z0-9]+)\s*[-–—]\s*(.+)$/);
  if (dashSplit) {
    return { code: dashSplit[1].trim(), name: dashSplit[2].trim() };
  }

  // Try "CODE Name" where CODE is all-caps + optional numbers
  const spaceSplit = cleaned.match(/^([A-Z][A-Z0-9]{0,5})\s+(.+)$/);
  if (spaceSplit && isCodeLike(spaceSplit[1])) {
    return { code: spaceSplit[1].trim(), name: spaceSplit[2].trim() };
  }

  // Whole thing is the code
  return { code: cleaned, name: null };
}

/**
 * Detect if a string looks like a checkpoint code
 * Valid: "CP101", "A1", "W4", "START", "FINISH", "AS2"
 */
function isCodeLike(str) {
  // All caps/numbers, 1-8 chars
  return /^[A-Z][A-Z0-9]{0,7}$/.test(str);
}

// ─────────────────────────────────────────────────────────────────────────────
function parseWaypointHints(wpt) {
  const raw = `${wpt.rawName || ""} ${wpt.code || ""} ${wpt.name || ""}`;
  const orderMatch = raw.match(/(?:^|[^0-9])(?:\d{2,3})[-_\s]?(\d{1,3})(?:[^0-9]|$)/);
  const slashDistance = raw.match(/(\d+(?:\.\d+)?)\s*(?:\/|$)/);
  const trailingDistance = raw.match(/(\d+(?:\.\d+)?)\s*$/);
  const distanceKm = slashDistance ? parseFloat(slashDistance[1])
    : trailingDistance ? parseFloat(trailingDistance[1])
    : null;

  return {
    order: orderMatch ? parseInt(orderMatch[1], 10) : null,
    distanceKm: Number.isFinite(distanceKm) ? distanceKm : null,
  };
}

function findByDistanceOrOrder(wpt, existingCps, usedCpIds) {
  const hints = parseWaypointHints(wpt);
  const candidates = existingCps.filter(cp => !usedCpIds.has(cp.id));

  if (hints.distanceKm != null) {
    let best = null;
    let bestDelta = Infinity;
    for (const cp of candidates) {
      if (cp.distanceFromStartKm == null) continue;
      const delta = Math.abs(Number(cp.distanceFromStartKm) - hints.distanceKm);
      if (delta < bestDelta) {
        best = cp;
        bestDelta = delta;
      }
    }
    if (best && bestDelta <= 1.5) return { cp: best, type: "distance" };
  }

  if (hints.order != null) {
    const byOrder = candidates.find(cp => Number(cp.order) === hints.order);
    if (byOrder) return { cp: byOrder, type: "order" };
  }

  const byIndex = candidates.find(cp => Number(cp.order) === Number(wpt.index));
  if (byIndex) return { cp: byIndex, type: "order" };

  return { cp: null, type: null };
}

// CP MATCHING
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Match parsed waypoints to existing checkpoints in Firestore doc.
 * Uses code matching (exact or fuzzy) to correlate.
 * 
 * @param {WaypointData[]} waypoints - From parseStationsFile
 * @param {Object[]} existingCps - Existing checkpoint docs {id, code, name, distanceFromStartKm, ...}
 * @returns {CpMatchResult[]}
 * 
 * @typedef {Object} CpMatchResult
 * @property {string} waypointCode    - From GPX
 * @property {string|null} matchedCpId - Firestore doc ID if matched
 * @property {string} matchType       - "exact"|"fuzzy"|"distance"|"order"|"unmatched"
 * @property {WaypointData} waypoint
 * @property {Object|null} existingCp
 */
export function matchWaypointsToCps(waypoints, existingCps) {
  const results = [];
  const usedCpIds = new Set();

  for (const wpt of waypoints) {
    // Try exact code match
    let matched = existingCps.find(
      cp => !usedCpIds.has(cp.id) && cp.code?.toUpperCase() === wpt.code.toUpperCase()
    );
    let matchType = matched ? "exact" : null;

    // Try fuzzy: normalize (remove spaces, lowercase) 
    if (!matched) {
      const normalCode = wpt.code.replace(/\s+/g, "").toLowerCase();
      matched = existingCps.find(
        cp =>
          !usedCpIds.has(cp.id) &&
          cp.code?.replace(/\s+/g, "").toLowerCase() === normalCode
      );
      if (matched) matchType = "fuzzy";
    }

    if (!matched) {
      const fallback = findByDistanceOrOrder(wpt, existingCps, usedCpIds);
      matched = fallback.cp;
      if (matched) matchType = fallback.type;
    }

    if (matched) {
      usedCpIds.add(matched.id);
    }

    results.push({
      waypointCode: wpt.code,
      matchedCpId: matched?.id || null,
      matchType: matchType || "unmatched",
      waypoint: wpt,
      existingCp: matched || null,
    });
  }

  return results;
}

// ─────────────────────────────────────────────────────────────────────────────
// TRACK → CP ENRICHMENT
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Given parsed trackpoints and existing CPs (with distanceFromStartKm),
 * find nearest trackpoint to each CP and extract lat/lon/elevation.
 * 
 * Used when stations file not available — approximate from track.
 * 
 * @param {string} gpxString
 * @param {Object[]} checkpoints - [{id, code, distanceFromStartKm}]
 * @returns {CpTrackEnrichResult[]}
 */
export function enrichCpsFromTrack(gpxString, checkpoints) {
  try {
    const xml = parseGpxXml(gpxString);
    const trkpts = xml.querySelectorAll("trkpt");
    if (trkpts.length === 0) return [];

    // Build point array with cumulative distance
    const points = [];
    let cumDist = 0;

    for (let i = 0; i < trkpts.length; i++) {
      const trkpt = trkpts[i];
      const lat = parseFloat(trkpt.getAttribute("lat"));
      const lon = parseFloat(trkpt.getAttribute("lon"));
      const eleEl = trkpt.querySelector("ele");
      const ele = eleEl ? parseFloat(eleEl.textContent) : null;

      if (isNaN(lat) || isNaN(lon)) continue;

      if (i > 0 && points.length > 0) {
        const prev = points[points.length - 1];
        cumDist += haversineKm(prev.lat, prev.lon, lat, lon);
      }

      points.push({ lat, lon, ele, cumDistKm: cumDist });
    }

    function interpolateAtDistance(targetDist) {
      if (targetDist <= points[0].cumDistKm) return { point: points[0], index: 0, deltaKm: Math.abs(targetDist - points[0].cumDistKm) };
      const last = points[points.length - 1];
      if (targetDist >= last.cumDistKm) return { point: last, index: points.length - 1, deltaKm: Math.abs(targetDist - last.cumDistKm) };

      for (let i = 1; i < points.length; i++) {
        const prev = points[i - 1];
        const curr = points[i];
        if (curr.cumDistKm < targetDist) continue;
        const span = curr.cumDistKm - prev.cumDistKm;
        const ratio = span > 0 ? (targetDist - prev.cumDistKm) / span : 0;
        const ele = prev.ele != null && curr.ele != null
          ? prev.ele + (curr.ele - prev.ele) * ratio
          : curr.ele ?? prev.ele ?? null;
        return {
          point: {
            lat: prev.lat + (curr.lat - prev.lat) * ratio,
            lon: prev.lon + (curr.lon - prev.lon) * ratio,
            ele,
            cumDistKm: targetDist,
          },
          index: i,
          deltaKm: 0,
        };
      }
      return { point: last, index: points.length - 1, deltaKm: Math.abs(targetDist - last.cumDistKm) };
    }

    // For each CP, interpolate the track position at its distanceFromStartKm.
    return checkpoints.map(cp => {
      const targetDist = Number(cp.distanceFromStartKm);
      if (!Number.isFinite(targetDist)) return null;
      const match = interpolateAtDistance(targetDist);
      const closest = match.point;

      return {
        cpId: cp.id,
        cpCode: cp.code,
        distanceFromStartKm: targetDist,
        lat: closest.lat,
        lon: closest.lon,
        elevationM: closest.ele != null ? Math.round(closest.ele) : null,
        gpxWaypointIndex: match.index,
        dataSource: "gpx_track",
        deltaKm: Math.round(match.deltaKm * 100) / 100,
      };
    }).filter(Boolean);
  } catch (e) {
    console.error("enrichCpsFromTrack error:", e);
    return [];
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// FILE SIZE / VALIDATION HELPERS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Detect GPX file type from content
 * @param {string} gpxString
 * @returns {"track"|"stations"|"mixed"|"unknown"}
 */
export function detectGpxType(gpxString) {
  const hasTrkpt = gpxString.includes("<trkpt");
  const hasWpt = gpxString.includes("<wpt");

  if (hasTrkpt && hasWpt) return "mixed";
  if (hasTrkpt) return "track";
  if (hasWpt) return "stations";
  return "unknown";
}

/**
 * Read File object as text (browser)
 * @param {File} file
 * @returns {Promise<string>}
 */
export function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = e => resolve(e.target.result);
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsText(file);
  });
}

/**
 * Format file size for display
 */
export function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
