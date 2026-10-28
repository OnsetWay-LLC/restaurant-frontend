import {
  useMemo,
} from "react";

import {
  canAtBranch,
  canAtTenant,
  getTenantPermissions,
  useAccessProfile,
} from "@onsetway/access-control";

/*
 * Head-office-only actions: the code must be
 * granted for the whole restaurant, not just
 * a branch. E.g. creating / changing
 * suppliers (Accounting v1.2 §1.1), reorder
 * levels (Inventory v1.5 §3.1), reversing a
 * transfer (§4.3).
 */
export function useHeadOfficeCan(permissionCode: string): boolean {
  const {
    profile,
  } =
    useAccessProfile();

  return Boolean(
    profile &&
      canAtTenant(
        profile,
        permissionCode,
      ),
  );
}

/*
 * Codes granted for the whole restaurant —
 * for screens that work at the head office
 * only (e.g. accounting).
 */
export function useTenantPermissions(): ReadonlySet<string> {
  const {
    profile,
  } =
    useAccessProfile();

  return useMemo(
    () =>
      new Set(
        profile
          ? getTenantPermissions(profile)
              .filter((permission) => permission.effect === "allow")
              .map((permission) => permission.code)
          : [],
      ),
    [profile],
  );
}

/*
 * Allowed for this branch: granted for the
 * whole restaurant, or for that branch.
 * A main warehouse has no branch → whole
 * restaurant only. E.g. returning / writing
 * off transfer differences belongs to the
 * destination branch (after-test §D11).
 */
export function useCanForBranch(permissionCode: string, branchId: string | null | undefined): boolean {
  const {
    profile,
  } =
    useAccessProfile();

  if (!profile) {
    return false;
  }

  return (
    canAtTenant(profile, permissionCode) ||
    Boolean(branchId && canAtBranch(profile, branchId, permissionCode))
  );
}
