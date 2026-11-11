import {
  describe,
  expect,
  it,
} from "vitest";

import {
  drilldownFilters,
  drilldownHref,
} from "./qlt-logic";

describe("quality drilldowns (K4 §9)", () => {
  it("builds the target link with branch and dates", () => {
    expect(drilldownHref("waste", { branch: "b1", from: "2026-11-01", to: "2026-11-10" })).toBe("/quality/waste?branch=b1&from=2026-11-01&to=2026-11-10");
    expect(drilldownHref("hospitality", { branch: "b1", from: "2026-11-01", to: "2026-11-10" })).toBe("/quality/staff-meals?branch=b1&from=2026-11-01&to=2026-11-10&kind=hospitality");
    expect(drilldownHref("production_loss", { branch: "", from: "x", to: "" })).toBe("/production/orders");
    expect(drilldownHref("nope", { branch: "b", from: "", to: "" })).toBeNull();
  });

  it("reads the filters back from the URL", () => {
    expect(drilldownFilters(new URLSearchParams("branch=b1&from=2026-11-01&to=2026-11-10&kind=complimentary"))).toEqual({ branch_id: "b1", from: "2026-11-01", to: "2026-11-10", kind: "complimentary" });
    expect(drilldownFilters(new URLSearchParams("from=bad&kind=x"))).toEqual({});
  });
});
