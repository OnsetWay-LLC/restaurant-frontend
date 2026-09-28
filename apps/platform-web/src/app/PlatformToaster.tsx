import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Toaster,
} from "@onsetway/ui";

/*
 * toast.success(...) anywhere in
 * platform-web (e.g. "Your password was
 * changed" on /account/security).
 */
export function PlatformToaster() {
  const {
    t,
  } =
    useTranslation(
      "common",
    );

  return (
    <Toaster
      closeLabel={t(
        "overlay.dismissNotification",
      )}
    />
  );
}
