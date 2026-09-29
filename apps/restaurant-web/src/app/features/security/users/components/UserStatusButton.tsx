import {
  Ban,
  RotateCcw,
  UserX,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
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
  useUpdateUser,
} from "../users.queries";

import {
  STATUS_FOR_ACTION,
  type UserDetail,
  type UserStatusAction,
} from "../users.types";

const STATUS_ICON = {
  suspend: Ban,
  reactivate: RotateCcw,
  terminate: UserX,
} as const;

/*
 * ==========================================
 * SUSPEND / REACTIVATE / TERMINATE
 * ==========================================
 *
 * PATCH /security/users/:id { status }
 * (App Access Contract v1.2 §3). A confirm
 * dialog, no reason field (the contract has
 * none).
 *
 * - suspend / terminate: every session of
 *   the user ends right away
 * - terminate is the "delete" (no DELETE)
 * - nobody changes their OWN status: the
 *   profile hides these buttons on your own
 *   account (server: SEC_SELF_STATUS_CHANGE_DENIED)
 * - each opening is one operation: a new
 *   Idempotency-Key, kept only for a retry
 *   after a network failure
 */
export function UserStatusButton({
  user,
  action,
  open,
  onOpenChange,
}: {
  user: Pick<UserDetail, "id" | "fullName">;
  action: UserStatusAction;

  /*
   * Controlled (opened from a row's ⋯ menu):
   * no button is rendered, only the dialog.
   */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/users",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const updateUser =
    useUpdateUser(
      user.id,
    );

  const {
    key: idempotencyKey,
    renew: renewIdempotencyKey,
  } =
    useIdempotencyKey();

  const Icon =
    STATUS_ICON[action];

  const isTerminate =
    action === "terminate";

  const isControlled =
    open !== undefined;

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          renewIdempotencyKey();
        }

        onOpenChange?.(next);
      }}
      trigger={
        isControlled ? undefined : (
        <Button
          variant={
            isTerminate
              ? "ghost"
              : "outline"
          }
          className={
            isTerminate
              ? "text-danger hover:text-danger"
              : undefined
          }
        >
          <Icon
            aria-hidden="true"
            className="size-4"
          />
          {t(
            `status.actions.${action}`,
          )}
        </Button>
        )
      }
      title={t(
        `status.dialogs.${action}.title`,
        {
          name: user.fullName,
        },
      )}
      description={t(
        `status.dialogs.${action}.description`,
      )}
      cancelLabel={t(
        "status.cancel",
      )}
      confirmLabel={t(
        `status.dialogs.${action}.confirm`,
      )}
      confirmLoadingLabel={t(
        "status.saving",
      )}
      confirmVariant={
        action === "reactivate"
          ? "primary"
          : "destructive"
      }
      onConfirm={async () => {
        try {
          await updateUser.mutateAsync({
            body: {
              status:
                STATUS_FOR_ACTION[action],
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
          t(`status.success.${action}`, {
            name: user.fullName,
          }),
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
