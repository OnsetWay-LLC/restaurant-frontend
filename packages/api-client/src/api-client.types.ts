

/*
 * ==========================================
 * API CLIENT CONFIG
 * ==========================================
 */
export interface ApiClientConfig {
  baseURL:
    string;

  timeoutMs?:
    number;
}

/*
 * ==========================================
 * AUTH REQUEST CONTEXT
 * ==========================================
 *
 * Keeps api-client independent from
 * @onsetway/auth.
 */
export interface ApiClientAuthRequestContext {
  url:
    string;

  method:
    string;

  hasAuthorizationHeader:
    boolean;
}

/*
 * ==========================================
 * API CLIENT AUTH BRIDGE
 * ==========================================
 *
 * Generic contract.
 *
 * api-client does NOT know:
 *
 * - sessionStorage
 * - AuthSession
 * - refresh_token
 * - Login
 * - MFA
 */
export interface ApiClientAuthBridge {
  /*
   * Return current normal Access Token.
   */
  getAccessToken:
    () =>
      string
      | null;

  /*
   * Refresh session and return the
   * NEW Access Token.
   *
   * null means authentication can no
   * longer continue.
   */
  refreshAccessToken:
    () =>
      Promise<
        string
        | null
      >;

  /*
   * Called after a terminal authentication
   * failure.
   */
  onAuthenticationFailure:
    () =>
      void;

  /*
   * Decides if the normal access token
   * belongs on this request.
   */
  shouldAttachAccessToken:
    (
      context:
        ApiClientAuthRequestContext,
    ) =>
      boolean;
}