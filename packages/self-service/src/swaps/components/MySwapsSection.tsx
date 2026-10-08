import {
  useState,
} from "react";

import {
  ArrowLeftRight,
  Check,
  X,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  RejectDialog,
} from "../../attendance/components/attendance-ui";

import {
  splitMySwaps,
  swapActions,
} from "../swap-logic";

import {
  useMySwaps,
  useSwapAction,
} from "../swaps.queries";

import type {
  ShiftSwap,
} from "../swaps.types";

import {
  SwapCard,
} from "./SwapCard";

/*
 * ==========================================
 * MY SHIFT SWAPS (My services)
 * ==========================================
 *
 * GET /hr/me/shift-swap-requests — mine and
 * those sent to me, split here:
 *
 * - Waiting for my answer (I'm the colleague):
 *   Accept / Reject (reason)
 * - My requests: status, time left, Cancel
 *   while pending
 * - Others sent to me that are already
 *   answered (history)
 */
export function MySwapsSection({
  myEmployeeId,
}: {
  myEmployeeId: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const showError =
    useErrorToast();

  const query =
    useMySwaps({
      page: 1,
      limit: 50,
    });

  const act =
    useSwapAction();

  const [
    rejecting,
    setRejecting,
  ] =
    useState<ShiftSwap | null>(null);

  const [
    cancelling,
    setCancelling,
  ] =
    useState<ShiftSwap | null>(null);

  const groups =
    splitMySwaps(
      query.data?.items ?? [],
      myEmployeeId,
    );

  const accept = async (swap: ShiftSwap) => {
    try {
      await act.mutateAsync({
        id: swap.id,
        action: "approve-peer",
      });
      toast.success(
        t("swaps.accepted", {
          name: swap.requester.name,
        }),
      );
    } catch (error) {
      showError(error);
    }
  };

  const card = (swap: ShiftSwap) => {
    const can =
      swapActions(
        swap,
        myEmployeeId,
        false,
      );

    return (
      <SwapCard
        key={swap.id}
        swap={swap}
        actions={
          can.acceptAsTarget || can.cancel ? (
            <>
              {can.acceptAsTarget && (
                <Button
                  size="sm"
                  disabled={act.isPending}
                  onClick={() => {
                    void accept(swap);
                  }}
                >
                  <Check
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("swaps.accept")}
                </Button>
              )}
              {can.rejectAsTarget && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setRejecting(swap)
                  }
                >
                  <X
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("swaps.reject")}
                </Button>
              )}
              {can.cancel && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setCancelling(swap)
                  }
                >
                  {t("swaps.cancel")}
                </Button>
              )}
            </>
          ) : undefined
        }
      />
    );
  };

  return (
    <section className="space-y-4 rounded-card border border-border bg-surface p-5 shadow-xs dark:shadow-none">
      <header className="flex items-center gap-2">
        <ArrowLeftRight
          aria-hidden="true"
          className="size-5 text-brand-primary"
        />
        <div>
          <h2 className="flex items-center gap-2 type-body font-semibold text-fg">
            {t("swaps.mine.title")}
            {groups.waitingForMe.length > 0 && (
              <Badge variant="warning">
                {groups.waitingForMe.length}
              </Badge>
            )}
          </h2>
          <p className="type-caption text-fg-secondary">
            {t("swaps.mine.description")}
          </p>
        </div>
      </header>

      {query.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : (
        <>
          {groups.waitingForMe.length > 0 && (
            <div className="space-y-2">
              <h3 className="type-label text-fg">
                {t("swaps.mine.waiting")}
              </h3>
              <ul className="space-y-3">
                {groups.waitingForMe.map(card)}
              </ul>
            </div>
          )}

          <div className="space-y-2">
            <h3 className="type-label text-fg">
              {t("swaps.mine.requests")}
            </h3>
            {groups.mine.length === 0 ? (
              <p className="type-body-sm text-fg-muted">
                {t("swaps.mine.none")}
              </p>
            ) : (
              <ul className="space-y-3">
                {groups.mine.map(card)}
              </ul>
            )}
          </div>

          {groups.others.length > 0 && (
            <div className="space-y-2">
              <h3 className="type-label text-fg">
                {t("swaps.mine.history")}
              </h3>
              <ul className="space-y-3">
                {groups.others.map(card)}
              </ul>
            </div>
          )}
        </>
      )}

      {rejecting && (
        <RejectDialog
          title={t("swaps.rejectTitle", {
            name: rejecting.requester.name,
          })}
          description={t(
            "swaps.rejectDescription",
          )}
          onReject={async (reason) => {
            await act.mutateAsync({
              id: rejecting.id,
              action: "reject",
              reason,
            });
            toast.success(
              t("swaps.rejected"),
            );
            setRejecting(null);
          }}
          onError={showError}
          onOpenChange={(open) => {
            if (!open) {
              setRejecting(null);
            }
          }}
        />
      )}

      {cancelling && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setCancelling(null);
            }
          }}
          title={t("swaps.cancelTitle")}
          description={t(
            "swaps.cancelDescription",
          )}
          cancelLabel={t("reject.cancel")}
          confirmLabel={t("swaps.cancelConfirm")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await act.mutateAsync({
              id: cancelling.id,
              action: "cancel",
            });
            toast.success(
              t("swaps.cancelled"),
            );
            setCancelling(null);
          }}
          onConfirmError={showError}
        />
      )}
    </section>
  );
}
