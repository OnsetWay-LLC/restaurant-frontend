import axios, { AxiosHeaders } from "axios";

import type {
  AxiosError,
  AxiosInstance,
  InternalAxiosRequestConfig,
} from "axios";

import type {
  ApiClientAuthBridge,
  ApiClientAuthRequestContext,
  ApiClientConfig,
} from "./api-client.types";

import {
  toApiError,
} from "./api-error";

/*
 * ==========================================
 * INTERNAL REQUEST METADATA
 * ==========================================
 *
 * Never sent to Backend.
 *
 * Used only by our Axios interceptors.
 */
interface OnsetwayRequestConfig extends InternalAxiosRequestConfig {
  __onsetwayAccessTokenAttached?: boolean;

  /*
   * Access Token that THIS request
   * originally used.
   *
   * Used to detect a late 401 after
   * another request already refreshed
   * the session.
   */
  __onsetwayAccessToken?: string;

  __onsetwayRetry?: boolean;
}
/*
 * ==========================================
 * SINGLETON CLIENT
 * ==========================================
 */
let apiClient: AxiosInstance | null = null;

/*
 * ==========================================
 * AUTH BRIDGE
 * ==========================================
 */
let authBridge: ApiClientAuthBridge | null = null;

/*
 * ==========================================
 * SINGLE-FLIGHT REFRESH
 * ==========================================
 *
 * null:
 * no refresh is running
 *
 * Promise:
 * every 401 waits for the SAME refresh
 */
let refreshPromise: Promise<string | null> | null = null;

/*
 * ==========================================
 * CONFIGURE AUTH BRIDGE
 * ==========================================
 */
export function configureApiClientAuthBridge(
  bridge: ApiClientAuthBridge,
): void {
  authBridge = bridge;
}

/*
 * ==========================================
 * CONFIGURE API CLIENT
 * ==========================================
 */
export function configureApiClient(config: ApiClientConfig): AxiosInstance {
  const client = axios.create({
    baseURL: config.baseURL,

    timeout: config.timeoutMs ?? 15_000,

    withCredentials: false,

    headers: {
      Accept: "application/json",

      "Content-Type": "application/json",
    },
  });

  /*
   * New runtime / configuration =
   * no previous refresh operation belongs
   * to this client.
   */
  refreshPromise = null;

  installRequestInterceptor(client);

  installResponseInterceptor(client);

  apiClient = client;

  return client;
}

/*
 * ==========================================
 * GET API CLIENT
 * ==========================================
 */
export function getApiClient(): AxiosInstance {
  if (!apiClient) {
    throw new Error(
      [
        "API client is not configured.",
        "Call configureApiClient()",
        "before using getApiClient().",
      ].join(" "),
    );
  }

  return apiClient;
}

/*
 * ==========================================
 * REQUEST INTERCEPTOR
 * ==========================================
 */
function installRequestInterceptor(client: AxiosInstance): void {
  client.interceptors.request.use((incomingRequest) => {
    const request = incomingRequest as OnsetwayRequestConfig;

    if (!authBridge) {
      return request;
    }

    /*
     * Normalize Axios headers.
     */
    request.headers = AxiosHeaders.from(request.headers);

    const existingAuthorization = request.headers.get("Authorization");

    const context: ApiClientAuthRequestContext = {
      url: request.url ?? "",

      method: (request.method ?? "GET").toUpperCase(),

      hasAuthorizationHeader: Boolean(existingAuthorization),
    };

    /*
     * CRITICAL:
     *
     * If caller already set Authorization,
     * do NOT overwrite it.
     *
     * MFA verify/resend use:
     *
     * Bearer <challenge_token>
     *
     * not the normal Access Token.
     */
    if (context.hasAuthorizationHeader) {
      return request;
    }

    if (!authBridge.shouldAttachAccessToken(context)) {
      return request;
    }

    const accessToken = authBridge.getAccessToken();

    /*
     * Public app startup before Login
     * legitimately has no token.
     */
    if (!accessToken) {
      return request;
    }

 request.headers.set(
  "Authorization",
  `Bearer ${accessToken}`,
);

    request.__onsetwayAccessTokenAttached =
      true;

    request.__onsetwayAccessToken =
      accessToken;

        return request;
  });
}

/*
 * ==========================================
 * RESPONSE INTERCEPTOR
 * ==========================================
 */
function installResponseInterceptor(client: AxiosInstance): void {
  client.interceptors.response.use(
    (response) => response,

    async (unknownError) => {
      const error = unknownError as AxiosError;

      const request = error.config as OnsetwayRequestConfig | undefined;

      /*
       * Nothing to retry.
       */
      if (!request) {
        return Promise.reject(error);
      }

      /*
       * Refresh only on 401.
       *
       * 403 means authenticated but
       * forbidden, so refresh would be wrong.
       */
      if (error.response?.status !== 401) {
        return Promise.reject(error);
      }

      /*
       * Do not refresh Login,
       * MFA challenge requests,
       * Reset Password, etc.
       *
       * Only requests that WE attached
       * the normal access token to are
       * eligible.
       */
      if (!request.__onsetwayAccessTokenAttached) {
        return Promise.reject(error);
      }

      /*
       * Original request has already been
       * retried once.
       *
       * Never create an infinite loop.
       */
      if (request.__onsetwayRetry) {
        return Promise.reject(error);
      }

      request.__onsetwayRetry = true;

      /*
       * Session revoked (or similar):
       * refreshing cannot help, so end the
       * session now instead of spending a
       * request on /auth/refresh.
       */
      const terminalError =
        toApiError(error);

      if (
        authBridge?.isTerminalAuthError?.(
          terminalError,
        )
      ) {
        authBridge.onAuthenticationFailure(
          terminalError,
        );

        return Promise.reject(error);
      }

      /*
      * ==========================================
      * LATE 401 PROTECTION
      * ==========================================
      *
      * This request may have used ACCESS_A,
      * while another request already refreshed
      * the session to ACCESS_B.
      *
      * In that case:
      *
      * ❌ do not refresh again
      * ✅ retry using ACCESS_B
      */
      const currentAccessToken =
        authBridge
          ?.getAccessToken() ??
        null;

      const requestAccessToken =
        request
          .__onsetwayAccessToken ??
        null;

      if (
        currentAccessToken &&
        requestAccessToken &&
        currentAccessToken !==
          requestAccessToken
      ) {
        request.headers =
          AxiosHeaders.from(
            request.headers,
          );

        request.headers.set(
          "Authorization",
          `Bearer ${currentAccessToken}`,
        );

        request.__onsetwayAccessToken =
          currentAccessToken;

        return client.request(
          request,
        );
      }
      try {
        /*
         * All simultaneous 401s receive
         * the same Promise.
         */
        const newAccessToken = await getSingleFlightAccessToken();

        /*
         * null means authentication
         * cannot continue.
         */
        if (!newAccessToken) {
          return Promise.reject(error);
        }

        /*
         * Retry original request using
         * ACCESS_B.
         */
        request.headers = AxiosHeaders.from(request.headers);

        request.headers.set("Authorization", `Bearer ${newAccessToken}`);

        return client.request(request);
      } catch (refreshError) {
        /*
         * Network / temporary refresh
         * failures propagate.
         *
         * Auth package decides whether
         * a refresh failure is terminal.
         */
        return Promise.reject(refreshError);
      }
    },
  );
}

/*
 * ==========================================
 * SINGLE-FLIGHT
 * ==========================================
 */
function getSingleFlightAccessToken(): Promise<string | null> {
  if (!authBridge) {
    return Promise.resolve(null);
  }

  /*
   * Refresh already running.
   *
   * Reuse it.
   */
  if (refreshPromise) {
    return refreshPromise;
  }

  const bridge = authBridge;

  /*
   * FIRST 401 starts the refresh.
   */
  refreshPromise = bridge
    .refreshAccessToken()
    .then((newAccessToken) => {
      /*
       * null means:
       *
       * refresh/session can no longer
       * authenticate this user.
       */
      if (!newAccessToken) {
        bridge.onAuthenticationFailure();
      }

      return newAccessToken;
    })
    .finally(() => {
      /*
       * Future expiration can create
       * a NEW refresh operation.
       */
      refreshPromise = null;
    });

  return refreshPromise;
}
