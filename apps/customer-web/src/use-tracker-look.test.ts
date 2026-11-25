import { describe, expect, it } from "vitest";

import { trackerLookSource } from "./use-tracker-look";

describe("the tracker page's look", () => {
  it("the reply's own branding first", () => {
    expect(trackerLookSource({ branding: { template: "classic" }, branch_code: "AB01" }, "ZZ")).toEqual({ kind: "reply" });
  });

  it("else the branch menu: the reply's code, then the link's ?b=", () => {
    expect(trackerLookSource({ branch_code: "AB01" }, "ZZ")).toEqual({ kind: "branch", code: "AB01" });
    expect(trackerLookSource({ branch_code: "  " }, " ZZ ")).toEqual({ kind: "branch", code: "ZZ" });
    expect(trackerLookSource(null, "ZZ")).toEqual({ kind: "branch", code: "ZZ" });
  });

  it("else the default look", () => {
    expect(trackerLookSource({ branding: null }, null)).toEqual({ kind: "default" });
    expect(trackerLookSource(null, "")).toEqual({ kind: "default" });
  });
});
