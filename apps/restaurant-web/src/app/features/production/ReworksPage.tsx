import {
  useState,
} from "react";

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
} from "@onsetway/ui";

import {
  qty,
  pct,
} from "./kit/form-logic";

import {
  DateInput,
  FilterBranch,
  FilterRow,
  FilterSelect,
  Pill,
  QueryBlock,
  RowsTable,
  SpecSheet,
  TabbedPage,
} from "./kit/kit";

import {
  useRun,
} from "./kit/hooks";

import {
  PRD,
  REPORTS,
  REWORKS,
  prd,
  type Rework,
  type YieldPoint,
} from "./prd-common";

import {
  ReworkSheet,
} from "./ProductionOrderDetailPage";

const REWORK_STATUSES = ["pending_approval", "approved", "rejected"] as const;

function ReworksTab() {
  const { t } = useTranslation("restaurant/production");
  const language = i18n.resolvedLanguage ?? "en";
  const canCreate = useCan(PRD.reworkCreate);
  const canApprove = useCan(PRD.reworkApprove);
  const [status, setStatus] = useState("");
  const [making, setMaking] = useState(false);
  const [rejecting, setRejecting] = useState<Rework | null>(null);
  const query = prd.useAreaList<Rework>(["reworks"], REWORKS, { status: status || undefined });
  const send = prd.useAreaSend();
  const run = useRun();
  const rows = query.data ?? [];

  return (
    <div className="space-y-4">
      <FilterRow>
        <FilterSelect
          label={t("orders.status")}
          value={status}
          options={REWORK_STATUSES.map((value) => ({ value, label: t(`reworks.statuses.${value}`) }))}
          onChange={setStatus}
        />
        {canCreate && <Button onClick={() => setMaking(true)}>{t("reworks.new")}</Button>}
      </FilterRow>
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("reworks.empty")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            { key: "from", label: t("reworks.source"), render: (row) => <bdi>{`${row.source_item_name ?? ""} × ${qty(row.source_qty)}`}</bdi> },
            { key: "to", label: t("reworks.target"), render: (row) => <bdi>{`${row.target_item_name ?? ""} × ${qty(row.target_qty)}`}</bdi> },
            { key: "warehouse", label: t("orders.warehouse"), render: (row) => <bdi>{row.warehouse_name ?? "—"}</bdi> },
            { key: "reason", label: t("kit.reason"), render: (row) => row.reason ?? "—" },
            { key: "status", label: t("orders.status"), render: (row) => <Pill tone={row.status === "approved" ? "success" : row.status === "rejected" ? "danger" : "warning"}>{t(`reworks.statuses.${row.status}`, { defaultValue: row.status })}</Pill> },
            { key: "when", label: t("orders.created"), render: (row) => (row.created_at ? formatDateTime(row.created_at, language) : "—") },
            {
              key: "act",
              label: <span className="sr-only">{t("kit.actions")}</span>,
              render: (row) =>
                canApprove && row.status === "pending_approval" ? (
                  <span className="flex gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={send.isPending}
                      onClick={() => void run(() => send.mutateAsync({ path: `${REWORKS}/${row.id}/approve` }))}
                    >
                      {t("kit.approve")}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setRejecting(row)}
                    >
                      {t("kit.reject")}
                    </Button>
                  </span>
                ) : null,
            },
          ]}
        />
      </QueryBlock>
      {making && <ReworkSheet onOpenChange={() => setMaking(false)} />}
      {rejecting && (
        <SpecSheet
          title={t("kit.reject")}
          destructive
          submitLabel={t("kit.reject")}
          specs={[{ key: "reason", label: t("kit.reason"), kind: "textarea", required: true, minLength: 3 }]}
          onSubmit={(values) => send.mutateAsync({ path: `${REWORKS}/${rejecting.id}/reject`, body: { reason: values.reason.trim() } })}
          onOpenChange={() => setRejecting(null)}
        />
      )}
    </div>
  );
}

function YieldTab() {
  const { t } = useTranslation("restaurant/production");
  const canView = useCan(PRD.report);
  const [filters, setFilters] = useState({ group_by: "recipe", period: "week", branch_id: "", from: "", to: "" });
  const query = prd.useAreaList<YieldPoint>(["yield", filters], `${REPORTS}/yield-trend`, { ...filters, branch_id: filters.branch_id || undefined, from: filters.from || undefined, to: filters.to || undefined }, canView);
  const rows = query.data ?? [];
  const set = (patch: Partial<typeof filters>) => setFilters((before) => ({ ...before, ...patch }));

  return (
    <div className="space-y-4">
      <FilterRow>
        <FilterSelect
          label={t("yield.groupBy")}
          value={filters.group_by}
          options={(["recipe", "chef", "station"] as const).map((value) => ({ value, label: t(`yield.groups.${value}`) }))}
          onChange={(value) => set({ group_by: value || "recipe" })}
        />
        <FilterSelect
          label={t("yield.period")}
          value={filters.period}
          options={(["day", "week", "month"] as const).map((value) => ({ value, label: t(`yield.periods.${value}`) }))}
          onChange={(value) => set({ period: value || "week" })}
        />
        <FilterBranch
          value={filters.branch_id}
          onChange={(value) => set({ branch_id: value })}
        />
        <DateInput
          label={t("kit.from")}
          value={filters.from}
          onChange={(value) => set({ from: value })}
        />
        <DateInput
          label={t("kit.to")}
          value={filters.to}
          onChange={(value) => set({ to: value })}
        />
      </FilterRow>
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("yield.empty")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row, index) => `${row.key ?? row.label ?? row.name ?? ""}-${row.period ?? ""}-${index}`}
          columns={[
            { key: "name", label: t(`yield.groups.${filters.group_by}`), render: (row) => <bdi>{row.label ?? row.name ?? "—"}</bdi> },
            { key: "period", label: t("yield.period"), render: (row) => <bdi dir="ltr">{row.period ?? "—"}</bdi> },
            { key: "orders", label: t("yield.orders"), end: true, render: (row) => row.orders ?? "—" },
            { key: "yield", label: t("orders.yield"), end: true, render: (row) => <bdi dir="ltr">{pct(row.avg_yield_pct ?? row.yield_pct)}</bdi> },
            { key: "variance", label: t("orders.variance"), end: true, render: (row) => <bdi dir="ltr">{pct(row.variance_pct)}</bdi> },
          ]}
        />
      </QueryBlock>
    </div>
  );
}

/*
 * ==========================================
 * REWORKS & YIELD — /production/reworks (K2)
 * ==========================================
 */
export function ReworksPage() {
  const { t } = useTranslation("restaurant/production");
  const canReport = useCan(PRD.report);

  return (
    <TabbedPage
      title={t("reworks.pageTitle")}
      description={t("reworks.pageDescription")}
      label={t("reworks.pageTitle")}
      tabs={[
        { value: "reworks", label: t("reworks.title"), content: <ReworksTab /> },
        { value: "yield", label: t("yield.title"), hidden: !canReport, content: <YieldTab /> },
      ]}
    />
  );
}
