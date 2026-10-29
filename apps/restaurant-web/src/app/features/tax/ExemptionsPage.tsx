import {
  useMemo,
  useState,
} from "react";

import {
  BadgePercent,
  Plus,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  DataTable,
  FormField,
  Input,
  Select,
  type DataTableColumnDef,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  ALL_BRANCHES,
} from "../../branch/branch.types";

import {
  currencyDecimals,
  formatMoney,
} from "../../lib/money";

import {
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  useOpenParam,
} from "../../lib/use-open-param";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  ExemptionRequestSheet,
} from "./components/ExemptionRequestSheet";

import {
  ExemptionSheet,
} from "./components/ExemptionSheet";

import {
  ExemptionStatusBadge,
} from "./components/tax-ui";

import {
  TAX,
} from "./tax-permissions";

import {
  useExemptions,
} from "./tax.queries";

import {
  EXEMPTION_STATUSES,
  type Exemption,
  type ExemptionStatus,
} from "./tax.types";

/*
 * ==========================================
 * TAX-FREE INVOICES — /tax/exemptions
 * ==========================================
 *
 * TAX v2.1 §13: every request (newest first),
 * by status, branch, date and a search on the
 * body / certificate / invoice number. Each
 * opens with its certificate and the decision
 * buttons for who may decide. A notification
 * opens one directly (?open=<id>).
 *
 * The header's branch narrows the list; "All
 * branches" shows all I may see.
 */
const PAGE_SIZE = 25;

const ALL = "__all__";

export function ExemptionsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const {
    selectedBranchId,
  } =
    useBranchContext();

  const list =
    useListUrlState(["status", "from", "to"]);

  const canRequest =
    useCan(TAX.exemptionRequest);

  const opened =
    useOpenParam();

  const [
    openId,
    setOpenId,
  ] =
    useState<string | null>(opened);

  const [
    requesting,
    setRequesting,
  ] =
    useState(false);

  const status =
    EXEMPTION_STATUSES.includes(list.filters.status as ExemptionStatus) ? (list.filters.status as ExemptionStatus) : undefined;

  const branchId =
    selectedBranchId && selectedBranchId !== ALL_BRANCHES ? selectedBranchId : undefined;

  const query =
    useExemptions({
      branchId,
      status,
      dateFrom: list.filters.from,
      dateTo: list.filters.to,
      q: list.search.trim() || undefined,
      page: list.page,
      limit: PAGE_SIZE,
    });

  const rows =
    query.data?.items ?? [];

  const pageCount =
    Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));

  const money =
    (exemption: Exemption) => `${formatMoney(exemption.taxAmount, locale, currencyDecimals(exemption.currencyCode))} ${exemption.currencyCode ?? ""}`.trim();

  const open =
    (exemption: Exemption) => (
      <button
        type="button"
        onClick={() => setOpenId(exemption.id)}
        className="rounded-sm text-start font-semibold text-fg transition-colors hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        {exemption.entityName}
      </button>
    );

  const columns =
    useMemo<DataTableColumnDef<Exemption>[]>(
      () => [
        {
          id: "entity",
          header: t("exemptions.columns.entity"),
          cell: ({ row }) => (
            <div>
              {open(row.original)}
              <p className="type-caption text-fg-muted">{row.original.reasonName ?? row.original.reasonCode}</p>
            </div>
          ),
        },
        {
          id: "certificate",
          header: t("exemptions.columns.certificate"),
          cell: ({ row }) => (
            <bdi
              dir="ltr"
              className="font-mono type-body-sm"
            >
              {row.original.certificateNo ?? "—"}
            </bdi>
          ),
        },
        {
          id: "branch",
          header: t("exemptions.columns.branch"),
          cell: ({ row }) => row.original.branchName ?? "—",
        },
        {
          id: "amount",
          header: t("exemptions.columns.taxAmount"),
          cell: ({ row }) => (
            <bdi
              dir="ltr"
              className="font-semibold"
            >
              {money(row.original)}
            </bdi>
          ),
        },
        {
          id: "requested",
          header: t("exemptions.columns.requested"),
          cell: ({ row }) => (
            <div className="type-body-sm">
              <bdi>{formatDateTime(row.original.requestedAt, locale)}</bdi>
              {row.original.requestedByName && <p className="type-caption text-fg-muted">{row.original.requestedByName}</p>}
            </div>
          ),
        },
        {
          id: "status",
          header: t("exemptions.columns.status"),
          cell: ({ row }) => <ExemptionStatusBadge status={row.original.status} />,
        },
      ],
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [t, locale],
    );

  const addButton =
    canRequest ? (
      <Button onClick={() => setRequesting(true)}>
        <Plus
          aria-hidden="true"
          className="size-4"
        />
        {t("exemptions.request")}
      </Button>
    ) : undefined;

  return (
    <>
      <ListPageTemplate
        title={t("exemptions.title")}
        description={t("exemptions.description")}
        total={query.data?.total}
        primaryAction={addButton}
        search={{
          value: list.search,
          onChange: list.setSearch,
          placeholder: t("exemptions.searchPlaceholder"),
        }}
        filters={
          <div className="grid gap-3 sm:grid-cols-3">
            <FormField
              id="exemptions-status"
              label={t("exemptions.columns.status")}
              className="gap-1"
            >
              <Select
                aria-label={t("exemptions.columns.status")}
                dir={i18n.dir()}
                value={status ?? ALL}
                onValueChange={(value) => list.setFilter("status", value === ALL ? null : value)}
                options={[{ value: ALL, label: t("filters.allStatuses") }, ...EXEMPTION_STATUSES.map((value) => ({ value, label: t(`exemptions.status.${value}`) }))]}
              />
            </FormField>
            <FormField
              id="exemptions-from"
              label={t("filters.from")}
              className="gap-1"
            >
              <Input
                id="exemptions-from"
                type="date"
                value={list.filters.from ?? ""}
                max={list.filters.to || undefined}
                onChange={(event) => list.setFilter("from", event.target.value || null)}
              />
            </FormField>
            <FormField
              id="exemptions-to"
              label={t("filters.to")}
              className="gap-1"
            >
              <Input
                id="exemptions-to"
                type="date"
                value={list.filters.to ?? ""}
                min={list.filters.from || undefined}
                onChange={(event) => list.setFilter("to", event.target.value || null)}
              />
            </FormField>
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(status || list.filters.from || list.filters.to || list.search)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{
          icon: (
            <BadgePercent
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("exemptions.empty"),
          description: t("exemptions.emptyHint"),
          action: addButton,
        }}
        pagination={{
          page: Math.min(list.page, pageCount),
          pageCount,
          onPageChange: list.setPage,
        }}
      >
        <div
          className={`transition-opacity ${query.isPlaceholderData ? "opacity-60" : ""}`}
          aria-busy={query.isFetching}
        >
          <div className="hidden md:block">
            <DataTable
              data={rows}
              columns={columns}
              enableSorting={false}
              className="rounded-none border-0"
            />
          </div>
          <ul className="divide-y divide-table-divider md:hidden">
            {rows.map((exemption) => (
              <li
                key={exemption.id}
                className="space-y-1.5 px-4 py-3"
              >
                <div className="flex items-start justify-between gap-3">
                  {open(exemption)}
                  <ExemptionStatusBadge status={exemption.status} />
                </div>
                <p className="type-caption text-fg-muted">
                  {exemption.reasonName ?? exemption.reasonCode} · {exemption.branchName ?? "—"}
                </p>
                <div className="flex items-center justify-between gap-3">
                  <bdi className="type-caption text-fg-muted">{formatDateTime(exemption.requestedAt, locale)}</bdi>
                  <bdi
                    dir="ltr"
                    className="font-semibold text-fg"
                  >
                    {money(exemption)}
                  </bdi>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </ListPageTemplate>

      {openId && (
        <ExemptionSheet
          exemptionId={openId}
          onOpenChange={(isOpen) => {
            if (!isOpen) {
              setOpenId(null);
            }
          }}
        />
      )}

      {requesting && (
        <ExemptionRequestSheet
          onOpenChange={setRequesting}
          onCreated={(exemption) => setOpenId(exemption.id)}
        />
      )}
    </>
  );
}
