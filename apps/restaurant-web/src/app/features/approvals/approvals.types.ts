/*
 * ==========================================
 * CONFIGURABLE APPROVALS (APR v1.0)
 * ==========================================
 *
 * The owner decides, per kind of document,
 * who must sign before it takes effect:
 *
 *   inv_voucher      stock-in / stock-out voucher
 *                    (also per voucher type)
 *   trf_transfer     transfer request
 *   inv_stock_count  stock count
 *
 * Signing is the "Approve" press itself (no
 * PIN, no password).
 *
 * How a document behaves (`approval.mode`):
 *   policy      levels in order; the last one
 *               moves the stock
 *   none        no approval: it takes effect
 *               right away
 *   permission  no setting at all: the old way
 *               (the module's own permission)
 */
export const APPROVAL_DOCUMENT_TYPES = [
  "inv_voucher",
  "trf_transfer",
  "inv_stock_count",
  "pur_request",
  "pur_order",
  "pur_invoice",
] as const;

export type ApprovalDocumentType = (typeof APPROVAL_DOCUMENT_TYPES)[number];

export const APPROVAL_MODES = [
  "policy",
  "none",
  "permission",
] as const;

export type ApprovalMode = (typeof APPROVAL_MODES)[number];

export const MAX_APPROVAL_LEVELS = 5;

// ---------- policies (owner setup, §2) ----------
export interface PolicyUserDto {
  id: string;
  full_name?: string | null;
  username?: string | null;
}

export interface PolicyLevelDto {
  level_no?: number;
  name: string;
  role_codes: string[];
  user_ids?: string[];
  users?: PolicyUserDto[];

  /*
   * W4 §1: the level applies when
   * min_amount <= value < max_amount (none =
   * always). Strings or null in answers.
   */
  min_amount?: string | number | null;
  max_amount?: string | number | null;
}

export interface ApprovalPolicyDto {
  id: string;
  document_type: ApprovalDocumentType;
  voucher_type_id: string | null;
  voucher_type_name?: string | null;
  requires_approval: boolean;
  notes?: string | null;
  levels: PolicyLevelDto[];
  updated_at?: string | null;
}

export interface PolicyUser {
  id: string;
  name: string;
}

export interface PolicyLevel {
  name: string;
  roleCodes: string[];
  users: PolicyUser[];
  minAmount: string | null;
  maxAmount: string | null;
}

/*
 * The level the server adds for a transfer
 * between two branches (W4 §1) — named in
 * English by the server, shown translated.
 */
export const PARENT_BRANCH_LEVEL_NAME = "Parent branch approval";

export interface ApprovalPolicy {
  id: string;
  documentType: ApprovalDocumentType;
  voucherTypeId: string | null;
  requiresApproval: boolean;
  notes: string | null;
  levels: PolicyLevel[];
}

export interface PutPolicyRequestDto {
  document_type: ApprovalDocumentType;
  voucher_type_id: string | null;
  requires_approval: boolean;
  notes?: string;
  levels: {
    name: string;
    role_codes: string[];
    user_ids: string[];
    min_amount?: number;
    max_amount?: number;
  }[];
}

// ---------- on a document (§4) ----------
export interface ApprovalSignatureDto {
  actor_full_name?: string | null;
  actor_username?: string | null;
  user_id?: string;
  username?: string | null;
  full_name?: string | null;
  user?: { id?: string; full_name?: string | null; username?: string | null } | null;
  matched_by?: "user" | "role" | "permission" | null;
  matched_role_code?: string | null;
  round_no?: number;
  level_no?: number;
  total_levels?: number;
  is_final?: boolean;
  decision?: "approved" | "rejected" | "approve" | "reject" | null;
  action?: string | null;
  note?: string | null;
  reason?: string | null;
  decided_at?: string | null;
  signed_at?: string | null;
  created_at?: string | null;
}

export interface ApprovalLevelDto {
  level_no: number;
  name: string | null;
  role_codes: string[];
  users: PolicyUserDto[];
  status: "signed" | "current" | "pending" | string;
  signature: ApprovalSignatureDto | null;
}

export interface DocumentApprovalDto {
  mode: ApprovalMode;
  requires_approval: boolean;
  round_no: number | null;
  total_levels: number | null;
  current_level: number | null;
  levels: ApprovalLevelDto[];
  history: ApprovalSignatureDto[];
}

export type LevelState = "signed" | "current" | "waiting";

export interface ApprovalSignature {
  userName: string;
  matchedBy: "user" | "role" | "permission" | null;
  matchedRoleCode: string | null;
  roundNo: number;
  levelNo: number;
  totalLevels: number;
  isFinal: boolean;
  decision: "approved" | "rejected";
  note: string | null;
  at: string | null;
}

export interface ApprovalLevel {
  levelNo: number;
  name: string | null;
  roleCodes: string[];
  users: PolicyUser[];
  state: LevelState;
  signature: ApprovalSignature | null;
}

export interface DocumentApproval {
  mode: ApprovalMode;
  requiresApproval: boolean;
  roundNo: number;
  totalLevels: number;
  currentLevel: number | null;
  levels: ApprovalLevel[];
  history: ApprovalSignature[];
}

// ---------- inbox (§3) ----------
export interface InboxItemDto {
  document_type: ApprovalDocumentType;
  document_id: string;
  document_number: string;
  branch_id?: string | null;
  branch_name?: string | null;
  created_by_name?: string | null;
  submitted_by_name?: string | null;
  submitted_at?: string | null;
  level_no: number;
  total_levels: number;
  level_name: string | null;
}

export interface InboxItem {
  documentType: ApprovalDocumentType;
  documentId: string;
  documentNumber: string;
  branchName: string | null;
  createdBy: string | null;
  submittedBy: string | null;
  submittedAt: string | null;
  levelNo: number;
  totalLevels: number;
  levelName: string | null;
}
