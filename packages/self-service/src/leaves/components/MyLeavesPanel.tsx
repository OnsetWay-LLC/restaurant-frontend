import {
  useState,
  type ReactNode,
} from "react";

import {
  CalendarPlus,
  ClockPlus,
  History,
} from "lucide-react";

import {
  useSearchParams,
} from "react-router-dom";

import {
  todayDay,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  SectionCard,
  SegmentedControl,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  canCancelMine,
} from "../leave-logic";

import {
  useCancelLeave,
  useMyBalances,
  useMyLeaveRequests,
  useMyShortLeaves,
} from "../leaves.queries";

import type {
  LeaveKind,
} from "../leaves.api";

import {
  BalancesGrid,
  LeaveRequestCard,
  ShortLeaveCard,
} from "./leave-ui";

import {
  LedgerSheet,
} from "./LedgerSheet";

import {
  LeaveRequestSheet,
} from "./LeaveRequestSheet";

import {
  ShortLeaveSheet,
} from "./ShortLeaveSheet";

const MY_LIMIT = 50;

type View = "leaves" | "short" | "swaps" | "discipline" | "reviews";

/*
 * ==========================================
 * MY REQUESTS («My account»)
 * ==========================================
 *
 * The employee's hub for every request:
 *
 * 1. My leave balance this year (GET /me/
 *    leave-balances) + its history
 * 2. "Ask for a leave" / "Ask for a short
 *    leave"
 * 3. Tabs: Leaves · Short leaves · Shift swaps
 *    (?view=), each request with its status,
 *    the rejection reason, and Cancel while
 *    it's still waiting
 *
 * swaps: the shift-swap list (rendered by the
 * page, it has its own rules).
 * reviews: my performance reviews (read +
 * acknowledge).
 * discipline: my penalties & incentives
 * (read only).
 */
export function MyLeavesPanel({
  swaps,
  discipline,
  reviews,
}: {
  swaps?: ReactNode;
  discipline?: ReactNode;
  reviews?: ReactNode;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const showError =
    useErrorToast();

  const [
    params,
    setParams,
  ] =
    useSearchParams();

  /*
   * Leaves and short leaves are every linked
   * employee's own (HR Self-Service §3.3–3.4):
   * no role permission decides the tabs.
   */
  const views: View[] = [
    "leaves",
    "short",
    ...(swaps ? (["swaps"] as const) : []),
    ...(discipline ? (["discipline"] as const) : []),
    ...(reviews ? (["reviews"] as const) : []),
  ];

  const asked =
    params.get("view") as View | null;

  const view: View =
    views.find((entry) => entry === asked) ?? "leaves";

  const year =
    Number(todayDay().slice(0, 4));

  const balances =
    useMyBalances(year);

  const leaves =
    useMyLeaveRequests({ page: 1, limit: MY_LIMIT }, view === "leaves");

  const shorts =
    useMyShortLeaves({ page: 1, limit: MY_LIMIT }, view === "short");

  const cancel =
    useCancelLeave();

  const [
    asking,
    setAsking,
  ] =
    useState<LeaveKind | null>(null);

  const [
    cancelling,
    setCancelling,
  ] =
    useState<{ kind: LeaveKind; id: string } | null>(null);

  const [
    ledgerOpen,
    setLedgerOpen,
  ] =
    useState(false);

  const cancelButton = (kind: LeaveKind, id: string) => (
    <Button
      size="sm"
      variant="outline"
      onClick={() => setCancelling({ kind, id })}
    >
      {t("card.cancel")}
    </Button>
  );

  const list = (loading: boolean, empty: boolean, children: ReactNode) =>
    loading ? (
      <Skeleton className="h-40 w-full rounded-[1.25rem]" />
    ) : empty ? (
      <p className="rounded-2xl bg-surface-muted px-4 py-8 text-center type-body-sm text-fg-secondary">
        {t("mine.empty")}
      </p>
    ) : (
      <ul className="grid gap-3 lg:grid-cols-2">{children}</ul>
    );

  return (
    <div className="space-y-5">
      <SectionCard
        title={t("balances.myTitle", { year })}
        icon={<CalendarPlus />}
        actions={
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setLedgerOpen(true)}
          >
            <History
              aria-hidden="true"
              className="size-4"
            />
            {t("ledger.open")}
          </Button>
        }
      >
        <BalancesGrid
          balances={balances.data ?? []}
          loading={balances.isPending}
        />
      </SectionCard>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          size="lg"
          className="rounded-2xl"
          onClick={() => setAsking("leave")}
        >
          <CalendarPlus
            aria-hidden="true"
            className="size-5"
          />
          {t("mine.askLeave")}
        </Button>
        <Button
          size="lg"
          variant="outline"
          className="rounded-2xl"
          onClick={() => setAsking("short")}
        >
          <ClockPlus
            aria-hidden="true"
            className="size-5"
          />
          {t("mine.askShort")}
        </Button>
      </div>

      {views.length > 1 && (
        <div className="w-full overflow-x-auto sm:w-auto">
          <SegmentedControl
            aria-label={t("mine.views")}
            dir={i18n.dir()}
            size="sm"
            value={view}
            onValueChange={(next) =>
              setParams(
                (current) => {
                  const copy = new URLSearchParams(current);

                  copy.set("view", next);

                  return copy;
                },
                { replace: true },
              )
            }
            options={views.map((entry) => ({
              value: entry,
              label: t(`mine.tabs.${entry}`),
            }))}
          />
        </div>
      )}

      {view === "leaves" &&
        list(
          leaves.isPending,
          (leaves.data?.items.length ?? 0) === 0,
          (leaves.data?.items ?? []).map((row) => (
            <LeaveRequestCard
              key={row.id}
              row={row}
              actions={canCancelMine(row.status) ? cancelButton("leave", row.id) : undefined}
            />
          )),
        )}

      {view === "short" &&
        list(
          shorts.isPending,
          (shorts.data?.items.length ?? 0) === 0,
          (shorts.data?.items ?? []).map((row) => (
            <ShortLeaveCard
              key={row.id}
              row={row}
              actions={canCancelMine(row.status) ? cancelButton("short", row.id) : undefined}
            />
          )),
        )}

      {view === "swaps" && swaps}

      {view === "discipline" && discipline}

      {view === "reviews" && reviews}

      {asking === "leave" && (
        <LeaveRequestSheet
          onOpenChange={(open) => {
            if (!open) setAsking(null);
          }}
        />
      )}

      {asking === "short" && (
        <ShortLeaveSheet
          onOpenChange={(open) => {
            if (!open) setAsking(null);
          }}
        />
      )}

      {cancelling && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) setCancelling(null);
          }}
          title={t("mine.cancelTitle")}
          description={t("mine.cancelDescription")}
          cancelLabel={t("mine.keep")}
          confirmLabel={t("card.cancel")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await cancel.mutateAsync(cancelling);
            toast.success(t("mine.cancelled"));
            setCancelling(null);
          }}
          onConfirmError={showError}
        />
      )}

      {ledgerOpen && (
        <LedgerSheet
          year={year}
          onOpenChange={setLedgerOpen}
        />
      )}
    </div>
  );
}
