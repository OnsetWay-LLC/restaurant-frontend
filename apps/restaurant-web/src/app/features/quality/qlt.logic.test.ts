import {
  describe,
  expect,
  it,
} from "vitest";

import {
  approvalActions,
  bySeverity,
  closeNoteRequired,
  complaintActions,
  complianceLines,
  complianceProblem,
  drilldownTab,
  holdActions,
  limitsProblem,
  rangeProblem,
  readingBreach,
  scoreTone,
  segregationReasonNeeded,
} from "./qlt-logic";

describe("quality rules (K4)", () => {
  it("orders alerts by severity then newest", () => {
    const rows = [
      { id: "a", severity: "info", created_at: "2026-11-10T10:00" },
      { id: "b", severity: "critical", created_at: "2026-11-09T10:00" },
      { id: "c", severity: "critical", created_at: "2026-11-10T09:00" },
    ];

    expect(bySeverity(rows).map((row) => row.id)).toEqual(["c", "b", "a"]);
  });

  it("offers approve/reject while pending and void once approved", () => {
    expect(approvalActions("pending_approval", { approve: true, void: true })).toEqual(["approve", "reject"]);
    expect(approvalActions("approved", { approve: true, void: true })).toEqual(["void"]);
    expect(approvalActions("approved", { approve: true, void: false })).toEqual([]);
    expect(approvalActions("voided", { approve: true, void: true })).toEqual([]);
  });

  it("lets a hold be released or escalated, a recall only closed", () => {
    const all = { release: true, escalate: true, close: true };

    expect(holdActions({ kind: "hold", status: "active" }, all)).toEqual(["release", "escalate", "close"]);
    expect(holdActions({ kind: "recall", status: "active" }, all)).toEqual(["close"]);
    expect(holdActions({ kind: "hold", status: "released" }, all)).toEqual([]);
  });

  it("closes complaints, a critical one with a note", () => {
    expect(complaintActions("open", true)).toEqual(["investigate", "close"]);
    expect(complaintActions("investigating", true)).toEqual(["close"]);
    expect(complaintActions("closed", true)).toEqual([]);
    expect(closeNoteRequired("critical")).toBe(true);
    expect(closeNoteRequired("warning")).toBe(false);
  });

  it("needs lines or a score for a compliance check", () => {
    expect(complianceProblem([], "", "")).toBe("nothing");
    expect(complianceProblem([], "4", "")).toBeNull();
    expect(complianceProblem([{ itemId: "", actual: "2", expected: "", tolerance: "" }], "", "")).toBe("line");
    expect(complianceLines([{ itemId: "i1", actual: "2,5", expected: "3", tolerance: "" }, { itemId: "", actual: "", expected: "", tolerance: "" }])).toEqual([{ inventory_item_id: "i1", actual_qty: 2.5, expected_qty: 3 }]);
    expect(scoreTone(92)).toBe("success");
    expect(scoreTone(70)).toBe("warning");
    expect(scoreTone(40)).toBe("danger");
  });

  it("asks a reason to turn a rule off or add an exemption", () => {
    expect(segregationReasonNeeded({ is_enabled: true, exempt_branch_ids: [] }, { is_enabled: false, exempt_branch_ids: [] })).toBe(true);
    expect(segregationReasonNeeded({ is_enabled: true, exempt_branch_ids: [] }, { is_enabled: true, exempt_branch_ids: ["b1"] })).toBe(true);
    expect(segregationReasonNeeded({ is_enabled: false, exempt_branch_ids: ["b1"] }, { is_enabled: true, exempt_branch_ids: [] })).toBe(false);
  });

  it("limits the cost allocation range to 93 days and maps drilldowns", () => {
    expect(rangeProblem("2026-01-01", "2026-03-31")).toBeNull();
    expect(rangeProblem("2026-01-01", "2026-06-01")).toBe("tooLong");
    expect(rangeProblem("2026-02-01", "2026-01-01")).toBe("order");
    expect(drilldownTab("hospitality")).toEqual({ path: "/quality/staff-meals" });
    expect(drilldownTab("x")).toBeNull();
  });

  it("checks HACCP limits and flags readings outside them", () => {
    expect(limitsProblem("", "")).toBe("none");
    expect(limitsProblem("5", "2")).toBe("order");
    expect(limitsProblem("", "4")).toBeNull();
    expect(readingBreach("6", { min_temp: "0", max_temp: "4" })).toBe(true);
    expect(readingBreach("3", { min_temp: "0", max_temp: "4" })).toBe(false);
    expect(readingBreach("-20", { max_temp: "-18" })).toBe(false);
  });
});
