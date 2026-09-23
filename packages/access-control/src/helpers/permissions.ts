import type { AccessProfile, EffectivePermission } from "../types";

/*
 * Backend already resolved:
 *
 * - inheritance
 * - allow / deny
 * - scope
 *
 * Frontend only consumes the result.
 */
export function can(
  permissions: readonly EffectivePermission[],
  permissionCode: string,
): boolean {
  const permission = permissions.find((item) => item.code === permissionCode);

  return permission?.effect === "allow";
}

export function getTenantPermissions(
  profile: AccessProfile,
): EffectivePermission[] {
  return profile.scopes.tenant.permissions;
}

export function getBranchPermissions(
  profile: AccessProfile,
  branchId: string,
): EffectivePermission[] {
  return (
    profile.scopes.branches.find((branch) => branch.branchId === branchId)
      ?.permissions ?? []
  );
}

export function canAtTenant(
  profile: AccessProfile,
  permissionCode: string,
): boolean {
  return can(getTenantPermissions(profile), permissionCode);
}

export function canAtBranch(
  profile: AccessProfile,
  branchId: string,
  permissionCode: string,
): boolean {
  return can(getBranchPermissions(profile, branchId), permissionCode);
}
