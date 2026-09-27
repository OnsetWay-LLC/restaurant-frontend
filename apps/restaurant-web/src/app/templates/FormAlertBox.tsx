import {
  CircleAlert,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import type {
  FormAlert,
} from "../lib/server-errors";

/*
 * ==========================================
 * FORM ALERT
 * ==========================================
 *
 * A Backend error that belongs to no single
 * field (no permission, plan limit, privilege
 * escalation…), shown at the top of the form
 * and announced to screen readers.
 */
export function FormAlertBox({
  alert,
}: {
  alert: FormAlert | null;
}) {
  const {
    t,
  } =
    useTranslation(
      "errors",
    );

  if (!alert) {
    return null;
  }

  return (
    <div
      role="alert"
      className="
        flex
        gap-3
        rounded-input
        border
        border-danger/25
        bg-danger/10
        px-4
        py-3
        type-body-sm
        text-fg
      "
    >
      <CircleAlert
        aria-hidden="true"
        className="
          mt-0.5
          size-4
          shrink-0
          text-danger
        "
      />

      <div className="min-w-0 space-y-1.5">
        <p className="font-medium">
          {t(
            alert.messageKey,
            alert.values,
          )}
        </p>

        {alert.details &&
          alert.details.length > 0 && (
            <>
              {alert.detailsKey && (
                <p className="text-fg-secondary">
                  {t(alert.detailsKey)}
                </p>
              )}

              <ul className="flex flex-wrap gap-1.5">
                {alert.details.map(
                  (detail) => (
                    <li
                      key={detail}
                      dir="ltr"
                      className="
                        rounded-chip
                        bg-surface
                        px-2
                        py-0.5
                        font-mono
                        type-caption
                        text-fg-secondary
                      "
                    >
                      {detail}
                    </li>
                  ),
                )}
              </ul>
            </>
          )}
      </div>
    </div>
  );
}
