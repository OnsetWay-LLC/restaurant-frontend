import {
  BellRing,
  Building2,
  CalendarClock,
  FileSignature,
  FileText,
  Hash,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  SegmentedControl,
  Select,
  StatusBadge,
  Switch,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  formatDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  contractEndTone,
} from "../contracts/contract-logic";

import {
  useExpiringContracts,
} from "../contracts/contracts.queries";

import type {
  Contract,
} from "../contracts/contracts.types";

import {
  ExpiryBadge,
} from "../documents/components/ExpiryBadge";

import {
  useExpiringDocuments,
} from "../documents/documents.queries";

import type {
  EmployeeDocument,
} from "../documents/documents.types";

import {
  HR,
} from "../hr-permissions";

const PAGE_SIZE = 20;

const ALERT_WINDOWS = [7, 30, 60, 90] as const;

/*
 * ==========================================
 * HR ALERTS — /hr/alerts
 * ==========================================
 *
 * GET /hr/documents/expiring   (hr.employee_document.view, v1.0 §5)
 * GET /hr/contracts/expiring   (hr.contract.view, v1.0 §6)
 *
 * - Documents / Contracts tabs (?tab=contracts),
 *   each with its count for the chosen window
 * - Within 7 / 30 / 60 / 90 days (?within=),
 *   branch; documents: "Show expired" (on by
 *   default)
 * - Each row: employee (→ the right tab of
 *   their profile), what, the date and its
 *   badge
 */
export function HrAlertsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/hr",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const {
    branches,
  } =
    useBranchContext();

  const canDocuments =
    useCan(HR.documentView);

  const canContracts =
    useCan(HR.contractView);

  const list =
    useListUrlState([
      "tab",
      "within",
      "branch",
      "expired",
    ]);

  const tab: "documents" | "contracts" =
    (list.filters.tab === "contracts" && canContracts) || !canDocuments
      ? "contracts"
      : "documents";

  const within =
    ALERT_WINDOWS.find(
      (days) =>
        String(days) ===
        list.filters.within,
    ) ?? 30;

  const includeExpired =
    list.filters.expired !== "no";

  const branchId =
    list.filters.branch ??
    undefined;

  const documentsParams = {
    withinDays: within,
    includeExpired,
    branchId,
    page: tab === "documents" ? list.page : 1,
    limit: tab === "documents" ? PAGE_SIZE : 1,
  };

  const contractsParams = {
    withinDays: within,
    branchId,
    page: tab === "contracts" ? list.page : 1,
    limit: tab === "contracts" ? PAGE_SIZE : 1,
  };

  const documents =
    useExpiringDocuments(
      documentsParams,
      canDocuments,
    );

  const contracts =
    useExpiringContracts(
      contractsParams,
      canContracts,
    );

  const query =
    tab === "documents"
      ? documents
      : contracts;

  const total =
    query.data?.total ?? 0;

  const pageCount =
    Math.max(
      1,
      Math.ceil(
        total /
          PAGE_SIZE,
      ),
    );

  const branchName = (id: string | null) =>
    branches.find(
      (branch) =>
        branch.id === id,
    )?.name ?? null;

  return (
    <ListPageTemplate
      title={t("alerts.title")}
      description={t(
        "alerts.description",
      )}
      total={
        query.data
          ? total
          : undefined
      }
      filters={
        canDocuments &&
        canContracts ? (
          <div className="w-full sm:w-96">
            <SegmentedControl
              aria-label={t(
                "alerts.tabsLabel",
              )}
              dir={i18n.dir()}
              size="sm"
              value={tab}
              onValueChange={(value) =>
                list.setFilter(
                  "tab",
                  value === "documents"
                    ? null
                    : value,
                )
              }
              options={[
                {
                  value: "documents",
                  label: t(
                    "alerts.documents",
                  ),
                  count:
                    documents.data?.total,
                },
                {
                  value: "contracts",
                  label: t(
                    "alerts.contracts",
                  ),
                  count:
                    contracts.data?.total,
                },
              ]}
            />
          </div>
        ) : undefined
      }
      summary={
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <FormField
            id="alerts-within"
            label={t("alerts.within")}
            className="gap-1"
          >
            <Select
              aria-label={t(
                "alerts.within",
              )}
              dir={i18n.dir()}
              value={String(within)}
              onValueChange={(value) =>
                list.setFilter(
                  "within",
                  value === "30"
                    ? null
                    : value,
                )
              }
              options={ALERT_WINDOWS.map(
                (days) => ({
                  value: String(days),
                  label: t(
                    "alerts.withinDays",
                    {
                      count: days,
                    },
                  ),
                }),
              )}
            />
          </FormField>

          {branches.length > 1 && (
            <FormField
              id="alerts-branch"
              label={t("alerts.branch")}
              className="gap-1"
            >
              <Select
                aria-label={t(
                  "alerts.branch",
                )}
                dir={i18n.dir()}
                value={
                  list.filters.branch ??
                  "all"
                }
                onValueChange={(value) =>
                  list.setFilter(
                    "branch",
                    value === "all"
                      ? null
                      : value,
                  )
                }
                options={[
                  {
                    value: "all",
                    label: t(
                      "alerts.allBranches",
                    ),
                  },
                  ...branches.map(
                    (branch) => ({
                      value: branch.id,
                      label: branch.name,
                    }),
                  ),
                ]}
              />
            </FormField>
          )}

          {tab === "documents" && (
            <label className="flex items-center gap-2 self-end pb-2 type-body-sm text-fg-secondary">
              <Switch
                checked={includeExpired}
                onCheckedChange={(checked) =>
                  list.setFilter(
                    "expired",
                    checked
                      ? null
                      : "no",
                  )
                }
                aria-label={t(
                  "alerts.showExpired",
                )}
              />
              {t("alerts.showExpired")}
            </label>
          )}
        </div>
      }
      status={
        query.isPending
          ? "loading"
          : query.isError
            ? "error"
            : "ready"
      }
      error={query.error}
      onRetry={() => {
        void query.refetch();
      }}
      isFiltered={
        Boolean(list.filters.branch) ||
        Boolean(list.filters.within)
      }
      onClearFilters={() => {
        list.setFilters({
          branch: null,
          within: null,
        });
      }}
      isEmpty={
        (query.data?.items.length ?? 0) === 0
      }
      empty={{
        icon: (
          <BellRing
            aria-hidden="true"
            className="size-6"
          />
        ),
        title: t(
          `alerts.empty.${tab}.title`,
        ),
        description: t(
          `alerts.empty.${tab}.description`,
          {
            count: within,
          },
        ),
      }}
      pagination={{
        page: Math.min(
          list.page,
          pageCount,
        ),
        pageCount,
        onPageChange:
          list.setPage,
      }}
    >
      <ul
        className={`divide-y divide-table-divider transition-opacity ${
          query.isPlaceholderData
            ? "opacity-60"
            : ""
        }`}
        aria-busy={
          query.isFetching
        }
      >
        {tab === "documents"
          ? (documents.data?.items ?? []).map(
              (document) => (
                <DocumentRow
                  key={document.id}
                  document={document}
                  branch={branchName(
                    document.branchId,
                  )}
                  locale={locale}
                />
              ),
            )
          : (contracts.data?.items ?? []).map(
              (contract) => (
                <ContractRow
                  key={contract.id}
                  contract={contract}
                  branch={branchName(
                    contract.branchId,
                  )}
                  locale={locale}
                />
              ),
            )}
      </ul>
    </ListPageTemplate>
  );
}

function EmployeeCell({
  employeeId,
  name,
  code,
  branch,
  tab,
}: {
  employeeId: string;
  name: string | null;
  code: string | null;
  branch: string | null;
  tab: "documents" | "contracts";
}) {
  return (
    <div className="min-w-0 space-y-1">
      <Link
        to={`/hr/employees/${employeeId}?tab=${tab}`}
        className="block truncate font-semibold text-fg hover:text-brand-primary"
      >
        {name ?? code ?? "—"}
      </Link>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 type-caption text-fg-secondary">
        {code && (
          <span
            dir="ltr"
            className="inline-flex items-center gap-1 font-mono"
          >
            <Hash
              aria-hidden="true"
              className="size-3"
            />
            {code}
          </span>
        )}
        {branch && (
          <span className="inline-flex items-center gap-1">
            <Building2
              aria-hidden="true"
              className="size-3.5"
            />
            {branch}
          </span>
        )}
      </p>
    </div>
  );
}

function DocumentRow({
  document,
  branch,
  locale,
}: {
  document: EmployeeDocument;
  branch: string | null;
  locale: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/hr",
    );

  return (
    <li className="grid gap-3 px-4 py-3.5 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] md:items-center md:gap-6">
      <EmployeeCell
        employeeId={document.employeeId}
        name={document.employeeName}
        code={document.employeeCode}
        branch={branch}
        tab="documents"
      />
      <p className="flex min-w-0 items-center gap-2 type-body-sm text-fg">
        <FileText
          aria-hidden="true"
          className="size-4 shrink-0 text-fg-muted"
        />
        <span className="flex min-w-0 items-baseline gap-1.5">
          <span className="truncate">
            {t(`documents.types.${document.type}`)}
          </span>
          {document.number && (
            <span
              dir="ltr"
              className="shrink-0 font-mono type-caption text-fg-secondary"
            >
              {document.number}
            </span>
          )}
        </span>
      </p>
      <div className="flex flex-wrap items-center gap-2 md:justify-end">
        <span className="flex items-center gap-1 type-caption text-fg-secondary">
          <CalendarClock
            aria-hidden="true"
            className="size-3.5"
          />
          {formatDay(
            document.expiryDate,
            locale,
          )}
        </span>
        <ExpiryBadge
          status={document.expiryStatus}
          days={document.daysToExpiry}
        />
      </div>
    </li>
  );
}

function ContractRow({
  contract,
  branch,
  locale,
}: {
  contract: Contract;
  branch: string | null;
  locale: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/hr",
    );

  const days =
    contract.daysToEnd ?? 0;

  return (
    <li className="grid gap-3 px-4 py-3.5 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] md:items-center md:gap-6">
      <EmployeeCell
        employeeId={contract.employeeId}
        name={contract.employeeName}
        code={contract.employeeCode}
        branch={branch}
        tab="contracts"
      />
      <p className="flex min-w-0 items-center gap-2 type-body-sm text-fg">
        <FileSignature
          aria-hidden="true"
          className="size-4 shrink-0 text-fg-muted"
        />
        <span className="truncate">
          {t(`contracts.types.${contract.type}`)}
        </span>
      </p>
      <div className="flex flex-wrap items-center gap-2 md:justify-end">
        <span className="flex items-center gap-1 type-caption text-fg-secondary">
          <CalendarClock
            aria-hidden="true"
            className="size-3.5"
          />
          {formatDay(
            contract.endDate,
            locale,
          )}
        </span>
        <StatusBadge
          status={contractEndTone(
            contract,
          )}
        >
          {contract.status === "expired" ||
          days < 0
            ? t("contracts.endBadge.notRenewed")
            : days === 0
              ? t("contracts.endBadge.today")
              : t("contracts.endBadge.inDays", {
                  count: days,
                })}
        </StatusBadge>
      </div>
    </li>
  );
}
