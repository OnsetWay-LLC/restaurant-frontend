import {
  z,
} from "zod";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  MAX_APPROVAL_LEVELS,
  PARENT_BRANCH_LEVEL_NAME,
  type ApprovalDocumentType,
  type ApprovalLevel,
  type ApprovalPolicy,
  type ApprovalPolicyDto,
  type ApprovalSignature,
  type ApprovalSignatureDto,
  type DocumentApproval,
  type DocumentApprovalDto,
  type InboxItem,
  type InboxItemDto,
  type PolicyUserDto,
  type PutPolicyRequestDto,
} from "./approvals.types";

const userName = (user: PolicyUserDto | null | undefined): string =>
  user?.full_name || user?.username || "—";

const amountOrNull = (value: string | number | null | undefined): string | null =>
  value === null || value === undefined || value === "" ? null : String(Number(value));

/*
 * W4 §1: an amount limit — up to 3 decimals
 * (dinars), never negative.
 */
const AMOUNT_INPUT = /^\d+([.,]\d{1,3})?$/;

export const readAmount = (text: string): number | null => {
  const trimmed = text.trim();

  return AMOUNT_INPUT.test(trimmed) ? Number(trimmed.replace(",", ".")) : null;
};

/*
 * "From" must be below "To" when both are
 * set (APPROVAL_LEVEL_RANGE_INVALID).
 */
export function levelRangeError(minAmount: string, maxAmount: string): { field: "minAmount" | "maxAmount"; message: string } | null {
  const min = minAmount.trim() ? readAmount(minAmount) : null;
  const max = maxAmount.trim() ? readAmount(maxAmount) : null;

  if (minAmount.trim() && min === null) {
    return { field: "minAmount", message: "settings.errors.amountInvalid" };
  }

  if (maxAmount.trim() && max === null) {
    return { field: "maxAmount", message: "settings.errors.amountInvalid" };
  }

  if (min !== null && max !== null && min >= max) {
    return { field: "maxAmount", message: "settings.errors.rangeInvalid" };
  }

  return null;
}

/*
 * The server's English name of the
 * parent-branch level → a flag for the UI.
 */
export function isParentBranchLevel(name: string | null | undefined): boolean {
  return name === PARENT_BRANCH_LEVEL_NAME;
}

// ---------- policies ----------
export function mapPolicy(dto: ApprovalPolicyDto): ApprovalPolicy {
  return {
    id: dto.id,
    documentType: dto.document_type,
    voucherTypeId: dto.voucher_type_id ?? null,
    requiresApproval: Boolean(dto.requires_approval),
    notes: dto.notes ?? null,
    levels: (dto.levels ?? [])
      .slice()
      .sort((a, b) => (a.level_no ?? 0) - (b.level_no ?? 0))
      .map((level) => ({
        name: level.name,
        roleCodes: level.role_codes ?? [],
        // the server sends the people with their names; older answers only the ids
        users: level.users?.length
          ? level.users.map((user) => ({ id: user.id, name: userName(user) }))
          : (level.user_ids ?? []).map((id) => ({ id, name: "—" })),
        minAmount: amountOrNull(level.min_amount),
        maxAmount: amountOrNull(level.max_amount),
      })),
  };
}

/*
 * Which setting applies to a voucher of a
 * given type: its own, else the general
 * voucher setting, else none (the old way).
 */
export function policyFor(
  policies: readonly ApprovalPolicy[],
  documentType: ApprovalDocumentType,
  voucherTypeId: string | null = null,
): ApprovalPolicy | null {
  const own = voucherTypeId
    ? policies.find((policy) => policy.documentType === documentType && policy.voucherTypeId === voucherTypeId)
    : undefined;

  return own ?? policies.find((policy) => policy.documentType === documentType && policy.voucherTypeId === null) ?? null;
}

/*
 * The setup form: off = documents take effect
 * at once; on = 1–5 levels, each with a name
 * and at least one role or person.
 */
export const policyFormSchema = z
  .object({
    requiresApproval: z.boolean(),
    notes: z.string().max(500, "settings.errors.tooLong"),
    levels: z
      .array(
        z.object({
          name: z.string().trim().min(1, "settings.errors.levelNameRequired").max(100, "settings.errors.tooLong"),
          roleCodes: z.array(z.string()),
          userIds: z.array(z.string()),
          // W4 §1 (optional: older callers send no range)
          minAmount: z.string().optional(),
          maxAmount: z.string().optional(),
        }),
      )
      .max(MAX_APPROVAL_LEVELS, "settings.errors.tooManyLevels"),
  })
  .superRefine((values, context) => {
    if (!values.requiresApproval) {
      return;
    }

    if (values.levels.length === 0) {
      context.addIssue({ code: "custom", path: ["levels"], message: "settings.errors.levelsRequired" });
    }

    values.levels.forEach((level, index) => {
      if (level.roleCodes.length === 0 && level.userIds.length === 0) {
        context.addIssue({ code: "custom", path: ["levels", index, "roleCodes"], message: "settings.errors.levelEmpty" });
      }

      const range = levelRangeError(level.minAmount ?? "", level.maxAmount ?? "");

      if (range) {
        context.addIssue({ code: "custom", path: ["levels", index, range.field], message: range.message });
      }
    });
  });

export type PolicyFormValues = z.infer<typeof policyFormSchema>;

export function policyFormValues(policy: ApprovalPolicy | null): PolicyFormValues {
  return {
    requiresApproval: policy?.requiresApproval ?? true,
    notes: policy?.notes ?? "",
    levels: policy?.levels.length
      ? policy.levels.map((level) => ({
          name: level.name,
          roleCodes: [...level.roleCodes],
          userIds: level.users.map((user) => user.id),
          minAmount: level.minAmount ?? "",
          maxAmount: level.maxAmount ?? "",
        }))
      : [{ name: "", roleCodes: [], userIds: [], minAmount: "", maxAmount: "" }],
  };
}

/*
 * PUT body. "No approval" sends no levels
 * (the server would refuse empty ones).
 */
export function toPutPolicy(
  documentType: ApprovalDocumentType,
  voucherTypeId: string | null,
  values: PolicyFormValues,
): PutPolicyRequestDto {
  const notes = values.notes.trim();

  return {
    document_type: documentType,
    voucher_type_id: documentType === "inv_voucher" ? voucherTypeId : null,
    requires_approval: values.requiresApproval,
    ...(notes ? { notes } : {}),
    levels: values.requiresApproval
      ? values.levels.map((level) => {
          const min = level.minAmount?.trim() ? readAmount(level.minAmount) : null;
          const max = level.maxAmount?.trim() ? readAmount(level.maxAmount) : null;

          return {
            name: level.name.trim(),
            role_codes: level.roleCodes,
            user_ids: level.userIds,
            ...(min !== null ? { min_amount: min } : {}),
            ...(max !== null ? { max_amount: max } : {}),
          };
        })
      : [],
  };
}

// ---------- on a document ----------
function mapSignature(dto: ApprovalSignatureDto): ApprovalSignature {
  const raw = String(dto.decision ?? dto.action ?? "approved");

  return {
    userName: dto.actor_full_name || dto.actor_username || dto.full_name || dto.user?.full_name || dto.username || dto.user?.username || "—",
    matchedBy: dto.matched_by ?? null,
    matchedRoleCode: dto.matched_role_code ?? null,
    roundNo: dto.round_no ?? 1,
    levelNo: dto.level_no ?? 1,
    totalLevels: dto.total_levels ?? 1,
    isFinal: Boolean(dto.is_final),
    decision: raw.startsWith("reject") ? "rejected" : "approved",
    note: dto.reason ?? dto.note ?? null,
    at: dto.signed_at ?? dto.decided_at ?? dto.created_at ?? null,
  };
}

export function mapApproval(dto: DocumentApprovalDto | null | undefined): DocumentApproval | null {
  if (!dto) {
    return null;
  }

  const levels: ApprovalLevel[] = (dto.levels ?? []).map((level) => ({
    levelNo: level.level_no,
    name: level.name ?? null,
    roleCodes: level.role_codes ?? [],
    users: (level.users ?? []).map((user) => ({ id: user.id, name: userName(user) })),
    state: level.status === "signed" ? "signed" : level.status === "current" ? "current" : "waiting",
    signature: level.signature ? mapSignature(level.signature) : null,
  }));

  return {
    mode: dto.mode,
    requiresApproval: Boolean(dto.requires_approval),
    roundNo: dto.round_no ?? 1,
    totalLevels: dto.total_levels ?? levels.length,
    currentLevel: dto.current_level ?? null,
    levels,
    history: (dto.history ?? []).map(mapSignature),
  };
}

/*
 * Earlier rounds (each rejection starts a new
 * one), newest first — the current round is
 * already shown level by level.
 */
export function pastRounds(approval: DocumentApproval): { roundNo: number; signatures: ApprovalSignature[] }[] {
  const rounds = new Map<number, ApprovalSignature[]>();

  for (const signature of approval.history) {
    if (signature.roundNo < approval.roundNo) {
      rounds.set(signature.roundNo, [...(rounds.get(signature.roundNo) ?? []), signature]);
    }
  }

  return [...rounds.entries()]
    .sort(([a], [b]) => b - a)
    .map(([roundNo, signatures]) => ({ roundNo, signatures: signatures.sort((a, b) => a.levelNo - b.levelNo) }));
}

/*
 * Waiting for signatures: the step under way,
 * e.g. "Level 2 of 3 — Finance".
 */
export function currentStep(approval: DocumentApproval | null): { levelNo: number; totalLevels: number; name: string | null } | null {
  if (!approval || approval.mode !== "policy" || !approval.currentLevel) {
    return null;
  }

  const level = approval.levels.find((entry) => entry.levelNo === approval.currentLevel);

  return { levelNo: approval.currentLevel, totalLevels: approval.totalLevels, name: level?.name ?? null };
}

// ---------- inbox ----------
export function mapInboxItem(dto: InboxItemDto & { branch?: { name?: string | null } | null; created_by?: { full_name?: string | null } | string | null; submitted_by?: { full_name?: string | null } | string | null }): InboxItem {
  const person = (value: { full_name?: string | null } | string | null | undefined, name?: string | null) =>
    name ?? (typeof value === "object" && value ? (value.full_name ?? null) : null);

  return {
    documentType: dto.document_type,
    documentId: dto.document_id,
    documentNumber: dto.document_number,
    branchName: dto.branch_name ?? dto.branch?.name ?? null,
    createdBy: person(dto.created_by, dto.created_by_name),
    submittedBy: person(dto.submitted_by, dto.submitted_by_name),
    submittedAt: dto.submitted_at ?? null,
    levelNo: dto.level_no,
    totalLevels: dto.total_levels,
    levelName: dto.level_name ?? null,
  };
}

export const DOCUMENT_PATH: Record<ApprovalDocumentType, string> = {
  inv_voucher: "/inventory/vouchers",
  trf_transfer: "/inventory/transfers",
  inv_stock_count: "/inventory/counts",
  pur_request: "/purchasing/requests",
  pur_order: "/purchasing/orders",
  pur_invoice: "/purchasing/invoices",
};

/*
 * "Not one of this level's signers": who can
 * sign it, from the error's details.
 */
export function notApproverDetails(error: unknown): { levelName: string | null; roleCodes: string[]; userIds: string[] } | null {
  const apiError = toApiError(error);

  if (apiError.code !== "NOT_AN_APPROVER") {
    return null;
  }

  const data = apiError.data ?? {};

  return {
    levelName: typeof data.level_name === "string" ? data.level_name : null,
    roleCodes: Array.isArray(data.role_codes) ? data.role_codes.map(String) : [],
    userIds: Array.isArray(data.user_ids) ? data.user_ids.map(String) : [],
  };
}

export const REJECT_REASON_MIN = 3;

export const REJECT_REASON_MAX = 500;
