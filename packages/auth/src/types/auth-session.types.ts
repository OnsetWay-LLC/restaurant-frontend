import type {
  AuthUser,
} from "./auth-user.types";

export interface AuthSession {
  /*
   * Short-lived token used
   * for authenticated API calls.
   */
  accessToken:
    string;

  /*
   * Used to obtain a new
   * access token.
   *
   * Backend uses refresh-token rotation.
   */
  refreshToken:
    string;

  /*
   * Access-token expiration returned
   * by Backend.
   */
  expiresAt:
    string;

  /*
   * Server-side session identifier.
   */
  sessionId:
    string;

  user:
    AuthUser;
}