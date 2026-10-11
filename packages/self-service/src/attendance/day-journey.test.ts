import { describe, expect, it } from "vitest";

import { dayJourney } from "./attendance-logic";
import type { Punch, PunchDirection } from "./attendance.types";

function punch(direction: PunchDirection, at: string, voided = false): Punch {
  return {
    id: `${direction}-${at}`,
    employeeId: "e1",
    employeeCode: null,
    employeeName: null,
    branchId: "b1",
    workDate: "2026-10-11",
    direction,
    method: "self_service",
    at,
    verifiedBy: "ip",
    distance: null,
    voided,
  };
}

const statuses = (result: ReturnType<typeof dayJourney>) =>
  result.steps.map((step) => `${step.direction}:${step.status}`);

describe("dayJourney", () => {
  it("before the day: check in is due, the rest are ahead", () => {
    const result = dayJourney({ allowed: ["check_in"], punches: [] });

    expect(result.current).toBe("check_in");
    expect(result.others).toEqual([]);
    expect(statuses(result)).toEqual([
      "check_in:current",
      "break_start:upcoming",
      "break_end:upcoming",
      "check_out:upcoming",
    ]);
  });

  it("at work: check in done with its time, the break is next, checking out stays possible", () => {
    const result = dayJourney({
      allowed: ["break_start", "check_out"],
      punches: [punch("check_in", "2026-10-11T05:00:00Z")],
    });

    expect(result.current).toBe("break_start");
    expect(result.others).toEqual(["check_out"]);
    expect(result.steps[0]).toEqual({ direction: "check_in", status: "done", at: "2026-10-11T05:00:00Z" });
    expect(statuses(result).slice(1)).toEqual(["break_start:current", "break_end:upcoming", "check_out:upcoming"]);
  });

  it("on a break: ending it is next", () => {
    const result = dayJourney({
      allowed: ["break_end"],
      punches: [punch("check_in", "2026-10-11T05:00:00Z"), punch("break_start", "2026-10-11T09:00:00Z")],
    });

    expect(statuses(result)).toEqual(["check_in:done", "break_start:done", "break_end:current", "check_out:upcoming"]);
  });

  it("after the break: checking out is next", () => {
    const result = dayJourney({
      allowed: ["break_start", "check_out"],
      punches: [
        punch("check_in", "2026-10-11T05:00:00Z"),
        punch("break_start", "2026-10-11T09:00:00Z"),
        punch("break_end", "2026-10-11T09:30:00Z"),
      ],
    });

    expect(result.current).toBe("check_out");
    expect(statuses(result)).toEqual(["check_in:done", "break_start:done", "break_end:done", "check_out:current"]);
  });

  it("checked out without a break: the break steps are skipped and nothing is due", () => {
    const result = dayJourney({
      allowed: [],
      punches: [punch("check_in", "2026-10-11T05:00:00Z"), punch("check_out", "2026-10-11T13:00:00Z")],
    });

    expect(result.current).toBeNull();
    expect(statuses(result)).toEqual(["check_in:done", "break_start:skipped", "break_end:skipped", "check_out:done"]);
  });

  it("a voided punch doesn't count", () => {
    const result = dayJourney({
      allowed: ["check_in"],
      punches: [punch("check_in", "2026-10-11T05:00:00Z", true)],
    });

    expect(result.steps[0]).toEqual({ direction: "check_in", status: "current", at: null });
  });

  it("several breaks: the latest time is shown", () => {
    const result = dayJourney({
      allowed: ["break_end"],
      punches: [
        punch("check_in", "2026-10-11T05:00:00Z"),
        punch("break_start", "2026-10-11T07:00:00Z"),
        punch("break_end", "2026-10-11T07:15:00Z"),
        punch("break_start", "2026-10-11T10:00:00Z"),
      ],
    });

    expect(result.steps[1]?.at).toBe("2026-10-11T10:00:00Z");
    expect(result.current).toBe("break_end");
  });

  it("a second check in after checking out: the main allowed punch is due again", () => {
    const result = dayJourney({
      allowed: ["check_in"],
      punches: [punch("check_in", "2026-10-11T05:00:00Z"), punch("check_out", "2026-10-11T09:00:00Z")],
    });

    expect(result.current).toBe("check_in");
    expect(result.steps[0]?.status).toBe("current");
    expect(result.steps[3]?.status).toBe("done");
  });
});
