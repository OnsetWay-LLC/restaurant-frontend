import {
  z,
} from "zod";

import type {
  AssignRoleRequestDto,
} from "./users.types";

/*
 * ==========================================
 * ASSIGN ROLE FORM
 * ==========================================
 *
 * role → scope (whole restaurant | branches)
 * → branches. Messages are i18n keys
 * (restaurant/users).
 */
export const assignRoleSchema = z
  .object({
    roleId: z.string().min(1, "assign.errors.roleRequired"),
    scope: z.enum(["tenant", "branch"]),
    branchIds: z.array(z.string()),
  })
  .refine((values) => values.scope === "tenant" || values.branchIds.length > 0, {
    path: ["branchIds"],
    message: "assign.errors.branchRequired",
  });

export type AssignRoleValues = z.infer<typeof assignRoleSchema>;

export const ASSIGN_ROLE_DEFAULTS: AssignRoleValues = {
  roleId: "",
  scope: "tenant",
  branchIds: [],
};

/*
 * rbac §20 / §30: a tenant assignment must NOT
 * carry branch IDs (TENANT_SCOPE_ID_NOT_ALLOWED),
 * so scope_id is omitted entirely.
 */
export function buildAssignRoleRequest(values: AssignRoleValues): AssignRoleRequestDto {
  if (values.scope === "tenant") {
    return { role_id: values.roleId, scope_type: "tenant" };
  }

  return {
    role_id: values.roleId,
    scope_type: "branch",
    scope_id: [...new Set(values.branchIds)],
  };
}

/*
 * ==========================================
 * THE CFO ROLE (X2, changed 2026-11-15)
 * ==========================================
 *
 * The CFO may hold other roles too (OWNER,
 * accountants…) and may be given to a user
 * who has others. Only one user holds it:
 * giving it while someone else has it answers
 * 409 CFO_ALREADY_ASSIGNED { current_cfo_user_id }
 * — take it back from them first. Giving it
 * again to its holder changes nothing. Only
 * the owner gives CFO (403 CFO_ASSIGNED_BY_OWNER).
 */
export const CFO_ROLE_CODE = "CFO";

export const CFO_ALREADY_ASSIGNED = "CFO_ALREADY_ASSIGNED";

/*
 * The current holder from a 409
 * CFO_ALREADY_ASSIGNED (top level or under
 * details / data).
 */
export function currentCfoUserId(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;

  const box = data as Record<string, unknown>;
  const direct = box.current_cfo_user_id;

  if (typeof direct === "string" && direct) return direct;

  for (const key of ["details", "data", "meta"]) {
    const found = currentCfoUserId(box[key]);

    if (found) return found;
  }

  return null;
}

/*
 * ==========================================
 * THE CFO ADDS ACCOUNTANTS (X2 §3)
 * ==========================================
 *
 * A signed-in CFO who isn't also the owner
 * gives and takes back two roles only:
 * ACCOUNTANT (one branch) and HQ_ACCOUNTANT
 * (whole restaurant). Anything else → 403
 * CFO_ASSIGNS_ACCOUNTANTS_ONLY, so the other
 * roles aren't offered. The owner does it all.
 */
export const OWNER_ROLE_CODE = "OWNER";
export const BRANCH_ACCOUNTANT_ROLE_CODE = "ACCOUNTANT";
export const HQ_ACCOUNTANT_ROLE_CODE = "HQ_ACCOUNTANT";

export const CFO_ASSIGNABLE_ROLE_CODES: readonly string[] = [BRANCH_ACCOUNTANT_ROLE_CODE, HQ_ACCOUNTANT_ROLE_CODE];

/* The signed-in user's role codes (access profile). */
export function isCfoActor(actorRoleCodes: readonly string[] | null | undefined): boolean {
  const codes = actorRoleCodes ?? [];

  return codes.includes(CFO_ROLE_CODE) && !codes.includes(OWNER_ROLE_CODE);
}

/* Can this signed-in user give / take back this role? */
export function actorCanManageRole(roleCode: string, actorRoleCodes: readonly string[] | null | undefined): boolean {
  return !isCfoActor(actorRoleCodes) || CFO_ASSIGNABLE_ROLE_CODES.includes(roleCode);
}

/*
 * The accounting roles have a fixed scope
 * (422 ACCOUNTING_ROLE_SCOPE_INVALID):
 *   ACCOUNTANT    → exactly one branch
 *   HQ_ACCOUNTANT → whole restaurant
 */
export type FixedScope = "tenant" | "branch";

export function fixedScopeOf(roleCode: string | null | undefined): FixedScope | null {
  if (roleCode === BRANCH_ACCOUNTANT_ROLE_CODE) return "branch";
  if (roleCode === HQ_ACCOUNTANT_ROLE_CODE) return "tenant";

  return null;
}

export type AccountingScopeProblem = "accountantOneBranch" | "hqAccountantWholeRestaurant";

export function accountingScopeProblem(
  roleCode: string | null | undefined,
  values: Pick<AssignRoleValues, "scope" | "branchIds">,
): AccountingScopeProblem | null {
  if (roleCode === BRANCH_ACCOUNTANT_ROLE_CODE) {
    return values.scope === "branch" && new Set(values.branchIds).size === 1 ? null : "accountantOneBranch";
  }

  if (roleCode === HQ_ACCOUNTANT_ROLE_CODE) {
    return values.scope === "tenant" ? null : "hqAccountantWholeRestaurant";
  }

  return null;
}
