import {
  TENANT_SCOPE,
  type AccessScope,
  type ApplicationAccess,
} from "@onsetway/access-control";

import {
  ALL_BRANCHES,
  type AccessibleBranch,
} from "./branch.types";

/*
 * ==========================================
 * BRANCHES OF THIS APP
 * ==========================================
 *
 * accessible branches ∩ applications.restaurant
 * (contract §10). Tenant access → all of them.
 * The frontend only matches IDs the Backend
 * already returned — it computes no RBAC.
 *
 * Head office first, then by name.
 */
export function getAppBranches(
  accessible: readonly AccessibleBranch[],
  appAccess: ApplicationAccess | null,
): AccessibleBranch[] {
  if (!appAccess) {
    return [];
  }

  const allowed = appAccess.tenantAccess
    ? accessible
    : accessible.filter((branch) =>
        appAccess.branchIds.includes(branch.id),
      );

  return [...allowed].sort(
    (a, b) =>
      Number(b.isHeadOffice) - Number(a.isHeadOffice) ||
      a.name.localeCompare(b.name),
  );
}

/*
 * ==========================================
 * WHICH BRANCH IS SELECTED
 * ==========================================
 *
 * 1. the stored choice, if still allowed
 * 2. tenant access → "All branches"
 * 3. otherwise the first branch (head office
 *    first)
 *
 * `candidates` are branch IDs known to be
 * allowed. Before the branch list loads they
 * come from the access profile, so the scope
 * is right from the first render.
 */
export function resolveSelectedBranch({
  stored,
  candidates,
  canSelectAll,
}: {
  stored: string | null;
  candidates: readonly string[];
  canSelectAll: boolean;
}): string | null {
  if (stored === ALL_BRANCHES && canSelectAll) {
    return ALL_BRANCHES;
  }

  if (stored && candidates.includes(stored)) {
    return stored;
  }

  if (canSelectAll) {
    return ALL_BRANCHES;
  }

  return candidates[0] ?? null;
}

/*
 * ==========================================
 * PERMISSION SCOPE FOR THE SELECTION
 * ==========================================
 *
 * Tenant access → always the tenant scope:
 * restaurant-wide authority covers every
 * branch, so picking a branch only narrows
 * the data shown, never the permissions.
 *
 * Branch-only users → that branch's scope.
 */
export function scopeForSelection(
  selected: string | null,
  appAccess: ApplicationAccess | null,
): AccessScope {
  if (appAccess?.tenantAccess || !selected || selected === ALL_BRANCHES) {
    return TENANT_SCOPE;
  }

  return {
    type: "branch",
    branchId: selected,
  };
}
