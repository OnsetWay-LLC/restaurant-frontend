import {
  z,
} from "zod";

import {
  PASSWORD_MIN_LENGTH,
  passwordLowercasePattern,
  passwordNumberPattern,
  passwordSpecialCharacterPattern,
  passwordUppercasePattern,
} from "../utils";

/*
 * ==========================================
 * CHANGE PASSWORD (My Account)
 * ==========================================
 *
 * Contract v1.2 §4: new password = 8+ chars,
 * upper + lower + number + symbol, and
 * different from the current one.
 * confirmPassword is Frontend-only.
 *
 * Messages are keys in the "validation"
 * namespace.
 */
export const changePasswordSchema =
  z
    .object({
      currentPassword:
        z
          .string()
          .min(1, "auth.currentPasswordRequired"),

      newPassword:
        z
          .string()
          .min(1, "auth.newPasswordRequired")
          .min(PASSWORD_MIN_LENGTH, "auth.passwordMinLength")
          .regex(passwordUppercasePattern, "auth.passwordUppercase")
          .regex(passwordLowercasePattern, "auth.passwordLowercase")
          .regex(passwordNumberPattern, "auth.passwordNumber")
          .regex(passwordSpecialCharacterPattern, "auth.passwordSpecialCharacter"),

      confirmPassword:
        z
          .string()
          .min(1, "auth.confirmPasswordRequired"),
    })
    .superRefine((values, context) => {
      if (
        values.newPassword.length > 0 &&
        values.newPassword === values.currentPassword
      ) {
        context.addIssue({
          code: "custom",
          path: ["newPassword"],
          message: "auth.passwordSameAsCurrent",
        });
      }

      /*
       * Empty confirm already has its own
       * "required" message.
       */
      if (
        values.confirmPassword.length > 0 &&
        values.newPassword !== values.confirmPassword
      ) {
        context.addIssue({
          code: "custom",
          path: ["confirmPassword"],
          message: "auth.passwordsDoNotMatch",
        });
      }
    });

export type ChangePasswordFormValues =
  z.infer<
    typeof changePasswordSchema
  >;
