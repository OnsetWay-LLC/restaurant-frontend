/*
 * ==========================================
 * HEAD-OFFICE-ONLY PERMISSIONS
 * ==========================================
 *
 * Shared restaurant-wide data works only when
 * the role is given for the whole restaurant;
 * given on a branch, the server answers 403:
 *
 * - choosing a book's chart mode, the
 *   consolidated view and the accounting
 *   settings (Accounting v4.0 §2 — the rest
 *   of accounting also works per branch: a
 *   branch accountant keeps their branch's
 *   book)
 * - units of measure (one catalogue for every
 *   branch)
 * - the item catalogue, voucher types, the
 *   inventory settings and reorder levels
 *   (Inventory v1.5 §3.3 "head office only")
 * - the owner's notification settings
 * - the menu's look (one for the whole
 *   restaurant)
 *
 * The role screens say so, and assigning such
 * a role to branches warns first.
 */
export const TENANT_ONLY_PREFIXES: readonly string[] = ["uom."];

export const TENANT_ONLY_CODES: ReadonlySet<string> = new Set([
  "acc.coa-mode.choose",
  "acc.coa-consolidated.view",
  "acc.settings.configure",
  "inv.item.configure",
  "inv.voucher_type.manage",
  "inv.settings.configure",
  "inv.reorder_policy.configure",
  "ntf.settings.configure",
  "mnu.branding.configure",
]);

export function isTenantOnlyCode(code: string): boolean {
  return TENANT_ONLY_CODES.has(code) || TENANT_ONLY_PREFIXES.some((prefix) => code.startsWith(prefix));
}

export function grantsTenantOnly(permissions: readonly { code: string; effect: string }[]): boolean {
  return permissions.some((permission) => permission.effect === "allow" && isTenantOnlyCode(permission.code));
}

/*
 * Which granted codes won't work on branches
 * (for the warning's list).
 */
export function tenantOnlyGranted(permissions: readonly { code: string; effect: string }[]): string[] {
  return permissions.filter((permission) => permission.effect === "allow" && isTenantOnlyCode(permission.code)).map((permission) => permission.code);
}
