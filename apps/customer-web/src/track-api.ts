import {
  getApiClient,
  toApiError,
} from "@onsetway/api-client";

/*
 * ==========================================
 * ORDER TRACKING (D2_MAP §5) — public, no token
 * ==========================================
 *
 * /track/:token. The view never carries the
 * driver's id or phone, nor other drivers.
 */
export interface TrackView {
  orderRef: string;
  status: string;
  statusLabel: string;
  finished: boolean;
  driver: { firstName: string; vehicleType: string; location: { lat: number; lng: number; heading: number | null; updatedAt: string; stale: boolean } | null } | null;
  destination: { lat: number; lng: number } | null;
  eta: { minutes: number; distanceKm: number | null } | null;
  linkExpiresAt: string | null;
}

type Box = Record<string, unknown>;

const boxOf = (value: unknown): Box => (value && typeof value === "object" && !Array.isArray(value) ? (value as Box) : {});
const num = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null;

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : null;
};

function point(value: unknown): { lat: number; lng: number } | null {
  const box = boxOf(value);
  const lat = num(box.lat ?? box.latitude);
  const lng = num(box.lng ?? box.longitude);

  return lat !== null && lng !== null ? { lat, lng } : null;
}

export function readTrackView(data: unknown): TrackView {
  const box = boxOf(data);
  const driver = box.driver ? boxOf(box.driver) : null;
  const location = driver?.location ? boxOf(driver.location) : null;
  const where = location ? point(location) : null;
  const eta = box.eta ? boxOf(box.eta) : null;
  const minutes = eta ? num(eta.minutes) : null;

  return {
    orderRef: String(box.order_ref ?? ""),
    status: String(box.status ?? ""),
    statusLabel: String(box.status_label ?? ""),
    finished: box.finished === true,
    driver: driver
      ? {
          firstName: String(driver.first_name ?? ""),
          vehicleType: String(driver.vehicle_type ?? ""),
          location: where && location ? { ...where, heading: num(location.heading), updatedAt: String(location.updated_at ?? ""), stale: location.stale === true } : null,
        }
      : null,
    destination: point(box.destination),
    eta: minutes !== null ? { minutes, distanceKm: num(eta?.distance_km) } : null,
    linkExpiresAt: box.link_expires_at ? String(box.link_expires_at) : null,
  };
}

/*
 * A `tracking` event may be the full view or
 * only the changed part: merged onto the last.
 */
export function mergeTrackEvent(current: TrackView | null, data: unknown): TrackView | "expired" {
  const box = boxOf(data);

  if (box.expired === true) return "expired";
  if (!current) return readTrackView(data);

  const raw: Box = {
    order_ref: current.orderRef,
    status: current.status,
    status_label: current.statusLabel,
    finished: current.finished,
    link_expires_at: current.linkExpiresAt,
    destination: current.destination,
    eta: current.eta ? { minutes: current.eta.minutes, distance_km: current.eta.distanceKm } : null,
    driver: current.driver
      ? {
          first_name: current.driver.firstName,
          vehicle_type: current.driver.vehicleType,
          location: current.driver.location ? { ...current.driver.location, updated_at: current.driver.location.updatedAt } : null,
        }
      : null,
  };

  return readTrackView({ ...raw, ...box });
}

const path = (token: string) => `/public/map/track/${encodeURIComponent(token)}`;

export async function loadTracking(token: string): Promise<TrackView> {
  const { data } = await getApiClient().get<unknown>(path(token));

  return readTrackView(data);
}

export function streamUrl(token: string): string {
  return `${String(getApiClient().defaults.baseURL ?? "").replace(/\/$/, "")}${path(token)}/stream`;
}

export type TrackProblem = "expired" | "notFound" | "busy" | "general";

export function trackProblem(error: unknown): TrackProblem {
  const failure = toApiError(error);

  if (failure.code === "MAP_TRACKING_LINK_EXPIRED" || failure.status === 410) return "expired";
  if (failure.code === "MAP_TRACKING_LINK_NOT_FOUND" || failure.status === 404) return "notFound";
  if (failure.code === "MAP_RATE_LIMITED" || failure.status === 429) return "busy";

  return "general";
}

/*
 * Places the driver and the destination in a
 * 100×100 box (north up) for the simple
 * picture — no map library in this app.
 */
export function relativePoints(driver: { lat: number; lng: number } | null, destination: { lat: number; lng: number } | null): { driver: [number, number] | null; destination: [number, number] | null } {
  if (!driver || !destination) {
    return { driver: driver ? [50, 50] : null, destination: destination ? [50, 50] : null };
  }

  const dx = (driver.lng - destination.lng) * Math.cos((destination.lat * Math.PI) / 180);
  const dy = driver.lat - destination.lat;
  const span = Math.max(Math.abs(dx), Math.abs(dy)) || 1;
  const scale = 35 / span;

  return {
    destination: [50 - (dx * scale) / 2, 50 + (dy * scale) / 2],
    driver: [50 + (dx * scale) / 2, 50 - (dy * scale) / 2],
  };
}

export const osmLink = (lat: number, lng: number): string => `https://www.openstreetmap.org/?mlat=${lat.toFixed(6)}&mlon=${lng.toFixed(6)}#map=16/${lat.toFixed(6)}/${lng.toFixed(6)}`;
