import {
  useState,
  type BaseSyntheticEvent,
} from "react";

import {
  mapServerError,
  type FormAlert,
} from "../../../../lib/server-errors";

/*
 * Submit for the transfer sheets whose fields
 * are a table of lines (not one form schema):
 * spinner while saving, the server's message
 * in the sheet's alert box on failure.
 */
export function useSheetSubmit() {
  const [
    alert,
    setAlert,
  ] =
    useState<FormAlert | null>(null);

  const [
    isSubmitting,
    setSubmitting,
  ] =
    useState(false);

  const submit =
    (run: () => Promise<void>) =>
      async (event?: BaseSyntheticEvent) => {
        event?.preventDefault();
        setAlert(null);
        setSubmitting(true);

        try {
          await run();
        } catch (error) {
          setAlert(
            mapServerError(error).alert ?? {
              messageKey: "server.GENERIC",
            },
          );
        } finally {
          setSubmitting(false);
        }
      };

  return {
    alert,
    setAlert,
    isSubmitting,
    submit,
  };
}
