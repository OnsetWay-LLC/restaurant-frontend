import {
  useState,
} from "react";

import {
  TriangleAlert,
} from "lucide-react";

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
  positionInUse,
} from "../position-logic";

import {
  useUpdatePosition,
} from "../positions.queries";

import type {
  Position,
} from "../positions.types";

/*
 * ==========================================
 * STOP / REACTIVATE A POSITION
 * ==========================================
 *
 * PATCH /hr/positions/:id { active }
 * (hr.position.update). A position with
 * active employees or active positions under
 * it can't be stopped: POSITION_IN_USE says
 * how many — shown in the dialog instead of
 * closing it.
 */
export function PositionStatusDialog({
  position,
  onOpenChange,
}: {
  position: Position;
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

  const update =
    useUpdatePosition();

  const [
    blocked,
    setBlocked,
  ] =
    useState<{ employees: number; children: number } | null>(null);

  const stopping =
    position.active;

  const action =
    stopping
      ? "stop"
      : "activate";

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t(`positions.status.${action}.title`, {
        title: position.title,
      })}
      description={t(
        `positions.status.${action}.description`,
      )}
      cancelLabel={t("positions.status.cancel")}
      confirmLabel={t(
        `positions.status.${action}.confirm`,
      )}
      confirmVariant={
        stopping
          ? "destructive"
          : "primary"
      }
      confirmDisabled={Boolean(
        blocked,
      )}
      onConfirm={async () => {
        await update.mutateAsync({
          positionId: position.id,
          body: {
            active: !stopping,
          },
        });

        toast.success(
          t(`positions.status.${action}.success`, {
            title: position.title,
          }),
        );
      }}
      onConfirmError={(error) => {
        const inUse =
          positionInUse(error);

        if (inUse) {
          setBlocked(inUse);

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
      {blocked && (
        <InfoBanner
          tone="warning"
          icon={<TriangleAlert />}
          title={t("positions.status.inUse.title")}
          description={[
            blocked.employees > 0
              ? t("positions.status.inUse.employees", {
                  count: blocked.employees,
                })
              : null,
            blocked.children > 0
              ? t("positions.status.inUse.children", {
                  count: blocked.children,
                })
              : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        />
      )}
    </ConfirmDialog>
  );
}
