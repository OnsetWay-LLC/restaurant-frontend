import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapAuthApiError,
} from "./auth-error.mapper";

/*
 * ==========================================
 * VERIFY EMAIL (public)
 * ==========================================
 *
 * Email Verification v1.3 §2
 *
 * POST /auth/verify-email { token }
 * No Authorization header.
 *
 * 200 { success, email }
 * 400 INVALID_OR_EXPIRED_VERIFICATION_TOKEN
 *     (wrong, expired after 24h, already
 *     used, or replaced by a newer link)
 *
 * Every link works ONCE. React StrictMode
 * runs effects twice in development, and a
 * second request would answer 400 and hide
 * the real result. So one request per token
 * per page load: later calls get the same
 * promise. A failed network attempt is
 * forgotten, so "Try again" really retries.
 */
export interface VerifyEmailResult {
  email: string;
}

interface VerifyEmailApiResponse {
  success: boolean;

  email: string;
}

const inFlight =
  new Map<string, Promise<VerifyEmailResult>>();

export function verifyEmail(
  token: string,
): Promise<VerifyEmailResult> {
  const existing =
    inFlight.get(token);

  if (existing) {
    return existing;
  }

  const request =
    getApiClient()
      .post<VerifyEmailApiResponse>(
        "/auth/verify-email",
        {
          token,
        },
      )
      .then(({ data }) => ({
        email: data.email,
      }))
      .catch((error: unknown) => {
        const authError =
          mapAuthApiError(error);

        if (
          authError.code ===
          "NETWORK_ERROR"
        ) {
          inFlight.delete(token);
        }

        throw authError;
      });

  inFlight.set(
    token,
    request,
  );

  return request;
}

/*
 * Tests only.
 */
export function resetVerifyEmailRequests(): void {
  inFlight.clear();
}
