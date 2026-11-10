import {
  useState,
} from "react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDate,
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  InfoBanner,
  SectionCard,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  qty,
} from "../production/kit/form-logic";

import {
  FieldInput,
  FilterRow,
  FilterSelect,
  Pill,
  QueryBlock,
  RowsTable,
  SpecSheet,
  TabbedPage,
} from "../production/kit/kit";

import {
  useBranchName,
  useRun,
} from "../production/kit/hooks";

import {
  Q,
  QLT,
  qlt,
  type AffectedOrder,
  type BatchHold,
} from "./qlt-common";

import {
  holdActions,
  type HoldAction,
} from "./qlt-logic";

function OrdersTable({ rows }: { rows: AffectedOrder[] }) {
  const { t } = useTranslation("restaurant/quality");
  const language = i18n.resolvedLanguage ?? "en";
  const branchName = useBranchName();

  return (
    <RowsTable
      rows={rows}
      rowKey={(row, index) => `${row.order_id}-${row.line_id ?? index}`}
      columns={[
        { key: "no", label: t("holds.orderNo"), render: (row) => <bdi dir="ltr">{row.daily_no ?? "—"}</bdi> },
        { key: "date", label: t("holds.businessDate"), render: (row) => (row.business_date ? formatDate(row.business_date, language) : "—") },
        { key: "branch", label: t("common.branch"), render: (row) => <bdi>{row.branch_name ?? branchName(row.branch_id)}</bdi> },
        { key: "item", label: t("common.item"), render: (row) => <bdi>{row.item_name ?? "—"}</bdi> },
        { key: "qty", label: t("common.qty"), end: true, render: (row) => <bdi dir="ltr">{qty(row.qty)}</bdi> },
      ]}
    />
  );
}

function AffectedSheet({ hold, onOpenChange }: { hold: BatchHold; onOpenChange: () => void }) {
  const { t } = useTranslation("restaurant/quality");
  const query = qlt.useAreaList<AffectedOrder>(["affected", hold.id], `${Q}/batch-holds/${hold.id}/affected-orders`);

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("holds.affected")}
      description={[hold.item_name, hold.batch_no].filter(Boolean).join(" · ")}
      submitLabel={t("common.close")}
      isSubmitting={false}
      isDirty={false}
      size="lg"
      onSubmit={async () => onOpenChange()}
    >
      <QueryBlock
        query={query}
        rows={query.data}
        empty={t("holds.noAffected")}
      >
        <OrdersTable rows={query.data ?? []} />
      </QueryBlock>
    </FormSheet>
  );
}

function HoldsTab() {
  const { t } = useTranslation("restaurant/quality");
  const language = i18n.resolvedLanguage ?? "en";
  const canCreate = useCan(QLT.holdCreate);
  const perms = { release: useCan(QLT.holdRelease), escalate: useCan(QLT.holdEscalate), close: useCan(QLT.holdClose) };
  const [filters, setFilters] = useState({ status: "", kind: "" });
  const query = qlt.useAreaList<BatchHold>(["holds", filters], `${Q}/batch-holds`, { status: filters.status || undefined, kind: filters.kind || undefined });
  const send = qlt.useAreaSend();
  const run = useRun();
  const [making, setMaking] = useState(false);
  const [acting, setActing] = useState<{ hold: BatchHold; action: Exclude<HoldAction, "escalate"> } | null>(null);
  const [showing, setShowing] = useState<BatchHold | null>(null);
  const rows = query.data ?? [];

  return (
    <div className="space-y-4">
      <FilterRow>
        <FilterSelect
          label={t("holds.kind")}
          value={filters.kind}
          options={(["hold", "recall"] as const).map((value) => ({ value, label: t(`holds.kinds.${value}`) }))}
          onChange={(value) => setFilters((before) => ({ ...before, kind: value }))}
        />
        <FilterSelect
          label={t("common.status")}
          value={filters.status}
          options={(["active", "released", "closed"] as const).map((value) => ({ value, label: t(`holds.statuses.${value}`) }))}
          onChange={(value) => setFilters((before) => ({ ...before, status: value }))}
        />
        {canCreate && <Button onClick={() => setMaking(true)}>{t("holds.new")}</Button>}
      </FilterRow>
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("holds.empty")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            { key: "batch", label: t("common.batch"), render: (row) => <span className="flex flex-col"><bdi className="font-semibold text-fg">{row.item_name ?? "—"}</bdi><bdi dir="ltr" className="type-caption text-fg-secondary">{row.batch_no}</bdi></span> },
            { key: "kind", label: t("holds.kind"), render: (row) => <Pill tone={row.kind === "recall" ? "danger" : "warning"}>{t(`holds.kinds.${row.kind}`)}</Pill> },
            { key: "status", label: t("common.status"), render: (row) => t(`holds.statuses.${row.status}`, { defaultValue: row.status }) },
            { key: "reason", label: t("common.reason"), render: (row) => row.reason ?? "—" },
            { key: "when", label: t("common.when"), render: (row) => (row.created_at ? formatDateTime(row.created_at, language) : "—") },
            {
              key: "act",
              label: <span className="sr-only">{t("common.actions")}</span>,
              render: (row) => (
                <span className="flex flex-wrap gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowing(row)}
                  >
                    {t("holds.affected")}
                  </Button>
                  {holdActions(row, perms).map((action) => (
                    <Button
                      key={action}
                      size="sm"
                      variant={action === "escalate" ? "outline" : "ghost"}
                      disabled={send.isPending}
                      onClick={() => {
                        if (action === "escalate") void run(() => send.mutateAsync({ path: `${Q}/batch-holds/${row.id}/actions/escalate` }), t("holds.escalated"));
                        else setActing({ hold: row, action });
                      }}
                    >
                      {t(`holds.actions.${action}`)}
                    </Button>
                  ))}
                </span>
              ),
            },
          ]}
        />
      </QueryBlock>
      {making && (
        <SpecSheet
          title={t("holds.new")}
          description={t("holds.newHint")}
          specs={[
            { key: "warehouse_id", label: t("common.warehouse"), kind: "warehouse" },
            { key: "batch_id", label: t("common.batch"), kind: "batch", required: true },
            { key: "reason", label: t("common.reason"), kind: "textarea", required: true, minLength: 3 },
          ]}
          onSubmit={(values) => send.mutateAsync({ path: `${Q}/batch-holds`, body: { batch_id: values.batch_id, reason: values.reason.trim() } })}
          onOpenChange={() => setMaking(false)}
        />
      )}
      {acting && (
        <SpecSheet
          title={t(`holds.actions.${acting.action}`)}
          description={acting.action === "close" ? t("holds.closeHint") : undefined}
          submitLabel={t(`holds.actions.${acting.action}`)}
          specs={[{ key: "text", label: acting.action === "release" ? t("common.notes") : t("common.reason"), kind: "textarea", required: true, minLength: 3 }]}
          onSubmit={(values) => send.mutateAsync({ path: `${Q}/batch-holds/${acting.hold.id}/actions/${acting.action}`, body: acting.action === "release" ? { note: values.text.trim() } : { reason: values.text.trim() } })}
          onOpenChange={() => setActing(null)}
        />
      )}
      {showing && (
        <AffectedSheet
          hold={showing}
          onOpenChange={() => setShowing(null)}
        />
      )}
    </div>
  );
}

interface ForwardTrace {
  state?: "consumed" | "not_consumed";
  has_more?: boolean;
  orders?: AffectedOrder[];
  productions?: { id?: string; recipe_name?: string | null; production_no?: string | null; qty?: string | null; depth?: number }[];
  other_uses?: { type?: string; qty?: string | null; reference?: string | null }[];
}

function TraceTab() {
  const { t } = useTranslation("restaurant/quality");
  const [picked, setPicked] = useState({ batch: "", label: "", warehouse: "", depth: "2" });
  const query = qlt.useAreaQuery<ForwardTrace>(["trace", picked.batch, picked.depth], `${Q}/trace/batches/${picked.batch}/forward`, { depth: Number(picked.depth) }, Boolean(picked.batch));

  return (
    <div className="space-y-4">
      <p className="type-body-sm text-fg-secondary">{t("holds.traceHint")}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <FieldInput
          spec={{ key: "warehouse_id", label: t("common.warehouse"), kind: "warehouse" }}
          values={{ warehouse_id: picked.warehouse }}
          onChange={(patch) => setPicked((before) => ({ ...before, warehouse: patch.warehouse_id ?? "" }))}
        />
        <FieldInput
          spec={{ key: "batch", label: t("common.batch"), kind: "batch" }}
          values={{ batch: picked.batch, batch__label: picked.label, warehouse_id: picked.warehouse }}
          onChange={(patch) => setPicked((before) => ({ ...before, batch: patch.batch ?? "", label: patch.batch__label ?? "" }))}
        />
        <FieldInput
          spec={{ key: "depth", label: t("holds.depth"), kind: "select", required: true, options: ["1", "2", "3", "4", "5"].map((value) => ({ value, label: value })) }}
          values={{ depth: picked.depth }}
          onChange={(patch) => setPicked((before) => ({ ...before, depth: patch.depth ?? "2" }))}
        />
      </div>
      {picked.batch && (
        <QueryBlock
          query={query}
          rows={query.data ? [query.data] : []}
          empty={t("holds.noTrace")}
        >
          <div className="space-y-4">
            <InfoBanner
              tone={query.data?.state === "consumed" ? "warning" : "info"}
              title={query.data?.state === "consumed" ? t("holds.consumed") : t("holds.notConsumed")}
              description={query.data?.has_more ? t("holds.hasMore") : undefined}
            />
            <SectionCard title={t("holds.orders")}>
              {(query.data?.orders ?? []).length ? <OrdersTable rows={query.data?.orders ?? []} /> : <p className="type-body-sm text-fg-secondary">{t("holds.noAffected")}</p>}
            </SectionCard>
            {(query.data?.productions ?? []).length > 0 && (
              <SectionCard title={t("holds.productions")}>
                <ul className="space-y-1 type-body-sm">
                  {(query.data?.productions ?? []).map((row, index) => (
                    <li key={row.id ?? index}>
                      <bdi>{row.recipe_name ?? "—"}</bdi> {row.production_no && <bdi dir="ltr">({row.production_no})</bdi>} — <bdi dir="ltr">{qty(row.qty)}</bdi>
                    </li>
                  ))}
                </ul>
              </SectionCard>
            )}
          </div>
        </QueryBlock>
      )}
    </div>
  );
}

/*
 * ==========================================
 * HOLDS & RECALLS — /quality/holds (K4 §4–5)
 * ==========================================
 */
export function BatchHoldsPage() {
  const { t } = useTranslation("restaurant/quality");
  const canTrace = useCan(QLT.trace);

  return (
    <TabbedPage
      title={t("holds.title")}
      description={t("holds.description")}
      label={t("holds.title")}
      tabs={[
        { value: "holds", label: t("holds.list"), content: <HoldsTab /> },
        { value: "trace", label: t("holds.trace"), hidden: !canTrace, content: <TraceTab /> },
      ]}
    />
  );
}
