import {
  useMemo,
} from "react";

import {
  GitBranch,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  DataTable,
  FormField,
  Select,
  Switch,
  type DataTableColumnDef,
} from "@onsetway/ui";

import {
  formatDay,
} from "@onsetway/app-kit";

import {
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  OverrideStatusBadge,
  Rate,
  RateDifference,
} from "./components/tax-ui";

import {
  useAllOverrides,
  useTaxBranches,
} from "./tax.queries";

import type {
  RateOverride,
} from "./tax.types";

/*
 * ==========================================
 * BRANCHES OFF THE HEAD-OFFICE RATE
 * — /tax/overrides
 * ==========================================
 *
 * TAX v2.1 §7 (GET /tax/rate-overrides): every
 * branch that set its own rate, against the
 * head office's (lower green, higher red),
 * with its reason and who set it. Running and
 * scheduled by default; the whole history on
 * demand.
 */
const ALL = "__all__";

export function RateOverridesPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const list =
    useListUrlState(["branch", "history"]);

  const branchId =
    list.filters.branch ?? "";

  const history =
    list.filters.history === "1";

  const branches =
    useTaxBranches();

  const query =
    useAllOverrides(branchId, !history);

  const rows =
    query.data ?? [];

  const period =
    (override: RateOverride) =>
      override.effectiveTo
        ? t("rates.period", { from: formatDay(override.effectiveFrom, locale), to: formatDay(override.effectiveTo, locale) })
        : t("rates.since", { from: formatDay(override.effectiveFrom, locale) });

  const columns =
    useMemo<DataTableColumnDef<RateOverride>[]>(
      () => [
        {
          id: "branch",
          header: t("overrides.columns.branch"),
          cell: ({ row }) => <span className="font-semibold text-fg">{row.original.branchName ?? "—"}</span>,
        },
        {
          id: "group",
          header: t("overrides.columns.group"),
          cell: ({ row }) => row.original.groupName ?? row.original.groupCode,
        },
        {
          id: "rates",
          header: t("overrides.columns.rate"),
          cell: ({ row }) => (
            <span className="flex flex-wrap items-center gap-2">
              <Rate
                value={row.original.rate}
                className="font-semibold text-fg"
              />
              <span className="type-caption text-fg-muted">
                {t("overrides.vs")} <Rate value={row.original.headOfficeRate} />
              </span>
            </span>
          ),
        },
        {
          id: "difference",
          header: t("overrides.columns.difference"),
          cell: ({ row }) => <RateDifference value={row.original.difference} />,
        },
        {
          id: "period",
          header: t("overrides.columns.period"),
          cell: ({ row }) => <bdi className="type-body-sm">{period(row.original)}</bdi>,
        },
        {
          id: "reason",
          header: t("overrides.columns.reason"),
          cell: ({ row }) => (
            <div className="max-w-xs">
              <p className="truncate type-body-sm text-fg">{row.original.reason ?? "—"}</p>
              {row.original.createdByName && <p className="type-caption text-fg-muted">{t("branchRates.by", { name: row.original.createdByName })}</p>}
            </div>
          ),
        },
        {
          id: "status",
          header: t("overrides.columns.status"),
          cell: ({ row }) => <OverrideStatusBadge status={row.original.status} />,
        },
      ],
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [t, locale],
    );

  return (
    <ListPageTemplate
      title={t("overrides.title")}
      description={t("overrides.description")}
      total={query.isPending ? undefined : rows.length}
      filters={
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <FormField
            id="overrides-branch"
            label={t("overrides.columns.branch")}
            className="gap-1 sm:w-64"
          >
            <Select
              aria-label={t("overrides.columns.branch")}
              dir={i18n.dir()}
              value={branchId || ALL}
              onValueChange={(value) => list.setFilter("branch", value === ALL ? null : value)}
              options={[
                { value: ALL, label: t("filters.allBranches") },
                ...(branches.data ?? []).filter((branch) => !branch.isHeadOffice).map((branch) => ({ value: branch.id, label: branch.name })),
              ]}
            />
          </FormField>
          <label className="flex h-10 items-center gap-2 type-body-sm text-fg-secondary">
            <Switch
              checked={history}
              onCheckedChange={(on) => list.setFilter("history", on ? "1" : null)}
            />
            {t("overrides.history")}
          </label>
        </div>
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => {
        void query.refetch();
      }}
      isFiltered={Boolean(branchId) || history}
      onClearFilters={list.clearAll}
      isEmpty={rows.length === 0}
      empty={{
        icon: (
          <GitBranch
            aria-hidden="true"
            className="size-6"
          />
        ),
        title: t("overrides.empty"),
        description: t("overrides.emptyHint"),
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
        {rows.map((override) => (
          <li
            key={override.id}
            className="space-y-1.5 px-4 py-3"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="font-semibold text-fg">{override.branchName ?? "—"}</span>
              <OverrideStatusBadge status={override.status} />
            </div>
            <p className="flex flex-wrap items-center gap-2 type-body-sm">
              <span className="text-fg-secondary">{override.groupName ?? override.groupCode}</span>
              <Rate
                value={override.rate}
                className="font-semibold text-fg"
              />
              <RateDifference value={override.difference} />
            </p>
            <p className="type-caption text-fg-muted">
              <bdi>{period(override)}</bdi>
            </p>
            {override.reason && <p className="type-caption text-fg-secondary">«{override.reason}»</p>}
          </li>
        ))}
      </ul>
    </ListPageTemplate>
  );
}
