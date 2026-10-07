import {
  useTranslation,
} from "@onsetway/i18n";

import {
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
} from "../../../lib/server-errors";

/*
 * A Backend error as one toast (dialogs).
 */
export function useAccountingErrorToast() {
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
          "server.GENERIC",
        mapped.alert?.values,
      ),
    );
  };
}
