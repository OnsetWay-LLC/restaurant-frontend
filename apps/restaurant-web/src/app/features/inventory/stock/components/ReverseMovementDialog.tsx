import {
  ArrowRight,
} from "lucide-react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  formatDateTime,
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  toast,
} from "@onsetway/ui";

import {
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../../../lib/idempotency";

import {
  mapServerError,
} from "../../../../lib/server-errors";

import {
  MovementTypeBadge,
} from "../../components/inventory-badges";

import {
  formatQty,
  parseQty,
} from "../../inventory-format";

import {
  useCreateMovement,
} from "../stock.queries";

import type {
  Movement,
} from "../stock.types";

/*
 * ==========================================
 * REVERSE A MOVEMENT (correction)
 * ==========================================
 *
 * POST /inventory/movements
 * { reversed_movement_id } only (§4.3) —
 * inv.movement.create, Idempotency-Key.
 *
 * Movements are never edited or deleted: a
 * mistake is undone by an opposite movement,
 * so the history stays true. Each movement
 * can be reversed once. The server checks
 * stock again (reversing a receipt that was
 * already used → INSUFFICIENT_STOCK).
 *
 * Mounted per opening (fresh key).
 */
export function ReverseMovementDialog({
  movement,
  itemName,
  warehouseName,
  locale,
  unit,
  onOpenChange,
  onAlreadyReversed,
}: {
  movement: Movement;
  itemName: string;
  warehouseName: string;
  locale: string;

  /*
   * The item's base unit ("kg").
   */
  unit: string;
  onOpenChange: (open: boolean) => void;

  /*
   * 409 MOVEMENT_ALREADY_REVERSED: the list
   * hides the action for this movement.
   */
  onAlreadyReversed?: (movementId: string) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const createMovement =
    useCreateMovement();

  const {
    key: idempotencyKey,
    renew: renewIdempotencyKey,
  } =
    useIdempotencyKey();

  const qty =
    parseQty(
      movement.qtySigned,
    );

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t(
        "movements.reverse.title",
      )}
      description={t(
        "movements.reverse.description",
      )}
      cancelLabel={t(
        "common.cancel",
      )}
      confirmLabel={t(
        "movements.reverse.confirm",
      )}
      confirmLoadingLabel={t(
        "common.saving",
      )}
      confirmVariant="primary"
      onConfirm={async () => {
        try {
          await createMovement.mutateAsync({
            body: {
              reversed_movement_id:
                movement.id,
            },
            idempotencyKey,
          });
        } catch (error) {
          if (
            !shouldKeepIdempotencyKey(
              error,
            )
          ) {
            renewIdempotencyKey();
          }

          throw error;
        }

        toast.success(
          t("movements.reverse.success"),
        );
      }}
      onConfirmError={(error) => {
        const mapped =
          mapServerError(
            error,
          );

        if (
          toApiError(error).code ===
          "MOVEMENT_ALREADY_REVERSED"
        ) {
          onAlreadyReversed?.(
            movement.id,
          );
          onOpenChange(false);
        }

        toast.error(
          tErrors(
            mapped.alert?.messageKey ??
              "server.GENERIC",
            mapped.alert?.values,
          ),
        );
      }}
    >
      <div className="space-y-3 rounded-card border border-border bg-surface-muted/50 p-4">
        <div className="flex items-center justify-between gap-3">
          <MovementTypeBadge
            type={movement.type}
          />
          <time className="type-caption text-fg-muted">
            {formatDateTime(
              movement.receivedAt,
              locale,
            )}
          </time>
        </div>

        <p className="type-body-sm text-fg">
          <span className="font-semibold">
            {itemName}
          </span>
          {" · "}
          {warehouseName}
        </p>

        <div className="flex items-center gap-3 type-body font-bold tabular-nums">
          <span
            className={
              qty > 0
                ? "text-success"
                : "text-warning"
            }
          >
            {formatQty(
              qty,
              locale,
              {
                signed: true,
              },
            )}{" "}
            {unit}
          </span>
          <ArrowRight
            aria-hidden="true"
            className="size-4 text-fg-muted rtl:rotate-180"
          />
          <span
            className={
              qty > 0
                ? "text-warning"
                : "text-success"
            }
          >
            {formatQty(
              -qty,
              locale,
              {
                signed: true,
              },
            )}{" "}
            {unit}
          </span>
          <span className="type-caption font-normal text-fg-muted">
            {t("movements.reverse.effect")}
          </span>
        </div>
      </div>
    </ConfirmDialog>
  );
}
