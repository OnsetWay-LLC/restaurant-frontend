import type {
  LinkStatus,
} from "@onsetway/self-service";

/*
 * ==========================================
 * «MY ACCOUNT» TABS
 * ==========================================
 *
 * /account?tab=…
 *
 * An employee sees all five; anyone else
 * (owner, admin without an employee file)
 * only Security. An unknown or hidden tab
 * falls back to the first one.
 */
export const ACCOUNT_TABS = [
  "today",
  "schedule",
  "attendance",
  "requests",
  "security",
] as const;

export type AccountTab =
  (typeof ACCOUNT_TABS)[number];

export function visibleAccountTabs(link: LinkStatus): AccountTab[] {
  return link === "linked" ? [...ACCOUNT_TABS] : ["security"];
}

export function resolveAccountTab(asked: string | null, visible: readonly AccountTab[]): AccountTab {
  return visible.find((tab) => tab === asked) ?? visible[0];
}

/*
 * Old links (/account/security, its
 * #change-password anchor) → the Security
 * tab, anchor kept.
 */
export function securityRedirect(hash: string): string {
  return `/account?tab=security${hash}`;
}
