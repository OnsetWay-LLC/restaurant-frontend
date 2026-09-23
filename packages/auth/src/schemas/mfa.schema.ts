import {
  z,
} from "zod";

export const mfaCodeSchema =
  z.object({
    code:
      z
        .string()
        .trim()
        .min(
          1,
          "auth.mfaCodeRequired",
        )
        .regex(
          /^\d{6}$/,
          "auth.mfaCodeInvalid",
        ),
  });

export type MfaCodeFormValues =
  z.infer<
    typeof mfaCodeSchema
  >;

export const recoveryCodeSchema =
  z.object({
    recoveryCode:
      z
        .string()
        .trim()
        .min(
          1,
          "auth.recoveryCodeRequired",
        ),
  });

export type RecoveryCodeFormValues =
  z.infer<
    typeof recoveryCodeSchema
  >;