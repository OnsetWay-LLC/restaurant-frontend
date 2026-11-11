import { describe, expect, it } from "vitest";

import { CLEAR_TTL_MS, HELD_TTL_MS, HoldCache, readHoldCheck, unavailableStatus } from "./hold-logic";

describe("pos quality hold check", () => {
  it("reads the check answer", () => {
    expect(readHoldCheck({ on_hold: true, code: "ITEM_ON_HOLD", holds: [{}] })).toEqual({ onHold: true });
    expect(readHoldCheck({ on_hold: false, code: null, holds: [] })).toEqual({ onHold: false });
    expect(readHoldCheck(null)).toEqual({ onHold: false });
  });

  it("keeps answers briefly per item and branch", () => {
    let now = 1_000;
    const cache = new HoldCache(() => now);

    expect(cache.get("i", "b")).toBeNull();
    cache.set("i", "b", false);
    cache.set("j", "b", true);
    expect(cache.get("i", "b")).toBe(false);
    expect(cache.get("i", "other")).toBeNull();
    expect(cache.get("j", "b")).toBe(true);

    now += HELD_TTL_MS;
    expect(cache.get("j", "b")).toBeNull();
    expect(cache.get("i", "b")).toBe(false);

    now += CLEAR_TTL_MS;
    expect(cache.get("i", "b")).toBeNull();
  });

  it("remembers that the check can't be used on this till", () => {
    expect(unavailableStatus(403)).toBe(true);
    expect(unavailableStatus(404)).toBe(true);
    expect(unavailableStatus(500)).toBe(false);
    expect(unavailableStatus(null)).toBe(false);
  });
});
