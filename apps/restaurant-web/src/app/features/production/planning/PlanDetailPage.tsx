import {
  useState,
} from "react";

import {
  CalendarClock,
  ClipboardList,
  Gauge,
  ListChecks,
  Pencil,
  ShoppingCart,
  Trash2,
  Warehouse,
} from "lucide-react";

import {
  useParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDate,
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  IconButton,
  InfoBanner,
  SectionCard,
} from "@onsetway/ui";

import {
  DetailPageTemplate,
} from "../../../templates/DetailPageTemplate";

import {
  useRecipeName,
} from "../../recipes/recipes-common";

import {
  formValues,
  pct,
  qty,
  type FieldSpec,
} from "../kit/form-logic";

import {
  Pill,
  QueryBlock,
  RowsTable,
  SpecSheet,
} from "../kit/kit";

import {
  useBranchName,
  useRun,
} from "../kit/hooks";

import {
  PLANS,
  PPL,
  ppl,
  type Bottleneck,
  type PlanActualLine,
  type PlanDetail,
  type PlanLine,
  type PrepSheet,
  type Requirement,
  type ScheduleSlot,
  type Suggestion,
} from "./ppl-common";

import {
  capacityTone,
  fulfillmentTone,
  linesEditable,
  planActions,
  planTone,
  type PlanAction,
} from "./ppl-logic";

function LinesTab({ plan }: { plan: PlanDetail }) {
  const { t } = useTranslation("restaurant/production");
  const language = i18n.resolvedLanguage ?? "en";
  const nameOf = useRecipeName();
  const canEdit = useCan(PPL.planUpdate) && linesEditable(plan.status);
  const send = ppl.useAreaSend();
  const run = useRun();
  const [editing, setEditing] = useState<PlanLine | "new" | null>(null);
  const specs: FieldSpec[] = [
    ...(editing === "new" ? [{ key: "recipe_id", label: t("orders.recipe"), kind: "recipe", required: true } as FieldSpec] : []),
    ...(editing === "new" && plan.plan_type === "weekly" ? [{ key: "plan_date", label: t("plans.day"), kind: "date", required: true } as FieldSpec] : []),
    { key: "planned_qty", label: t("orders.plannedQty"), kind: "number", required: true, min: 0 },
    { key: "deviation_note", label: t("plans.deviationNote"), kind: "textarea", hint: t("plans.deviationHint") },
    { key: "note", label: t("orders.notes"), kind: "textarea" },
    { key: "station_id", label: t("orders.station"), kind: "station" },
  ];

  return (
    <div className="space-y-4">
      {plan.warnings?.includes("RECIPE_UNAVAILABLE_LINES") && <InfoBanner tone="warning" title={t("plans.unavailableLines")} />}
      {canEdit && (
        <Button
          size="sm"
          onClick={() => setEditing("new")}
        >
          {t("plans.addLine")}
        </Button>
      )}
      {plan.lines.length ? (
        <RowsTable
          rows={plan.lines}
          rowKey={(row) => row.id}
          columns={[
            {
              key: "recipe",
              label: t("orders.recipe"),
              render: (row) => (
                <span className="inline-flex flex-wrap items-center gap-2">
                  <bdi className="font-semibold text-fg">{nameOf(row)}</bdi>
                  {row.recipe_unavailable && <Pill tone="danger">{t("plans.unavailable")}</Pill>}
                </span>
              ),
            },
            { key: "day", label: t("plans.day"), render: (row) => (row.plan_date ? formatDate(row.plan_date, language) : "—") },
            { key: "suggested", label: t("plans.suggested"), end: true, render: (row) => <bdi dir="ltr">{qty(row.suggested_qty)}</bdi> },
            { key: "planned", label: t("orders.plannedQty"), end: true, render: (row) => <bdi dir="ltr">{`${qty(row.planned_qty)} ${row.uom_code ?? ""}`}</bdi> },
            { key: "station", label: t("orders.station"), render: (row) => <bdi>{row.station_name ?? "—"}</bdi> },
            { key: "note", label: t("plans.deviationNote"), render: (row) => row.deviation_note ?? "—" },
            {
              key: "act",
              label: <span className="sr-only">{t("kit.actions")}</span>,
              render: (row) =>
                canEdit ? (
                  <span className="flex gap-1">
                    <IconButton
                      aria-label={t("kit.edit")}
                      variant="ghost"
                      icon={<Pencil />}
                      onClick={() => setEditing(row)}
                    />
                    <IconButton
                      aria-label={t("kit.delete")}
                      variant="ghost"
                      icon={<Trash2 />}
                      onClick={() => void run(() => send.mutateAsync({ method: "delete", path: `${PLANS}/${plan.id}/lines/${row.id}` }))}
                    />
                  </span>
                ) : null,
            },
          ]}
        />
      ) : (
        <p className="type-body-sm text-fg-secondary">{t("plans.noLines")}</p>
      )}
      {editing && (
        <SpecSheet
          title={editing === "new" ? t("plans.addLine") : t("plans.editLine")}
          initial={editing === "new" ? { branch_id: plan.branch_id } : { ...formValues(specs, editing as unknown as Record<string, unknown>), branch_id: plan.branch_id }}
          specs={specs}
          onSubmit={(values) => {
            const body = { ...values } as Record<string, unknown>;

            delete body.branch_id;
            Object.keys(body).forEach((key) => key.endsWith("__label") && delete body[key]);

            const clean = {
              ...(editing === "new" ? { recipe_id: values.recipe_id, ...(values.plan_date ? { plan_date: values.plan_date } : {}) } : {}),
              planned_qty: Number(values.planned_qty.replace(",", ".")),
              deviation_note: values.deviation_note?.trim() || (editing === "new" ? undefined : null),
              note: values.note?.trim() || (editing === "new" ? undefined : null),
              station_id: values.station_id || (editing === "new" ? undefined : null),
            };

            return editing === "new"
              ? send.mutateAsync({ path: `${PLANS}/${plan.id}/lines`, body: clean })
              : send.mutateAsync({ method: "patch", path: `${PLANS}/${plan.id}/lines/${editing.id}`, body: clean });
          }}
          onOpenChange={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function RequirementsTab({ plan }: { plan: PlanDetail }) {
  const { t } = useTranslation("restaurant/production");
  const language = i18n.resolvedLanguage ?? "en";
  const canManage = useCan(PPL.requirement);
  const frozen = plan.status === "frozen";
  const query = ppl.useAreaList<Requirement>(["requirements", plan.id], `${PLANS}/${plan.id}/requirements`, {}, frozen);
  const send = ppl.useAreaSend();
  const run = useRun();
  const rows = query.data ?? [];

  if (!frozen) return <p className="type-body-sm text-fg-secondary">{t("plans.frozenOnly")}</p>;

  return (
    <div className="space-y-4">
      {canManage && (
        <Button
          size="sm"
          disabled={send.isPending}
          onClick={() => void run(() => send.mutateAsync({ path: `${PLANS}/${plan.id}/requirements/calculate` }))}
        >
          {t("plans.calculate")}
        </Button>
      )}
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("plans.noRequirements")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => `${row.item_id}-${row.level}-${row.needed_date ?? ""}`}
          columns={[
            { key: "item", label: t("pick.item"), render: (row) => <bdi className="font-semibold text-fg">{row.item_name}</bdi> },
            { key: "kind", label: t("plans.kind"), render: (row) => t(`plans.kinds.${row.kind}`) },
            { key: "gross", label: t("plans.gross"), end: true, render: (row) => <bdi dir="ltr">{qty(row.gross_qty)}</bdi> },
            { key: "stock", label: t("plans.stock"), end: true, render: (row) => <bdi dir="ltr">{qty(row.stock_qty)}</bdi> },
            { key: "incoming", label: t("plans.incoming"), end: true, render: (row) => <bdi dir="ltr">{qty(row.incoming_qty)}</bdi> },
            { key: "net", label: t("plans.net"), end: true, render: (row) => <bdi dir="ltr" className={Number(row.net_qty) > 0 ? "font-semibold text-danger" : undefined}>{qty(row.net_qty)}</bdi> },
            { key: "date", label: t("plans.neededDate"), render: (row) => (row.needed_date ? formatDate(row.needed_date, language) : "—") },
          ]}
        />
      </QueryBlock>
    </div>
  );
}

function SuggestionsTab({ plan }: { plan: PlanDetail }) {
  const { t } = useTranslation("restaurant/production");
  const language = i18n.resolvedLanguage ?? "en";
  const canManage = useCan(PPL.requirement);
  const frozen = plan.status === "frozen";
  const query = ppl.useAreaList<Suggestion>(["suggestions", plan.id], `${PLANS}/${plan.id}/suggestions`, {}, frozen);
  const send = ppl.useAreaSend();
  const run = useRun();
  const [converting, setConverting] = useState<Suggestion | null>(null);
  const rows = query.data ?? [];

  if (!frozen) return <p className="type-body-sm text-fg-secondary">{t("plans.frozenOnly")}</p>;

  return (
    <div className="space-y-4">
      <p className="type-body-sm text-fg-secondary">{t("plans.suggestionsHint")}</p>
      {canManage && (
        <Button
          size="sm"
          disabled={send.isPending}
          onClick={() => void run(() => send.mutateAsync({ path: `${PLANS}/${plan.id}/suggestions/generate` }))}
        >
          {t("plans.generate")}
        </Button>
      )}
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("plans.noSuggestions")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            { key: "item", label: t("pick.item"), render: (row) => <bdi className="font-semibold text-fg">{row.item_name ?? "—"}</bdi> },
            { key: "kind", label: t("plans.kind"), render: (row) => t(`plans.suggestionKinds.${row.kind}`) },
            { key: "from", label: t("plans.from"), render: (row) => <bdi>{row.kind === "transfer" ? (row.from_branch_name ?? "—") : (row.supplier_name ?? "—")}</bdi> },
            { key: "shortage", label: t("plans.shortage"), end: true, render: (row) => <bdi dir="ltr">{qty(row.shortage_qty)}</bdi> },
            { key: "suggested", label: t("plans.suggested"), end: true, render: (row) => <bdi dir="ltr">{qty(row.suggested_qty)}</bdi> },
            { key: "by", label: t("plans.orderBy"), render: (row) => (row.order_by_date ? formatDate(row.order_by_date, language) : "—") },
            { key: "flags", label: t("plans.flags"), render: (row) => <span className="flex flex-wrap gap-1">{(row.flags ?? []).map((flag) => <Pill key={flag} tone="warning">{t(`plans.flagNames.${flag}`, { defaultValue: t("plans.flagNames.other") })}</Pill>)}</span> },
            { key: "status", label: t("orders.status"), render: (row) => t(`plans.suggestionStatuses.${row.status}`, { defaultValue: row.status }) },
            {
              key: "act",
              label: <span className="sr-only">{t("kit.actions")}</span>,
              render: (row) =>
                canManage && (row.status === "open" || row.status === "pending" || row.status === "suggested") ? (
                  <span className="flex gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setConverting(row)}
                    >
                      {t("plans.convert")}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void run(() => send.mutateAsync({ path: `${PLANS}/${plan.id}/suggestions/${row.id}/dismiss` }))}
                    >
                      {t("plans.dismiss")}
                    </Button>
                  </span>
                ) : null,
            },
          ]}
        />
      </QueryBlock>
      {converting && (
        <SpecSheet
          title={t("plans.convert")}
          description={t("plans.convertHint")}
          initial={{ ref_type: converting.kind === "transfer" ? "transfer" : "purchase_order" }}
          specs={[
            { key: "ref_type", label: t("plans.refType"), kind: "select", required: true, options: (["purchase_order", "purchase_request", "transfer"] as const).map((value) => ({ value, label: t(`plans.refTypes.${value}`) })) },
            { key: "ref_id", label: t("plans.refNumber"), kind: "text", required: true },
          ]}
          onSubmit={(values) => send.mutateAsync({ path: `${PLANS}/${plan.id}/suggestions/${converting.id}/convert`, body: { ref_type: values.ref_type, ref_id: values.ref_id.trim() } })}
          onOpenChange={() => setConverting(null)}
        />
      )}
    </div>
  );
}

function ScheduleTab({ plan }: { plan: PlanDetail }) {
  const { t } = useTranslation("restaurant/production");
  const language = i18n.resolvedLanguage ?? "en";
  const nameOf = useRecipeName();
  const showError = useErrorToast();
  const canSchedule = useCan(PPL.schedule);
  const canIssue = useCan(PPL.prepIssue);
  const ready = plan.status === "frozen" || plan.status === "approved";
  const slots = ppl.useAreaList<ScheduleSlot>(["schedule", plan.id], `${PLANS}/${plan.id}/schedule`, {}, ready);
  const bottlenecks = ppl.useAreaList<Bottleneck>(["bottlenecks", plan.id], `${PLANS}/${plan.id}/bottlenecks`, {}, ready);
  const sheets = ppl.useAreaList<PrepSheet>(["prep", plan.id], `${PLANS}/${plan.id}/prep-sheets`, {}, ready);
  const send = ppl.useAreaSend();
  const run = useRun();
  const [overload, setOverload] = useState<number | null>(null);
  const schedule = async (confirm: boolean) => {
    try {
      await send.mutateAsync({ path: `${PLANS}/${plan.id}/schedule`, body: confirm ? { confirm_overload: true } : {} });
      setOverload(null);
    } catch (error) {
      const api = toApiError(error);

      if (api.code === "CAPACITY_EXCEEDED") setOverload(((api.data as { overloads?: unknown[] } | undefined)?.overloads ?? []).length || 1);
      else showError(error);
    }
  };

  if (!ready) return <p className="type-body-sm text-fg-secondary">{t("plans.approvedOnly")}</p>;

  return (
    <div className="space-y-5">
      <SectionCard
        title={t("plans.schedule")}
        actions={
          canSchedule ? (
            <Button
              size="sm"
              disabled={send.isPending}
              onClick={() => void schedule(false)}
            >
              {t("plans.runSchedule")}
            </Button>
          ) : undefined
        }
      >
        <QueryBlock
          query={slots}
          rows={slots.data}
          empty={t("plans.noSchedule")}
        >
          <RowsTable
            rows={slots.data ?? []}
            rowKey={(row) => row.id}
            columns={[
              { key: "recipe", label: t("orders.recipe"), render: (row) => <bdi>{nameOf(row)}</bdi> },
              { key: "date", label: t("plans.day"), render: (row) => ((row.date ?? row.plan_date) ? formatDate((row.date ?? row.plan_date) as string, language) : "—") },
              { key: "station", label: t("orders.station"), render: (row) => <bdi>{row.station_name ?? "—"}</bdi> },
              { key: "minutes", label: t("plans.minutes"), end: true, render: (row) => row.minutes ?? "—" },
            ]}
          />
        </QueryBlock>
      </SectionCard>

      <SectionCard title={t("plans.bottlenecks")}>
        <QueryBlock
          query={bottlenecks}
          rows={bottlenecks.data}
          empty={t("plans.noBottlenecks")}
        >
          <RowsTable
            rows={bottlenecks.data ?? []}
            rowKey={(row, index) => `${row.station_id ?? ""}-${row.date ?? ""}-${index}`}
            columns={[
              { key: "station", label: t("orders.station"), render: (row) => <bdi>{row.station_name ?? "—"}</bdi> },
              { key: "date", label: t("plans.day"), render: (row) => (row.date ? formatDate(row.date, language) : "—") },
              { key: "load", label: t("plans.load"), end: true, render: (row) => `${row.load_minutes} / ${row.capacity_minutes ?? "—"}` },
              { key: "util", label: t("plans.util"), end: true, render: (row) => <bdi dir="ltr">{pct(row.util_pct)}</bdi> },
              { key: "status", label: t("orders.status"), render: (row) => <Pill tone={capacityTone(row.status)}>{t(`plans.capacity.${row.status}`)}</Pill> },
              { key: "alt", label: t("plans.alternatives"), render: (row) => (row.alternatives ?? []).map((alt) => alt.station_name).filter(Boolean).join("، ") || "—" },
            ]}
          />
        </QueryBlock>
      </SectionCard>

      <SectionCard
        title={t("plans.prepSheets")}
        actions={
          canIssue ? (
            <Button
              size="sm"
              variant="outline"
              disabled={send.isPending}
              onClick={() => void run(() => send.mutateAsync({ path: `${PLANS}/${plan.id}/prep-sheets/generate` }))}
            >
              {t("plans.generateSheets")}
            </Button>
          ) : undefined
        }
      >
        <QueryBlock
          query={sheets}
          rows={sheets.data}
          empty={t("plans.noSheets")}
        >
          <div className="space-y-3">
            {(sheets.data ?? []).map((sheet) => (
              <div
                key={sheet.id}
                className="rounded-card border border-border p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="type-body-sm font-semibold text-fg">
                    {[sheet.station_name, sheet.date ? formatDate(sheet.date, language) : null].filter(Boolean).join(" · ")}
                  </p>
                  <span className="flex flex-wrap items-center gap-2">
                    {sheet.changed_after_issue && <Pill tone="warning">{t("plans.changedAfterIssue")}</Pill>}
                    {sheet.issued_at ? (
                      <Pill tone="success">{t("plans.issuedAt", { time: formatDateTime(sheet.issued_at, language) })}</Pill>
                    ) : (
                      canIssue && (
                        <Button
                          size="sm"
                          onClick={() => void run(() => send.mutateAsync({ path: `${PLANS}/${plan.id}/prep-sheets/${sheet.id}/issue` }))}
                        >
                          {t("plans.issue")}
                        </Button>
                      )
                    )}
                  </span>
                </div>
                <ul className="mt-2 space-y-1 type-body-sm text-fg">
                  {(sheet.items ?? []).map((item, index) => (
                    <li key={index}>
                      <bdi>{item.recipe_name ?? item.item_name}</bdi> — <bdi dir="ltr">{`${qty(item.qty)} ${item.uom_code ?? ""}`}</bdi>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </QueryBlock>
      </SectionCard>

      <ConfirmDialog
        open={overload !== null}
        onOpenChange={(open) => !open && setOverload(null)}
        title={t("plans.overloadTitle")}
        description={t("plans.overloadHint", { count: overload ?? 0 })}
        cancelLabel={t("kit.cancel")}
        confirmLabel={t("plans.scheduleAnyway")}
        onConfirm={() => schedule(true)}
      />
    </div>
  );
}

function ActualTab({ plan }: { plan: PlanDetail }) {
  const { t } = useTranslation("restaurant/production");
  const language = i18n.resolvedLanguage ?? "en";
  const nameOf = useRecipeName();
  const canManage = useCan(PPL.execution);
  const query = ppl.useAreaQuery<{ lines?: PlanActualLine[]; totals?: { planned_qty?: string; actual_qty?: string; fulfillment_pct?: string } }>(["actual", plan.id], `${PLANS}/${plan.id}/plan-vs-actual`);
  const send = ppl.useAreaSend();
  const run = useRun();
  const [linking, setLinking] = useState<PlanActualLine | null>(null);
  const rows = query.data?.lines ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {query.data?.totals && <p className="type-body-sm text-fg">{t("plans.totals", { planned: qty(query.data.totals.planned_qty), actual: qty(query.data.totals.actual_qty), pct: pct(query.data.totals.fulfillment_pct) })}</p>}
        {canManage && (
          <Button
            size="sm"
            variant="outline"
            disabled={send.isPending}
            onClick={() => void run(() => send.mutateAsync({ path: `${PLANS}/${plan.id}/actions/sync-actuals` }))}
          >
            {t("plans.syncActuals")}
          </Button>
        )}
      </div>
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("plans.noLines")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.line_id}
          columns={[
            { key: "recipe", label: t("orders.recipe"), render: (row) => <bdi className="font-semibold text-fg">{nameOf(row)}</bdi> },
            { key: "day", label: t("plans.day"), render: (row) => (row.plan_date ? formatDate(row.plan_date, language) : "—") },
            { key: "planned", label: t("orders.plannedQty"), end: true, render: (row) => <bdi dir="ltr">{qty(row.planned_qty)}</bdi> },
            { key: "actual", label: t("orders.actualQty"), end: true, render: (row) => <bdi dir="ltr">{qty(row.actual_qty)}</bdi> },
            { key: "pct", label: t("plans.fulfillment"), end: true, render: (row) => <bdi dir="ltr">{pct(row.fulfillment_pct)}</bdi> },
            { key: "state", label: t("orders.status"), render: (row) => <Pill tone={fulfillmentTone(row.state)}>{t(`plans.states.${row.state}`)}</Pill> },
            {
              key: "links",
              label: t("plans.links"),
              render: (row) => (
                <span className="flex flex-wrap items-center gap-1">
                  {(row.links ?? []).map((link) => (
                    <span
                      key={link.id}
                      className="inline-flex items-center gap-1"
                    >
                      <Pill>{`${t(`plans.sources.${link.source_type}`)}${link.actual_qty ? ` · ${qty(link.actual_qty)}` : ""}`}</Pill>
                      {canManage && (
                        <IconButton
                          aria-label={t("orders.unlink")}
                          variant="ghost"
                          size="sm"
                          icon={<Trash2 />}
                          onClick={() => void run(() => send.mutateAsync({ method: "delete", path: `${PLANS}/${plan.id}/links/${link.id}` }))}
                        />
                      )}
                    </span>
                  ))}
                  {canManage && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setLinking(row)}
                    >
                      {t("plans.addLink")}
                    </Button>
                  )}
                </span>
              ),
            },
          ]}
        />
      </QueryBlock>
      {linking && (
        <SpecSheet
          title={t("plans.addLink")}
          description={t("plans.manualLinkHint")}
          initial={{ source_type: "manual" }}
          specs={[{ key: "actual_qty", label: t("orders.actualQty"), kind: "number", required: true, min: 0 }]}
          onSubmit={(values) => send.mutateAsync({ path: `${PLANS}/${plan.id}/lines/${linking.line_id}/links`, body: { source_type: "manual", actual_qty: Number(values.actual_qty.replace(",", ".")) } })}
          onOpenChange={() => setLinking(null)}
        />
      )}
    </div>
  );
}

/*
 * ==========================================
 * PRODUCTION PLAN — /production/plans/:id (K3 §3–6)
 * ==========================================
 */
export function PlanDetailPage() {
  const { t } = useTranslation("restaurant/production");
  const language = i18n.resolvedLanguage ?? "en";
  const { id = "" } = useParams();
  const branchName = useBranchName();
  const run = useRun();
  const send = ppl.useAreaSend<PlanDetail>();
  const query = ppl.useAreaQuery<PlanDetail>(["plan", id], `${PLANS}/${id}`, {}, Boolean(id));
  const perms = { approve: useCan(PPL.planApprove), freeze: useCan(PPL.planFreeze), update: useCan(PPL.planUpdate), create: useCan(PPL.planCreate) };
  const [cancelling, setCancelling] = useState(false);
  const plan = query.data;
  const actions = plan ? planActions(plan.status, perms) : [];
  const step = (action: PlanAction) => {
    if (action === "cancel") setCancelling(true);
    else void run(() => send.mutateAsync({ path: `${PLANS}/${id}/actions/${action}` }), t(`plans.done.${action}`));
  };

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : toApiError(query.error).status === 404 ? "notFound" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        back={{ to: "/production/plans", label: t("plans.back") }}
        header={{
          title: plan ? `${t(`plans.types.${plan.plan_type}`)} · ${formatDate(plan.period_start, language)}` : "",
          subtitle: plan ? (
            <span className="flex flex-wrap items-center gap-2">
              <Pill tone={planTone(plan.status)}>{t(`plans.statuses.${plan.status}`)}</Pill>
              <bdi>{plan.branch_name ?? branchName(plan.branch_id)}</bdi>
              {plan.parent_plan_id && <Pill tone="info">{t("plans.isRevision")}</Pill>}
            </span>
          ) : undefined,
          actions: (
            <span className="flex flex-wrap gap-2">
              {actions.map((action) => (
                <Button
                  key={action}
                  size="sm"
                  variant={action === "cancel" ? "outline" : "primary"}
                  disabled={send.isPending}
                  onClick={() => step(action)}
                >
                  {t(`plans.actions.${action}`)}
                </Button>
              ))}
            </span>
          ),
        }}
        tabsLabel={t("plans.tabs")}
        tabs={[
          { value: "lines", label: t("plans.lines"), icon: <ListChecks />, content: plan ? <LinesTab plan={plan} /> : null },
          { value: "requirements", label: t("plans.requirements"), icon: <Warehouse />, content: plan ? <RequirementsTab plan={plan} /> : null },
          { value: "suggestions", label: t("plans.suggestions"), icon: <ShoppingCart />, content: plan ? <SuggestionsTab plan={plan} /> : null },
          { value: "schedule", label: t("plans.schedule"), icon: <CalendarClock />, content: plan ? <ScheduleTab plan={plan} /> : null },
          { value: "actual", label: t("plans.actual"), icon: <Gauge />, content: plan ? <ActualTab plan={plan} /> : null },
          { value: "notes", label: t("orders.notes"), icon: <ClipboardList />, hidden: !plan?.notes, content: <p className="type-body text-fg">{plan?.notes}</p> },
        ]}
      />
      {cancelling && (
        <SpecSheet
          title={t("plans.actions.cancel")}
          destructive
          submitLabel={t("plans.actions.cancel")}
          specs={[{ key: "reason", label: t("kit.reason"), kind: "textarea", required: true, minLength: 3 }]}
          onSubmit={(values) => send.mutateAsync({ path: `${PLANS}/${id}/actions/cancel`, body: { reason: values.reason.trim() } })}
          onOpenChange={() => setCancelling(false)}
        />
      )}
    </>
  );
}
