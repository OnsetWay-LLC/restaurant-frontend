import {
  useState,
} from "react";

import {
  TriangleAlert,
} from "lucide-react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  InfoBanner,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
} from "../../../../lib/server-errors";

import {
  useRestorePosition,
} from "../positions.queries";

import type {
  Position,
} from "../positions.types";

/*
 * ==========================================
 * RESTORE AN ARCHIVED JOB TITLE
 * ==========================================
 *
 * POST /hr/positions/:id/restore
 * (hr.position.update, tenant — archive
 * contract §2). 409 PARENT_POSITION_ARCHIVED
 * { reports_to_position_id }: the title it
 * reports to must come back first — said in
 * the dialog instead of closing it.
 */
export function RestorePositionDialog({
  position,
  titleOf,
  onOpenChange,
}: {
  position: Position;
  titleOf: (positionId: string) => string | undefined;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/hr",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const restore =
    useRestorePosition();

  const [
    blockedBy,
    setBlockedBy,
  ] =
    useState<string | null>(null);

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("positions.restore.title", {
        title: position.title,
      })}
      description={t(
        "positions.restore.description",
      )}
      cancelLabel={t("positions.restore.cancel")}
      confirmLabel={t(
        "positions.restore.confirm",
      )}
      confirmVariant="primary"
      confirmDisabled={blockedBy !== null}
      onConfirm={async () => {
        await restore.mutateAsync(
          position.id,
        );

        toast.success(
          t("positions.restore.success", {
            title: position.title,
          }),
        );
      }}
      onConfirmError={(error) => {
        const apiError =
          toApiError(error);

        if (apiError.code === "PARENT_POSITION_ARCHIVED") {
          const parentId =
            apiError.data.reports_to_position_id;

          setBlockedBy(
            (typeof parentId === "string"
              ? titleOf(parentId)
              : undefined) ??
              (position.reportsToId
                ? titleOf(position.reportsToId)
                : undefined) ??
              "—",
          );

          return;
        }

        const mapped =
          mapServerError(
            error,
          );

        toast.error(
          tErrors(
            mapped.alert?.messageKey ??
              "server.GENERIC",
            mapped.alert?.values,
          ),
        );
      }}
    >
      {blockedBy !== null && (
        <InfoBanner
          tone="warning"
          icon={<TriangleAlert />}
          title={t("positions.restore.parentTitle", {
            parent: blockedBy,
          })}
          description={t("positions.restore.parentHint", {
            parent: blockedBy,
          })}
        />
      )}
    </ConfirmDialog>
  );
}
