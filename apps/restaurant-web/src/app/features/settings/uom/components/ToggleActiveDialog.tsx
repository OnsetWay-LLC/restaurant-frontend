import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
} from "../../../../lib/server-errors";

/*
 * ==========================================
 * TURN A UNIT / CATEGORY ON OR OFF
 * ==========================================
 *
 * PATCH { is_active } (UOM §3.3, §4.3).
 * Turned-off units stay on old records but
 * can't be picked for new items or units.
 * Mounted per opening.
 */
export function ToggleActiveDialog({
  kind,
  name,
  isActive,
  onToggle,
  onOpenChange,
}: {
  kind: "unit" | "category";
  name: string;

  /*
   * Current state (the dialog flips it).
   */
  isActive: boolean;

  onToggle: (next: boolean) => Promise<unknown>;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/uom",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const action =
    isActive
      ? "deactivate"
      : "activate";

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t(`toggle.${kind}.${action}Title`, {
        name,
      })}
      description={t(
        `toggle.${kind}.${action}Description`,
      )}
      cancelLabel={t("common.cancel")}
      confirmLabel={t(
        `toggle.${action}`,
      )}
      confirmLoadingLabel={t(
        "common.saving",
      )}
      confirmVariant={
        isActive
          ? "destructive"
          : "primary"
      }
      onConfirm={async () => {
        await onToggle(!isActive);

        toast.success(
          t(`toggle.${action}d`, {
            name,
          }),
        );
      }}
      onConfirmError={(error) => {
        const mapped =
          mapServerError(error);

        toast.error(
          tErrors(
            mapped.alert?.messageKey ??
              "server.GENERIC",
            mapped.alert?.values,
          ),
        );
      }}
    />
  );
}
