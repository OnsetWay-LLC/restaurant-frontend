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

export const resetPasswordSchema =
  z
    .object({
      password:
        z
          .string()
          .min(
            1,
            "auth.newPasswordRequired",
          )
          .min(
            PASSWORD_MIN_LENGTH,
            "auth.passwordMinLength",
          )
          .regex(
            passwordUppercasePattern,
            "auth.passwordUppercase",
          )
          .regex(
            passwordLowercasePattern,
            "auth.passwordLowercase",
          )
          .regex(
            passwordNumberPattern,
            "auth.passwordNumber",
          )
          .regex(
            passwordSpecialCharacterPattern,
            "auth.passwordSpecialCharacter",
          ),

      confirmPassword:
        z
          .string()
          .min(
            1,
            "auth.confirmPasswordRequired",
          ),
    })
    .superRefine(
      (
        values,
        context,
      ) => {
        /*
         * إذا Confirm Password فاضية،
         * عندها error خاص فيها أصلًا.
         *
         * ما بدنا نعرض:
         *
         * Required
         * +
         * Passwords don't match
         *
         * بنفس الوقت.
         */
        if (
          values
            .confirmPassword
            .length === 0
        ) {
          return;
        }

        if (
          values.password !==
          values.confirmPassword
        ) {
          context.addIssue({
            code:
              "custom",

            path: [
              "confirmPassword",
            ],

            message:
              "auth.passwordsDoNotMatch",
          });
        }
      },
    );

export type ResetPasswordFormValues =
  z.infer<
    typeof resetPasswordSchema
  >;