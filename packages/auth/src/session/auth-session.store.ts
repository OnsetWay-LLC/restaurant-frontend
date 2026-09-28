import type {
  AuthSession,
  AuthUser,
} from "../types";

/*
 * ==========================================
 * AUTH SESSION STORAGE
 * ==========================================
 *
 * Shared authenticated session used by:
 *
 * platform-web
 * restaurant-web
 * pos-web
 * kds-web
 *
 * IMPORTANT:
 *
 * All staff applications must be opened
 * through the same public origin:
 *
 * Development (tools/dev-gateway.mjs):
 * http://<dev-machine>:8080
 *
 * Production:
 * https://app.onsetway.com
 *
 * This allows sessionStorage to be shared
 * across the separate application paths.
 */
const AUTH_SESSION_STORAGE_KEY =
  "onsetway:auth:session";

/*
 * ==========================================
 * LISTENER TYPE
 * ==========================================
 *
 * React hooks can subscribe to session
 * changes without making this store
 * React-specific.
 */
type AuthSessionListener =
  () => void;

/*
 * Subscribers inside the current
 * JavaScript runtime.
 */
const listeners =
  new Set<AuthSessionListener>();

/*
 * ==========================================
 * RUNTIME VALIDATION HELPERS
 * ==========================================
 *
 * sessionStorage contains plain strings.
 *
 * Even though TypeScript knows AuthSession,
 * data coming back from browser storage is
 * unknown at runtime.
 */
function isRecord(
  value:
    unknown,
): value is Record<
  string,
  unknown
> {
  return (
    typeof value ===
      "object" &&
    value !==
      null
  );
}

function isStringOrNull(
  value:
    unknown,
): value is
  string
  | null {
  return (
    typeof value ===
      "string" ||
    value ===
      null
  );
}

/*
 * ==========================================
 * SESSION VALIDATOR
 * ==========================================
 *
 * Protects the app from:
 *
 * - corrupted storage
 * - obsolete values
 * - manually edited browser storage
 *
 * This is NOT security enforcement.
 * Backend remains the authentication
 * authority.
 */
function isAuthSession(
  value:
    unknown,
): value is AuthSession {
  if (
    !isRecord(
      value,
    )
  ) {
    return false;
  }

  const user =
    value.user;

  if (
    !isRecord(
      user,
    )
  ) {
    return false;
  }

  return (
    typeof value.accessToken ===
      "string" &&

    typeof value.refreshToken ===
      "string" &&

    typeof value.expiresAt ===
      "string" &&

    typeof value.sessionId ===
      "string" &&

    typeof user.id ===
      "string" &&

    typeof user.email ===
      "string" &&

    typeof user.fullName ===
      "string" &&

    isStringOrNull(
      user.defaultBranchId,
    ) &&

    typeof user.mustChangePassword ===
      "boolean" &&

    typeof user.mfaEnabled ===
      "boolean"
  );
}

/*
 * ==========================================
 * READ FROM BROWSER STORAGE
 * ==========================================
 */
function readStoredSession():
  AuthSession
  | null {
  if (
    typeof window ===
      "undefined"
  ) {
    return null;
  }

  try {
    const raw =
      window.sessionStorage.getItem(
        AUTH_SESSION_STORAGE_KEY,
      );

    if (
      !raw
    ) {
      return null;
    }

    const parsed:
      unknown =
      JSON.parse(
        raw,
      );

    if (
      !isAuthSession(
        parsed,
      )
    ) {
      /*
       * Invalid / old session format.
       *
       * Remove it instead of allowing
       * invalid state to spread.
       */
      window.sessionStorage.removeItem(
        AUTH_SESSION_STORAGE_KEY,
      );

      return null;
    }

    return parsed;
  } catch {
    /*
     * Broken JSON or unavailable storage.
     */
    try {
      window.sessionStorage.removeItem(
        AUTH_SESSION_STORAGE_KEY,
      );
    } catch {
      /*
       * Nothing else to do.
       */
    }

    return null;
  }
}

/*
 * ==========================================
 * IN-MEMORY SNAPSHOT
 * ==========================================
 *
 * Initialized from sessionStorage whenever
 * an app bundle starts.
 *
 * Example:
 *
 * platform-web
 * setSession()
 *
 * then full navigation to:
 *
 * /apps/restaurant
 *
 * restaurant-web starts a fresh JS runtime,
 * this line reads the same browser session.
 */
let currentSession:
  AuthSession
  | null =
  readStoredSession();

/*
 * ==========================================
 * NOTIFY
 * ==========================================
 */
function notifyListeners():
  void {
  listeners.forEach(
    (
      listener,
    ) => {
      listener();
    },
  );
}

/*
 * ==========================================
 * GET SESSION
 * ==========================================
 */
export function getAuthSession():
  AuthSession
  | null {
  return currentSession;
}

/*
 * ==========================================
 * SET SESSION
 * ==========================================
 *
 * Called after:
 *
 * - normal Login success
 * - Email MFA verification success
 * - later: successful Refresh
 */
export function setAuthSession(
  session:
    AuthSession,
): void {
  currentSession =
    session;

  if (
    typeof window !==
      "undefined"
  ) {
    window.sessionStorage.setItem(
      AUTH_SESSION_STORAGE_KEY,
      JSON.stringify(
        session,
      ),
    );
  }

  notifyListeners();
}

/*
 * ==========================================
 * CLEAR SESSION
 * ==========================================
 *
 * Later used by:
 *
 * - logout
 * - logout-all
 * - refresh failure
 * - revoked session
 */
export function clearAuthSession():
  void {
  currentSession =
    null;

  if (
    typeof window !==
      "undefined"
  ) {
    window.sessionStorage.removeItem(
      AUTH_SESSION_STORAGE_KEY,
    );
  }

  notifyListeners();
}

/*
 * ==========================================
 * SESSION EXISTS
 * ==========================================
 */
export function hasAuthSession():
  boolean {
  return (
    currentSession !==
    null
  );
}

/*
 * ==========================================
 * ACCESS TOKEN
 * ==========================================
 *
 * PHASE 8 will give this to
 * @onsetway/api-client.
 */
export function getAccessToken():
  string
  | null {
  return (
    currentSession
      ?.accessToken ??
    null
  );
}

/*
 * ==========================================
 * REFRESH TOKEN
 * ==========================================
 *
 * Used later by:
 *
 * POST /auth/refresh
 */
export function getRefreshToken():
  string
  | null {
  return (
    currentSession
      ?.refreshToken ??
    null
  );
}

/*
 * ==========================================
 * SUBSCRIBE
 * ==========================================
 *
 * Used by React's useSyncExternalStore().
 */
export function subscribeAuthSession(
  listener:
    AuthSessionListener,
): () => void {
  listeners.add(
    listener,
  );

  return () => {
    listeners.delete(
      listener,
    );
  };
}
/*
 * ==========================================
 * UPDATE SIGNED-IN USER
 * ==========================================
 *
 * Patch the stored user without a new
 * sign-in, e.g. mustChangePassword → false
 * after a successful change-password.
 */
export function updateAuthUser(
  patch:
    Partial<AuthUser>,
): void {
  if (!currentSession) {
    return;
  }

  setAuthSession({
    ...currentSession,

    user: {
      ...currentSession.user,
      ...patch,
    },
  });
}
