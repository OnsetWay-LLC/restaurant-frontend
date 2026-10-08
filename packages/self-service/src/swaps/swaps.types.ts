/*
 * ==========================================
 * SHIFT SWAPS (HR v1.2 §4)
 * ==========================================
 *
 * pending_target_approval ─(colleague)→ pending_manager_approval ─(manager)→ approved
 * either step can reject; the requester can
 * cancel while pending; 48 h without an
 * answer → expired.
 *
 * Cover: no target shift (the colleague takes
 * mine). Exchange: with the colleague's shift.
 */
export const SWAP_STATUSES = [
  "pending_target_approval",
  "pending_manager_approval",
  "approved",
  "rejected",
  "cancelled",
  "expired",
] as const;

export type SwapStatus = (typeof SWAP_STATUSES)[number];

export interface ShiftSwapDto {
  id: string;
  branch_id: string;
  status: SwapStatus;
  requester_employee_id: string;
  requester_code: string;
  requester_name: string;
  requester_assignment_id: string;
  requester_work_date: string;
  requester_start_at: string;
  requester_end_at: string;
  requester_shift_name: string;
  target_employee_id: string;
  target_code: string;
  target_name: string;
  target_assignment_id: string | null;
  target_work_date: string | null;
  target_start_at: string | null;
  target_end_at: string | null;
  target_shift_name: string | null;
  reason: string | null;
  expires_at: string | null;
  target_decided_at: string | null;
  manager_decided_by: string | null;
  manager_decided_at: string | null;
  rejection_reason: string | null;
  rejected_by: string | null;
  created_at: string;
}

export interface SwapShift {
  assignmentId: string;
  workDate: string;
  startAt: string;
  endAt: string;
  name: string;
}

export interface ShiftSwap {
  id: string;
  branchId: string;
  status: SwapStatus;
  kind: "cover" | "exchange";
  requester: { id: string; code: string; name: string };
  target: { id: string; code: string; name: string };
  requesterShift: SwapShift;
  targetShift: SwapShift | null;
  reason: string | null;
  expiresAt: string | null;
  targetDecidedAt: string | null;
  managerDecidedAt: string | null;
  rejectionReason: string | null;
  rejectedBy: string | null;
  createdAt: string;
}

export interface CreateSwapRequestDto {
  shift_assignment_id: string;
  target_employee_id: string;
  target_shift_assignment_id?: string;
  reason?: string;
}
