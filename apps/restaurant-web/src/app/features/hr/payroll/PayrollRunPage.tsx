import {
  ArrowDownRight,
  ArrowUpRight,
  BookOpenText,
  Building2,
  Calculator,
  Check,
  HandCoins,
  Landmark,
  ListChecks,
  Lock,
  ShieldCheck,
  Sigma,
  TriangleAlert,
  Undo2,
  Users,
  Wallet,
  XCircle,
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
  useTranslation,
} from "@onsetway/i18n";

import {
  InfoBanner,
  SectionCard,
  StatTile,
  Timeline,
  type TimelineItem,
} from "@onsetway/ui";

import {
  formatPay,
  groupWarnings,
  PAY,
  payMonth,
  RUN_STAGES,
  runStage,
  RunStatusBadge,
  useLastCalculation,
  usePayLocale,
  useRun,
  type PayrollRun,
} from "@onsetway/self-service";

import {
  DetailPageTemplate,
} from "../../../templates/DetailPageTemplate";

import {
  ACC,
} from "../../accounting/accounting-permissions";

import {
  BankFilePanel,
} from "./components/BankFilePanel";

import {
  RunLines,
  WarningBadge,
} from "./components/RunLines";

import {
  useRunDecisions,
} from "./components/use-run-decisions";

import {
  useHeadOfficeCan,
} from "../../../lib/use-head-office-can";

/*
 * Created → calculated → submitted → approved.
 */
function StepsBar({
  run,
}: {
  run: PayrollRun;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/payroll",
    );

  const stage =
    runStage(run);

  const reached =
    stage === "cancelled" ? -1 : RUN_STAGES.indexOf(stage);

  return (
    <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {RUN_STAGES.map((step, index) => {
        const done = index <= reached;
        const current = index === reached;

        return (
          <li
            key={step}
            aria-current={current ? "step" : undefined}
            className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 ${
              current ? "border-brand-primary bg-brand-soft" : done ? "border-success/30 bg-success/5" : "border-border bg-surface"
            }`}
          >
            <span
              className={`inline-flex size-6 shrink-0 items-center justify-center rounded-full type-caption font-bold ${
                done ? "bg-success text-white" : "bg-surface-muted text-fg-muted"
              }`}
            >
              {done ? (
                <Check
                  aria-hidden="true"
                  className="size-3.5"
                />
              ) : (
                index + 1
              )}
            </span>
            <span className={`type-body-sm font-semibold ${current ? "text-brand-primary" : done ? "text-fg" : "text-fg-muted"}`}>
              {t(`stages.${step}`)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/*
 * The month's totals, and how they add up —
 * the three formulas with this run's numbers.
 */
function Totals({
  run,
}: {
  run: PayrollRun;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/payroll",
    );

  const locale =
    usePayLocale();

  const money = (value: number) =>
    formatPay(value, locale, run.currency);

  const rate = (value: number | null) =>
    value === null ? "—" : `${new Intl.NumberFormat(locale, { maximumFractionDigits: 4 }).format(value)}%`;

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <SectionCard
        title={t("totals.title")}
        icon={<Sigma />}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <StatTile
            tone="neutral"
            icon={<Users />}
            label={t("totals.employees")}
            value={run.employeeCount}
          />
          <StatTile
            tone="success"
            icon={<ArrowUpRight />}
            label={t("totals.earnings")}
            value={money(run.totalEarnings)}
          />
          <StatTile
            tone={run.totalDeductions > 0 ? "warning" : "neutral"}
            icon={<ArrowDownRight />}
            label={t("totals.deductions")}
            value={money(run.totalDeductions)}
          />
          <StatTile
            tone="info"
            icon={<Calculator />}
            label={t("totals.gross")}
            value={money(run.totalGross)}
          />
          <StatTile
            tone="neutral"
            icon={<ShieldCheck />}
            label={t("totals.employeeSs")}
            value={money(run.totalEmployeeSs)}
          />
          <StatTile
            tone={run.totalAdvances > 0 ? "warning" : "neutral"}
            icon={<HandCoins />}
            label={t("totals.advances")}
            value={money(run.totalAdvances)}
          />
          <StatTile
            tone="success"
            icon={<Wallet />}
            label={t("totals.net")}
            value={money(run.totalNet)}
          />
          <StatTile
            tone="neutral"
            icon={<Building2 />}
            label={t("totals.employerSs")}
            value={money(run.totalEmployerSs)}
          />
        </div>
      </SectionCard>

      <SectionCard
        title={t("formula.title")}
        icon={<Calculator />}
      >
        <ol className="space-y-3 type-body-sm">
          <li className="rounded-2xl bg-surface-muted/60 p-3">
            <p className="font-semibold text-fg">{t("formula.gross")}</p>
            <p className="mt-1 tabular-nums text-fg-secondary">
              {money(run.totalEarnings)} − {money(run.totalDeductions)} = <span className="font-semibold text-fg">{money(run.totalGross)}</span>
            </p>
          </li>
          <li className="rounded-2xl bg-surface-muted/60 p-3">
            <p className="font-semibold text-fg">{t("formula.ss")}</p>
            <p className="mt-1 text-fg-secondary">
              {t("formula.ssRates", { employee: rate(run.ssEmployeeRate), employer: rate(run.ssEmployerRate) })}
            </p>
          </li>
          <li className="rounded-2xl bg-surface-muted/60 p-3">
            <p className="font-semibold text-fg">{t("formula.net")}</p>
            <p className="mt-1 tabular-nums text-fg-secondary">
              {money(run.totalGross)} − {money(run.totalEmployeeSs)} − {money(run.totalAdvances)} = <span className="font-semibold text-fg">{money(run.totalNet)}</span>
            </p>
          </li>
          {run.dayDivisor !== null && (
            <li className="px-1 type-caption text-fg-muted">
              {t("formula.dayValue", { divisor: run.dayDivisor, hours: run.hoursPerDay ?? "—" })}
            </li>
          )}
        </ol>
      </SectionCard>
    </div>
  );
}

/*
 * The last calculation's warnings (kept for
 * this visit): one group per kind, a negative
 * net first (it stops the submission).
 */
function Warnings({
  run,
}: {
  run: PayrollRun;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/payroll",
    );

  const last =
    useLastCalculation(run.id).data;

  if (!last || last.run.id !== run.id || run.status !== "draft") return null;

  const groups =
    groupWarnings(last.warnings);

  /*
   * P3 §5: employees left out because their
   * monthly sheet isn't approved.
   */
  const skipped =
    last.skipped ?? [];

  if (groups.length === 0 && skipped.length === 0) {
    return (
      <InfoBanner
        tone="success"
        icon={<ListChecks />}
        title={t("warnings.none", { count: last.linesCalculated })}
      />
    );
  }

  return (
    <SectionCard
      title={t("warnings.title")}
      icon={<TriangleAlert />}
    >
      <ul className="space-y-3">
        {skipped.length > 0 && (
          <li className="rounded-2xl border border-warning/30 bg-warning/5 p-3.5">
            <span className="type-body-sm font-semibold text-fg">{t("warnings.skipped.title", { count: skipped.length })}</span>
            <p className="mt-1.5 type-body-sm text-fg-secondary">{t("warnings.skipped.long")}</p>
            <ul className="mt-1.5 space-y-1 type-caption">
              {skipped.map((employee) => (
                <li
                  key={employee.employeeId}
                  className="flex flex-wrap items-center gap-x-2"
                >
                  <Link
                    to={`/hr/employees/${employee.employeeId}`}
                    className="font-semibold text-brand-primary hover:underline"
                  >
                    <bdi>{employee.fullName || employee.employeeCode}</bdi>
                  </Link>
                  {employee.fullName && employee.employeeCode && <bdi className="text-fg-secondary">{employee.employeeCode}</bdi>}
                  <span className="text-fg-secondary">· {t(`warnings.skipped.reasons.${employee.reason}`, { defaultValue: t("warnings.skipped.reasons.other") })}</span>
                </li>
              ))}
            </ul>
          </li>
        )}
        {groups.map((group) => (
          <li
            key={group.code}
            className={`rounded-2xl border p-3.5 ${group.blocking ? "border-danger/30 bg-danger/5" : "border-warning/30 bg-warning/5"}`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <WarningBadge code={group.code} />
              <span className="type-body-sm font-semibold text-fg">{t("warnings.count", { count: group.employees.length })}</span>
              {group.blocking && <span className="type-caption font-semibold text-danger">{t("warnings.blocks")}</span>}
            </div>
            <p className="mt-1.5 type-body-sm text-fg-secondary">{t(`warnings.${group.code}.long`, { defaultValue: group.code })}</p>
            <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 type-caption">
              {group.employees.map((employee) => (
                <Link
                  key={employee.employeeId}
                  to={`/hr/employees/${employee.employeeId}`}
                  className="font-semibold text-brand-primary hover:underline"
                >
                  <bdi>{employee.employeeCode}</bdi>
                </Link>
              ))}
            </p>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}

function pathItems(run: PayrollRun, t: (key: string, values?: Record<string, unknown>) => string, when: (iso: string | null) => string): TimelineItem[] {
  const items: TimelineItem[] = [
    { key: "created", time: when(run.createdAt), title: t("path.created"), tone: "info" },
    { key: "calculated", time: when(run.calculatedAt), title: t("path.calculated"), tone: run.calculatedAt ? "success" : "neutral" },
    { key: "submitted", time: when(run.submittedAt), title: t("path.submitted"), tone: run.submittedAt && run.status !== "draft" ? "success" : "neutral" },
  ];

  if (run.status === "draft" && run.rejectionReason) {
    items.push({ key: "returned", time: "", title: t("path.returned"), meta: run.rejectionReason, tone: "danger" });
  }

  if (run.status === "cancelled") {
    items.push({ key: "cancelled", time: when(run.cancelledAt), title: t("path.cancelled"), tone: "neutral" });
  } else {
    items.push({ key: "approved", time: when(run.approvedAt), title: t("path.approved"), tone: run.approvedAt ? "success" : "neutral" });
  }

  return items;
}

/*
 * ==========================================
 * ONE PAYROLL RUN — /hr/payroll/:runId
 * ==========================================
 *
 * GET /hr/payroll-runs/:id (hr.payroll.view):
 *
 * - Header: the month, the status, the buttons
 *   its status and your role allow
 * - Steps: created → calculated → submitted →
 *   approved
 * - Summary: the totals, the three formulas
 *   with this month's numbers, the last
 *   calculation's warnings, the path (when
 *   each step happened, why it was sent back)
 * - Employees: every salary, opening each one
 * - Bank file (approved, hr.bank_transfer.create)
 * - The journal entry (approved, acc.journal-entry.view)
 */
export function PayrollRunPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/payroll",
    );

  const locale =
    usePayLocale();

  const {
    runId,
  } =
    useParams();

  const query =
    useRun(runId);

  const run =
    query.data;

  const decisions =
    useRunDecisions();

  const canBank =
    useCan(PAY.bankFile);

  const canEntry =
    useHeadOfficeCan(ACC.entryView);

  const notFound =
    query.isError &&
    (toApiError(query.error).status === 404 || toApiError(query.error).code === "PAYROLL_RUN_NOT_FOUND");

  const when = (iso: string | null) =>
    iso ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso)) : "—";

  const month =
    run ? payMonth(run.period, locale) : "";

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : notFound ? "notFound" : query.isError || !run ? "error" : "ready"}
        onRetry={() => {
          void query.refetch();
        }}
        back={{
          to: "/hr/payroll",
          label: t("detail.back"),
        }}
        tabsLabel={t("detail.tabsLabel")}
        header={{
          title: run ? t("detail.title", { month }) : "",
          subtitle: run ? t("detail.subtitle", { count: run.employeeCount }) : undefined,
          status: run ? <RunStatusBadge status={run.status} /> : undefined,
          actions: run ? <div className="flex flex-wrap gap-2">{decisions.actionsFor(run)}</div> : undefined,
        }}
        notices={
          run ? (
            <div className="space-y-3">
              <StepsBar run={run} />
              {run.status === "draft" && run.rejectionReason && (
                <InfoBanner
                  tone="danger"
                  icon={<Undo2 />}
                  title={t("detail.returned")}
                  description={run.rejectionReason}
                />
              )}
              {run.status === "draft" && !run.calculatedAt && (
                <InfoBanner
                  tone="info"
                  icon={<Calculator />}
                  title={t("detail.calculateFirst")}
                  description={t("detail.calculateFirstHint")}
                />
              )}
              {run.status === "pending_approval" && (
                <InfoBanner
                  tone="info"
                  icon={<ShieldCheck />}
                  title={t(decisions.ownSubmission(run) ? "detail.ownSubmission" : "detail.waitingApproval")}
                  description={t("detail.waitingApprovalHint")}
                />
              )}
              {run.status === "posted" && (
                <InfoBanner
                  tone="success"
                  icon={<Lock />}
                  title={t("detail.posted", { month })}
                  description={
                    <span className="flex flex-wrap items-center gap-x-3">
                      <span>{t("detail.postedHint")}</span>
                      {run.journalEntryId && canEntry && (
                        <Link
                          to={`/accounting/journal-entries/${run.journalEntryId}`}
                          className="inline-flex items-center gap-1 font-semibold text-brand-primary hover:underline"
                        >
                          <BookOpenText
                            aria-hidden="true"
                            className="size-3.5"
                          />
                          {t("detail.openEntry")}
                        </Link>
                      )}
                    </span>
                  }
                />
              )}
              {run.status === "cancelled" && (
                <InfoBanner
                  tone="neutral"
                  icon={<XCircle />}
                  title={t("detail.cancelled")}
                />
              )}
            </div>
          ) : undefined
        }
        tabs={
          run
            ? [
                {
                  value: "summary",
                  label: t("detail.tabs.summary"),
                  icon: (
                    <Sigma
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: (
                    <div className="space-y-5">
                      <Warnings run={run} />
                      {run.calculatedAt ? <Totals run={run} /> : null}
                      <SectionCard
                        title={t("detail.path")}
                        icon={<ListChecks />}
                      >
                        <Timeline items={pathItems(run, t, when)} />
                      </SectionCard>
                    </div>
                  ),
                },
                {
                  value: "employees",
                  label: t("detail.tabs.employees"),
                  count: run.calculatedAt ? run.employeeCount : undefined,
                  icon: (
                    <Users
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: <RunLines run={run} />,
                },
                {
                  value: "bank",
                  label: t("detail.tabs.bank"),
                  hidden: run.status !== "posted" || !canBank,
                  icon: (
                    <Landmark
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: <BankFilePanel run={run} />,
                },
              ]
            : []
        }
      />

      {decisions.dialogs}
    </>
  );
}
