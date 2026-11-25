/*
 * ==========================================
 * GOOGLE MAPS LINK → LATITUDE / LONGITUDE
 * ==========================================
 *
 * Pure, no network. What people paste:
 *
 * - a short link (maps.app.goo.gl/…,
 *   goo.gl/maps/…): the browser can't follow
 *   it (CORS) → { kind: "short" }, the caller
 *   asks the server (POST /geo/resolve-map-link)
 * - a full link: the place pin !3d…!4d… wins
 *   over the viewport centre /@lat,lng; also
 *   ?q= ?ll= ?query= ?destination=, the last
 *   stop of /dir/ (else "ambiguous")
 * - an <iframe> embed snippet or its URL: in
 *   pb, !2d = longitude and !3d = latitude
 * - plain "31.9185, 35.8900"
 *
 * Rounded to 6 decimals; latitude −90…90,
 * longitude −180…180.
 *
 * The dev gateway has the same rules in plain
 * JS (tools/dev-mock/map-link.mjs).
 */

export const MAP_LINK_DECIMALS = 6;

export type MapLinkErrorReason =
  | "invalid"
  | "noCoordinates"
  | "ambiguous"
  | "outOfRange"
  | "unreachable";

/*
 * What a short-link resolver throws to say
 * why (anything else = "unreachable").
 */
export class MapLinkResolveError extends Error {
  readonly reason: MapLinkErrorReason;

  constructor(reason: MapLinkErrorReason, message?: string) {
    super(message ?? reason);
    this.reason = reason;
  }
}

export interface MapPoint {
  latitude: number;
  longitude: number;
}

export type MapLinkParse =
  | { kind: "empty" }
  | ({ kind: "point" } & MapPoint)
  | { kind: "short"; url: string }
  /*
   * Not a Google Maps link (nor numbers).
   */
  | { kind: "invalid" }
  /*
   * A Google Maps link without a position
   * (a search, a place name only…).
   */
  | { kind: "noCoordinates" }
  /*
   * Directions whose destination has no
   * numbers: which end is the branch?
   */
  | { kind: "ambiguous" }
  /*
   * Two numbers, but latitude isn't −90…90 or
   * longitude isn't −180…180.
   */
  | { kind: "outOfRange" };

const NUMBER = String.raw`-?\d{1,3}(?:\.\d+)?`;

const PAIR = new RegExp(String.raw`^\s*(${NUMBER})\s*[,،\s]\s*\+?\s*(${NUMBER})\s*$`);

const PIN = new RegExp(String.raw`!3d(${NUMBER})!4d(${NUMBER})`, "g");

const EMBED = new RegExp(String.raw`!2d(${NUMBER})!3d(${NUMBER})`);

const AT = new RegExp(String.raw`@(${NUMBER}),(${NUMBER})`);

const QUERY_KEYS = ["q", "query", "ll", "destination", "daddr", "center"] as const;

/*
 * google.com, google.jo, google.co.uk,
 * google.com.sa… with or without www./maps.
 */
const GOOGLE_HOST = /^(?:www\.|maps\.)?google\.(?:com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/i;

export function roundCoordinate(value: number): number {
  return Math.round(value * 10 ** MAP_LINK_DECIMALS) / 10 ** MAP_LINK_DECIMALS;
}

export function isValidMapPoint(latitude: number, longitude: number): boolean {
  return Number.isFinite(latitude) && Number.isFinite(longitude) && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;
}

function point(latitude: string | number, longitude: string | number): MapPoint | null {
  const lat = Number(latitude);
  const lng = Number(longitude);

  return isValidMapPoint(lat, lng) ? { latitude: roundCoordinate(lat), longitude: roundCoordinate(lng) } : null;
}

function pairOf(text: string): MapPoint | null {
  const match = PAIR.exec(text.replace(/\+/g, " "));

  return match ? point(match[1]!, match[2]!) : null;
}

function safeDecode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

export function isShortMapLink(url: URL): boolean {
  return url.hostname === "maps.app.goo.gl" || (url.hostname === "goo.gl" && url.pathname.startsWith("/maps"));
}

export function isGoogleMapsUrl(url: URL): boolean {
  if (isShortMapLink(url)) return true;

  if (!GOOGLE_HOST.test(url.hostname)) return false;

  return url.hostname.startsWith("maps.") || url.pathname === "/maps" || url.pathname.startsWith("/maps/");
}

/*
 * The URL inside what was pasted: an iframe's
 * src, the first http(s) link, or a bare
 * "maps.app.goo.gl/…".
 */
export function urlOfPaste(text: string): URL | null {
  const src = /src\s*=\s*["']([^"']+)["']/i.exec(text);
  const found = src ? src[1]! : (/https?:\/\/[^\s"'<>]+/i.exec(text)?.[0] ?? text.trim());

  if (/\s/.test(found)) return null;

  try {
    const url = new URL(/^https?:\/\//i.test(found) ? found.replace(/&amp;/g, "&") : `https://${found}`);

    return url.protocol === "https:" || url.protocol === "http:" ? url : null;
  } catch {
    return null;
  }
}

/*
 * The position written in a full Google Maps
 * URL: a point, "ambiguous" (directions to a
 * named place) or null.
 */
export function coordinatesInMapUrl(url: URL): MapPoint | "ambiguous" | null {
  const decoded = safeDecode(url.href).replace(/&amp;/g, "&");

  const pin = [...decoded.matchAll(PIN)].at(-1);

  if (pin) return point(pin[1]!, pin[2]!);

  const embed = EMBED.exec(decoded);

  if (embed) return point(embed[2]!, embed[1]!);

  for (const key of QUERY_KEYS) {
    const value = url.searchParams.get(key);
    const found = value ? pairOf(value) : null;

    if (found) return found;
  }

  const segments = url.pathname.split("/").map(safeDecode);
  const dir = segments.indexOf("dir");

  if (dir >= 0) {
    const stops = segments.slice(dir + 1).filter((segment) => segment && !segment.startsWith("@") && !segment.startsWith("data="));
    const last = stops.at(-1);

    return (last ? pairOf(last) : null) ?? "ambiguous";
  }

  for (const segment of segments) {
    const found = pairOf(segment);

    if (found) return found;
  }

  const at = AT.exec(decoded);

  return at ? point(at[1]!, at[2]!) : null;
}

export function parseMapLink(raw: string): MapLinkParse {
  const text = raw.trim();

  if (!text) return { kind: "empty" };

  if (text.length > 4000) return { kind: "invalid" };

  const plain = pairOf(text);

  if (plain) return { kind: "point", ...plain };

  if (PAIR.test(text.replace(/\+/g, " "))) return { kind: "outOfRange" };

  const url = urlOfPaste(text);

  if (!url || !isGoogleMapsUrl(url)) return { kind: "invalid" };

  if (isShortMapLink(url)) return { kind: "short", url: url.href };

  const found = coordinatesInMapUrl(url);

  if (found === "ambiguous") return { kind: "ambiguous" };

  return found ? { kind: "point", ...found } : { kind: "noCoordinates" };
}

/*
 * "Open in Google Maps" to check the pin.
 */
export function googleMapsUrlOf({ latitude, longitude }: MapPoint): string {
  return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
}

export function samePoint(a: MapPoint | null, b: MapPoint | null): boolean {
  return Boolean(a && b && roundCoordinate(a.latitude) === roundCoordinate(b.latitude) && roundCoordinate(a.longitude) === roundCoordinate(b.longitude));
}
