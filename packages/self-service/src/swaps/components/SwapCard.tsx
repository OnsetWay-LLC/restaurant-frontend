import type {
  ReactNode,
} from "react";

import {
  ArrowLeftRight,
  Hourglass,
  UserRoundCheck,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  StatusBadge,
  useLinkedItem,
} from "@onsetway/ui";

import {
  formatBranchTime,
} from "@onsetway/app-kit";

import {
  formatDay,
} from "@onsetway/app-kit";

import {
  useBranchZone,
} from "../../zone-context";

import {
  expiresIn,
  isPendingSwap,
  SWAP_TONE,
} from "../swap-logic";

import type {
  ShiftSwap,
  SwapShift,
} from "../swaps.types";

/*
 * ==========================================
 * SWAP CARD
 * ==========================================
 *
 * One request: who gives which shift, to whom,
 * and what they give back (exchange) or not
 * (cover); its status, time left while
 * pending, the reason, why it was rejected;
 * buttons come from the screen.
 */
export function SwapCard({
  swap,
  actions,
  note,
  linked = false,
}: {
  swap: ShiftSwap;
  actions?: ReactNode;
  note?: ReactNode;
  /*
   * Opened from a notification: scrolled to and
   * highlighted.
   */
  linked?: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const zone =
    useBranchZone(swap.branchId);

  const mark =
    useLinkedItem(linked);

  const left =
    isPendingSwap(swap.status)
      ? expiresIn(swap.expiresAt)
      : null;

  const shift = (value: SwapShift) => (
    <span className="block">
      <span className="block font-medium text-fg">
        {formatDay(value.workDate, locale, {
          weekday: "short",
          day: "numeric",
          month: "short",
        })}
      </span>
      <span className="block type-caption text-fg-secondary">
        <bdi>{value.name}</bdi> ·{" "}
        <span className="tabular-nums">
          {formatBranchTime(value.startAt, zone, locale)} – {formatBranchTime(value.endAt, zone, locale)}
        </span>
      </span>
    </span>
  );

  return (
    <li
      ref={mark.ref}
      className={`space-y-3 rounded-card border border-border bg-surface p-4 shadow-xs dark:shadow-none ${mark.className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={SWAP_TONE[swap.status]}>
            {t(`swaps.statuses.${swap.status}`)}
          </StatusBadge>
          <span className="inline-flex items-center gap-1 type-caption text-fg-secondary">
            {swap.kind === "exchange" ? (
              <ArrowLeftRight
                aria-hidden="true"
                className="size-3.5"
              />
            ) : (
              <UserRoundCheck
                aria-hidden="true"
                className="size-3.5"
              />
            )}
            {t(`swaps.kinds.${swap.kind}`)}
          </span>
        </div>
        {left && (
          <span className="inline-flex items-center gap-1 type-caption text-warning">
            <Hourglass
              aria-hidden="true"
              className="size-3.5"
            />
            {left === "expired"
              ? t("swaps.expiring.now")
              : t(`swaps.expiring.${left.unit}`, {
                  count: left.value,
                })}
          </span>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-input bg-surface-muted p-3">
          <p className="mb-1 type-caption text-fg-muted">
            {t("swaps.card.gives", {
              name: swap.requester.name,
            })}
          </p>
          {shift(swap.requesterShift)}
        </div>
        <div className="rounded-input bg-surface-muted p-3">
          <p className="mb-1 type-caption text-fg-muted">
            {swap.targetShift
              ? t("swaps.card.givesBack", {
                  name: swap.target.name,
                })
              : t("swaps.card.covers", {
                  name: swap.target.name,
                })}
          </p>
          {swap.targetShift ? (
            shift(swap.targetShift)
          ) : (
            <span className="type-body-sm text-fg-secondary">
              {t("swaps.card.nothingBack")}
            </span>
          )}
        </div>
      </div>

      {swap.reason && (
        <p
          dir="auto"
          className="type-body-sm text-fg-secondary"
        >
          {swap.reason}
        </p>
      )}

      {swap.status === "rejected" && swap.rejectionReason && (
        <p className="type-caption text-danger">
          {t("corrections.rejectedBecause", {
            reason: swap.rejectionReason,
          })}
        </p>
      )}

      {(actions || note) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <span className="type-caption text-fg-muted">
            {note}
          </span>
          <div className="flex flex-wrap gap-2">
            {actions}
          </div>
        </div>
      )}
    </li>
  );
}
