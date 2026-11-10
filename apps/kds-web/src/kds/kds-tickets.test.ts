import { describe, expect, it } from "vitest";

import {
  coursesFrom,
  elapsedOf,
  filterTickets,
  itemActions,
  levelOf,
  newRushStations,
  normalizeTicket,
  overviewFrom,
  patchItem,
  printJobParams,
  settingsFrom,
  settingsProblems,
  snapshotFrom,
  sortTickets,
  stationSettingsFrom,
  thresholdsFor,
  DEFAULT_SETTINGS,
} from "./kds-tickets";

const NOW = Date.parse("2026-11-10T18:00:00Z");

const ticket = (over: Record<string, unknown> = {}) =>
  normalizeTicket({
    id: "t1",
    order_id: "o1",
    daily_no: 12,
    station_id: "s1",
    priority: 0,
    fired_at: "2026-11-10T17:55:00Z",
    target_prep_seconds: 600,
    items: [{ id: "i1", line_id: "l1", name: "Burger", quantity: 2, status: "cooking", modifiers: [{ name: "No onion" }, "Extra cheese"] }],
    ...over,
  });

describe("K1 tickets", () => {
  it("reads the ticket and its items defensively", () => {
    const row = ticket({ priority: "2", timer_level: "purple", allergy_warnings: ["Peanuts", { value: "Gluten", severity: "severe" }] });

    expect(row.priority).toBe(2);
    expect(row.timer_level).toBe("green");
    expect(row.items[0]?.modifiers).toEqual(["No onion", "Extra cheese"]);
    expect(row.items[0]?.status).toBe("cooking");
    expect(row.allergy_warnings).toEqual([
      { value: "Peanuts", severity: null },
      { value: "Gluten", severity: "severe" },
    ]);
  });

  it("keeps the server clock offset", () => {
    const snapshot = snapshotFrom({ items: [{ id: "a", items: [] }], server_time: "2026-11-10T18:00:05Z" }, NOW);

    expect(snapshot.items).toHaveLength(1);
    expect(snapshot.offsetMs).toBe(5000);
    expect(snapshotFrom([], NOW).offsetMs).toBe(0);
  });

  it("counts the timer locally and colours it by the thresholds", () => {
    const row = ticket();
    const elapsed = elapsedOf(row, NOW);

    expect(elapsed).toBe(300);
    expect(elapsedOf(row, NOW, 120_000)).toBe(420);
    expect(levelOf(300, 600)).toEqual({ percent: 50, level: "green" });
    expect(levelOf(420, 600)).toEqual({ percent: 70, level: "yellow" });
    expect(levelOf(600, 600)).toEqual({ percent: 100, level: "red" });
    expect(levelOf(10, 0).level).toBe("green");
  });

  it("sorts rush first then oldest", () => {
    const a = ticket({ id: "a", fired_at: "2026-11-10T17:50:00Z" });
    const b = ticket({ id: "b", fired_at: "2026-11-10T17:40:00Z" });
    const c = ticket({ id: "c", priority: 2, fired_at: "2026-11-10T17:59:00Z" });

    expect(sortTickets([a, b, c]).map((row) => row.id)).toEqual(["c", "b", "a"]);
  });

  it("filters open work", () => {
    const cooking = ticket({ id: "a" });
    const ready = ticket({ id: "b", items: [{ id: "x", status: "ready" }] });
    const done = ticket({ id: "c", items: [{ id: "y", status: "bumped" }, { id: "z", status: "voided" }] });

    expect(filterTickets([cooking, ready, done], "active").map((row) => row.id)).toEqual(["a", "b"]);
    expect(filterTickets([cooking, ready, done], "sent").map((row) => row.id)).toEqual(["a"]);
    expect(filterTickets([cooking, ready, done], "ready").map((row) => row.id)).toEqual(["b"]);
  });

  it("offers the right action per item state", () => {
    const can = { recallLate: false, voidConfirm: false };

    expect(itemActions({ status: "queued", recallable_until: null }, NOW, can)).toEqual(["start"]);
    expect(itemActions({ status: "cooking", recallable_until: null }, NOW, can)).toEqual(["ready", "void-request"]);
    expect(itemActions({ status: "ready", recallable_until: null }, NOW, can)).toEqual(["bump"]);
    expect(itemActions({ status: "bumped", recallable_until: "2026-11-10T18:00:30Z" }, NOW, can)).toEqual(["recall"]);
    expect(itemActions({ status: "bumped", recallable_until: "2026-11-10T17:59:00Z" }, NOW, can)).toEqual([]);
    expect(itemActions({ status: "bumped", recallable_until: "2026-11-10T17:59:00Z" }, NOW, { ...can, recallLate: true })).toEqual(["recall"]);
    expect(itemActions({ status: "void_requested", recallable_until: null }, NOW, can)).toEqual([]);
    expect(itemActions({ status: "void_requested", recallable_until: null }, NOW, { ...can, voidConfirm: true })).toEqual(["void-confirm", "void-reject"]);
  });

  it("puts an item result into the snapshot; a closed ticket leaves", () => {
    const row = ticket();
    const item = { ...row.items[0]!, status: "ready" as const };

    expect(patchItem([row], "t1", item, false)[0]?.items[0]?.status).toBe("ready");
    expect(patchItem([row], "t1", item, true)).toEqual([]);
  });

  it("rings only for stations that just went into rush", () => {
    const rows = [ticket({ station_id: "s1", station_rush_mode: true }), ticket({ id: "t2", station_id: "s2" })];

    expect(newRushStations(null, rows)).toEqual([]);
    expect(newRushStations(new Set(), rows)).toEqual(["s1"]);
    expect(newRushStations(new Set(["s1"]), rows)).toEqual([]);
  });
});

describe("K1 settings", () => {
  it("falls back to the contract defaults", () => {
    expect(settingsFrom({})).toEqual(DEFAULT_SETTINGS);
    expect(settingsFrom({ warn_pct: 60, course_auto_hold: false }).warn_pct).toBe(60);
  });

  it("checks the thresholds climb", () => {
    expect(settingsProblems(DEFAULT_SETTINGS)).toEqual({});
    expect(settingsProblems({ ...DEFAULT_SETTINGS, warn_pct: 100, critical_pct: 100 })).toEqual({ critical_pct: "order" });
    expect(settingsProblems({ ...DEFAULT_SETTINGS, rush_exit_pct: 150 })).toEqual({ rush_exit_pct: "range" });
  });

  it("reads station overrides and effective values", () => {
    const rows = stationSettingsFrom({ items: [{ station_id: "s1", station_name: "Grill", warn_pct: null, effective: { target_prep_seconds: 900, warn_pct: 60, critical_pct: 90, rush_threshold: 8 } }] });

    expect(rows[0]?.warn_pct).toBeNull();
    expect(rows[0]?.effective.target_prep_seconds).toBe(900);
    expect(thresholdsFor("s1", rows, null)).toEqual({ warnPct: 60, criticalPct: 90 });
    expect(thresholdsFor("s9", rows, { ...DEFAULT_SETTINGS, warn_pct: 50 })).toEqual({ warnPct: 50, criticalPct: 100 });
  });
});

describe("K1 overview, courses, print jobs", () => {
  it("reads station load and suggestions", () => {
    const overview = overviewFrom({ stations: [{ station_id: "s1", name: "Grill", active_tickets: 5, overdue_tickets: 2, load_ratio: 0.8, rush_mode: true }], suggestions: ["Move salads to cold", { from_station_name: "Grill", to_station_name: "Fry", tickets: 2 }] });

    expect(overview.stations[0]).toMatchObject({ active_tickets: 5, rush_mode: true });
    expect(overview.suggestions[0]?.message).toBe("Move salads to cold");
    expect(overview.suggestions[1]).toMatchObject({ from: "Grill", to: "Fry", count: 2 });
  });

  it("reads courses in order", () => {
    expect(coursesFrom({ courses: [{ course: 2, status: "held", items: [{}, {}] }, { course: 1, fired_at: "x" }] })).toEqual([
      { course: 1, status: "fired", items: 0 },
      { course: 2, status: "held", items: 2 },
    ]);
  });

  it("print job filter", () => {
    expect(printJobParams("b", "all")).toEqual({ branch_id: "b" });
    expect(printJobParams("b", "failed")).toEqual({ branch_id: "b", status: "failed" });
  });
});
