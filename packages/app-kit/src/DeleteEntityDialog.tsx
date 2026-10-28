import {
  useState,
  type ReactNode,
} from "react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  DeleteDialog,
  toast,
} from "@onsetway/ui";

import {
  deleteBlockersOf,
  deleteOutcomeOf,
  type DeleteBlockerInfo,
  type DeleteOutcome,
  type DeleteResultDto,
} from "./delete-action";

import {
  mapServerError,
} from "./server-errors";

export interface DeleteEntityDialogProps {
  open: boolean;

  onOpenChange: (open: boolean) => void;

  /*
   * Shown in quotes: «Khalda store».
   */
  name: string;

  /*
   * What else happens, in this screen's words
   * (e.g. "Their sessions end"). Optional.
   */
  description?: ReactNode;

  /*
   * Hide the "deleted / archived" box (e.g. a
   * supply link explains its own result).
   */
  hideOutcomes?: boolean;

  request: () => Promise<DeleteResultDto>;

  /*
   * After success (the toast is shown here).
   */
  onDone?: (outcome: DeleteOutcome) => void;

  /*
   * A link to fix a reason ("Open warehouses").
   */
  blockerAction?: (blocker: DeleteBlockerInfo) => ReactNode;

  /*
   * Override the success toasts.
   */
  successMessage?: (outcome: DeleteOutcome) => string;
}

/*
 * The delete dialog wired to the server: asks,
 * sends DELETE, says what happened (deleted /
 * archived), or lists why it can't go yet.
 *
 * Mount it when opened.
 */
export function DeleteEntityDialog({
  open,
  onOpenChange,
  name,
  description,
  hideOutcomes = false,
  request,
  onDone,
  blockerAction,
  successMessage,
}: DeleteEntityDialogProps) {
  const {
    t,
  } =
    useTranslation(
      "common",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const [
    blockers,
    setBlockers,
  ] =
    useState<DeleteBlockerInfo[]>([]);

  return (
    <DeleteDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("delete.title", { name })}
      description={description ?? t("delete.description")}
      outcomes={
        hideOutcomes
          ? undefined
          : {
              deleted: t("delete.outcomes.deleted"),
              archived: t("delete.outcomes.archived"),
            }
      }
      blockersTitle={t("delete.blockedTitle")}
      blockers={blockers.map((blocker, index) => ({
        id: `${blocker.key}-${index}`,
        label: t(`delete.blockers.${blocker.key}`, {
          count: blocker.count ?? 1,
          ...blocker.values,
        }),
        action: blockerAction?.(blocker),
      }))}
      cancelLabel={t("actions.cancel")}
      confirmLabel={t("delete.confirm")}
      confirmLoadingLabel={t("delete.deleting")}
      onConfirm={async () => {
        const result = await request();
        const outcome = deleteOutcomeOf(result);

        toast.success(
          successMessage?.(outcome) ??
            t(`delete.success.${outcome}`, { name }),
        );

        onDone?.(outcome);
      }}
      onConfirmError={(error) => {
        const found = deleteBlockersOf(error);

        if (found) {
          setBlockers(found);
          return;
        }

        const mapped = mapServerError(error);

        toast.error(
          tErrors(
            mapped.alert?.messageKey ??
              mapped.field?.messageKey ??
              "server.GENERIC",
            mapped.alert?.values,
          ),
        );
      }}
    />
  );
}
