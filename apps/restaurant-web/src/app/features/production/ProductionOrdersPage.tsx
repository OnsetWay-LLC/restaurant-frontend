import {
  useState,
} from "react";

import {
  Factory,
  Plus,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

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
  Input,
  Select,
} from "@onsetway/ui";

import {
  useIdempotencyKey,
} from "../../lib/idempotency";

import {
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  useRecipeName,
  useRecipes,
} from "../recipes/recipes-common";

import {
  qty,
  pct,
  rowsOf,
} from "./kit/form-logic";

import {
  Pill,
  RowsTable,
  SpecSheet,
} from "./kit/kit";

import {
  useCurrentBranchId,
} from "./kit/hooks";

import {
  ORDERS,
  PRD,
  prd,
  type OrderDetail,
  type OrderRow,
} from "./prd-common";

import {
  orderStage,
  stageTone,
} from "./prd-logic";

const PAGE = 20;

const STATUSES = ["planned", "in_progress", "closed", "cancelled"] as const;

/*
 * A new order for a prep recipe. The key is
 * made once per open sheet, so a double click
 * makes one order.
 */
function NewOrderSheet({ onOpenChange }: { onOpenChange: () => void }) {
  const { t } = useTranslation("restaurant/production");
  const navigate = useNavigate();
  const send = prd.useAreaSend<OrderDetail>();
  const nameOf = useRecipeName();
  const recipes = useRecipes({ recipe_type: "prep", status: "active" });
  const branchId = useCurrentBranchId();
  const idempotency = useIdempotencyKey();

  return (
    <SpecSheet
      title={t("orders.newTitle")}
      description={t("orders.newHint")}
      submitLabel={t("orders.create")}
      initial={{ branch_id: branchId, source_type: "kitchen" }}
      specs={[
        { key: "recipe_id", label: t("orders.recipe"), kind: "select", required: true, options: (recipes.data ?? []).map((row) => ({ value: row.id, label: nameOf(row) })) },
        { key: "warehouse_id", label: t("orders.warehouse"), kind: "warehouse", required: true },
        { key: "planned_qty", label: t("orders.plannedQty"), kind: "number", required: true, min: 0.0001 },
        { key: "source_type", label: t("orders.source"), kind: "select", required: true, options: (["kitchen", "central_kitchen"] as const).map((value) => ({ value, label: t(`orders.sources.${value}`) })) },
        { key: "station", label: t("orders.station"), kind: "text" },
        { key: "notes", label: t("orders.notes"), kind: "textarea" },
      ]}
      onSubmit={async (values) => {
        const order = await send.mutateAsync({
          path: ORDERS,
          key: idempotency.key,
          body: {
            recipe_id: values.recipe_id,
            warehouse_id: values.warehouse_id,
            planned_qty: Number(values.planned_qty.replace(",", ".")),
            source_type: values.source_type,
            station: values.station?.trim() || undefined,
            notes: values.notes?.trim() || undefined,
          },
        }).catch((failure: unknown) => {
          idempotency.renewAfter(failure);
          throw failure;
        });

        if (order?.id) navigate(`/production/orders/${order.id}`);
      }}
      onOpenChange={onOpenChange}
    />
  );
}

/*
 * ==========================================
 * PRODUCTION ORDERS — /production/orders (K2)
 * ==========================================
 */
export function ProductionOrdersPage() {
  const { t } = useTranslation("restaurant/production");
  const language = i18n.resolvedLanguage ?? "en";
  const nameOf = useRecipeName();
  const canCreate = useCan(PRD.create);
  const list = useListUrlState(["status", "recipe", "from", "to", "branch"]);
  const recipes = useRecipes({ recipe_type: "prep" });
  const branchId = useCurrentBranchId();
  const [making, setMaking] = useState(false);
  const query = prd.useAreaQuery<unknown>(["orders"], ORDERS, {
    status: list.filters.status,
    recipe_id: list.filters.recipe,
    // a quality drilldown (K4 §9) names its branch
    branch_id: list.filters.branch || branchId || undefined,
    from: list.filters.from,
    to: list.filters.to,
    page: list.page,
    limit: PAGE,
  });
  const rows = rowsOf<OrderRow>(query.data);
  const total = (query.data as { total?: number } | undefined)?.total ?? rows.length;
  const pageCount = Math.max(1, Math.ceil(total / PAGE));

  return (
    <>
      <ListPageTemplate
        title={t("orders.title")}
        description={t("orders.description")}
        primaryAction={
          canCreate ? (
            <Button onClick={() => setMaking(true)}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("orders.new")}
            </Button>
          ) : undefined
        }
        filters={
          <>
            <Select
              aria-label={t("orders.status")}
              dir={i18n.dir()}
              value={list.filters.status ?? "all"}
              onValueChange={(value) => list.setFilter("status", value === "all" ? null : value)}
              options={[{ value: "all", label: t("orders.allStatuses") }, ...STATUSES.map((value) => ({ value, label: t(`orders.statuses.${value}`) }))]}
            />
            <Select
              aria-label={t("orders.recipe")}
              dir={i18n.dir()}
              value={list.filters.recipe ?? "all"}
              onValueChange={(value) => list.setFilter("recipe", value === "all" ? null : value)}
              options={[{ value: "all", label: t("orders.allRecipes") }, ...(recipes.data ?? []).filter((row) => !row.branch_id).map((row) => ({ value: row.id, label: nameOf(row) }))]}
            />
            <Input
              type="date"
              dir="ltr"
              aria-label={t("kit.from")}
              value={list.filters.from ?? ""}
              onChange={(event) => list.setFilter("from", event.target.value || null)}
            />
            <Input
              type="date"
              dir="ltr"
              aria-label={t("kit.to")}
              value={list.filters.to ?? ""}
              onChange={(event) => list.setFilter("to", event.target.value || null)}
            />
          </>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(list.filters.status || list.filters.recipe || list.filters.from || list.filters.to)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{
          icon: (
            <Factory
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("orders.empty"),
          description: t("orders.emptyHint"),
        }}
        pagination={{ page: Math.min(list.page, pageCount), pageCount, onPageChange: list.setPage }}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            {
              key: "recipe",
              label: t("orders.recipe"),
              render: (row) => (
                <Link
                  to={`/production/orders/${row.id}`}
                  className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline"
                >
                  <bdi>{nameOf(row)}</bdi>
                  {row.order_no && <bdi dir="ltr" className="ms-2 type-caption text-fg-secondary">{row.order_no}</bdi>}
                </Link>
              ),
            },
            { key: "warehouse", label: t("orders.warehouse"), render: (row) => <bdi>{row.warehouse_name ?? "—"}</bdi> },
            { key: "status", label: t("orders.status"), render: (row) => <Pill tone={stageTone(orderStage(row))}>{t(`orders.stages.${orderStage(row)}`)}</Pill> },
            { key: "planned", label: t("orders.plannedQty"), end: true, render: (row) => <bdi dir="ltr">{qty(row.planned_qty)}</bdi> },
            { key: "actual", label: t("orders.actualQty"), end: true, render: (row) => <bdi dir="ltr">{qty(row.actual_qty)}</bdi> },
            {
              key: "yield",
              label: t("orders.yield"),
              end: true,
              render: (row) => (
                <span className="inline-flex items-center gap-2">
                  <bdi dir="ltr">{pct(row.yield_pct)}</bdi>
                  {row.within_tolerance === false && <Pill tone="warning">{t("orders.outOfTolerance")}</Pill>}
                </span>
              ),
            },
            { key: "when", label: t("orders.created"), render: (row) => (row.created_at ? formatDateTime(row.created_at, language) : "—") },
          ]}
        />
      </ListPageTemplate>

      {making && <NewOrderSheet onOpenChange={() => setMaking(false)} />}
    </>
  );
}
