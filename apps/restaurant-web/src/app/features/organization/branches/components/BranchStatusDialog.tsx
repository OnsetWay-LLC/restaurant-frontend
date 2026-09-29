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

import {
  useUpdateBranch,
} from "../branches.queries";

import type {
  Branch,
} from "../branches.types";

/*
 * ==========================================
 * DEACTIVATE / ACTIVATE A BRANCH
 * ==========================================
 *
 * PATCH /organization/branches/:id { status }
 * (org.branch.update, §18–19). No delete in
 * the contract: deactivating is the way to
 * close a branch.
 *
 * Opened from the row's ⋯ menu. An inactive
 * branch stays in the list but leaves the
 * header's branch selector (§19) — the dialog
 * says so.
 */
export function BranchStatusDialog({
  branch,
  open,
  onOpenChange,
}: {
  branch: Branch;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/organization",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const update =
    useUpdateBranch(
      branch.id,
    );

  const deactivate =
    branch.status ===
    "active";

  const action =
    deactivate
      ? "deactivate"
      : "activate";

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t(
        `branches.status.${action}.title`,
        {
          name: branch.name,
        },
      )}
      description={t(
        `branches.status.${action}.description`,
      )}
      cancelLabel={t(
        "form.cancel",
      )}
      confirmLabel={t(
        `branches.status.${action}.confirm`,
      )}
      confirmLoadingLabel={t(
        "form.saving",
      )}
      confirmVariant={
        deactivate
          ? "destructive"
          : "primary"
      }
      onConfirm={async () => {
        await update.mutateAsync({
          status:
            deactivate
              ? "inactive"
              : "active",
        });

        toast.success(
          t(
            `branches.status.${action}.success`,
            {
              name: branch.name,
            },
          ),
        );
      }}
      onConfirmError={(error) => {
        const mapped =
          mapServerError(
            error,
          );

        toast.error(
          tErrors(
            mapped.alert
              ?.messageKey ??
              "server.GENERIC",
            mapped.alert
              ?.values,
          ),
        );
      }}
    />
  );
}
