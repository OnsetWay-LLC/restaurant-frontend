import {
  logoutAllSessions,
} from "./logout-all-sessions";

import {
  logoutCurrentSession,
} from "./logout-current-session";

/*
 * ==========================================
 * SIGN OUT
 * ==========================================
 *
 * The one sign-out action every staff app
 * uses.
 *
 * everywhere = false (default):
 *   POST /auth/logout
 *   → this browser only.
 *
 * everywhere = true:
 *   POST /auth/logout-all
 *   → every device / browser of the user.
 *
 * The local session is always cleared, even
 * if the request fails (offline, Backend
 * down, session already revoked). The user
 * must never stay "signed in" locally
 * because the logout request failed.
 */
export interface SignOutOptions {
  everywhere?:
    boolean;
}

export async function signOut({
  everywhere =
    false,
}: SignOutOptions = {}): Promise<void> {
  try {
    if (everywhere) {
      await logoutAllSessions();
    } else {
      await logoutCurrentSession();
    }
  } catch {
    /*
     * Already cleared locally by the
     * logout helpers' finally blocks.
     */
  }

  if (
    typeof window !==
    "undefined"
  ) {
    window.location.replace(
      "/login",
    );
  }
}
