import type {
  LinkStatus,
} from "@onsetway/self-service";

/*
 * ==========================================
 * «MY ACCOUNT» SECTIONS
 * ==========================================
 *
 * The one list the top pill bar and the
 * routes are built from. A new
 * section (leave, payslips…) is one line here
 * plus its screen.
 *
 * needsEmployee: only for a sign-in linked to
 * an employee file (punch, schedule…). Anyone
 * else sees Home (who I am + why punching
 * isn't here) and Security.
 *
 * permission: shown only with that code (e.g.
 * advances: hr.advance.create).
 */
export const ACCOUNT_SECTIONS: readonly {
  key: "home" | "schedule" | "attendance" | "requests" | "advances" | "payslips" | "security";
  path: string;
  needsEmployee: boolean;
  permission?: string;
}[] = [
  { key: "home", path: "", needsEmployee: false },
  { key: "schedule", path: "schedule", needsEmployee: true },
  { key: "attendance", path: "attendance", needsEmployee: true },
  { key: "requests", path: "requests", needsEmployee: true },
  { key: "advances", path: "advances", needsEmployee: true, permission: "hr.advance.create" },
  { key: "payslips", path: "payslips", needsEmployee: true },
  { key: "security", path: "security", needsEmployee: false },
];

export type AccountSectionKey =
  (typeof ACCOUNT_SECTIONS)[number]["key"];

export const ACCOUNT_BASE = "/account";

export function sectionHref(key: AccountSectionKey): string {
  const section = ACCOUNT_SECTIONS.find((entry) => entry.key === key);

  return section?.path ? `${ACCOUNT_BASE}/${section.path}` : ACCOUNT_BASE;
}

/*
 * While still asking whether the user is an
 * employee, show what everybody has. A section
 * with a permission needs it (allowed codes of
 * the current scope).
 */
export function visibleSections(link: LinkStatus, allowed?: ReadonlySet<string>): AccountSectionKey[] {
  return ACCOUNT_SECTIONS.filter(
    (section) =>
      (link === "linked" || !section.needsEmployee) &&
      (!section.permission || !allowed || allowed.has(section.permission)),
  ).map((section) => section.key);
}

/*
 * "/account/attendance" → "attendance";
 * "/account" (or anything unknown) → "home".
 */
export function sectionFromPath(pathname: string): AccountSectionKey {
  const rest = pathname.replace(/\/+$/, "").slice(ACCOUNT_BASE.length).replace(/^\//, "").split("/")[0];

  return ACCOUNT_SECTIONS.find((section) => section.path === rest && rest !== "")?.key ?? "home";
}

/*
 * Old links: /account?tab=attendance&view=…
 * → /account/attendance?view=…, the anchor
 * (#change-password) kept. null when the URL
 * has no ?tab=.
 */
export function legacyTabTarget(search: string, hash: string): string | null {
  const params = new URLSearchParams(search);
  const tab = params.get("tab");

  if (!tab) {
    return null;
  }

  params.delete("tab");

  const section =
    tab === "today"
      ? "home"
      : ACCOUNT_SECTIONS.find((entry) => entry.key === tab)?.key ?? "home";

  const query = params.toString();

  return `${sectionHref(section)}${query ? `?${query}` : ""}${hash}`;
}
