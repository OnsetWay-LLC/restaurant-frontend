import { describe, expect, it } from "vitest";

import {
  canOfferShift,
  candidateOptions,
  clashesWithMine,
  exchangeShifts,
  expiresIn,
  mapCandidate,
  mapSwap,
  splitMySwaps,
  swapActions,
  swapFormSchema,
  toSwapRequest,
} from "./swap-logic";

import type { ShiftSwapDto, SwapCandidateDto, SwapStatus } from "./swaps.types";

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

describe("swap candidates (GET /hr/shift-swap-requests/candidates)", () => {
  const now = new Date("2026-10-14T08:00:00.000Z");

  const candidate = (over: Partial<SwapCandidateDto> = {}): SwapCandidateDto => ({
    employee_id: "sara",
    full_name: "Sara Nabil",
    employee_code: "EMP-0002",
    position_title: "Cashier",
    busy_at_my_shift: false,
    shifts: [
      { id: "x2", work_date: "2026-10-16", planned_start_at: "2026-10-16T05:00:00.000Z", planned_end_at: "2026-10-16T13:00:00.000Z", shift_name: "Morning" },
      { id: "x1", work_date: "2026-10-15", planned_start_at: "2026-10-15T13:00:00.000Z", planned_end_at: "2026-10-15T21:00:00.000Z", shift_name: "Evening" },
    ],
    ...over,
  });

  it("maps a colleague and sorts their shifts by start", () => {
    const mapped = mapCandidate(candidate());

    expect(mapped).toMatchObject({ id: "sara", name: "Sara Nabil", code: "EMP-0002", position: "Cashier", busy: false });
    expect(mapped.shifts.map((shift) => shift.assignmentId)).toEqual(["x1", "x2"]);
    expect(mapped.shifts[0]).toEqual({
      assignmentId: "x1",
      workDate: "2026-10-15",
      startAt: "2026-10-15T13:00:00.000Z",
      endAt: "2026-10-15T21:00:00.000Z",
      name: "Evening",
    });
  });

  it("no position title, no shifts → still a colleague", () => {
    expect(mapCandidate(candidate({ position_title: null, shifts: [] }))).toMatchObject({ position: null, shifts: [] });
  });

  it("cover: a colleague busy at my shift's time is listed but disabled, after the free ones", () => {
    const list = [
      mapCandidate(candidate({ employee_id: "a", full_name: "Ahmad", busy_at_my_shift: true })),
      mapCandidate(candidate({ employee_id: "r", full_name: "Rana" })),
      mapCandidate(candidate({ employee_id: "o", full_name: "Omar" })),
    ];

    expect(candidateOptions(list, "cover").map(({ candidate: c, disabled }) => [c.name, disabled])).toEqual([
      ["Omar", false],
      ["Rana", false],
      ["Ahmad", true],
    ]);
  });

  it("exchange: everyone can be asked, busy or not", () => {
    const list = [mapCandidate(candidate({ busy_at_my_shift: true }))];

    expect(candidateOptions(list, "exchange")[0].disabled).toBe(false);
  });

  it("their shifts to take: not started, not the same time as mine", () => {
    const mine = { startAt: "2026-10-16T05:00:00.000Z", endAt: "2026-10-16T13:00:00.000Z" };
    const sara = mapCandidate(
      candidate({
        shifts: [
          { id: "past", work_date: "2026-10-14", planned_start_at: "2026-10-14T05:00:00.000Z", planned_end_at: "2026-10-14T13:00:00.000Z", shift_name: "Morning" },
          { id: "same", work_date: "2026-10-16", planned_start_at: mine.startAt, planned_end_at: mine.endAt, shift_name: "Morning" },
          { id: "ok", work_date: "2026-10-17", planned_start_at: "2026-10-17T13:00:00.000Z", planned_end_at: "2026-10-17T21:00:00.000Z", shift_name: "Evening" },
        ],
      }),
    );

    expect(exchangeShifts(sara, mine, now).map((shift) => shift.assignmentId)).toEqual(["ok"]);
    expect(exchangeShifts(undefined, mine, now)).toEqual([]);
  });
});

describe("clashesWithMine (exchange → SHIFT_CONFLICT)", () => {
  const mine = [
    { id: "give", startAt: "2026-10-14T05:00:00.000Z", endAt: "2026-10-14T13:00:00.000Z" },
    { id: "keep", startAt: "2026-10-17T05:00:00.000Z", endAt: "2026-10-17T13:00:00.000Z" },
  ];

  it("their shift at a time I already work clashes", () => {
    expect(clashesWithMine({ startAt: "2026-10-17T05:00:00.000Z", endAt: "2026-10-17T13:00:00.000Z" }, mine, "give")).toBe(true);
  });

  it("the shift I give away doesn't count", () => {
    expect(clashesWithMine({ startAt: "2026-10-14T06:00:00.000Z", endAt: "2026-10-14T14:00:00.000Z" }, mine, "give")).toBe(false);
  });

  it("back to back is fine (ends when mine starts)", () => {
    expect(clashesWithMine({ startAt: "2026-10-17T13:00:00.000Z", endAt: "2026-10-17T21:00:00.000Z" }, mine, "give")).toBe(false);
  });
});
