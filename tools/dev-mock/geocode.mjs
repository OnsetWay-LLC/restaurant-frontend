/*
 * ==========================================
 * PLACE NAME → POSITION (dev mock)
 * ==========================================
 *
 * GET /api/v1/geo/geocode?q=عبدون&country=jo&limit=5
 *   → 200 { items: [{ label, latitude, longitude }] }
 *   → 422 GEOCODE_QUERY_INVALID (under 2 letters)
 *   → 502 GEOCODE_UNREACHABLE
 *
 * A drawn delivery zone (or a circle) only
 * answers to a point, so a typed neighbourhood
 * ("عبدون") is turned into one first. The
 * gateway asks OpenStreetMap Nominatim (only
 * the typed words leave; a generic client name,
 * at most one call a second, answers kept 24 h).
 * The real server would do the same from its own
 * geocoder (docs/backend-requests).
 *
 * Plain JS on purpose: the gateway can't import
 * TypeScript.
 */
export const TIMEOUT_MS = 5000;

const ENDPOINT = "https://nominatim.openstreetmap.org/search";
const CACHE_MS = 24 * 60 * 60 * 1000;
const cache = new Map();
let lastCall = 0;

const round = (value) => Math.round(Number(value) * 1e6) / 1e6;

/*
 * Nominatim rows → our items (valid points only,
 * the same place once).
 */
export function readPlaces(rows, limit = 5) {
  const seen = new Set();
  const out = [];

  for (const row of Array.isArray(rows) ? rows : []) {
    const latitude = round(row?.lat);
    const longitude = round(row?.lon);
    const label = typeof row?.display_name === "string" ? row.display_name.split(",").slice(0, 3).map((part) => part.trim()).filter(Boolean).join("، ") : "";

    if (!label || !Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) continue;

    const key = `${latitude.toFixed(3)},${longitude.toFixed(3)}`;

    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ label, latitude, longitude });

    if (out.length >= limit) break;
  }

  return out;
}

export async function geocodeReply(url, { fetchImpl = fetch, now = () => Date.now() } = {}) {
  const query = new URL(url, "http://local").searchParams;
  const words = String(query.get("q") ?? "").trim().slice(0, 120);
  const country = /^[a-z]{2}$/i.test(query.get("country") ?? "") ? query.get("country").toLowerCase() : "jo";
  const limit = Math.min(10, Math.max(1, Math.trunc(Number(query.get("limit"))) || 5));
  const language = /^[a-z]{2}$/i.test(query.get("language") ?? "") ? query.get("language") : "ar";

  if (words.length < 2) return { status: 422, data: { code: "GEOCODE_QUERY_INVALID" } };

  const key = `${country}|${language}|${limit}|${words.toLowerCase()}`;
  const kept = cache.get(key);

  if (kept && now() - kept.at < CACHE_MS) return { status: 200, data: { items: kept.items } };

  // Nominatim's rule: one call a second at most
  const wait = Math.max(0, lastCall + 1000 - now());

  if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
  lastCall = now();

  const target = new URL(ENDPOINT);

  target.searchParams.set("q", words);
  target.searchParams.set("format", "jsonv2");
  target.searchParams.set("countrycodes", country);
  target.searchParams.set("limit", String(limit));
  target.searchParams.set("accept-language", `${language},en`);

  try {
    const reply = await fetchImpl(target.href, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "User-Agent": "onsetway-dev-gateway/1.0", Accept: "application/json" } });

    if (!reply.ok) return { status: 502, data: { code: "GEOCODE_UNREACHABLE" } };

    const items = readPlaces(await reply.json(), limit);

    cache.set(key, { at: now(), items });

    return { status: 200, data: { items } };
  } catch {
    return { status: 502, data: { code: "GEOCODE_UNREACHABLE" } };
  }
}
