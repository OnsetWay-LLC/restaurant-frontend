/*
 * ==========================================
 * FORGOT PASSWORD TYPES
 * ==========================================
 */

/*
 * Request used by Frontend domain layer.
 */
export interface ForgotPasswordRequest {
  email:
    string;
}

/*
 * Generic response.
 *
 * IMPORTANT:
 *
 * Backend intentionally returns the same
 * success response whether the account
 * exists or not.
 *
 * This prevents account enumeration.
 */
export interface ForgotPasswordResult {
  success:
    boolean;

  message:
    string;
}