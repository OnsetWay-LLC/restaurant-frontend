import type {
  FieldError,
} from "react-hook-form";

/*
 * Field messages come from two places:
 * - zod rules → an i18n KEY (translate it)
 * - the Backend (useServerForm) → already
 *   translated text (type "server")
 */
export function fieldErrorText(
  error: FieldError | undefined,
  t: (key: string) => string,
): string | undefined {
  if (!error?.message) {
    return undefined;
  }

  return error.type === "server" ? error.message : t(error.message);
}
