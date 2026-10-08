import { describe, expect, it } from "vitest";

import {
  canOfferShift,
  expiresIn,
  mapSwap,
  splitMySwaps,
  swapActions,
  swapFormSchema,
  toSwapRequest,
} from "./swap-logic";

import type { ShiftSwapDto, SwapStatus } from "./swaps.types";

const dto = (over: Partial<ShiftSwapDto> = {}): ShiftSwapDto => ({
  id: "s1",
  branch_id: "b1",
  status: "pending_target_approval",
  requester_employee_id: "ahmad",
  requester_code: "EMP-00002",
  requester_name: "Ahmad Saleh",
  requester_assignment_id: "a1",
  requester_work_date: "2026-10-15",
  requester_start_at: "2026-10-15T05:00:00.000Z",
  requester_end_at: "2026-10-15T13:00:00.000Z",
  requester_shift_name: "Morning",
  target_employee_id: "sara",
  target_code: "EMP-00001",
  target_name: "Sara Nabil",
  target_assignment_id: "a2",
  target_work_date: "2026-10-16",
  target_start_at: "2026-10-16T05:00:00.000Z",
  target_end_at: "2026-10-16T13:00:00.000Z",
  target_shift_name: "Morning",
  reason: "Doctor",
  expires_at: "2026-10-09T10:00:00.000Z",
  target_decided_at: null,
  manager_decided_by: null,
  manager_decided_at: null,
  rejection_reason: null,
  rejected_by: null,
  created_at: "2026-10-07T10:00:00.000Z",
  ...over,
});

const swap = (status: SwapStatus, over: Partial<ShiftSwapDto> = {}) => mapSwap(dto({ status, ...over }));

describe("shift swaps (HR v1.2 §4)", () => {
  it("exchange has the colleague's shift; cover has none", () => {
    expect(mapSwap(dto())).toMatchObject({ kind: "exchange", targetShift: { assignmentId: "a2", name: "Morning" } });
    expect(
      mapSwap(dto({ target_assignment_id: null, target_work_date: null, target_start_at: null, target_end_at: null, target_shift_name: null })),
    ).toMatchObject({ kind: "cover", targetShift: null });
  });

  it("the colleague answers first; the requester can cancel while pending", () => {
    expect(swapActions(swap("pending_target_approval"), "sara", false)).toMatchObject({ acceptAsTarget: true, rejectAsTarget: true, cancel: false });
    expect(swapActions(swap("pending_target_approval"), "ahmad", false)).toMatchObject({ acceptAsTarget: false, cancel: true });
    expect(swapActions(swap("pending_manager_approval"), "ahmad", false)).toMatchObject({ cancel: true });
    expect(swapActions(swap("approved"), "ahmad", false)).toMatchObject({ cancel: false });
    expect(swapActions(swap("pending_manager_approval"), "sara", false)).toMatchObject({ acceptAsTarget: false });
  });

  it("a manager approves after the colleague — never when they're part of it", () => {
    expect(swapActions(swap("pending_manager_approval"), "omar", true)).toMatchObject({ approveAsManager: true, rejectAsManager: true, managerIsParty: false });
    expect(swapActions(swap("pending_target_approval"), "omar", true)).toMatchObject({ approveAsManager: false });
    expect(swapActions(swap("pending_manager_approval"), "ahmad", true)).toMatchObject({ approveAsManager: false, managerIsParty: true });
    expect(swapActions(swap("pending_manager_approval"), "sara", true)).toMatchObject({ approveAsManager: false, managerIsParty: true });
  });

  it("my list is split: waiting for me, mine, answered", () => {
    const rows = [
      swap("pending_target_approval", { id: "to-me" }),
      swap("approved", { id: "to-me-old" }),
      swap("pending_target_approval", { id: "mine", requester_employee_id: "sara", target_employee_id: "omar" }),
    ];
    const groups = splitMySwaps(rows, "sara");

    expect(groups.waitingForMe.map((row) => row.id)).toEqual(["to-me"]);
    expect(groups.mine.map((row) => row.id)).toEqual(["mine"]);
    expect(groups.others.map((row) => row.id)).toEqual(["to-me-old"]);
  });

  it("time left: hours, then minutes, then expired", () => {
    const now = new Date("2026-10-08T10:00:00.000Z");

    expect(expiresIn("2026-10-09T10:00:00.000Z", now)).toEqual({ unit: "hours", value: 24 });
    expect(expiresIn("2026-10-08T10:45:00.000Z", now)).toEqual({ unit: "minutes", value: 45 });
    expect(expiresIn("2026-10-08T09:59:00.000Z", now)).toBe("expired");
    expect(expiresIn(null, now)).toBeNull();
  });

  it("only shifts that haven't started can be offered", () => {
    const now = new Date("2026-10-15T06:00:00.000Z");

    expect(canOfferShift("2026-10-15T05:00:00.000Z", now)).toBe(false);
    expect(canOfferShift("2026-10-16T05:00:00.000Z", now)).toBe(true);
  });

  it("exchange needs their shift; cover never sends one", () => {
    expect(swapFormSchema.safeParse({ kind: "exchange", targetId: "sara", targetShiftId: "", reason: "" }).success).toBe(false);
    expect(swapFormSchema.safeParse({ kind: "cover", targetId: "", targetShiftId: "", reason: "" }).success).toBe(false);
    expect(toSwapRequest("a1", { kind: "cover", targetId: "sara", targetShiftId: "a2", reason: " " })).toEqual({
      shift_assignment_id: "a1",
      target_employee_id: "sara",
    });
    expect(toSwapRequest("a1", { kind: "exchange", targetId: "sara", targetShiftId: "a2", reason: " Doctor " })).toEqual({
      shift_assignment_id: "a1",
      target_employee_id: "sara",
      target_shift_assignment_id: "a2",
      reason: "Doctor",
    });
  });
});
