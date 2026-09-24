import { useMemo } from "react";

import {
  meetsRequirement,
  type PermissionRequirement,
} from "../helpers/permissions";

import { resolveScopePermissions } from "../helpers/scope";

import { useAccessScope } from "../scope/access-scope-context";

import { useAccessProfile } from "../store/use-access-profile";

import type { EffectivePermission } from "../types";

/*
 * Effective permissions of the current user
 * in the current scope. Empty until the
 * access profile is ready.
 */
function useScopePermissions(): readonly EffectivePermission[] {
  const { profile } = useAccessProfile();

  const scope = useAccessScope();

  return useMemo(
    () => (profile ? resolveScopePermissions(profile, scope) : []),
    [profile, scope],
  );
}

/*
 * ==========================================
 * USE CAN
 * ==========================================
 *
 * const canCreate = useCan("org.branch.create");
 *
 * Permission codes only — never role names.
 * The Backend still checks every request.
 */
export function useCan(requirement: PermissionRequirement): boolean {
  const permissions = useScopePermissions();

  return meetsRequirement(permissions, requirement);
}

/*
 * ==========================================
 * USE ALLOWED PERMISSIONS
 * ==========================================
 *
 * Set of allowed codes in the current scope,
 * e.g. to filter a navigation config.
 */
export function useAllowedPermissions(): ReadonlySet<string> {
  const permissions = useScopePermissions();

  return useMemo(
    () =>
      new Set(
        permissions
          .filter((permission) => permission.effect === "allow")
          .map((permission) => permission.code),
      ),
    [permissions],
  );
}
