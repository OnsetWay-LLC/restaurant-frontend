import {
  buildLoginUrl,
} from "./return-to";

/*
 * ==========================================
 * REDIRECT TO LOGIN
 * ==========================================
 *
 * /login always belongs to platform-web.
 * A full document navigation is required
 * so the Gateway (dev) or the production
 * router serves platform-web, whichever
 * staff application we are in now.
 */
export function redirectToLogin(
  options: {
    returnTo?:
      string
      | null;
  } = {},
): void {
  if (
    typeof window ===
    "undefined"
  ) {
    return;
  }

  /*
   * Avoid a redirect loop.
   */
  if (
    window.location.pathname ===
    "/login"
  ) {
    return;
  }

  window.location.replace(
    buildLoginUrl(
      options.returnTo,
    ),
  );
}
