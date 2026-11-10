/*
 * ==========================================
 * MENU BRANDING PERMISSION CODES (M1 v2.1 §1)
 * ==========================================
 *
 * Both tenant-wide (seed 075; OWNER and
 * GENERAL_MANAGER). They replace the menu's
 * own codes the page rode on before.
 */
export const MNU_BRANDING = {
  view: "mnu.branding.view",
  configure: "mnu.branding.configure",
} as const;
