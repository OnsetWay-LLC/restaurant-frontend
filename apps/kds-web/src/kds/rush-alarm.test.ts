import {
  describe,
  expect,
  it,
} from "vitest";

import {
  keepAcknowledged,
  ringing,
  rushAllPlan,
  rushedHere,
} from "./rush-alarm";

const station = (id: string, rush: boolean) => ({ station_id: id, name: id, active_tickets: 0, overdue_tickets: 0, load_ratio: 0, rush_mode: rush });

describe("rush alarm", () => {
  const stations = [station("grill", true), station("fry", false), station("salad", true)];

  it("rings only the screen on the rushed station", () => {
    expect(rushedHere(stations, "grill").map((row) => row.station_id)).toEqual(["grill"]);
    expect(rushedHere(stations, "fry")).toEqual([]);
  });

  it("rings a screen on all stations for any rush", () => {
    expect(rushedHere(stations, "").map((row) => row.station_id)).toEqual(["grill", "salad"]);
  });

  it("stops after 'on it' and rings again on the next rush", () => {
    const rushed = rushedHere(stations, "");
    let acknowledged = new Set(["grill", "salad"]);

    expect(ringing(rushed, acknowledged)).toEqual([]);

    // grill's rush ends, then starts again
    acknowledged = keepAcknowledged(acknowledged, rushedHere([station("grill", false), station("salad", true)], ""));
    expect([...acknowledged]).toEqual(["salad"]);
    expect(ringing(rushed, acknowledged).map((row) => row.station_id)).toEqual(["grill"]);
  });

  it("rush all turns on the rest, or all off when every one is on", () => {
    expect(rushAllPlan(stations)).toEqual({ active: true, ids: ["fry"] });
    expect(rushAllPlan([station("a", true), station("b", true)])).toEqual({ active: false, ids: ["a", "b"] });
  });
});

describe("rush from this screen", () => {
  it("is quiet here until it ends, then rings like any other", async () => {
    const { markRushedHere, rushedFromHere, forgetEndedRushes } = await import("./rush-alarm");

    markRushedHere(["grill"], true);
    expect(rushedFromHere().has("grill")).toBe(true);
    forgetEndedRushes([station("grill", false)]);
    expect(rushedFromHere().has("grill")).toBe(false);
  });
});
