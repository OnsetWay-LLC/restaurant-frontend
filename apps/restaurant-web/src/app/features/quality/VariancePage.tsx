import {
  useState,
} from "react";

import {
  Link,
  useSearchParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  InfoBanner,
} from "@onsetway/ui";

import {
  pct,
  qty,
  todayIso,
} from "../production/kit/form-logic";

import {
  DateInput,
  FilterBranch,
  FilterRow,
  FilterSelect,
  Pill,
  QueryBlock,
  RowsTable,
  TabbedPage,
} from "../production/kit/kit";

import {
  useBranchName,
  useCurrentBranchId,
  useRun,
} from "../production/kit/hooks";

import {
  Q,
  QLT,
  qlt,
  type CostAllocation,
  type VarianceItem,
} from "./qlt-common";

import {
  ALLOCATION_KEYS,
  drilldownFilters,
  drilldownHref,
  rangeProblem,
} from "./qlt-logic";

function yesterday(): string {
  const day = new Date();

  day.setDate(day.getDate() - 1);

  return todayIso(day);
}

function VarianceTab() {
  const { t } = useTranslation("restaurant/quality");
  const canCompute = useCan(QLT.varianceCompute);
  const current = useCurrentBranchId();
  const [params] = useSearchParams();
  /*
   * A drilldown (K4 §9) opens on its branch and
   * the period's last day.
   */
  const [filters, setFilters] = useState(() => {
    const linked = drilldownFilters(params);

    return { branch_id: linked.branch_id ?? current, date: linked.to ?? yesterday(), status: "" };
  });
  const query = qlt.useAreaQuery<{ computed?: boolean; open_orders?: number; needs_review_count?: number; items?: VarianceItem[] }>(
    ["variance", filters],
    `${Q}/variance`,
    { branch_id: filters.branch_id || undefined, date: filters.date || undefined, status: filters.status || undefined, limit: 200 },
    Boolean(filters.branch_id),
  );
  const send = qlt.useAreaSend();
  const run = useRun();
  const rows = query.data?.items ?? [];
  const set = (patch: Partial<typeof filters>) => setFilters((before) => ({ ...before, ...patch }));

  return (
    <div className="space-y-4">
      <FilterRow>
        <FilterBranch
          value={filters.branch_id}
          onChange={(value) => set({ branch_id: value })}
        />
        <DateInput
          label={t("variance.date")}
          value={filters.date}
          onChange={(value) => set({ date: value })}
        />
        <FilterSelect
          label={t("common.status")}
          value={filters.status}
          options={(["ok", "needs_review"] as const).map((value) => ({ value, label: t(`variance.statuses.${value}`) }))}
          onChange={(value) => set({ status: value })}
        />
        {canCompute && filters.branch_id && (
          <Button
            variant="outline"
            disabled={send.isPending}
            onClick={() => void run(() => send.mutateAsync({ path: `${Q}/variance/actions/compute`, body: { branch_id: filters.branch_id, date: filters.date } }), t("variance.computed"))}
          >
            {t("variance.compute")}
          </Button>
        )}
      </FilterRow>
      {!filters.branch_id ? (
        <InfoBanner title={t("common.pickBranch")} />
      ) : (
        <>
          {query.data && (
            <div className="space-y-2">
              {query.data.computed === false && <InfoBanner title={t("variance.notComputed")} />}
              {(query.data.open_orders ?? 0) > 0 && <InfoBanner tone="warning" title={t("variance.openOrders", { count: query.data.open_orders ?? 0 })} />}
              {(query.data.needs_review_count ?? 0) > 0 && <InfoBanner tone="warning" title={t("variance.needsReview", { count: query.data.needs_review_count ?? 0 })} />}
            </div>
          )}
          <QueryBlock
            query={query}
            rows={rows}
            empty={t("variance.empty")}
          >
            <RowsTable
              rows={rows}
              rowKey={(row) => row.item_id}
              columns={[
                { key: "item", label: t("common.item"), render: (row) => <bdi className="font-semibold text-fg">{row.item_name ?? "—"}</bdi> },
                { key: "theoretical", label: t("variance.theoretical"), end: true, render: (row) => <bdi dir="ltr">{qty(row.theoretical_qty)}</bdi> },
                { key: "actual", label: t("variance.actual"), end: true, render: (row) => <bdi dir="ltr">{qty(row.actual_qty)}</bdi> },
                { key: "variance", label: t("variance.variance"), end: true, render: (row) => <bdi dir="ltr">{`${qty(row.variance_qty)} (${pct(row.variance_pct)})`}</bdi> },
                { key: "documented", label: t("variance.documented"), end: true, render: (row) => <bdi dir="ltr">{qty(row.documented_qty)}</bdi> },
                { key: "unexplained", label: t("variance.unexplained"), end: true, render: (row) => <bdi dir="ltr">{`${qty(row.unexplained_qty)} · ${qty(row.unexplained_value)}`}</bdi> },
                { key: "status", label: t("common.status"), render: (row) => <Pill tone={row.status === "needs_review" ? "warning" : "success"}>{t(`variance.statuses.${row.status}`)}</Pill> },
              ]}
            />
          </QueryBlock>
        </>
      )}
    </div>
  );
}

function AllocationTab() {
  const { t } = useTranslation("restaurant/quality");
  const current = useCurrentBranchId();
  const today = todayIso();
  const [filters, setFilters] = useState({ branch_id: current, from: `${today.slice(0, 8)}01`, to: today });
  const problem = rangeProblem(filters.from, filters.to);
  const query = qlt.useAreaQuery<CostAllocation>(["allocation", filters], `${Q}/cost-allocation`, filters, Boolean(filters.branch_id && filters.from && filters.to && !problem));
  const data = query.data;
  const set = (patch: Partial<typeof filters>) => setFilters((before) => ({ ...before, ...patch }));
  const order = (key: string) => ALLOCATION_KEYS.indexOf(key as (typeof ALLOCATION_KEYS)[number]);

  return (
    <div className="space-y-4">
      <FilterRow>
        <FilterBranch
          value={filters.branch_id}
          onChange={(value) => set({ branch_id: value })}
        />
        <DateInput
          label={t("common.from")}
          value={filters.from}
          onChange={(value) => set({ from: value })}
        />
        <DateInput
          label={t("common.to")}
          value={filters.to}
          onChange={(value) => set({ to: value })}
        />
      </FilterRow>
      {problem && <InfoBanner tone="danger" title={t(`variance.range.${problem}`)} />}
      {!filters.branch_id ? (
        <InfoBanner title={t("common.pickBranch")} />
      ) : (
        !problem && (
          <QueryBlock
            query={query}
            rows={data ? [data] : []}
            empty={t("variance.empty")}
          >
            {data?.insufficient_data ? (
              <InfoBanner title={t("variance.insufficient")} />
            ) : (
              <div className="space-y-3">
                <p className="type-body text-fg">{t("variance.cogs", { value: qty(data?.cogs) })}</p>
                <RowsTable
                  rows={[...(data?.categories ?? [])].sort((a, b) => order(a.key) - order(b.key))}
                  rowKey={(row) => row.key}
                  columns={[
                    {
                      key: "key",
                      label: t("variance.category"),
                      render: (row) => {
                        const target = drilldownHref(row.key, { branch: filters.branch_id, from: filters.from, to: filters.to });

                        return target ? (
                          <Link
                            to={target}
                            className="font-semibold text-brand-primary underline-offset-4 hover:underline focus-visible:underline"
                          >
                            {t(`variance.categories.${row.key}`, { defaultValue: row.key })}
                          </Link>
                        ) : (
                          t(`variance.categories.${row.key}`, { defaultValue: row.key })
                        );
                      },
                    },
                    { key: "value", label: t("common.value"), end: true, render: (row) => <bdi dir="ltr">{qty(row.value)}</bdi> },
                    { key: "pct", label: t("variance.pctOfCogs"), end: true, render: (row) => <bdi dir="ltr">{pct(row.pct_of_cogs)}</bdi> },
                  ]}
                />
                <p className="type-body-sm font-semibold text-fg">{t("variance.total", { value: qty(data?.total_non_revenue), pct: pct(data?.total_pct_of_cogs) })}</p>
              </div>
            )}
          </QueryBlock>
        )
      )}
    </div>
  );
}

function CompareTab() {
  const { t } = useTranslation("restaurant/quality");
  const branchName = useBranchName();
  const today = todayIso();
  const [filters, setFilters] = useState({ a: "", b: "", from: `${today.slice(0, 8)}01`, to: today });
  const problem = rangeProblem(filters.from, filters.to);
  const ready = Boolean(filters.a && filters.b && filters.a !== filters.b && !problem);
  const query = qlt.useAreaList<CostAllocation & { branch_id: string }>(["allocation-compare", filters], `${Q}/cost-allocation/compare`, { branch_ids: `${filters.a},${filters.b}`, from: filters.from, to: filters.to }, ready);
  const rows = query.data ?? [];
  const set = (patch: Partial<typeof filters>) => setFilters((before) => ({ ...before, ...patch }));
  const valueOf = (row: CostAllocation, key: string) => row.categories?.find((item) => item.key === key);

  return (
    <div className="space-y-4">
      <FilterRow>
        <FilterBranch
          value={filters.a}
          onChange={(value) => set({ a: value })}
        />
        <FilterBranch
          value={filters.b}
          onChange={(value) => set({ b: value })}
        />
        <DateInput
          label={t("common.from")}
          value={filters.from}
          onChange={(value) => set({ from: value })}
        />
        <DateInput
          label={t("common.to")}
          value={filters.to}
          onChange={(value) => set({ to: value })}
        />
      </FilterRow>
      {problem && <InfoBanner tone="danger" title={t(`variance.range.${problem}`)} />}
      {!ready ? (
        <InfoBanner title={t("variance.pickTwo")} />
      ) : (
        <QueryBlock
          query={query}
          rows={rows}
          empty={t("variance.empty")}
        >
          <RowsTable
            rows={[...ALLOCATION_KEYS]}
            rowKey={(key) => key}
            columns={[
              { key: "key", label: t("variance.category"), render: (key) => t(`variance.categories.${key}`) },
              ...rows.map((row) => ({
                key: row.branch_id,
                label: <bdi>{branchName(row.branch_id)}</bdi>,
                end: true,
                render: (key: string) => (row.insufficient_data ? "—" : <bdi dir="ltr">{`${qty(valueOf(row, key)?.value)} (${pct(valueOf(row, key)?.pct_of_cogs)})`}</bdi>),
              })),
            ]}
          />
        </QueryBlock>
      )}
    </div>
  );
}

/*
 * ==========================================
 * VARIANCE & COST — /quality/variance (K4 §9)
 * ==========================================
 */
export function VariancePage() {
  const { t } = useTranslation("restaurant/quality");
  const canAllocation = useCan(QLT.costAllocation);
  const canVariance = useCan(QLT.varianceView);

  return (
    <TabbedPage
      title={t("variance.title")}
      description={t("variance.description")}
      label={t("variance.title")}
      tabs={[
        { value: "variance", label: t("variance.daily"), hidden: !canVariance, content: <VarianceTab /> },
        { value: "allocation", label: t("variance.allocation"), hidden: !canAllocation, content: <AllocationTab /> },
        { value: "compare", label: t("variance.compare"), hidden: !canAllocation, content: <CompareTab /> },
      ]}
    />
  );
}
