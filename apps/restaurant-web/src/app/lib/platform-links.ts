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
 * This app's own base (router basename):
 * links under it stay in the router.
 */
export const RESTAURANT_BASE = "/apps/restaurant";

/*
 * Old «My services» links (/me, /me/
 * attendance?tab=corrections) → the matching
 * «My account» tab.
 */
export function accountHrefFor(path: string, search: string): string {
  const params = new URLSearchParams(search);
  const view = params.get("tab") === "corrections";

  return path.endsWith("/attendance") ? `${ACCOUNT_HREF}/attendance${view ? "?view=corrections" : ""}` : ACCOUNT_HREF;
}
