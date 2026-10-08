import {
  useTranslation,
} from "@onsetway/i18n";

import {
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
} from "./server-errors";

/*
 * A Backend error from a dialog (no form to
 * show it in) → a red toast in the user's
 * language.
 */
export function useErrorToast() {
  const {
    t,
  } =
    useTranslation(
      "errors",
    );

  return (error: unknown) => {
    const mapped =
      mapServerError(error);

    toast.error(
      t(
        mapped.alert?.messageKey ??
          mapped.field?.messageKey ??
          "server.GENERIC",
        mapped.alert?.values,
      ),
    );
  };
}
