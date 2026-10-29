import {
  useMemo,
  useState,
} from "react";

import {
  Code,
  ScrollText,
} from "lucide-react";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Collapsible,
  DataTable,
  DescriptionItem,
  DescriptionList,
  ErrorState,
  FormField,
  Input,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  Skeleton,
  type DataTableColumnDef,
} from "@onsetway/ui";

import {
  addDays,
  formatDay,
  todayDay,
} from "@onsetway/app-kit";

import {
  currencyDecimals,
  formatMoney,
} from "../../lib/money";

import {
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  useCalcLog,
  useCalcLogEntry,
  useTaxBranches,
} from "./tax.queries";

import type {
  CalcLogEntryDto,
} from "./tax.types";

/*
 * ==========================================
 * TAX CALCULATION LOG — /tax/calculation-log
 * ==========================================
 *
 * TAX v2.1 §11: every tax calculation ever
 * made (previews and, later, real invoices) —
 * it can't be changed or deleted. Dates are
 * required (the last 7 days by default). One
 * opens with what was sent and what came back.
 */
const PAGE_SIZE = 25;

const ALL = "__all__";

function EntrySheet({
  id,
  onOpenChange,
}: {
  id: string;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const query =
    useCalcLogEntry(id);

  const entry =
    query.data;

  const money =
    (value: string | null | undefined) => `${formatMoney(value, locale, currencyDecimals(entry?.currency_code))} ${entry?.currency_code ?? ""}`.trim();

  const totals =
    entry?.response_payload?.totals;

  return (
    <Sheet
      open
      onOpenChange={onOpenChange}
    >
      <SheetContent
        size="lg"
        title={t("calcLog.detailTitle")}
        description={entry ? `${entry.branch_name ?? ""} · ${formatDay(entry.tax_date, locale)}` : undefined}
        closeLabel={t("form.close")}
      >
        <SheetBody className="space-y-5">
          {query.isPending ? (
            <Skeleton className="h-72 w-full" />
          ) : query.isError || !entry ? (
            <ErrorState
              title={t("calcLog.error")}
              onRetry={() => {
                void query.refetch();
              }}
              retryLabel={t("form.retry")}
            />
          ) : (
            <>
              <DescriptionList columns={2}>
                <DescriptionItem
                  label={t("calcLog.cols.source")}
                  value={t(`calcLog.source.${entry.source_document_type ?? "preview"}`, { defaultValue: entry.source_document_type ?? "—" })}
                />
                <DescriptionItem
                  label={t("calcLog.cols.document")}
                  value={entry.source_document_id}
                  dir="ltr"
                  emptyLabel="—"
                />
                <DescriptionItem
                  label={t("preview.channel")}
                  value={entry.channel ? t(`channels.${entry.channel}`) : null}
                  emptyLabel="—"
                />
                <DescriptionItem
                  label={t("calcLog.cols.by")}
                  value={entry.created_by_name}
                  emptyLabel="—"
                />
                <DescriptionItem
                  label={t("calcLog.received")}
                  value={entry.server_received_at ? formatDateTime(entry.server_received_at, locale) : null}
                  emptyLabel="—"
                />
                <DescriptionItem
                  label={t("calcLog.occurred")}
                  value={entry.client_occurred_at ? formatDateTime(entry.client_occurred_at, locale) : null}
                  emptyLabel="—"
                />
              </DescriptionList>

              {totals && (
                <dl className="grid gap-2 rounded-card border border-border p-3 sm:grid-cols-5">
                  {(["subtotal", "service_charge", "sales_tax", "tip", "grand_total"] as const).map((key) => (
                    <div key={key}>
                      <dt className="type-caption text-fg-muted">{t(`preview.total.${key}`)}</dt>
                      <dd>
                        <bdi
                          dir="ltr"
                          className={key === "grand_total" ? "font-bold text-fg" : "font-medium text-fg"}
                        >
                          {money(totals[key])}
                        </bdi>
                      </dd>
                    </div>
                  ))}
                </dl>
              )}

              {(entry.breakdown ?? entry.response_payload?.breakdown ?? []).length > 0 && (
                <ul className="divide-y divide-border rounded-card border border-border">
                  {(entry.breakdown ?? entry.response_payload?.breakdown ?? []).map((row, index) => (
                    <li
                      key={`${row.tax_type}-${index}`}
                      className="flex items-center justify-between gap-3 px-3 py-2 type-body-sm"
                    >
                      <span>
                        {row.tax_type === "service_charge" ? t("preview.serviceCharge") : t("preview.salesTax")}{" "}
                        {row.tax_group_code && (
                          <bdi
                            dir="ltr"
                            className="font-mono type-caption text-fg-muted"
                          >
                            {row.tax_group_code}
                          </bdi>
                        )}
                      </span>
                      <bdi
                        dir="ltr"
                        className="font-semibold"
                      >
                        {money(row.amount)}
                      </bdi>
                    </li>
                  ))}
                </ul>
              )}

              <Collapsible
                title={
                  <span className="inline-flex items-center gap-2">
                    <Code
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("calcLog.payloads")}
                  </span>
                }
              >
                <div className="grid gap-3 lg:grid-cols-2">
                  <div>
                    <p className="mb-1 type-caption font-semibold text-fg-secondary">{t("calcLog.request")}</p>
                    <pre
                      dir="ltr"
                      className="max-h-80 overflow-auto rounded-input bg-surface-muted p-3 font-mono text-xs text-fg"
                    >
                      {JSON.stringify(entry.request_payload, null, 2)}
                    </pre>
                  </div>
                  <div>
                    <p className="mb-1 type-caption font-semibold text-fg-secondary">{t("calcLog.response")}</p>
                    <pre
                      dir="ltr"
                      className="max-h-80 overflow-auto rounded-input bg-surface-muted p-3 font-mono text-xs text-fg"
                    >
                      {JSON.stringify(entry.response_payload, null, 2)}
                    </pre>
                  </div>
                </div>
              </Collapsible>
            </>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

export function CalculationLogPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const list =
    useListUrlState(["from", "to", "branch"]);

  const branches =
    useTaxBranches();

  const [
    openId,
    setOpenId,
  ] =
    useState<string | null>(null);

  const today =
    todayDay();

  const dateFrom =
    list.filters.from ?? addDays(today, -6);

  const dateTo =
    list.filters.to ?? today;

  const query =
    useCalcLog({ dateFrom, dateTo, branchId: list.filters.branch, page: list.page, limit: PAGE_SIZE });

  const rows =
    query.data?.items ?? [];

  const pageCount =
    Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));

  const money =
    (entry: CalcLogEntryDto, value: string | null) => `${formatMoney(value, locale, currencyDecimals(entry.currency_code))} ${entry.currency_code ?? ""}`.trim();

  const columns =
    useMemo<DataTableColumnDef<CalcLogEntryDto>[]>(
      () => [
        {
          id: "when",
          header: t("calcLog.cols.when"),
          cell: ({ row }) => (
            <button
              type="button"
              onClick={() => setOpenId(row.original.id)}
              className="rounded-sm text-start font-semibold text-fg hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <bdi>{row.original.server_received_at ? formatDateTime(row.original.server_received_at, locale) : formatDay(row.original.tax_date, locale)}</bdi>
            </button>
          ),
        },
        {
          id: "branch",
          header: t("exemptions.fields.branch"),
          cell: ({ row }) => row.original.branch_name ?? "—",
        },
        {
          id: "source",
          header: t("calcLog.cols.source"),
          cell: ({ row }) => (
            <span className="flex flex-wrap items-center gap-1.5">
              {t(`calcLog.source.${row.original.source_document_type ?? "preview"}`, { defaultValue: row.original.source_document_type ?? "—" })}
              {row.original.channel && <span className="type-caption text-fg-muted">· {t(`channels.${row.original.channel}`)}</span>}
              {row.original.estimated && <Badge variant="warning">{t("calcLog.estimated")}</Badge>}
            </span>
          ),
        },
        {
          id: "tax",
          header: t("calcLog.cols.tax"),
          cell: ({ row }) => (
            <bdi
              dir="ltr"
              className="font-semibold"
            >
              {money(row.original, row.original.rounded_amount)}
            </bdi>
          ),
        },
        {
          id: "exempted",
          header: t("calcLog.cols.exempted"),
          cell: ({ row }) =>
            Number(row.original.exempted_amount ?? 0) > 0 ? (
              <bdi
                dir="ltr"
                className="text-success"
              >
                {money(row.original, row.original.exempted_amount)}
              </bdi>
            ) : (
              <span className="text-fg-muted">—</span>
            ),
        },
        {
          id: "by",
          header: t("calcLog.cols.by"),
          cell: ({ row }) => row.original.created_by_name ?? "—",
        },
      ],
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [t, locale],
    );

  return (
    <>
      <ListPageTemplate
        title={t("calcLog.title")}
        description={t("calcLog.description")}
        total={query.data?.total}
        filters={
          <div className="grid gap-3 sm:grid-cols-3">
            <FormField
              id="calc-from"
              label={t("filters.from")}
              className="gap-1"
            >
              <Input
                id="calc-from"
                type="date"
                value={dateFrom}
                max={dateTo}
                onChange={(event) => list.setFilter("from", event.target.value || null)}
              />
            </FormField>
            <FormField
              id="calc-to"
              label={t("filters.to")}
              className="gap-1"
            >
              <Input
                id="calc-to"
                type="date"
                value={dateTo}
                min={dateFrom}
                onChange={(event) => list.setFilter("to", event.target.value || null)}
              />
            </FormField>
            <FormField
              id="calc-branch"
              label={t("exemptions.fields.branch")}
              className="gap-1"
            >
              <Select
                aria-label={t("exemptions.fields.branch")}
                dir={i18n.dir()}
                value={list.filters.branch ?? ALL}
                onValueChange={(value) => list.setFilter("branch", value === ALL ? null : value)}
                options={[{ value: ALL, label: t("filters.allBranches") }, ...(branches.data ?? []).map((branch) => ({ value: branch.id, label: branch.name }))]}
              />
            </FormField>
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(list.filters.from || list.filters.to || list.filters.branch)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{
          icon: (
            <ScrollText
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("calcLog.empty"),
          description: t("calcLog.emptyHint"),
        }}
        pagination={{
          page: Math.min(list.page, pageCount),
          pageCount,
          onPageChange: list.setPage,
        }}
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
          {rows.map((entry) => (
            <li
              key={entry.id}
              className="space-y-1 px-4 py-3"
            >
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setOpenId(entry.id)}
                  className="text-start font-semibold text-fg hover:text-brand-primary"
                >
                  <bdi>{entry.server_received_at ? formatDateTime(entry.server_received_at, locale) : formatDay(entry.tax_date, locale)}</bdi>
                </button>
                <bdi
                  dir="ltr"
                  className="font-semibold"
                >
                  {money(entry, entry.rounded_amount)}
                </bdi>
              </div>
              <p className="type-caption text-fg-muted">
                {entry.branch_name ?? "—"} · {t(`calcLog.source.${entry.source_document_type ?? "preview"}`, { defaultValue: entry.source_document_type ?? "—" })}
              </p>
            </li>
          ))}
        </ul>
      </ListPageTemplate>

      {openId && (
        <EntrySheet
          id={openId}
          onOpenChange={(open) => {
            if (!open) {
              setOpenId(null);
            }
          }}
        />
      )}
    </>
  );
}
