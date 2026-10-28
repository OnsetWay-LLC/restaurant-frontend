import {
  useState,
} from "react";

import {
  useSearchParams,
} from "react-router-dom";

import {
  CalendarDays,
  CalendarPlus,
  Check,
  ClockPlus,
  Lock,
  RefreshCcw,
  X,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  SegmentedControl,
  toast,
} from "@onsetway/ui";

import {
  ATT,
  formatDays,
  LEAVE_STATUSES,
  LeaveRequestCard,
  LeaveRequestSheet,
  leaveActions,
  ShortLeaveCard,
  ShortLeaveSheet,
  useDecideLeave,
  useCancelLeave,
  useLeaveRequests,
  useShortLeaves,
  type LeaveKind,
  type LeaveRequest,
  type LeaveStatus,
  type ShortLeave,
} from "@onsetway/self-service";

import {
  formatMinutes,
  todayDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  EmployeePicker,
} from "../../hr/employees/components/EmployeePicker";

import {
  useHrErrorToast,
} from "../../hr/use-hr-error-toast";

import {
  BranchFilter,
  RejectDialog,
} from "../components/attendance-ui";

import {
  ApproveLeaveDialog,
} from "./components/ApproveLeaveDialog";

import {
  ConversionSheet,
} from "./components/ConversionSheet";

import {
  LeaveDetailSheet,
} from "./components/LeaveDetailSheet";

const PAGE_SIZE = 20;

type Row = LeaveRequest | ShortLeave;

/*
 * ==========================================
 * LEAVE / SHORT-LEAVE REQUESTS
 * /attendance/leave-requests · /attendance/short-leaves
 * ==========================================
 *
 * GET /attendance/(short-)leave-requests
 * (att.leave_ledger.view) — status tabs and
 * branch.
 *
 * Each request shows the buttons its stage
 * and your permissions allow:
 * - Waiting for HR → HR approve / reject
 * - Waiting for the manager → approve /
 *   reject (above the balance: a salary
 *   deduction confirmation, and the
 *   approve_excess permission)
 * - Approved, not started → HR cancel
 *
 * HR can ask on behalf of an employee (the
 * create code — now "for another employee",
 * HR Self-Service §1 — plus HR approve); short
 * leaves have "Turn the month into days".
 */
export function LeaveRequestsPage({
  kind,
}: {
  kind: LeaveKind;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const short =
    kind === "short";

  const perms = {
    hrApprove: useCan(short ? ATT.shortLeaveHrApprove : ATT.leaveHrApprove),
    managerApprove: useCan(short ? ATT.shortLeaveApprove : ATT.leaveApprove),
    approveExcess: useCan(ATT.leaveApproveExcess),
  };

  const canConvert =
    useCan(ATT.shortLeaveConversion);

  const canBehalf =
    useCan(short ? ATT.shortLeaveCreate : ATT.leaveRequestCreate) && perms.hrApprove;

  const showError =
    useHrErrorToast();

  const list =
    useListUrlState([
      "status",
      "branch",
    ]);

  const status: LeaveStatus =
    LEAVE_STATUSES.find((entry) => entry === list.filters.status) ?? "pending_hr";

  const params = {
    status,
    branchId: list.filters.branch ?? undefined,
    page: list.page,
    limit: PAGE_SIZE,
  };

  const leaves =
    useLeaveRequests(params, !short);

  const shorts =
    useShortLeaves(params, short);

  const query =
    short ? shorts : leaves;

  const rows: Row[] =
    query.data?.items ?? [];

  const total =
    query.data?.total ?? 0;

  const pageCount =
    Math.max(1, Math.ceil(total / PAGE_SIZE));

  const decide =
    useDecideLeave();

  const cancel =
    useCancelLeave();

  const today =
    todayDay();

  const [
    approving,
    setApproving,
  ] =
    useState<{ row: Row; stage: "hr" | "manager" } | null>(null);

  const [
    rejecting,
    setRejecting,
  ] =
    useState<{ row: Row; stage: "hr" | "manager" } | null>(null);

  const [
    cancelling,
    setCancelling,
  ] =
    useState<Row | null>(null);

  const [
    asking,
    setAsking,
  ] =
    useState(false);

  const [
    converting,
    setConverting,
  ] =
    useState(false);

  const [
    searchParams,
    setSearchParams,
  ] =
    useSearchParams();

  /*
   * ?open=<id> (from a notification) opens
   * that leave; a row click opens one too. A
   * short leave has no page of its own: its
   * card is scrolled to and highlighted.
   */
  const asked =
    searchParams.get("open");

  const [
    clicked,
    setOpened,
  ] =
    useState<string | null>(null);

  const opened =
    clicked ?? (short ? null : asked);

  const closeOpened = () => {
    setOpened(null);

    if (asked) {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);

          next.delete("open");

          return next;
        },
        { replace: true },
      );
    }
  };

  const startOf = (row: Row) =>
    "startDate" in row ? row.startDate : row.date;

  const excessOf = (row: Row) =>
    "excess" in row ? row.excess : 0;

  const summaryOf = (row: Row) =>
    "startDate" in row
      ? t("decide.leaveSummary", {
          type: row.typeName,
          days: formatDays(row.days, locale),
          count: row.days,
        })
      : t("decide.shortSummary", {
          duration: formatMinutes(row.minutes, locale),
          from: row.startTime,
          to: row.endTime,
        });

  const actionsFor = (row: Row) => {
    const can =
      leaveActions(
        {
          status: row.status,
          excess: excessOf(row),
          startDate: startOf(row),
        },
        {
          ...perms,
          approveExcess: short ? true : perms.approveExcess,
        },
        today,
      );

    const stage =
      can.hr ? "hr" : can.manager ? "manager" : null;

    if (stage) {
      return (
        <>
          {can.excessBlocked && (
            <span className="inline-flex items-center gap-1 self-center type-caption text-fg-muted">
              <Lock
                aria-hidden="true"
                className="size-3.5"
              />
              {t("decide.excessBlocked")}
            </span>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={() => setRejecting({ row, stage })}
          >
            <X
              aria-hidden="true"
              className="size-4"
            />
            {t("decide.reject")}
          </Button>
          <Button
            size="sm"
            disabled={can.excessBlocked}
            onClick={() => setApproving({ row, stage })}
          >
            <Check
              aria-hidden="true"
              className="size-4"
            />
            {t(stage === "hr" ? "decide.hrApprove" : "decide.managerApprove")}
          </Button>
        </>
      );
    }

    if (can.cancelApproved) {
      return (
        <Button
          size="sm"
          variant="outline"
          onClick={() => setCancelling(row)}
        >
          {t("decide.cancelApproved")}
        </Button>
      );
    }

    return null;
  };

  return (
    <>
      <ListPageTemplate
        title={t(short ? "requests.shortTitle" : "requests.title")}
        description={t(short ? "requests.shortDescription" : "requests.description")}
        total={query.data ? total : undefined}
        primaryAction={
          <div className="flex flex-wrap gap-2">
            {short && canConvert && (
              <Button
                variant="outline"
                onClick={() => setConverting(true)}
              >
                <RefreshCcw
                  aria-hidden="true"
                  className="size-4"
                />
                {t("conversion.open")}
              </Button>
            )}
            {canBehalf && (
              <Button onClick={() => setAsking(true)}>
                {short ? (
                  <ClockPlus
                    aria-hidden="true"
                    className="size-4"
                  />
                ) : (
                  <CalendarPlus
                    aria-hidden="true"
                    className="size-4"
                  />
                )}
                {t("requests.behalf")}
              </Button>
            )}
          </div>
        }
        filters={
          <div className="w-full overflow-x-auto lg:w-auto">
            <SegmentedControl
              aria-label={t("requests.statusLabel")}
              dir={i18n.dir()}
              size="sm"
              value={status}
              onValueChange={(value) =>
                list.setFilter("status", value === "pending_hr" ? null : value)
              }
              options={LEAVE_STATUSES.map((entry) => ({
                value: entry,
                label: t(`statuses.${entry}`),
                count: entry === status ? query.data?.total : undefined,
              }))}
            />
          </div>
        }
        summary={
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <BranchFilter
              value={list.filters.branch}
              onChange={(next) => list.setFilter("branch", next)}
            />
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(list.filters.branch)}
        onClearFilters={() => list.setFilters({ branch: null })}
        isEmpty={rows.length === 0}
        empty={{
          icon: (
            <CalendarDays
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t(`requests.empty.${status}`),
        }}
        pagination={{
          page: Math.min(list.page, pageCount),
          pageCount,
          onPageChange: list.setPage,
        }}
      >
        <ul className="grid gap-3 p-3 lg:grid-cols-2">
          {rows.map((row) =>
            "startDate" in row ? (
              <LeaveRequestCard
                key={row.id}
                row={row}
                showEmployee
                onOpen={() => setOpened(row.id)}
                actions={actionsFor(row)}
              />
            ) : (
              <ShortLeaveCard
                key={row.id}
                row={row}
                showEmployee
                linked={row.id === asked}
                actions={actionsFor(row)}
              />
            ),
          )}
        </ul>
      </ListPageTemplate>

      {approving && (
        <ApproveLeaveDialog
          name={approving.row.employeeName}
          stage={approving.stage}
          summary={summaryOf(approving.row)}
          excess={excessOf(approving.row)}
          onApprove={async () => {
            await decide.mutateAsync({
              kind,
              id: approving.row.id,
              stage: approving.stage,
              body: {
                decision: "approve",
                ...(excessOf(approving.row) > 0 ? { confirm_excess_deduction: true } : {}),
              },
            });
            toast.success(t(approving.stage === "hr" ? "decide.hrDone" : "decide.managerDone", { name: approving.row.employeeName }));
            setApproving(null);
          }}
          onError={showError}
          onOpenChange={(open) => {
            if (!open) setApproving(null);
          }}
        />
      )}

      {rejecting && (
        <RejectDialog
          title={t("decide.rejectTitle", { name: rejecting.row.employeeName })}
          description={summaryOf(rejecting.row)}
          onReject={async (reason) => {
            await decide.mutateAsync({
              kind,
              id: rejecting.row.id,
              stage: rejecting.stage,
              body: {
                decision: "reject",
                reason,
              },
            });
            toast.success(t("decide.rejected"));
            setRejecting(null);
          }}
          onError={showError}
          onOpenChange={(open) => {
            if (!open) setRejecting(null);
          }}
        />
      )}

      {cancelling && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) setCancelling(null);
          }}
          title={t("decide.cancelTitle", { name: cancelling.employeeName })}
          description={t("decide.cancelDescription")}
          cancelLabel={t("decide.cancel")}
          confirmLabel={t("decide.cancelApproved")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await cancel.mutateAsync({ kind, id: cancelling.id });
            toast.success(t("decide.cancelled"));
            setCancelling(null);
          }}
          onConfirmError={showError}
        />
      )}

      {asking && !short && (
        <LeaveRequestSheet
          employeeField={(props) => (
            <EmployeePicker
              id="leave-employee"
              value={props.value}
              onChange={(id) => props.onChange(id)}
              isInvalid={props.invalid}
            />
          )}
          onOpenChange={setAsking}
        />
      )}

      {asking && short && (
        <ShortLeaveSheet
          employeeField={(props) => (
            <EmployeePicker
              id="short-employee"
              value={props.value}
              onChange={(id) => props.onChange(id)}
              isInvalid={props.invalid}
            />
          )}
          onOpenChange={setAsking}
        />
      )}

      {converting && (
        <ConversionSheet onOpenChange={setConverting} />
      )}

      {opened && (
        <LeaveDetailSheet
          id={opened}
          onOpenChange={(open) => {
            if (!open) closeOpened();
          }}
        />
      )}
    </>
  );
}
