/*
 * ==========================================
 * MENU BRANDING PERMISSION CODES
 * ==========================================
 *
 * The server has no mnu.branding.* codes yet
 * (they go in the requests file at the end).
 * Until then the page rides on the menu's own
 * codes (MNU v1.1 §1): anyone who reads the
 * menu can look; whoever edits menu items for
 * the whole restaurant (the owner) can design.
 *
 * Proposed later:
 *   mnu.branding.view / mnu.branding.configure
 */
export const MNU_BRANDING = {
  view: "mnu.item.view",
  configure: "mnu.item.update",
} as const;
