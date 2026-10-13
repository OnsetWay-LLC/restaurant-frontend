/*
 * ==========================================
 * HEAD-OFFICE-ONLY PERMISSIONS
 * ==========================================
 *
 * Accounting works for the whole restaurant
 * only (Accounting Core §1: a role given on a
 * branch gets 403). Given on a branch, these
 * codes open nothing — the role screens say
 * so, and assigning such a role to branches
 * warns first.
 */
export const TENANT_ONLY_PREFIXES: readonly string[] = ["acc."];

export function isTenantOnlyCode(code: string): boolean {
  return TENANT_ONLY_PREFIXES.some((prefix) => code.startsWith(prefix));
}

export function grantsTenantOnly(permissions: readonly { code: string; effect: string }[]): boolean {
  return permissions.some((permission) => permission.effect === "allow" && isTenantOnlyCode(permission.code));
}
