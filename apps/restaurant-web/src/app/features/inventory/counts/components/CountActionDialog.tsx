import {
  useState,
} from "react";

import {
  Info,
  TriangleAlert,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  FormField,
  InfoBanner,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  mapServerError,
} from "../../../../lib/server-errors";

import {
  isolate,
} from "../../inventory-format";

import {
  COUNT_REASON_MAX,
  COUNT_REASON_MIN,
  countStats,
  notCountedFromError,
} from "../count-logic";

import {
  useCountAction,
} from "../counts.queries";

import type {
  Count,
} from "../counts.types";

/*
 * ==========================================
 * APPROVE / CANCEL A STOCK COUNT
 * ==========================================
 *
 * POST /inventory/stock-counts/:id/actions/…
 *
 *   approve  (inv.count.approve) — no body.
 *            Every line must be counted
 *            (COUNT_LINES_NOT_COUNTED). Each
 *            difference → an adjustment on
 *            the same shelf and batch + a
 *            journal entry (stock
 *            differences); a full count
 *            unfreezes the warehouse
 *   cancel   (inv.count.create) { reason } —
 *            nothing moves; unfreezes
 *   reverse  (inv.count.approve) { reason } —
 *            a posted count undone: every
 *            adjustment and its entry
 *            reversed (INSUFFICIENT_STOCK if
 *            the stock was used since)
 *
 * Mounted per opening.
 */
export function CountActionDialog({
  count,
  action,
  onOpenChange,
}: {
  count: Count;
  action: "approve" | "cancel" | "reverse";
  onOpenChange: (open: boolean) => void;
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

  const run =
    useCountAction(
      count.id,
    );

  const [
    reason,
    setReason,
  ] =
    useState("");

  const stats =
    countStats(
      count.lines,
    );

  const trimmed =
    reason.trim();

  const valid =
    action === "approve"
      ? stats.notCounted === 0
      : trimmed.length >= COUNT_REASON_MIN &&
        trimmed.length <= COUNT_REASON_MAX;

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t(
        `counts.actions.${action}.title`,
        {
          number: isolate(
            count.number,
          ),
        },
      )}
      description={t(
        action === "approve"
          ? `counts.actions.approve.description.${count.type}`
          : `counts.actions.${action}.description`,
      )}
      cancelLabel={t("common.cancel")}
      confirmLabel={t(
        `counts.actions.${action}.confirm`,
      )}
      confirmLoadingLabel={t(
        "common.saving",
      )}
      confirmVariant={
        action === "approve"
          ? "primary"
          : "destructive"
      }
      confirmDisabled={!valid}
      onConfirm={async () => {
        await run.mutateAsync({
          action,
          reason:
            action === "approve"
              ? undefined
              : trimmed,
        });

        toast.success(
          t(
            `counts.actions.${action}.success`,
            {
              number: isolate(
                count.number,
              ),
            },
          ),
        );
      }}
      onConfirmError={(error) => {
        const missing =
          notCountedFromError(
            error,
          );

        if (missing) {
          toast.error(
            t("counts.actions.approve.notCounted", {
              count: missing,
            }),
          );

          return;
        }

        if (
          action === "reverse" &&
          toApiError(error).code ===
            "INSUFFICIENT_STOCK"
        ) {
          toast.error(
            t("counts.actions.reverse.insufficient"),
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
      {action === "approve" &&
        (stats.notCounted > 0 ? (
          <InfoBanner
            tone="warning"
            icon={<TriangleAlert />}
            title={t(
              "counts.actions.approve.notCounted",
              {
                count:
                  stats.notCounted,
              },
            )}
          />
        ) : (
          <div className="space-y-3">
            <dl className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-card bg-danger/10 px-2 py-2.5">
                <dt className="type-caption text-danger">
                  {t("counts.stats.shortage")}
                </dt>
                <dd className="type-title-sm font-bold tabular-nums text-danger">
                  {stats.shortage}
                </dd>
              </div>
              <div className="rounded-card bg-success/10 px-2 py-2.5">
                <dt className="type-caption text-success">
                  {t("counts.stats.surplus")}
                </dt>
                <dd className="type-title-sm font-bold tabular-nums text-success">
                  {stats.surplus}
                </dd>
              </div>
              <div className="rounded-card bg-surface-muted px-2 py-2.5">
                <dt className="type-caption text-fg-secondary">
                  {t("counts.stats.match")}
                </dt>
                <dd className="type-title-sm font-bold tabular-nums text-fg">
                  {stats.match}
                </dd>
              </div>
            </dl>
            <InfoBanner
              tone="info"
              icon={<Info />}
              title={t(
                "counts.actions.approve.effect",
                {
                  count:
                    stats.shortage +
                    stats.surplus,
                },
              )}
            />
          </div>
        ))}

      {action !== "approve" && (
        <FormField
          id="count-cancel-reason"
          label={t(
            "counts.actions.reason",
          )}
          required
          description={t(
            "counts.actions.reasonHint",
          )}
        >
          <Textarea
            id="count-cancel-reason"
            rows={2}
            maxLength={COUNT_REASON_MAX}
            value={reason}
            autoFocus
            onChange={(event) =>
              setReason(
                event.target.value,
              )
            }
          />
        </FormField>
      )}
    </ConfirmDialog>
  );
}
