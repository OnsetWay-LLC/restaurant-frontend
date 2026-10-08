import {
  TENANT_SCOPE,
  type AccessProfile,
  type AccessScope,
} from "@onsetway/access-control";

/*
 * ==========================================
 * PERMISSION SCOPE FOR «MY ACCOUNT»
 * ==========================================
 *
 * Same rule as Restaurant's branch selector:
 *
 * - tenant access in any app → tenant scope
 *   (restaurant-wide authority covers every
 *   branch)
 * - otherwise the employee's own branch, when
 *   the profile has it
 * - else tenant (nothing better to ask)
 */
export function selfServiceScope(
  profile: AccessProfile | null,
  branchId: string | null,
): AccessScope {
  if (
    !profile ||
    !branchId ||
    profile.applications.some(
      (application) =>
        application.tenantAccess,
    )
  ) {
    return TENANT_SCOPE;
  }

  return profile.scopes.branches.some(
    (branch) =>
      branch.branchId === branchId,
  )
    ? {
        type: "branch",
        branchId,
      }
    : TENANT_SCOPE;
}
