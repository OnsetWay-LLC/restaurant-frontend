import {
  useState,
} from "react";

import {
  CalendarClock,
  ChevronDown,
  HandCoins,
  Lock,
  Plus,
  Wallet,
} from "lucide-react";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  InfoBanner,
  Skeleton,
  StatTile,
  toast,
} from "@onsetway/ui";

import {
  canCancelMyAdvance,
  isOpenAdvance,
} from "../advance-logic";

import {
  useDecideAdvance,
  useMyAdvanceSummary,
  useMyAdvances,
} from "../advances.queries";

import type {
  Advance,
} from "../advances.types";

import {
  AdvanceCard,
  formatAdvanceAmount,
  InstallmentsTable,
  monthText,
  useAdvanceLocale,
} from "./advance-ui";

import {
  RequestAdvanceSheet,
} from "./RequestAdvanceSheet";

const MY_LIMIT = 50;

/*
 * ==========================================
 * MY ADVANCES («My account»)
 * ==========================================
 *
 * GET /employee-advances/me/requests (with the
 * schedule and the repayments).
 *
 * - "Ask for an advance": off while one is
 *   still open (waiting or approved), with why
 * - Each advance: status, how it's paid back,
 *   repaid so far, the installments (open /
 *   close), Cancel while it waits
 * - W3 §3: what's still owed and the next
 *   installment (GET …/me/summary), when
 *   something is owed
 */
export function MyAdvancesPanel() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/advances",
    );

  const showError =
    useErrorToast();

  /*
   * Any linked employee asks for their own
   * advance (HR Self-Service §3.6).
   */
  const query =
    useMyAdvances({ page: 1, limit: MY_LIMIT });

  const decide =
    useDecideAdvance();

  const summary =
    useMyAdvanceSummary();

  const locale =
    useAdvanceLocale();

  const owed =
    summary.data && (summary.data.openAdvances > 0 || summary.data.remaining > 0) ? summary.data : null;

  const [
    asking,
    setAsking,
  ] =
    useState(false);

  const [
    cancelling,
    setCancelling,
  ] =
    useState<Advance | null>(null);

  const [
    expanded,
    setExpanded,
  ] =
    useState<string | null>(null);

  const rows =
    query.data?.items ?? [];

  const open =
    rows.find((advance) => isOpenAdvance(advance.status));

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-[1.25rem] border border-border bg-surface p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:shadow-none">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand-primary [&>svg]:size-5"
          >
            <HandCoins />
          </span>
          <div className="min-w-0">
            <p className="font-semibold text-fg">{t("mine.askTitle")}</p>
            <p className="type-body-sm text-fg-secondary">{t("mine.askHint")}</p>
          </div>
        </div>
        <Button
          size="lg"
          className="rounded-2xl"
          disabled={Boolean(open) || query.isPending}
          onClick={() => setAsking(true)}
        >
          <Plus
            aria-hidden="true"
            className="size-5"
          />
          {t("mine.ask")}
        </Button>
      </div>

      {owed && (
        <div className="grid gap-3 sm:grid-cols-3">
          <StatTile
            icon={<HandCoins />}
            label={t("mine.summary.open")}
            value={owed.openAdvances}
          />
          <StatTile
            tone={owed.remaining > 0 ? "warning" : "neutral"}
            icon={<Wallet />}
            label={t("mine.summary.remaining")}
            value={formatAdvanceAmount(owed.remaining, locale)}
          />
          <StatTile
            icon={<CalendarClock />}
            label={t("mine.summary.next")}
            value={
              owed.next ? (
                <span className="inline-flex flex-wrap items-baseline gap-x-1.5">
                  <span className="tabular-nums">{formatAdvanceAmount(owed.next.amount, locale)}</span>
                  {owed.next.month && <span className="type-caption font-medium text-fg-muted">{monthText(owed.next.month, locale)}</span>}
                </span>
              ) : (
                "—"
              )
            }
          />
        </div>
      )}

      {open && (
        <InfoBanner
          tone="neutral"
          icon={<Lock />}
          title={t("mine.openTitle", { number: open.number })}
          description={t("mine.openHint")}
        />
      )}

      {query.isPending ? (
        <Skeleton className="h-40 w-full rounded-[1.25rem]" />
      ) : query.isError ? (
        <ErrorState
          title={t("mine.error")}
          onRetry={() => {
            void query.refetch();
          }}
          retryLabel={t("mine.retry")}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={
            <HandCoins
              aria-hidden="true"
              className="size-6"
            />
          }
          title={t("mine.empty")}
          description={t("mine.emptyHint")}
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((advance) => (
            <AdvanceCard
              key={advance.id}
              advance={advance}
              actions={
                canCancelMyAdvance(advance.status) ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setCancelling(advance)}
                  >
                    {t("mine.cancel")}
                  </Button>
                ) : undefined
              }
            >
              {advance.lines.length > 0 && (
                <div className="space-y-3">
                  <button
                    type="button"
                    aria-expanded={expanded === advance.id}
                    onClick={() => setExpanded((current) => (current === advance.id ? null : advance.id))}
                    className="inline-flex items-center gap-1 rounded-full px-2 py-1 type-caption font-semibold text-brand-primary hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                  >
                    {t("mine.installments", { count: advance.lines.length })}
                    <ChevronDown
                      aria-hidden="true"
                      className={`size-3.5 transition-transform ${expanded === advance.id ? "rotate-180" : ""}`}
                    />
                  </button>
                  {expanded === advance.id && <InstallmentsTable lines={advance.lines} />}
                </div>
              )}
            </AdvanceCard>
          ))}
        </ul>
      )}

      {asking && (
        <RequestAdvanceSheet onOpenChange={setAsking} />
      )}

      {cancelling && (
        <ConfirmDialog
          open
          onOpenChange={(value) => {
            if (!value) setCancelling(null);
          }}
          title={t("mine.cancelTitle", { number: cancelling.number })}
          description={t("mine.cancelDescription")}
          cancelLabel={t("mine.keep")}
          confirmLabel={t("mine.cancel")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await decide.mutateAsync({ id: cancelling.id, action: "cancel" });
            toast.success(t("mine.cancelled"));
            setCancelling(null);
          }}
          onConfirmError={showError}
        />
      )}
    </div>
  );
}
