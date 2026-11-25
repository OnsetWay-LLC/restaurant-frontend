/*
 * ==========================================
 * GOOGLE MAPS LINK → COORDINATES (dev mock)
 * ==========================================
 *
 * POST /api/v1/geo/resolve-map-link { url }
 *   → 200 { latitude, longitude, resolved_url }
 *   → 422 MAP_LINK_INVALID / MAP_LINK_NO_COORDINATES
 *
 * The browser can't follow a short link
 * (maps.app.goo.gl, CORS), so the gateway does:
 * redirects hop by hop (max 5, 5 s), only on
 * Google hosts (no SSRF), then reads the
 * coordinates from the final URL, or from the
 * page body as a fallback.
 *
 * Plain JS on purpose: the gateway can't
 * import TypeScript. The front end has the
 * same rules in packages/ui (map-link.ts).
 */

export const MAX_HOPS = 5;

export const TIMEOUT_MS = 5000;

const DECIMALS = 6;

const NUMBER = String.raw`-?\d{1,3}(?:\.\d+)?`;

const PAIR = new RegExp(String.raw`^\s*(${NUMBER})\s*[,،\s]\s*\+?\s*(${NUMBER})\s*$`);

/*
 * google.com, google.jo, google.co.uk,
 * google.com.sa… with or without www./maps.
 */
const GOOGLE_HOST = /^(?:www\.|maps\.)?google\.(?:com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/i;

export function round(value) {
  return Math.round(value * 10 ** DECIMALS) / 10 ** DECIMALS;
}

export function validPair(latitude, longitude) {
  return Number.isFinite(latitude) && Number.isFinite(longitude) && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;
}

function point(latitude, longitude) {
  const lat = Number(latitude);
  const lng = Number(longitude);

  return validPair(lat, lng) ? { latitude: round(lat), longitude: round(lng) } : null;
}

function pairOf(text) {
  const match = PAIR.exec(String(text ?? ""));

  return match ? point(match[1], match[2]) : null;
}

function safeDecode(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

export function isShortHost(url) {
  return url.hostname === "maps.app.goo.gl" || (url.hostname === "goo.gl" && url.pathname.startsWith("/maps"));
}

export function isGoogleMapsHost(hostname) {
  return hostname === "maps.app.goo.gl" || hostname === "goo.gl" || GOOGLE_HOST.test(hostname);
}

/*
 * Hosts the resolver may call (every hop).
 * consent.google.com is a Google host too.
 */
export function isAllowedHost(hostname) {
  return isGoogleMapsHost(hostname) || hostname === "consent.google.com";
}

/*
 * The coordinates written in a full Google
 * Maps URL, or null. Order: the place pin
 * (!3d!4d), the embed centre (!2d!3d), the
 * query (?q= ?ll= ?query= ?destination=), the
 * last waypoint of /dir/, then the viewport
 * centre (/@lat,lng).
 */
export function coordinatesInUrl(text) {
  const decoded = safeDecode(String(text ?? "")).replace(/&amp;/g, "&");

  const pins = [...decoded.matchAll(new RegExp(String.raw`!3d(${NUMBER})!4d(${NUMBER})`, "g"))];
  const pin = pins.at(-1);

  if (pin) return point(pin[1], pin[2]);

  const embed = new RegExp(String.raw`!2d(${NUMBER})!3d(${NUMBER})`).exec(decoded);

  if (embed) return point(embed[2], embed[1]);

  let url = null;

  try {
    url = new URL(decoded);
  } catch {
    // not a whole URL: the @ check below still works
  }

  if (url) {
    for (const key of ["q", "query", "ll", "destination", "daddr", "center"]) {
      const value = url.searchParams.get(key);
      const found = value ? pairOf(value.replace(/\+/g, " ")) : null;

      if (found) return found;
    }

    const segments = url.pathname.split("/").map(safeDecode);
    const dir = segments.indexOf("dir");

    if (dir >= 0) {
      const stops = segments.slice(dir + 1).filter((segment) => segment && !segment.startsWith("@") && !segment.startsWith("data="));
      const last = stops.at(-1);

      return last ? pairOf(last.replace(/\+/g, " ")) : null;
    }

    for (const segment of segments) {
      const found = pairOf(segment.replace(/\+/g, " "));

      if (found) return found;
    }
  }

  const at = new RegExp(String.raw`@(${NUMBER}),(${NUMBER})`).exec(decoded);

  return at ? point(at[1], at[2]) : null;
}

/*
 * The page body fallback: the pin first, then
 * any "@lat,lng" or "[null,null,lat,lng]".
 */
export function coordinatesInHtml(html) {
  const text = String(html ?? "");

  const pin = new RegExp(String.raw`!3d(${NUMBER})!4d(${NUMBER})`).exec(text);

  if (pin) return point(pin[1], pin[2]);

  const at = new RegExp(String.raw`@(${NUMBER}),(${NUMBER}),\d+(?:\.\d+)?z`).exec(text);

  if (at) return point(at[1], at[2]);

  const center = new RegExp(String.raw`\[null,null,(${NUMBER}),(${NUMBER})\]`).exec(text);

  return center ? point(center[1], center[2]) : null;
}

export function parseInput(raw) {
  const text = String(raw ?? "").trim();

  if (!text || text.length > 4000) return null;

  const src = /src\s*=\s*["']([^"']+)["']/i.exec(text);
  const found = src ? src[1] : (/https?:\/\/[^\s"'<>]+/i.exec(text)?.[0] ?? text);

  try {
    const url = new URL(/^https?:\/\//i.test(found) ? found.replace(/&amp;/g, "&") : `https://${found}`);

    return url.protocol === "https:" || url.protocol === "http:" ? url : null;
  } catch {
    return null;
  }
}

class MapLinkError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/*
 * Follows the link and answers
 * { latitude, longitude, resolved_url }, or
 * throws a MapLinkError (code = the 422 code,
 * or MAP_LINK_UNREACHABLE → 502).
 */
export async function resolveMapLink(raw, { fetchImpl = fetch, timeoutMs = TIMEOUT_MS } = {}) {
  let url = parseInput(raw);

  if (!url || !isGoogleMapsHost(url.hostname)) throw new MapLinkError("MAP_LINK_INVALID", "Not a Google Maps link.");

  const direct = coordinatesInUrl(url.href);

  if (direct) return { ...direct, resolved_url: url.href };

  const signal = AbortSignal.timeout(timeoutMs);

  for (let hop = 0; hop <= MAX_HOPS; hop += 1) {
    if (!isAllowedHost(url.hostname)) throw new MapLinkError("MAP_LINK_INVALID", `Redirect left Google (${url.hostname}).`);

    let reply;

    try {
      reply = await fetchImpl(url.href, { redirect: "manual", signal, headers: { "User-Agent": "Mozilla/5.0 (dev gateway)", "Accept-Language": "en" } });
    } catch (error) {
      throw new MapLinkError("MAP_LINK_UNREACHABLE", error?.name === "TimeoutError" ? "Timed out." : String(error?.message ?? error));
    }

    const location = reply.status >= 300 && reply.status < 400 ? reply.headers.get("location") : null;

    if (location) {
      const next = new URL(location, url);
      const found = coordinatesInUrl(next.href);

      // consent.google.com?continue=<the real maps URL>
      const continued = next.searchParams.get("continue");
      const fromContinue = continued ? coordinatesInUrl(continued) : null;

      if (found ?? fromContinue) return { ...(found ?? fromContinue), resolved_url: fromContinue && !found ? continued : next.href };

      url = next;
      continue;
    }

    if (!reply.ok) throw new MapLinkError(reply.status === 404 ? "MAP_LINK_INVALID" : "MAP_LINK_UNREACHABLE", `Google answered ${reply.status}.`);

    const html = await reply.text().catch(() => "");
    const found = coordinatesInHtml(html);

    if (found) return { ...found, resolved_url: url.href };

    throw new MapLinkError("MAP_LINK_NO_COORDINATES", "The link has no position.");
  }

  throw new MapLinkError("MAP_LINK_UNREACHABLE", "Too many redirects.");
}

/*
 * The HTTP answer for the gateway route.
 */
export async function mapLinkReply(body, options) {
  const url = typeof body?.url === "string" ? body.url : "";

  if (!url.trim()) return { status: 400, data: { code: "VALIDATION_ERROR", message: "url is required", errors: { url: ["url is required"] } } };

  try {
    return { status: 200, data: await resolveMapLink(url, options) };
  } catch (error) {
    const code = error?.code ?? "MAP_LINK_UNREACHABLE";

    return { status: code === "MAP_LINK_UNREACHABLE" ? 502 : 422, data: { code, message: error?.message ?? "Failed." } };
  }
}
