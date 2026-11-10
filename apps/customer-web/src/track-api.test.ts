import {
  describe,
  expect,
  it,
} from "vitest";

import {
  mergeTrackEvent,
  readTrackView,
  relativePoints,
} from "./track-api";

const sample = {
  order_ref: "D-102",
  status: "out_for_delivery",
  status_label: "On the way",
  finished: false,
  driver: { first_name: "Sami", vehicle_type: "motorcycle", location: { lat: 31.95, lng: 35.91, heading: 90, updated_at: "2026-11-10T10:00:00Z", stale: false } },
  destination: { lat: 31.96, lng: 35.92 },
  eta: { minutes: 7, distance_km: 2.1 },
  link_expires_at: null,
};

describe("tracking view", () => {
  it("reads the public view", () => {
    const view = readTrackView(sample);

    expect(view.driver?.firstName).toBe("Sami");
    expect(view.driver?.location?.lat).toBe(31.95);
    expect(view.eta).toEqual({ minutes: 7, distanceKm: 2.1 });
  });

  it("handles no driver / no eta", () => {
    const view = readTrackView({ order_ref: "X", status: "preparing", driver: null, eta: null });

    expect(view.driver).toBeNull();
    expect(view.eta).toBeNull();
  });

  it("merges partial events and detects expiry", () => {
    const view = readTrackView(sample);
    const next = mergeTrackEvent(view, { status: "delivered", finished: true });

    expect(next).not.toBe("expired");
    expect(next !== "expired" && next.status).toBe("delivered");
    expect(next !== "expired" && next.driver?.firstName).toBe("Sami");
    expect(mergeTrackEvent(view, { expired: true })).toBe("expired");
  });

  it("places points in the box", () => {
    const spots = relativePoints({ lat: 1, lng: 1 }, { lat: 0, lng: 0 });

    expect(spots.driver![1]).toBeLessThan(spots.destination![1]);
    expect(relativePoints(null, { lat: 0, lng: 0 })).toEqual({ driver: null, destination: [50, 50] });
  });
});
