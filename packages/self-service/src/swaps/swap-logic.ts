import {
  z,
} from "zod";

import type {
  CreateSwapRequestDto,
  ShiftSwap,
  ShiftSwapDto,
  SwapCandidate,
  SwapCandidateDto,
  SwapShift,
  SwapStatus,
} from "./swaps.types";

/*
 * ==========================================
 * SHIFT SWAP LOGIC (HR v1.2 §4)
 * ==========================================
 */
export function mapSwap(dto: ShiftSwapDto): ShiftSwap {
  return {
    id: dto.id,
    branchId: dto.branch_id,
    status: dto.status,
    kind: dto.target_assignment_id ? "exchange" : "cover",
    requester: { id: dto.requester_employee_id, code: dto.requester_code, name: dto.requester_name },
    target: { id: dto.target_employee_id, code: dto.target_code, name: dto.target_name },
    requesterShift: {
      assignmentId: dto.requester_assignment_id,
      workDate: dto.requester_work_date,
      startAt: dto.requester_start_at,
      endAt: dto.requester_end_at,
      name: dto.requester_shift_name,
    },
    targetShift: dto.target_assignment_id
      ? {
          assignmentId: dto.target_assignment_id,
          workDate: dto.target_work_date ?? dto.requester_work_date,
          startAt: dto.target_start_at ?? "",
          endAt: dto.target_end_at ?? "",
          name: dto.target_shift_name ?? "",
        }
      : null,
    reason: dto.reason,
    expiresAt: dto.expires_at,
    targetDecidedAt: dto.target_decided_at,
    managerDecidedAt: dto.manager_decided_at,
    rejectionReason: dto.rejection_reason,
    rejectedBy: dto.rejected_by,
    createdAt: dto.created_at,
  };
}

export function mapCandidate(dto: SwapCandidateDto): SwapCandidate {
  return {
    id: dto.employee_id,
    name: dto.full_name,
    code: dto.employee_code,
    position: dto.position_title ?? null,
    busy: Boolean(dto.busy_at_my_shift),
    shifts: (dto.shifts ?? [])
      .map((shift) => ({
        assignmentId: shift.id,
        workDate: shift.work_date,
        startAt: shift.planned_start_at,
        endAt: shift.planned_end_at,
        name: shift.shift_name,
      }))
      .sort((a, b) => a.startAt.localeCompare(b.startAt)),
  };
}

export const isPendingSwap = (status: SwapStatus) =>
  status === "pending_target_approval" || status === "pending_manager_approval";

/*
 * Who sees which button:
 * - the colleague: accept / reject while it
 *   waits for them
 * - the requester: cancel while pending
 * - a manager (hr.shift_swap.approve): approve
 *   / reject once the colleague accepted —
 *   never when they are one of the two
 *   (CANNOT_APPROVE_OWN_REQUEST)
 */
export function swapActions(swap: Pick<ShiftSwap, "status" | "requester" | "target">, me: string | null, canApprove: boolean) {
  const isRequester = Boolean(me) && swap.requester.id === me;
  const isTarget = Boolean(me) && swap.target.id === me;
  const party = isRequester || isTarget;

  return {
    acceptAsTarget: isTarget && swap.status === "pending_target_approval",
    rejectAsTarget: isTarget && swap.status === "pending_target_approval",
    cancel: isRequester && isPendingSwap(swap.status),
    approveAsManager: canApprove && !party && swap.status === "pending_manager_approval",
    rejectAsManager: canApprove && !party && swap.status === "pending_manager_approval",
    managerIsParty: canApprove && party && swap.status === "pending_manager_approval",
  };
}

/*
 * GET /hr/me/shift-swap-requests returns mine
 * AND those sent to me: split them.
 */
export function splitMySwaps(rows: readonly ShiftSwap[], me: string | null) {
  const waitingForMe = rows.filter((row) => row.target.id === me && row.status === "pending_target_approval");
  const mine = rows.filter((row) => row.requester.id === me);
  const others = rows.filter((row) => row.target.id === me && row.status !== "pending_target_approval");

  return { waitingForMe, mine, others };
}

/*
 * Time left before a pending request expires
 * (48 h): whole hours, or minutes in the last
 * hour; null when it has no deadline.
 */
export function expiresIn(expiresAt: string | null, now: Date = new Date()): { unit: "hours" | "minutes"; value: number } | "expired" | null {
  if (!expiresAt) return null;

  const minutes = Math.floor((Date.parse(expiresAt) - now.getTime()) / 60_000);

  if (minutes <= 0) return "expired";
  if (minutes < 60) return { unit: "minutes", value: minutes };

  return { unit: "hours", value: Math.floor(minutes / 60) };
}

/*
 * A shift can be offered only before it
 * starts (SHIFT_ALREADY_STARTED).
 */
export function canOfferShift(startAt: string, now: Date = new Date()): boolean {
  return Date.parse(startAt) > now.getTime();
}

/*
 * The colleague list for the chosen kind:
 * - cover: a colleague busy at my shift's time
 *   can't take it (SHIFT_CONFLICT) — shown, but
 *   disabled, with the reason
 * - exchange: anyone; we swap shifts
 * Free colleagues first, then by name.
 */
export function candidateOptions(candidates: readonly SwapCandidate[], kind: "cover" | "exchange") {
  return candidates
    .map((candidate) => ({ candidate, disabled: kind === "cover" && candidate.busy }))
    .sort((a, b) => Number(a.disabled) - Number(b.disabled) || a.candidate.name.localeCompare(b.candidate.name));
}

/*
 * Their shifts I can take in exchange: not
 * started yet (SHIFT_ALREADY_STARTED), and not
 * the very same time as mine (SAME_SHIFT_TIME).
 */
export function exchangeShifts(candidate: SwapCandidate | undefined, mine: { startAt: string; endAt: string }, now: Date = new Date()): SwapShift[] {
  if (!candidate) return [];

  return candidate.shifts.filter(
    (shift) => canOfferShift(shift.startAt, now) && !(shift.startAt === mine.startAt && shift.endAt === mine.endAt),
  );
}

/*
 * Taking their shift would clash with another
 * shift of mine (SHIFT_CONFLICT) — the one I
 * give away doesn't count.
 */
export function clashesWithMine(
  shift: { startAt: string; endAt: string },
  myShifts: readonly { id: string; startAt: string; endAt: string }[],
  givingAwayId: string,
): boolean {
  return myShifts.some((mine) => mine.id !== givingAwayId && mine.startAt < shift.endAt && shift.startAt < mine.endAt);
}

export const swapFormSchema = z
  .object({
    kind: z.enum(["cover", "exchange"]),
    targetId: z.string().min(1, "swaps.form.targetRequired"),
    targetShiftId: z.string(),
    reason: z.string().trim().max(500, "corrections.form.tooLong"),
  })
  .superRefine((v, context) => {
    if (v.kind === "exchange" && !v.targetShiftId) {
      context.addIssue({ code: "custom", path: ["targetShiftId"], message: "swaps.form.targetShiftRequired" });
    }
  });

export type SwapFormValues = z.infer<typeof swapFormSchema>;

/*
 * Cover never sends a target shift.
 */
export function toSwapRequest(shiftId: string, v: SwapFormValues): CreateSwapRequestDto {
  const body: CreateSwapRequestDto = {
    shift_assignment_id: shiftId,
    target_employee_id: v.targetId,
  };

  if (v.kind === "exchange" && v.targetShiftId) body.target_shift_assignment_id = v.targetShiftId;
  if (v.reason.trim()) body.reason = v.reason.trim();

  return body;
}

export const SWAP_TONE: Record<SwapStatus, "pending" | "info" | "success" | "error" | "inactive"> = {
  pending_target_approval: "pending",
  pending_manager_approval: "info",
  approved: "success",
  rejected: "error",
  cancelled: "inactive",
  expired: "inactive",
};
