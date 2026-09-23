/*
 * ==========================================
 * LEGACY MFA METHOD
 * ==========================================
 *
 * Temporary compatibility type.
 *
 * الـMFA الجديدة رح تكون Email OTP فقط.
 *
 * لكن MfaChallengePage القديمة
 * ما زالت موجودة خلال Migration
 * وتعتمد على هذه القيم.
 *
 * بعد نقل الـroute إلى MfaVerifyPage
 * وحذف Legacy MFA،
 * نحذف هذا الملف بالكامل.
 */
export type MfaMethod =
  | "totp"
  | "email"
  | "sms";