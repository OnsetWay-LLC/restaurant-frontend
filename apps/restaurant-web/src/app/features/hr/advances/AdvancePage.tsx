import {
  useState,
  type ReactNode,
} from "react";

import {
  ArrowUpRight,
  Banknote,
  CalendarClock,
  CalendarCog,
  CalendarRange,
  CircleDollarSign,
  HandCoins,
  History,
  ListOrdered,
  Route,
  Wallet,
} from "lucide-react";

import {
  Link,
  useParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  InfoBanner,
  SectionCard,
  StatTile,
  Timeline,
  type TimelineItem,
} from "@onsetway/ui";

import {
  ADV,
  AdvanceStatusBadge,
  formatAdvanceAmount,
  InstallmentsTable,
  monthText,
  PAY,
  PLAN_TYPES,
  planText,
  RepaymentProgress,
  useAdvance,
  type Advance,
  type Installment,
  type PlanType,
} from "@onsetway/self-service";

import {
  formatDay,
  todayDay,
} from "../../../lib/calendar-day";

import {
  DetailPageTemplate,
} from "../../../templates/DetailPageTemplate";

import {
  ACC,
} from "../../accounting/accounting-permissions";

import {
  useAdvanceDecisions,
} from "./components/use-advance-decisions";

import {
  useHeadOfficeCan,
} from "../../../lib/use-head-office-can";

import {
  canDeferLine,
  canReschedule,
  isOverdueLine,
} from "./advance-admin-logic";

import {
  usePlanChanges,
} from "./advance-admin.queries";

import type {
  PlanChange,
  PlanSnapshot,
} from "./advance-admin.types";

import {
  AdvanceEligibilityNotice,
} from "./components/AdvanceEligibilityNotice";

import {
  DeferSheet,
} from "./components/PlanChangeSheets";

/*
 * A plan before / after a change, in words
 * (W3 §4 history).
 */
function snapshotText(snapshot: PlanSnapshot | null, t: (key: string, values?: Record<string, unknown>) => string, locale: string): string | null {
  if (!snapshot?.planType || !(PLAN_TYPES as readonly string[]).includes(snapshot.planType)) return null;

  return planText(
    {
      planType: snapshot.planType as PlanType,
      installmentsCount: snapshot.installmentsCount,
      firstDueMonth: snapshot.firstMonth,
      percentOfSalary: snapshot.percentOfSalary,
    },
    t,
    locale,
  );
}

function PlanChangesList({
  changes,
  when,
}: {
  changes: readonly PlanChange[];
  when: (iso: string | null) => string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/advances",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  return (
    <ul className="divide-y divide-table-divider overflow-hidden rounded-card border border-border bg-surface">
      {changes.map((change) => {
        const before =
          snapshotText(change.before, t, locale);

        const after =
          snapshotText(change.after, t, locale);

        return (
          <li
            key={change.id}
            className="space-y-1 px-4 py-3"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-semibold text-fg">{t(`changes.kinds.${change.kind}`)}</p>
              <p className="type-caption text-fg-muted">
                {when(change.at)}
                {change.by && (
                  <>
                    {" · "}
                    <bdi>{change.by}</bdi>
                  </>
                )}
              </p>
            </div>
            {before && (
              <p className="type-body-sm text-fg-secondary">{t("changes.before", { plan: before })}</p>
            )}
            {after && (
              <p className="type-body-sm font-medium text-fg">{t("changes.after", { plan: after })}</p>
            )}
            {change.kind === "defer" && change.after?.months ? (
              <p className="type-body-sm text-fg-secondary">{t("changes.deferredBy", { count: change.after.months })}</p>
            ) : null}
            {change.reason && (
              <p
                dir="auto"
                className="rounded-xl bg-surface-muted px-3 py-2 type-body-sm text-fg-secondary"
              >
                {change.reason}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/*
 * A journal entry the advance made (payout,
 * cash repayment), when you may open entries.
 */
function EntryLink({
  id,
}: {
  id: string | null;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/advances",
    );

  const canView =
    useHeadOfficeCan(ACC.entryView);

  if (!id || !canView) return null;

  return (
    <Link
      to={`/accounting/journal-entries/${id}`}
      className="inline-flex items-center gap-1 type-caption font-semibold text-brand-primary hover:underline"
    >
      {t("detail.openEntry")}
      <ArrowUpRight
        aria-hidden="true"
        className="size-3.5 rtl:-scale-x-100"
      />
    </Link>
  );
}

/*
 * The payroll run that deducted an
 * installment, when you may open runs.
 */
function RunLink({
  id,
}: {
  id: string | null;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/advances",
    );

  const canView =
    useCan(PAY.view);

  if (!id || !canView) return null;

  return (
    <Link
      to={`/hr/payroll/${id}`}
      className="inline-flex items-center gap-1 type-caption font-semibold text-brand-primary hover:underline"
    >
      {t("detail.openRun")}
      <ArrowUpRight
        aria-hidden="true"
        className="size-3.5 rtl:-scale-x-100"
      />
    </Link>
  );
}

/*
 * The advance's path, step by step, with who
 * decided when and the notes.
 */
function pathItems(advance: Advance, t: (key: string, values?: Record<string, unknown>) => string, when: (iso: string | null) => string): TimelineItem[] {
  const rejected = advance.status === "rejected";
  const items: TimelineItem[] = [
    { key: "requested", time: when(advance.createdAt), title: t("path.requested"), tone: "info" },
  ];

  items.push({
    key: "manager",
    time: when(advance.managerDecidedAt),
    title: t("path.manager"),
    meta: advance.managerNote ?? undefined,
    tone: advance.managerDecidedAt ? (rejected && !advance.hrDecidedAt ? "danger" : "success") : "neutral",
  });

  items.push({
    key: "hr",
    time: when(advance.hrDecidedAt),
    title: t("path.hr"),
    meta: advance.hrNote ?? undefined,
    tone: advance.hrDecidedAt ? (rejected ? "danger" : "success") : "neutral",
  });

  if (rejected) {
    items.push({ key: "rejected", time: "", title: t("path.rejected"), meta: advance.rejectionReason ?? undefined, tone: "danger" });

    return items;
  }

  if (advance.status === "cancelled") {
    items.push({ key: "cancelled", time: when(advance.cancelledAt), title: t("path.cancelled"), tone: "neutral" });

    return items;
  }

  items.push({
    key: "disbursed",
    time: when(advance.disbursedAt),
    title: t("path.disbursed"),
    meta: advance.disbursementReference ?? undefined,
    tone: advance.disbursedAt ? "success" : "neutral",
  });

  items.push({
    key: "settled",
    time: when(advance.settledAt),
    title: t("path.settled"),
    tone: advance.settledAt ? "success" : "neutral",
  });

  return items;
}

/*
 * ==========================================
 * ONE ADVANCE — /hr/advances/:advanceId
 * ==========================================
 *
 * GET /employee-advances/requests/:id
 * (hr.advance.view):
 *
 * - Header: ADV-000001, the employee, the
 *   amount, the status, the buttons for the
 *   next step
 * - Summary: amount, repaid, left, the plan;
 *   the path (requested → manager → HR → paid
 *   out → settled) with who and when
 * - Installments: month, expected, paid,
 *   left, status
 * - Repayments: salary deduction or cash,
 *   with their journal entry
 * - W3: outside-the-policy notice (§1), late
 *   installments highlighted (§3), change the
 *   plan / defer one installment and their
 *   history (§4)
 */
export function AdvancePage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/advances",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const {
    advanceId,
  } =
    useParams();

  const query =
    useAdvance(advanceId);

  const advance =
    query.data;

  const decisions =
    useAdvanceDecisions();

  const planPerms = {
    planAmend: useCan(ADV.planAmend),
    installmentDefer: useCan(ADV.installmentDefer),
  };

  const changes =
    usePlanChanges(advanceId, advance?.status === "disbursed" || advance?.status === "settled");

  const [
    deferring,
    setDeferring,
  ] =
    useState<Installment | null>(null);

  const currentMonth =
    todayDay().slice(0, 7);

  const notFound =
    query.isError &&
    (toApiError(query.error).status === 404 || toApiError(query.error).code === "ADVANCE_NOT_FOUND");

  const when = (iso: string | null) =>
    iso ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso)) : "—";

  const money = (value: number) =>
    formatAdvanceAmount(value, locale);

  const paidOut =
    advance ? advance.status === "disbursed" || advance.status === "settled" : false;

  const actions: ReactNode =
    advance ? decisions.actionsFor(advance, "md") : null;

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : notFound ? "notFound" : query.isError || !advance ? "error" : "ready"}
        onRetry={() => {
          void query.refetch();
        }}
        back={{
          to: "/hr/advances",
          label: t("detail.back"),
        }}
        tabsLabel={t("detail.tabsLabel")}
        header={{
          title: advance ? (
            <span className="inline-flex items-baseline gap-2">
              <span className="tabular-nums">{money(advance.amount)}</span>
              <span className="type-body font-medium text-fg-muted">{t("card.amountUnit")}</span>
            </span>
          ) : (
            ""
          ),
          avatarName: advance?.employeeName,
          subtitle: advance ? (
            <span className="inline-flex flex-wrap items-center gap-x-2">
              <Link
                to={`/hr/employees/${advance.employeeId}?tab=advances`}
                className="font-medium text-fg hover:text-brand-primary"
              >
                <bdi>{advance.employeeName}</bdi>
              </Link>
              <span aria-hidden="true">·</span>
              <bdi
                dir="ltr"
                className="font-mono"
              >
                {advance.number}
              </bdi>
            </span>
          ) : undefined,
          status: advance ? <AdvanceStatusBadge status={advance.status} /> : undefined,
          actions: actions ? <div className="flex flex-wrap gap-2">{actions}</div> : undefined,
        }}
        notices={
          advance && (advance.status === "pending_manager" || advance.status === "pending_hr") && (advance.eligibility.status === "not_eligible" || advance.eligibility.status === "overridden") ? (
            <AdvanceEligibilityNotice advance={advance} />
          ) : advance?.status === "rejected" && advance.rejectionReason ? (
            <InfoBanner
              tone="danger"
              icon={<HandCoins />}
              title={t("detail.rejected")}
              description={advance.rejectionReason}
            />
          ) : advance?.status === "settled" ? (
            <InfoBanner
              tone="success"
              icon={<Wallet />}
              title={t("detail.settled")}
            />
          ) : undefined
        }
        tabs={
          advance
            ? [
                {
                  value: "summary",
                  label: t("detail.tabs.summary"),
                  icon: (
                    <CircleDollarSign
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: (
                    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                      <SectionCard
                        title={t("detail.money")}
                        icon={<Banknote />}
                      >
                        <div className="space-y-4">
                          <div className="grid gap-3 sm:grid-cols-3">
                            <StatTile
                              tone="neutral"
                              icon={<HandCoins />}
                              label={t("detail.amount")}
                              value={money(advance.amount)}
                            />
                            <StatTile
                              tone="success"
                              icon={<Wallet />}
                              label={t("detail.repaid")}
                              value={paidOut ? money(advance.amount - advance.remaining) : "—"}
                            />
                            <StatTile
                              tone={paidOut && advance.remaining > 0 ? "warning" : "neutral"}
                              icon={<CircleDollarSign />}
                              label={t("detail.left")}
                              value={paidOut ? money(advance.remaining) : "—"}
                            />
                          </div>
                          {paidOut && <RepaymentProgress advance={advance} />}
                          <dl className="grid gap-3 rounded-2xl bg-surface-muted/50 p-4 type-body-sm sm:grid-cols-2">
                            <div>
                              <dt className="type-caption text-fg-muted">{t("detail.plan")}</dt>
                              <dd className="font-medium text-fg">{planText(advance, t, locale) ?? t("detail.noPlan")}</dd>
                            </div>
                            <div>
                              <dt className="type-caption text-fg-muted">{t("detail.neededBy")}</dt>
                              <dd className="font-medium text-fg">
                                {advance.neededBy ? formatDay(advance.neededBy, locale, { day: "numeric", month: "long", year: "numeric" }) : "—"}
                              </dd>
                            </div>
                            <div className="sm:col-span-2">
                              <dt className="type-caption text-fg-muted">{t("detail.reason")}</dt>
                              <dd
                                dir="auto"
                                className="text-fg"
                              >
                                {advance.reason}
                              </dd>
                            </div>
                            {advance.disbursedAt && (
                              <div className="sm:col-span-2">
                                <dt className="type-caption text-fg-muted">{t("detail.paidOut")}</dt>
                                <dd className="flex flex-wrap items-center gap-x-3 text-fg">
                                  <span>{when(advance.disbursedAt)}</span>
                                  {advance.disbursementReference && <span dir="auto">{advance.disbursementReference}</span>}
                                  <EntryLink id={advance.disbursementEntryId} />
                                </dd>
                              </div>
                            )}
                          </dl>
                        </div>
                      </SectionCard>

                      <SectionCard
                        title={t("detail.path")}
                        icon={<Route />}
                      >
                        <Timeline items={pathItems(advance, t, when)} />
                      </SectionCard>
                    </div>
                  ),
                },
                {
                  value: "installments",
                  label: t("detail.tabs.installments"),
                  count: advance.lines.length,
                  icon: (
                    <ListOrdered
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: (
                    <div className="space-y-3">
                      {advance.firstDueMonth && (
                        <p className="inline-flex items-center gap-1.5 type-body-sm text-fg-secondary">
                          <CalendarRange
                            aria-hidden="true"
                            className="size-4"
                          />
                          {t("detail.firstDue", { month: monthText(advance.firstDueMonth, locale) })}
                        </p>
                      )}
                      <InstallmentsTable
                        lines={advance.lines}
                        renderRun={(id) => <RunLink id={id} />}
                        isOverdue={advance.status === "disbursed" ? (line) => isOverdueLine(line, currentMonth) : undefined}
                        renderAction={
                          planPerms.installmentDefer && advance.status === "disbursed"
                            ? (line) =>
                                canDeferLine(advance, line, planPerms, decisions.isOwn(advance)) ? (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setDeferring(line)}
                                  >
                                    <CalendarClock
                                      aria-hidden="true"
                                      className="size-4"
                                    />
                                    {t("defer.open")}
                                  </Button>
                                ) : null
                            : undefined
                        }
                      />
                      <p className="type-caption text-fg-muted">{t("detail.payrollNote")}</p>
                    </div>
                  ),
                },
                ...(paidOut
                  ? [
                      {
                        value: "changes",
                        label: t("changes.tab"),
                        count: changes.data?.length,
                        icon: (
                          <CalendarCog
                            aria-hidden="true"
                            className="size-4"
                          />
                        ),
                        content: changes.isError ? (
                          <InfoBanner
                            tone="danger"
                            icon={<CalendarCog />}
                            title={t("changes.error")}
                          />
                        ) : (changes.data?.length ?? 0) === 0 ? (
                          <EmptyState
                            icon={
                              <CalendarCog
                                aria-hidden="true"
                                className="size-6"
                              />
                            }
                            title={t("changes.empty")}
                            description={t("changes.emptyHint")}
                          />
                        ) : (
                          <PlanChangesList
                            changes={changes.data ?? []}
                            when={when}
                          />
                        ),
                      },
                    ]
                  : []),
                {
                  value: "repayments",
                  label: t("detail.tabs.repayments"),
                  count: advance.transactions.length,
                  icon: (
                    <History
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content:
                    advance.transactions.length === 0 ? (
                      <EmptyState
                        icon={
                          <History
                            aria-hidden="true"
                            className="size-6"
                          />
                        }
                        title={t("detail.noRepayments")}
                      />
                    ) : (
                      <ul className="divide-y divide-table-divider overflow-hidden rounded-card border border-border bg-surface">
                        {advance.transactions.map((tx) => (
                          <li
                            key={tx.id}
                            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-fg">
                                {t(`detail.sources.${tx.source}`)}
                              </p>
                              <p className="flex flex-wrap items-center gap-x-3 type-caption text-fg-muted">
                                <span>{when(tx.at)}</span>
                                {tx.reference && <span dir="auto">{tx.reference}</span>}
                                <EntryLink id={tx.journalEntryId} />
                                <RunLink id={tx.payrollRunId} />
                              </p>
                            </div>
                            <span className="font-bold tabular-nums text-success">{money(tx.amount)}</span>
                          </li>
                        ))}
                      </ul>
                    ),
                },
              ]
            : []
        }
      />

      {decisions.dialogs}

      {advance && deferring && (
        <DeferSheet
          advance={advance}
          line={deferring}
          onOpenChange={(open) => {
            if (!open) setDeferring(null);
          }}
          onReschedule={
            canReschedule(advance, planPerms, decisions.isOwn(advance))
              ? () => {
                  setDeferring(null);
                  decisions.openReschedule(advance);
                }
              : undefined
          }
        />
      )}
    </>
  );
}
