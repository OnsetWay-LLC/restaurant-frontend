import {
  useState,
} from "react";

import {
  useSearchParams,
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
  toast,
} from "@onsetway/ui";

import {
  qty,
} from "../production/kit/form-logic";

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
} from "../production/kit/kit";

import {
  useCurrentBranchId,
  useRun,
} from "../production/kit/hooks";

import {
  MEAL_KINDS,
  Q,
  QLT,
  clientId,
  qlt,
  type MealLimit,
  type StaffMeal,
} from "./qlt-common";

import {
  approvalActions,
  approvalTone,
  drilldownFilters,
  nameText,
} from "./qlt-logic";

/*
 * A staff meal, hospitality or a complimentary
 * dish taken from stock (FEFO). Over the daily
 * count or the monthly value it waits for
 * approval and nothing leaves stock yet.
 */
export function NewMealSheet({ preset, onOpenChange }: { preset?: Record<string, string>; onOpenChange: () => void }) {
  const { t } = useTranslation("restaurant/quality");
  const current = useCurrentBranchId();
  const send = qlt.useAreaSend<StaffMeal>();
  const [key] = useState(clientId);

  return (
    <SpecSheet
      title={t("meals.new")}
      description={t("meals.newHint")}
      size="lg"
      initial={{ branch_id: current, kind: "staff_meal", ...preset }}
      specs={[
        { key: "branch_id", label: t("common.branch"), kind: "branch", required: true },
        { key: "kind", label: t("meals.kind"), kind: "select", required: true, options: MEAL_KINDS.map((value) => ({ value, label: t(`meals.kinds.${value}`) })) },
        { key: "employee_id", label: t("meals.employee"), kind: "employee", required: true, when: (values) => values.kind === "staff_meal" },
        { key: "warehouse_id", label: t("common.warehouse"), kind: "warehouse", required: true },
        { key: "item_id", label: t("common.item"), kind: "item", required: true },
        { key: "qty", label: t("common.qty"), kind: "number", required: true, min: 0.0001 },
        { key: "notes", label: t("common.notes"), kind: "textarea" },
      ]}
      onSubmit={async (values) => {
        const meal = await send.mutateAsync({
          path: `${Q}/staff-meals`,
          body: {
            branch_id: values.branch_id,
            kind: values.kind,
            ...(values.kind === "staff_meal" ? { employee_id: values.employee_id } : {}),
            warehouse_id: values.warehouse_id,
            item_id: values.item_id,
            qty: Number(values.qty.replace(",", ".")),
            ...(values.notes?.trim() ? { notes: values.notes.trim() } : {}),
            client_generated_id: key,
          },
        });

        if (meal?.status === "pending_approval") toast.info(t(`meals.pendingReasons.${meal.pending_reason ?? "other"}`, { defaultValue: t("meals.pendingReasons.other") }));
      }}
      onOpenChange={onOpenChange}
    />
  );
}

function MealsTab() {
  const { t } = useTranslation("restaurant/quality");
  const language = i18n.resolvedLanguage ?? "en";
  const canCreate = useCan(QLT.mealCreate);
  const perms = { approve: useCan(QLT.mealApprove), void: useCan(QLT.mealVoid) };
  const current = useCurrentBranchId();
  const [params] = useSearchParams();
  const [filters, setFilters] = useState(() => {
    const linked = drilldownFilters(params);

    return { branch_id: linked.branch_id ?? current, kind: linked.kind ?? "", status: "", from: linked.from ?? "", to: linked.to ?? "" };
  });
  const query = qlt.useAreaList<StaffMeal>(["meals", filters], `${Q}/staff-meals`, Object.fromEntries(Object.entries(filters).filter(([, value]) => value)));
  const send = qlt.useAreaSend();
  const run = useRun();
  const [making, setMaking] = useState(false);
  const [acting, setActing] = useState<{ row: StaffMeal; action: "reject" | "void" } | null>(null);
  const rows = query.data ?? [];
  const set = (patch: Partial<typeof filters>) => setFilters((before) => ({ ...before, ...patch }));

  return (
    <div className="space-y-4">
      <FilterRow>
        <FilterBranch
          value={filters.branch_id}
          onChange={(value) => set({ branch_id: value })}
        />
        <FilterSelect
          label={t("meals.kind")}
          value={filters.kind}
          options={MEAL_KINDS.map((value) => ({ value, label: t(`meals.kinds.${value}`) }))}
          onChange={(value) => set({ kind: value })}
        />
        <FilterSelect
          label={t("common.status")}
          value={filters.status}
          options={(["pending_approval", "approved", "rejected", "voided"] as const).map((value) => ({ value, label: t(`common.statuses.${value}`) }))}
          onChange={(value) => set({ status: value })}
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
        {canCreate && <Button onClick={() => setMaking(true)}>{t("meals.new")}</Button>}
      </FilterRow>
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("meals.empty")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            { key: "kind", label: t("meals.kind"), render: (row) => t(`meals.kinds.${row.kind}`, { defaultValue: row.kind }) },
            { key: "who", label: t("meals.employee"), render: (row) => <bdi>{nameText(row.employee_name, language) ?? "—"}</bdi> },
            { key: "item", label: t("common.item"), render: (row) => <bdi className="font-semibold text-fg">{nameText(row.item_name, language) ?? "—"}</bdi> },
            { key: "qty", label: t("common.qty"), end: true, render: (row) => <bdi dir="ltr">{qty(row.qty)}</bdi> },
            { key: "value", label: t("common.value"), end: true, render: (row) => <bdi dir="ltr">{qty(row.cost_value)}</bdi> },
            {
              key: "status",
              label: t("common.status"),
              render: (row) => (
                <span className="flex flex-col gap-1">
                  <Pill tone={approvalTone(row.status)}>{t(`common.statuses.${row.status}`, { defaultValue: row.status })}</Pill>
                  {row.pending_reason && <span className="type-caption text-fg-secondary">{t(`meals.pendingReasons.${row.pending_reason}`, { defaultValue: t("meals.pendingReasons.other") })}</span>}
                </span>
              ),
            },
            { key: "when", label: t("common.when"), render: (row) => (row.created_at ? formatDateTime(row.created_at, language) : "—") },
            {
              key: "act",
              label: <span className="sr-only">{t("common.actions")}</span>,
              render: (row) => (
                <span className="flex gap-1">
                  {approvalActions(row.status, perms).map((action) => (
                    <Button
                      key={action}
                      size="sm"
                      variant={action === "approve" ? "outline" : "ghost"}
                      disabled={send.isPending}
                      onClick={() => {
                        if (action === "approve") void run(() => send.mutateAsync({ path: `${Q}/staff-meals/${row.id}/actions/approve` }));
                        else setActing({ row, action });
                      }}
                    >
                      {t(`common.actionNames.${action}`)}
                    </Button>
                  ))}
                </span>
              ),
            },
          ]}
        />
      </QueryBlock>
      {making && <NewMealSheet onOpenChange={() => setMaking(false)} />}
      {acting && (
        <SpecSheet
          title={t(`common.actionNames.${acting.action}`)}
          destructive
          submitLabel={t(`common.actionNames.${acting.action}`)}
          specs={[{ key: "reason", label: t("common.reason"), kind: "textarea", required: true, minLength: 3 }]}
          onSubmit={(values) => send.mutateAsync({ path: `${Q}/staff-meals/${acting.row.id}/actions/${acting.action}`, body: { reason: values.reason.trim() } })}
          onOpenChange={() => setActing(null)}
        />
      )}
    </div>
  );
}

function LimitsTab() {
  const { t } = useTranslation("restaurant/quality");
  const canEdit = useCan(QLT.mealLimits);
  const query = qlt.useAreaList<MealLimit>(["meal-limits"], `${Q}/staff-meal-limits`);
  const send = qlt.useAreaSend();
  const [editing, setEditing] = useState<MealLimit | "new" | null>(null);
  const rows = query.data ?? [];

  return (
    <div className="space-y-4">
      <p className="type-body-sm text-fg-secondary">{t("meals.limitsHint")}</p>
      {canEdit && (
        <Button
          size="sm"
          onClick={() => setEditing("new")}
        >
          {t("meals.addLimit")}
        </Button>
      )}
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("meals.noLimits")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row, index) => row.id ?? `${row.kind}-${row.employee_id ?? "all"}-${index}`}
          columns={[
            { key: "kind", label: t("meals.kind"), render: (row) => t(`meals.kinds.${row.kind}`, { defaultValue: row.kind }) },
            { key: "who", label: t("meals.employee"), render: (row) => <bdi>{nameText(row.employee_name, i18n.resolvedLanguage ?? "en") ?? t("meals.everyone")}</bdi> },
            { key: "daily", label: t("meals.dailyMax"), end: true, render: (row) => row.daily_max_count ?? "—" },
            { key: "monthly", label: t("meals.monthlyMax"), end: true, render: (row) => <bdi dir="ltr">{qty(row.monthly_max_value)}</bdi> },
            {
              key: "act",
              label: <span className="sr-only">{t("common.actions")}</span>,
              render: (row) =>
                canEdit ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditing(row)}
                  >
                    {t("common.edit")}
                  </Button>
                ) : null,
            },
          ]}
        />
      </QueryBlock>
      {editing && (
        <SpecSheet
          title={editing === "new" ? t("meals.addLimit") : t("common.edit")}
          initial={
            editing === "new"
              ? { kind: "staff_meal" }
              : { kind: editing.kind, employee_id: editing.employee_id ?? "", employee_id__label: nameText(editing.employee_name, i18n.resolvedLanguage ?? "en") ?? "", daily_max_count: editing.daily_max_count === null ? "" : String(editing.daily_max_count), monthly_max_value: editing.monthly_max_value ? String(Number(editing.monthly_max_value)) : "" }
          }
          specs={[
            { key: "kind", label: t("meals.kind"), kind: "select", required: true, options: MEAL_KINDS.map((value) => ({ value, label: t(`meals.kinds.${value}`) })) },
            { key: "employee_id", label: t("meals.employee"), kind: "employee", hint: t("meals.employeeHint") },
            { key: "daily_max_count", label: t("meals.dailyMax"), kind: "int", required: true, min: 0 },
            { key: "monthly_max_value", label: t("meals.monthlyMax"), kind: "number", required: true, min: 0 },
          ]}
          onSubmit={(values) =>
            send.mutateAsync({
              method: "put",
              path: `${Q}/staff-meal-limits`,
              body: { kind: values.kind, ...(values.employee_id ? { employee_id: values.employee_id } : {}), daily_max_count: Number(values.daily_max_count), monthly_max_value: Number(values.monthly_max_value.replace(",", ".")) },
            })
          }
          onOpenChange={() => setEditing(null)}
        />
      )}
    </div>
  );
}

interface MealReport {
  by_kind?: { kind: string; count?: number; value?: string | null }[];
  by_recorder?: { user_name?: string | null; count?: number; value?: string | null }[];
}

function ReportTab() {
  const { t } = useTranslation("restaurant/quality");
  const current = useCurrentBranchId();
  const now = new Date();
  const [month, setMonth] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  const [branchId, setBranchId] = useState(current);
  const query = qlt.useAreaQuery<MealReport>(["meal-report", month, branchId], `${Q}/staff-meals/report`, { month, branch_id: branchId || undefined }, Boolean(month));

  return (
    <div className="space-y-4">
      <FilterRow>
        <div className="sm:w-44">
          <Input
            type="month"
            dir="ltr"
            aria-label={t("meals.month")}
            value={month}
            onChange={(event) => setMonth(event.target.value)}
          />
        </div>
        <FilterBranch
          value={branchId}
          onChange={setBranchId}
        />
      </FilterRow>
      <QueryBlock
        query={query}
        rows={query.data ? [query.data] : []}
        empty={t("meals.empty")}
      >
        <div className="grid gap-5 lg:grid-cols-2">
          <RowsTable
            rows={query.data?.by_kind ?? []}
            rowKey={(row) => row.kind}
            columns={[
              { key: "kind", label: t("meals.kind"), render: (row) => t(`meals.kinds.${row.kind}`, { defaultValue: row.kind }) },
              { key: "count", label: t("meals.count"), end: true, render: (row) => row.count ?? 0 },
              { key: "value", label: t("common.value"), end: true, render: (row) => <bdi dir="ltr">{qty(row.value)}</bdi> },
            ]}
          />
          <RowsTable
            rows={query.data?.by_recorder ?? []}
            rowKey={(row, index) => `${row.user_name ?? ""}-${index}`}
            columns={[
              { key: "who", label: t("meals.recorder"), render: (row) => <bdi>{nameText(row.user_name, i18n.resolvedLanguage ?? "en") ?? "—"}</bdi> },
              { key: "count", label: t("meals.count"), end: true, render: (row) => row.count ?? 0 },
              { key: "value", label: t("common.value"), end: true, render: (row) => <bdi dir="ltr">{qty(row.value)}</bdi> },
            ]}
          />
        </div>
      </QueryBlock>
    </div>
  );
}

/*
 * ==========================================
 * STAFF MEALS — /quality/staff-meals (K4 §6)
 * ==========================================
 */
export function StaffMealsPage() {
  const { t } = useTranslation("restaurant/quality");

  return (
    <TabbedPage
      title={t("meals.title")}
      description={t("meals.description")}
      label={t("meals.title")}
      tabs={[
        { value: "meals", label: t("meals.list"), content: <MealsTab /> },
        { value: "limits", label: t("meals.limits"), content: <LimitsTab /> },
        { value: "report", label: t("meals.report"), content: <ReportTab /> },
      ]}
    />
  );
}
