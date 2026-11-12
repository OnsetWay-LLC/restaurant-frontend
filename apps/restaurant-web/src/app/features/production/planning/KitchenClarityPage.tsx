import {
  useState,
} from "react";

import {
  AlertTriangle,
  FlaskConical,
  ListTodo,
  Trash2,
} from "lucide-react";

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
  EmptyState,
  SectionCard,
  StatTile,
} from "@onsetway/ui";

import {
  pct,
  qty,
  todayIso,
} from "../kit/form-logic";

import {
  DateInput,
  FieldInput,
  FilterBranch,
  FilterRow,
  FilterSelect,
  Pill,
  QueryBlock,
  RowsTable,
  SpecSheet,
  TabbedPage,
} from "../kit/kit";

import {
  useCurrentBranchId,
  useRun,
} from "../kit/hooks";

import {
  CLARITY,
  PPL,
  ROOT_CAUSES,
  ppl,
  type ClarityDashboard,
  type ImprovementAction,
  type PplAlert,
  type UnattributedWaste,
  type WasteAttribution,
} from "./ppl-common";

import {
  capacityTone,
} from "./ppl-logic";

const ACTION_STATUSES = ["open", "in_progress", "done", "cancelled"] as const;

function DashboardTab({ branchId }: { branchId: string }) {
  const { t } = useTranslation("restaurant/production");
  const [filters, setFilters] = useState({ station_id: "", date: todayIso() });
  // the dashboard is per branch (the server needs branch_id)
  const query = ppl.useAreaQuery<ClarityDashboard>(["clarity", branchId, filters], `${CLARITY}/dashboard`, { branch_id: branchId || undefined, station_id: filters.station_id || undefined, date: filters.date || undefined }, Boolean(branchId));
  const data = query.data;
  const actions = data?.open_actions ?? {};

  if (!branchId) return <EmptyState title={t("clarity.pickBranch")} />;

  return (
    <div className="space-y-5">
      <FilterRow>
        <div className="sm:w-56">
          <FieldInput
            spec={{ key: "station_id", label: t("orders.station"), kind: "station" }}
            values={{ station_id: filters.station_id, branch_id: branchId }}
            onChange={(patch) => setFilters((before) => ({ ...before, station_id: patch.station_id ?? "" }))}
          />
        </div>
        <DateInput
          label={t("plans.day")}
          value={filters.date}
          onChange={(value) => setFilters((before) => ({ ...before, date: value }))}
        />
      </FilterRow>
      <QueryBlock
        query={query}
        rows={data ? [data] : []}
        empty={t("clarity.empty")}
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatTile
            icon={<AlertTriangle />}
            label={t("clarity.openAlerts")}
            value={data?.open_alerts ?? 0}
            tone={(data?.open_alerts ?? 0) > 0 ? "warning" : "neutral"}
          />
          <StatTile
            icon={<ListTodo />}
            label={t("clarity.openActions")}
            value={t("clarity.actionsBySeverity", { critical: actions.critical ?? 0, warning: actions.warning ?? 0, info: actions.info ?? 0 })}
            tone={(actions.critical ?? 0) > 0 ? "danger" : "neutral"}
          />
          <StatTile
            icon={<Trash2 />}
            label={t("clarity.overdueWaste")}
            value={data?.overdue_unattributed_waste ?? 0}
            tone={(data?.overdue_unattributed_waste ?? 0) > 0 ? "danger" : "neutral"}
          />
          <StatTile
            icon={<FlaskConical />}
            label={t("clarity.monitoring")}
            value={t("clarity.monitoringValue", { recipes: data?.recipes_in_monitoring ?? 0, waiting: data?.proposals_waiting ?? 0 })}
          />
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <SectionCard title={t("clarity.plans")}>
            {(data?.plans ?? []).length ? (
              <RowsTable
                rows={data?.plans ?? []}
                rowKey={(row) => row.id}
                columns={[
                  { key: "type", label: t("plans.type"), render: (row) => (row.plan_type ? t(`plans.types.${row.plan_type}`, { defaultValue: row.plan_type }) : "—") },
                  { key: "date", label: t("plans.period"), render: (row) => (row.period_start ? formatDate(row.period_start, i18n.resolvedLanguage ?? "en") : "—") },
                  { key: "pct", label: t("plans.fulfillment"), end: true, render: (row) => <bdi dir="ltr">{pct(row.fulfillment_pct)}</bdi> },
                ]}
              />
            ) : (
              <p className="type-body-sm text-fg-secondary">{t("plans.empty")}</p>
            )}
          </SectionCard>
          <SectionCard title={t("plans.bottlenecks")}>
            {(data?.bottlenecks_today ?? []).length ? (
              <RowsTable
                rows={data?.bottlenecks_today ?? []}
                rowKey={(row, index) => `${row.station_id ?? ""}-${index}`}
                columns={[
                  { key: "station", label: t("orders.station"), render: (row) => <bdi>{row.station_name ?? "—"}</bdi> },
                  { key: "util", label: t("plans.util"), end: true, render: (row) => <bdi dir="ltr">{pct(row.util_pct)}</bdi> },
                  { key: "status", label: t("orders.status"), render: (row) => <Pill tone={capacityTone(row.status)}>{t(`plans.capacity.${row.status}`)}</Pill> },
                ]}
              />
            ) : (
              <p className="type-body-sm text-fg-secondary">{t("plans.noBottlenecks")}</p>
            )}
          </SectionCard>
        </div>
        {(data?.waste_by_cause ?? []).length > 0 && (
          <SectionCard title={t("clarity.wasteByCause")}>
            <RowsTable
              rows={data?.waste_by_cause ?? []}
              rowKey={(row) => row.root_cause}
              columns={[
                { key: "cause", label: t("clarity.cause"), render: (row) => t(`clarity.causes.${row.root_cause}`, { defaultValue: row.root_cause }) },
                { key: "count", label: t("yield.orders"), end: true, render: (row) => row.count ?? "—" },
                { key: "value", label: t("clarity.impact"), end: true, render: (row) => <bdi dir="ltr">{qty(row.value)}</bdi> },
              ]}
            />
          </SectionCard>
        )}
      </QueryBlock>
    </div>
  );
}

function AlertsTab({ branchId }: { branchId: string }) {
  const { t } = useTranslation("restaurant/production");
  const language = i18n.resolvedLanguage ?? "en";
  const [status, setStatus] = useState("open");
  const query = ppl.useAreaList<PplAlert>(["clarity-alerts", branchId, status], `${CLARITY}/alerts`, { branch_id: branchId || undefined, status: status || undefined });
  const send = ppl.useAreaSend();
  const run = useRun();
  const rows = query.data ?? [];

  return (
    <div className="space-y-4">
      <FilterRow>
        <FilterSelect
          label={t("orders.status")}
          value={status}
          options={(["open", "resolved"] as const).map((value) => ({ value, label: t(`clarity.alertStatuses.${value}`) }))}
          onChange={setStatus}
        />
      </FilterRow>
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("clarity.noAlerts")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            { key: "type", label: t("clarity.alertType"), render: (row) => <Pill tone="warning">{t(`clarity.alertTypes.${row.type}`, { defaultValue: t("clarity.alertTypes.other") })}</Pill> },
            { key: "message", label: t("clarity.message"), render: (row) => row.message ?? row.title ?? "—" },
            { key: "when", label: t("orders.created"), render: (row) => (row.created_at ? formatDateTime(row.created_at, language) : "—") },
            {
              key: "act",
              label: <span className="sr-only">{t("kit.actions")}</span>,
              render: (row) =>
                row.status === "open" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void run(() => send.mutateAsync({ path: `${CLARITY}/alerts/${row.id}/resolve` }))}
                  >
                    {t("clarity.resolve")}
                  </Button>
                ) : null,
            },
          ]}
        />
      </QueryBlock>
    </div>
  );
}

function WasteTab({ branchId }: { branchId: string }) {
  const { t } = useTranslation("restaurant/production");
  const language = i18n.resolvedLanguage ?? "en";
  const canAttribute = useCan(PPL.waste);
  const [overdueOnly, setOverdueOnly] = useState("");
  const list = ppl.useAreaList<WasteAttribution>(["attributions", branchId], `${CLARITY}/waste-attributions`, { branch_id: branchId || undefined });
  const open = ppl.useAreaList<UnattributedWaste>(["unattributed", branchId, overdueOnly], `${CLARITY}/waste-attributions/unattributed`, { branch_id: branchId || undefined, overdue_only: overdueOnly === "yes" || undefined });
  const send = ppl.useAreaSend();
  const [attributing, setAttributing] = useState<{ movement_id?: string } | null>(null);

  return (
    <div className="space-y-5">
      <SectionCard
        title={t("clarity.unattributed")}
        actions={
          <FilterSelect
            label={t("clarity.overdueOnly")}
            value={overdueOnly}
            options={[{ value: "yes", label: t("clarity.overdueOnly") }]}
            onChange={setOverdueOnly}
          />
        }
      >
        <QueryBlock
          query={open}
          rows={open.data}
          empty={t("clarity.noUnattributed")}
        >
          <RowsTable
            rows={open.data ?? []}
            rowKey={(row) => row.movement_id}
            columns={[
              { key: "item", label: t("pick.item"), render: (row) => <bdi>{row.item_name ?? "—"}</bdi> },
              { key: "qty", label: t("pick.qty"), end: true, render: (row) => <bdi dir="ltr">{qty(row.qty)}</bdi> },
              { key: "value", label: t("clarity.impact"), end: true, render: (row) => <bdi dir="ltr">{qty(row.value)}</bdi> },
              { key: "when", label: t("clarity.when"), render: (row) => <span className="inline-flex items-center gap-2">{row.occurred_at ? formatDateTime(row.occurred_at, language) : "—"}{row.overdue && <Pill tone="danger">{t("clarity.overdue")}</Pill>}</span> },
              {
                key: "act",
                label: <span className="sr-only">{t("kit.actions")}</span>,
                render: (row) =>
                  canAttribute ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setAttributing({ movement_id: row.movement_id })}
                    >
                      {t("clarity.attribute")}
                    </Button>
                  ) : null,
              },
            ]}
          />
        </QueryBlock>
      </SectionCard>
      <SectionCard
        title={t("clarity.attributions")}
        actions={
          canAttribute ? (
            <Button
              size="sm"
              onClick={() => setAttributing({})}
            >
              {t("clarity.attribute")}
            </Button>
          ) : undefined
        }
      >
        <QueryBlock
          query={list}
          rows={list.data}
          empty={t("clarity.noAttributions")}
        >
          <RowsTable
            rows={(list.data ?? []).filter((row) => !row.superseded_by)}
            rowKey={(row) => row.id}
            columns={[
              { key: "cause", label: t("clarity.cause"), render: (row) => t(`clarity.causes.${row.root_cause}`, { defaultValue: row.root_cause }) },
              { key: "what", label: t("pick.item"), render: (row) => <bdi>{row.recipe_name ?? row.item_name ?? "—"}</bdi> },
              { key: "station", label: t("orders.station"), render: (row) => <bdi>{row.station_name ?? "—"}</bdi> },
              { key: "value", label: t("clarity.impact"), end: true, render: (row) => <bdi dir="ltr">{qty(row.impact_value)}</bdi> },
              { key: "when", label: t("clarity.when"), render: (row) => (row.incident_at ? formatDateTime(row.incident_at, language) : "—") },
            ]}
          />
        </QueryBlock>
      </SectionCard>
      {attributing && (
        <SpecSheet
          title={t("clarity.attribute")}
          description={t("clarity.attributeHint")}
          initial={{ branch_id: branchId }}
          specs={[
            { key: "branch_id", label: t("kit.branch"), kind: "branch", required: true },
            { key: "root_cause", label: t("clarity.cause"), kind: "select", required: true, options: ROOT_CAUSES.map((value) => ({ value, label: t(`clarity.causes.${value}`) })) },
            { key: "recipe_id", label: t("orders.recipe"), kind: "recipe" },
            { key: "station_id", label: t("orders.station"), kind: "station" },
            { key: "item_id", label: t("pick.item"), kind: "item" },
            { key: "impact_value", label: t("clarity.impact"), kind: "number", min: 0 },
            { key: "notes", label: t("orders.notes"), kind: "textarea" },
          ]}
          onSubmit={(values) =>
            send.mutateAsync({
              path: `${CLARITY}/waste-attributions`,
              body: {
                branch_id: values.branch_id,
                root_cause: values.root_cause,
                ...(attributing.movement_id ? { movement_id: attributing.movement_id } : {}),
                ...(values.recipe_id ? { recipe_id: values.recipe_id } : {}),
                ...(values.station_id ? { station_id: values.station_id } : {}),
                ...(values.item_id ? { item_id: values.item_id } : {}),
                ...(values.impact_value ? { impact_value: Number(values.impact_value.replace(",", ".")) } : {}),
                ...(values.notes?.trim() ? { notes: values.notes.trim() } : {}),
              },
            })
          }
          onOpenChange={() => setAttributing(null)}
        />
      )}
    </div>
  );
}

function ActionsTab({ branchId }: { branchId: string }) {
  const { t } = useTranslation("restaurant/production");
  const language = i18n.resolvedLanguage ?? "en";
  const canManage = useCan(PPL.action);
  const query = ppl.useAreaList<ImprovementAction>(["improvements", branchId], `${CLARITY}/improvement-actions`, { branch_id: branchId || undefined });
  const send = ppl.useAreaSend();
  const [editing, setEditing] = useState<ImprovementAction | "new" | null>(null);
  const rows = query.data ?? [];

  return (
    <div className="space-y-4">
      {canManage && (
        <Button
          size="sm"
          onClick={() => setEditing("new")}
        >
          {t("clarity.newAction")}
        </Button>
      )}
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("clarity.noActions")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            { key: "title", label: t("clarity.actionTitle"), render: (row) => <bdi className="font-semibold text-fg">{row.title}</bdi> },
            { key: "severity", label: t("clarity.severity"), render: (row) => (row.severity ? <Pill tone={row.severity === "critical" ? "danger" : row.severity === "warning" ? "warning" : "info"}>{t(`clarity.severities.${row.severity}`)}</Pill> : "—") },
            { key: "status", label: t("orders.status"), render: (row) => t(`clarity.actionStatuses.${row.status}`) },
            { key: "owner", label: t("clarity.owner"), render: (row) => <bdi>{row.owner_name ?? "—"}</bdi> },
            { key: "due", label: t("clarity.due"), render: (row) => (row.due_date ? formatDate(row.due_date, language) : "—") },
            {
              key: "act",
              label: <span className="sr-only">{t("kit.actions")}</span>,
              render: (row) =>
                canManage ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditing(row)}
                  >
                    {t("kit.edit")}
                  </Button>
                ) : null,
            },
          ]}
        />
      </QueryBlock>
      {editing && (
        <SpecSheet
          title={editing === "new" ? t("clarity.newAction") : t("kit.edit")}
          initial={editing === "new" ? { branch_id: branchId, status: "open" } : { title: editing.title, description: editing.description ?? "", status: editing.status, owner_user_id: editing.owner_user_id ?? "", owner_user_id__label: editing.owner_name ?? "", due_date: editing.due_date ?? "" }}
          specs={[
            ...(editing === "new" ? [{ key: "branch_id", label: t("kit.branch"), kind: "branch" as const, required: true }] : []),
            { key: "title", label: t("clarity.actionTitle"), kind: "text", required: true, maxLength: 200 },
            { key: "description", label: t("clarity.actionDescription"), kind: "textarea" },
            { key: "status", label: t("orders.status"), kind: "select", required: true, options: ACTION_STATUSES.map((value) => ({ value, label: t(`clarity.actionStatuses.${value}`) })) },
            { key: "owner_user_id", label: t("clarity.owner"), kind: "user" },
            { key: "due_date", label: t("clarity.due"), kind: "date" },
          ]}
          onSubmit={(values) => {
            const body = {
              ...(editing === "new" ? { branch_id: values.branch_id } : {}),
              title: values.title.trim(),
              description: values.description?.trim() || null,
              status: values.status,
              owner_user_id: values.owner_user_id || null,
              due_date: values.due_date || null,
            };

            return editing === "new" ? send.mutateAsync({ path: `${CLARITY}/improvement-actions`, body }) : send.mutateAsync({ method: "patch", path: `${CLARITY}/improvement-actions/${editing.id}`, body });
          }}
          onOpenChange={() => setEditing(null)}
        />
      )}
    </div>
  );
}

/*
 * ==========================================
 * KITCHEN CLARITY — /production/clarity (K3 §8)
 * ==========================================
 *
 * A station chef without the branch view sees
 * their station only (the server says so).
 */
export function KitchenClarityPage() {
  const { t } = useTranslation("restaurant/production");
  const current = useCurrentBranchId();
  const [branchId, setBranchId] = useState(current);
  const canAlerts = useCan(PPL.alertView);

  return (
    <TabbedPage
      title={t("clarity.title")}
      description={t("clarity.description")}
      label={t("clarity.title")}
      actions={
        <FilterBranch
          value={branchId}
          onChange={setBranchId}
        />
      }
      tabs={[
        { value: "dashboard", label: t("clarity.dashboard"), content: <DashboardTab branchId={branchId} /> },
        { value: "alerts", label: t("clarity.alerts"), hidden: !canAlerts, content: <AlertsTab branchId={branchId} /> },
        { value: "waste", label: t("clarity.waste"), content: <WasteTab branchId={branchId} /> },
        { value: "actions", label: t("clarity.actions"), content: <ActionsTab branchId={branchId} /> },
      ]}
    />
  );
}

