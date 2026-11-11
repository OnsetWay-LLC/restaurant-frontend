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
 * CFO IS A ROLE ON ITS OWN
 * ==========================================
 *
 * The head-office CFO holds the CFO role only:
 * a user with CFO gets no other role, and a
 * user who already has another role can't be
 * given CFO (owner's decision, 2026-11-11).
 * The server is asked to enforce it too
 * (CFO_ROLE_EXCLUSIVE).
 */
export const CFO_ROLE_CODE = "CFO";

export type CfoConflict = "cfoHasOnlyCfo" | "cfoNeedsNoOtherRoles";

export function cfoConflict(selectedCode: string | null | undefined, activeCodes: readonly string[]): CfoConflict | null {
  if (!selectedCode) return null;

  const others = activeCodes.filter((code) => code !== CFO_ROLE_CODE);

  if (selectedCode === CFO_ROLE_CODE) return others.length > 0 ? "cfoNeedsNoOtherRoles" : null;

  return activeCodes.includes(CFO_ROLE_CODE) ? "cfoHasOnlyCfo" : null;
}

/* Which roles can't be picked for this user at all. */
export function cfoBlocksRole(roleCode: string, activeCodes: readonly string[]): boolean {
  return cfoConflict(roleCode, activeCodes) !== null;
}
