/*
 * ==========================================
 * PLATFORM LINKS
 * ==========================================
 *
 * Pages that live in platform-web (full page
 * load through the Gateway).
 *
 * ?stay=1: the user chose the apps page, so
 * it never bounces them back here even when
 * Restaurant is their only app.
 */
export const APPS_HOME_HREF = "/apps?stay=1";

export const ACCOUNT_HREF = "/account";

/*
 * Old «My services» links (/me, /me/
 * attendance?tab=corrections) → the matching
 * «My account» tab.
 */
export function accountHrefFor(path: string, search: string): string {
  const params = new URLSearchParams(search);
  const view = params.get("tab") === "corrections" ? "&view=corrections" : "";

  return path.endsWith("/attendance") ? `${ACCOUNT_HREF}?tab=attendance${view}` : ACCOUNT_HREF;
}
