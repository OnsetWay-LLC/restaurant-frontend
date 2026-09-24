import type { AccessProfile, EffectivePermission } from "../types";

import { getBranchPermissions, getTenantPermissions } from "./permissions";

/*
 * ==========================================
 * ACCESS SCOPE
 * ==========================================
 *
 * Where the user is acting right now:
 *
 * tenant → the whole restaurant
 * branch → one branch
 *
 * Always passed explicitly — never guessed.
 */
export type AccessScope =
  | { type: "tenant" }
  | { type: "branch"; branchId: string };

export const TENANT_SCOPE: AccessScope = { type: "tenant" };

/*
 * ==========================================
 * RESOLVE PERMISSIONS FOR A SCOPE
 * ==========================================
 *
 * The ONLY place that decides which
 * effective permissions apply to a scope.
 *
 * tenant → scopes.tenant.permissions
 * branch → scopes.branches[branchId] as is
 *
 * No merging of tenant + branch here: the
 * Backend contract has not defined one yet.
 * If it does, only this function changes.
 */
export function resolveScopePermissions(
  profile: AccessProfile,
  scope: AccessScope,
): readonly EffectivePermission[] {
  if (scope.type === "branch") {
    return getBranchPermissions(profile, scope.branchId);
  }

  return getTenantPermissions(profile);
}
