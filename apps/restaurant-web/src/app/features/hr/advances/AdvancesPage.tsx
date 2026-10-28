import {
  useState,
} from "react";

import {
  HandCoins,
  Plus,
} from "lucide-react";

import {
  useNavigate,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  SegmentedControl,
} from "@onsetway/ui";

import {
  ADV,
  ADVANCE_TABS,
  AdvanceCard,
  defaultAdvanceTab,
  RequestAdvanceSheet,
  tabStatus,
  useAdvances,
  type AdvanceTab,
} from "@onsetway/self-service";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  BranchFilter,
} from "../../attendance/components/attendance-ui";

import {
  EmployeePicker,
} from "../employees/components/EmployeePicker";

import {
  useAdvanceDecisions,
} from "./components/use-advance-decisions";

const PAGE_SIZE = 20;

/*
 * ==========================================
 * ADVANCES — /hr/advances
 * ==========================================
 *
 * GET /employee-advances/requests
 * (hr.advance.view): a tab per status — each
 * role opens on what waits for it (the
 * manager: waiting for the manager; HR:
 * waiting for HR; the accountant: ready to pay
 * out) — branch and employee.
 *
 * "Ask on behalf of an employee" for the
 * manager and HR. Each advance shows the
 * buttons its status and your role allow; the
 * amount opens its page.
 */
export function AdvancesPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/advances",
    );

  const navigate =
    useNavigate();

  const perms = {
    managerApprove: useCan(ADV.managerApprove),
    hrApprove: useCan(ADV.hrApprove),
    disburse: useCan(ADV.disburse),
    repay: useCan(ADV.repay),
  };

  const canAsk =
    useCan(ADV.create);

  const canBehalf =
    canAsk && (perms.managerApprove || perms.hrApprove);

  const list =
    useListUrlState([
      "tab",
      "branch",
      "employee",
    ]);

  const tab: AdvanceTab =
    ADVANCE_TABS.find((entry) => entry === list.filters.tab) ?? defaultAdvanceTab(perms);

  const query =
    useAdvances({
      status: tabStatus(tab),
      branchId: list.filters.branch ?? undefined,
      employeeId: list.filters.employee ?? undefined,
      page: list.page,
      limit: PAGE_SIZE,
    });

  const decisions =
    useAdvanceDecisions();

  const [
    asking,
    setAsking,
  ] =
    useState(false);

  const rows =
    query.data?.items ?? [];

  const total =
    query.data?.total ?? 0;

  const pageCount =
    Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <ListPageTemplate
        title={t("list.title")}
        description={t("list.description")}
        total={query.data ? total : undefined}
        primaryAction={
          canBehalf ? (
            <Button onClick={() => setAsking(true)}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("list.behalf")}
            </Button>
          ) : undefined
        }
        filters={
          <div className="scrollbar-none w-full overflow-x-auto lg:w-auto">
            <div className="min-w-max">
              <SegmentedControl
                aria-label={t("list.statusLabel")}
                dir={i18n.dir()}
                size="sm"
                value={tab}
                onValueChange={(value) => list.setFilter("tab", value)}
                options={ADVANCE_TABS.map((entry) => ({
                  value: entry,
                  label: t(entry === "all" ? "list.all" : `statuses.${entry}`),
                  count: entry === tab ? query.data?.total : undefined,
                }))}
              />
            </div>
          </div>
        }
        summary={
          <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <BranchFilter
              value={list.filters.branch}
              onChange={(next) => list.setFilter("branch", next)}
            />
            <FormField
              id="advances-employee-filter"
              label={t("list.employee")}
            >
              <EmployeePicker
                id="advances-employee-filter"
                value={list.filters.employee ?? ""}
                onChange={(id) => list.setFilter("employee", id || null)}
              />
            </FormField>
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(list.filters.branch || list.filters.employee)}
        onClearFilters={() => list.setFilters({ branch: null, employee: null })}
        isEmpty={rows.length === 0}
        empty={{
          icon: (
            <HandCoins
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t(`list.empty.${tab}`),
        }}
        pagination={{
          page: Math.min(list.page, pageCount),
          pageCount,
          onPageChange: list.setPage,
        }}
      >
        <ul className="grid gap-3 p-3 lg:grid-cols-2">
          {rows.map((advance) => (
            <AdvanceCard
              key={advance.id}
              advance={advance}
              showEmployee
              onOpen={() => navigate(`/hr/advances/${advance.id}`)}
              actions={decisions.actionsFor(advance)}
            />
          ))}
        </ul>
      </ListPageTemplate>

      {decisions.dialogs}

      {asking && (
        <RequestAdvanceSheet
          employeeField={(props) => (
            <EmployeePicker
              id="advance-employee"
              value={props.value}
              onChange={(id) => props.onChange(id)}
              isInvalid={props.invalid}
            />
          )}
          onOpenChange={setAsking}
        />
      )}
    </>
  );
}
