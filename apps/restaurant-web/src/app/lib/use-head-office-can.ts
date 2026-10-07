import {
  canAtTenant,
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
