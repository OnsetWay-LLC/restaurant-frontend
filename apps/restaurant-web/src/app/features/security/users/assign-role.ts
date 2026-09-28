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
