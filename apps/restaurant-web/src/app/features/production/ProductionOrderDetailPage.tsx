import {
  useState,
} from "react";

import {
  ClipboardList,
  History,
  Trash2,
  Truck,
} from "lucide-react";

import {
  useParams,
} from "react-router-dom";

import {
  useAccessProfile,
  useCan,
} from "@onsetway/access-control";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  SectionCard,
  Switch,
} from "@onsetway/ui";

import {
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  useTransfers,
} from "../inventory/transfers/transfers.queries";

import {
  useRecipeName,
} from "../recipes/recipes-common";

import {
  ScaleReadButton,
  type ScaleRead,
} from "../payments/ScaleWeigh";

import {
  useConsumeAfterSave,
} from "../payments/scale-consume";

import {
  shouldConsume,
  weightUnitOf,
} from "../payments/scale-weigh.logic";

import {
  pct,
  qty,
  todayIso,
} from "./kit/form-logic";

import {
  FieldInput,
  Facts,
  Pill,
  RowsTable,
  SpecSheet,
} from "./kit/kit";

import {
  useRun,
} from "./kit/hooks";

import {
  CONFIG,
  ORDERS,
  PRD,
  prd,
  reasonName,
  useProductionSettings,
  useReasons,
  type OrderDetail,
  type PickBatch,
  type PickLine,
} from "./prd-common";

import {
  commitProblems,
  orderActions,
  orderStage,
  overrideTotal,
  pickBody,
  pickProblems,
  pinNeeded,
  productionShortages,
  stageTone,
  type OrderAction,
  type PickValues,
  type ProductionShortage,
} from "./prd-logic";

function batchesText(rows: PickBatch[] | null | undefined): string {
  return (rows ?? []).map((row) => `${row.batch_no ?? ""} × ${qty(row.qty)}`).join("، ");
}

/*
 * Pick one line (Q2 §6 + X1 §11): who picked
 * (me by default, or a colleague on a shared
 * kitchen device) confirms with their POS PIN;
 * a manager with prd.pick.override may take
 * other batches than the suggested ones.
 */
function PickSheet({
  order,
  line,
  requirePin,
  onOpenChange,
}: {
  order: OrderDetail;
  line: PickLine;
  requirePin: boolean;
  onOpenChange: () => void;
}) {
  const { t } = useTranslation("restaurant/production");
  const showError = useErrorToast();
  const { profile } = useAccessProfile();
  const me = profile?.user.id ?? null;
  const canOverride = useCan(PRD.override);
  const canReset = useCan(PRD.resetLock);
  const send = prd.useAreaSend();
  const run = useRun();
  const consumeAfterSave = useConsumeAfterSave();
  const [reading, setReading] = useState<ScaleRead | null>(null);
  const [values, setValues] = useState<PickValues & { pickedByLabel: string }>({
    qty: qty(line.required_qty ?? line.planned_qty).replace("—", ""),
    pickedBy: "",
    pickedByLabel: "",
    pin: "",
    note: "",
    override: false,
    batches: [],
    confirmDeviation: false,
    allowExpired: false,
  });
  const [tried, setTried] = useState(false);
  const [notice, setNotice] = useState<{ tone: "warning" | "danger"; text: string; locked?: string } | null>(null);
  const needPin = pinNeeded({ pickedBy: values.pickedBy, me, requirePin });
  const problems = pickProblems(values, needPin);
  const set = (patch: Partial<typeof values>) => setValues((before) => ({ ...before, ...patch }));
  const shown = (field: keyof typeof problems) => (tried && problems[field] ? t(`pick.errors.${problems[field]}`) : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("pick.title", { name: line.item_name })}
      description={line.suggested_batches?.length ? t("pick.suggested", { batches: batchesText(line.suggested_batches) }) : undefined}
      submitLabel={t("pick.confirm")}
      isSubmitting={send.isPending}
      isDirty={Boolean(values.pin || values.pickedBy || values.override)}
      size="md"
      onSubmit={async () => {
        setTried(true);
        setNotice(null);

        if (Object.keys(problems).length) return;

        try {
          await send.mutateAsync({ path: `${ORDERS}/${order.id}/pick-lines/${line.id}/pick`, body: pickBody(values, me) });

          if (shouldConsume(reading, values.qty)) await consumeAfterSave(reading?.readingId, "other", order.id);

          onOpenChange();
        } catch (error) {
          const api = toApiError(error);
          const data = (api.data ?? {}) as { attempts_left?: number; retry_after_seconds?: number };

          if (api.code === "INVALID_PIN") {
            set({ pin: "" });
            setNotice({ tone: "warning", text: t("pick.wrongPin", { count: data.attempts_left ?? 0 }) });
          } else if (api.code === "PIN_LOCKED") {
            setNotice({ tone: "danger", text: t("pick.locked", { count: Math.max(1, Math.ceil((data.retry_after_seconds ?? 300) / 60)) }), locked: values.pickedBy || me || undefined });
          } else if (api.code === "PIN_REQUIRED") {
            setTried(true);
            setNotice({ tone: "warning", text: t("pick.pinRequired") });
          } else {
            showError(error);
          }
        }
      }}
    >
      {notice && (
        <InfoBanner
          tone={notice.tone}
          title={notice.text}
          action={
            notice.locked && canReset ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  void run(() => send.mutateAsync({ path: `${CONFIG}/pin-locks/${notice.locked}/reset` }), t("pick.unlocked")).then((ok) => ok && setNotice(null));
                }}
              >
                {t("pick.unlock")}
              </Button>
            ) : undefined
          }
        />
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="pick-qty"
          label={t("pick.qty")}
          description={line.required_qty ? t("pick.required", { qty: qty(line.required_qty) }) : undefined}
          error={shown("qty")}
        >
          <Input
            id="pick-qty"
            dir="ltr"
            inputMode="decimal"
            value={values.qty}
            isInvalid={Boolean(shown("qty"))}
            onChange={(event) => set({ qty: event.target.value })}
          />
        </FormField>
        <div className="sm:col-span-2">
          <ScaleReadButton
            branchId={order.branch_id}
            unit={weightUnitOf(line.uom_code ?? line.base_uom_code)}
            onRead={(read) => {
              setReading(read);
              set({ qty: read.qty });
            }}
          />
        </div>
        <FieldInput
          spec={{ key: "picked_by", label: t("pick.pickedBy"), kind: "user", hint: t("pick.pickedByHint") }}
          values={{ picked_by: values.pickedBy, picked_by__label: values.pickedByLabel }}
          onChange={(patch) => set({ pickedBy: patch.picked_by ?? "", pickedByLabel: patch.picked_by__label ?? "" })}
        />
        <FormField
          id="pick-pin"
          label={t("pick.pin")}
          description={needPin ? t("pick.pinHint") : t("pick.pinOptional")}
          required={needPin}
          error={shown("pin")}
        >
          <Input
            id="pick-pin"
            type="password"
            dir="ltr"
            inputMode="numeric"
            autoComplete="off"
            maxLength={8}
            value={values.pin}
            isInvalid={Boolean(shown("pin"))}
            onChange={(event) => set({ pin: event.target.value.replace(/\D/g, "") })}
          />
        </FormField>
      </div>

      {canOverride && (
        <div className="space-y-4 rounded-card border border-border p-4">
          <label className="flex items-center justify-between gap-3 type-body-sm font-medium text-fg">
            {t("pick.override")}
            <Switch
              checked={values.override}
              onCheckedChange={(checked) => set({ override: checked, batches: checked && !values.batches.length ? [{ batchId: "", qty: values.qty }] : values.batches })}
            />
          </label>
          {values.override && (
            <>
              <p className="type-caption text-fg-secondary">{t("pick.overrideHint")}</p>
              {values.batches.map((row, index) => (
                <div
                  key={index}
                  className="grid items-end gap-3 sm:grid-cols-[1fr_8rem_auto]"
                >
                  <FieldInput
                    spec={{ key: "batch", label: t("pick.batch"), kind: "batch", required: true }}
                    values={{ batch: row.batchId, warehouse_id: order.warehouse_id, item_id: line.inventory_item_id ?? "" }}
                    onChange={(patch) => set({ batches: values.batches.map((item, at) => (at === index ? { ...item, batchId: patch.batch ?? "" } : item)) })}
                  />
                  <FormField
                    id={`pick-batch-qty-${index}`}
                    label={t("pick.qty")}
                  >
                    <Input
                      id={`pick-batch-qty-${index}`}
                      dir="ltr"
                      inputMode="decimal"
                      value={row.qty}
                      onChange={(event) => set({ batches: values.batches.map((item, at) => (at === index ? { ...item, qty: event.target.value } : item)) })}
                    />
                  </FormField>
                  <IconButton
                    aria-label={t("pick.removeBatch")}
                    variant="ghost"
                    icon={<Trash2 />}
                    onClick={() => set({ batches: values.batches.filter((_, at) => at !== index) })}
                  />
                </div>
              ))}
              {shown("batches") && <p className="type-caption text-danger">{shown("batches")}</p>}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => set({ batches: [...values.batches, { batchId: "", qty: "" }] })}
                >
                  {t("pick.addBatch")}
                </Button>
                <span className="type-caption text-fg-secondary">{t("pick.overrideTotal", { qty: qty(overrideTotal(values.batches)) })}</span>
              </div>
              <FormField
                id="pick-note"
                label={t("pick.note")}
                required
                error={shown("note")}
              >
                <Input
                  id="pick-note"
                  maxLength={300}
                  value={values.note}
                  isInvalid={Boolean(shown("note"))}
                  onChange={(event) => set({ note: event.target.value })}
                />
              </FormField>
              <label className="flex items-center justify-between gap-3 type-body-sm text-fg">
                {t("pick.confirmDeviation")}
                <Switch
                  checked={values.confirmDeviation}
                  onCheckedChange={(checked) => set({ confirmDeviation: checked })}
                />
              </label>
              <label className="flex items-center justify-between gap-3 type-body-sm text-fg">
                {t("pick.allowExpired")}
                <Switch
                  checked={values.allowExpired}
                  onCheckedChange={(checked) => set({ allowExpired: checked })}
                />
              </label>
            </>
          )}
        </div>
      )}
    </FormSheet>
  );
}

function CommitSheet({ order, onOpenChange }: { order: OrderDetail; onOpenChange: () => void }) {
  const { t } = useTranslation("restaurant/production");
  const showError = useErrorToast();
  const send = prd.useAreaSend();
  const consumeAfterSave = useConsumeAfterSave();
  const [reading, setReading] = useState<ScaleRead | null>(null);
  const unpicked = (order.pick_lines ?? []).some((line) => !line.picked_at);
  const [values, setValues] = useState({ actual: qty(order.planned_qty).replace("—", ""), expiry: "", allowUnpicked: false, notes: "" });
  const [tried, setTried] = useState(false);
  const problems = commitProblems(values, todayIso());
  const set = (patch: Partial<typeof values>) => setValues((before) => ({ ...before, ...patch }));
  const shown = (field: keyof typeof problems) => (tried && problems[field] ? t(`commit.errors.${field}.${problems[field]}`) : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("commit.title")}
      description={t("commit.hint")}
      submitLabel={t("commit.confirm")}
      isSubmitting={send.isPending}
      isDirty
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await send.mutateAsync({
            path: `${ORDERS}/${order.id}/commit`,
            body: { actual_qty: Number(values.actual.replace(",", ".")), expiry_date: values.expiry, ...(values.allowUnpicked ? { allow_unpicked: true } : {}), ...(values.notes.trim() ? { notes: values.notes.trim() } : {}) },
          });

          if (shouldConsume(reading, values.actual)) await consumeAfterSave(reading?.readingId, "other", order.id);

          onOpenChange();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="commit-actual"
          label={t("commit.actual")}
          required
          error={shown("actual")}
        >
          <Input
            id="commit-actual"
            dir="ltr"
            inputMode="decimal"
            value={values.actual}
            isInvalid={Boolean(shown("actual"))}
            onChange={(event) => set({ actual: event.target.value })}
          />
        </FormField>
        <div className="sm:col-span-2 sm:order-last">
          <ScaleReadButton
            branchId={order.branch_id}
            unit={weightUnitOf(order.uom_code)}
            onRead={(read) => {
              setReading(read);
              set({ actual: read.qty });
            }}
          />
        </div>
        <FormField
          id="commit-expiry"
          label={t("commit.expiry")}
          required
          error={shown("expiry")}
        >
          <Input
            id="commit-expiry"
            type="date"
            dir="ltr"
            value={values.expiry}
            isInvalid={Boolean(shown("expiry"))}
            onChange={(event) => set({ expiry: event.target.value })}
          />
        </FormField>
      </div>
      {unpicked && (
        <label className="flex items-center justify-between gap-3 type-body-sm text-fg">
          {t("commit.allowUnpicked")}
          <Switch
            checked={values.allowUnpicked}
            onCheckedChange={(checked) => set({ allowUnpicked: checked })}
          />
        </label>
      )}
      <FormField
        id="commit-notes"
        label={t("orders.notes")}
        required={values.allowUnpicked}
        error={shown("notes")}
      >
        <Input
          id="commit-notes"
          maxLength={500}
          value={values.notes}
          onChange={(event) => set({ notes: event.target.value })}
        />
      </FormField>
    </FormSheet>
  );
}

type Sheet = OrderAction | "pick" | "rework" | null;

/*
 * ==========================================
 * PRODUCTION ORDER — /production/orders/:id (K2)
 * ==========================================
 */
export function ProductionOrderDetailPage() {
  const { t } = useTranslation("restaurant/production");
  const language = i18n.resolvedLanguage ?? "en";
  const { id = "" } = useParams();
  const nameOf = useRecipeName();
  const run = useRun();
  const send = prd.useAreaSend();
  const query = prd.useAreaQuery<OrderDetail>(["order", id], `${ORDERS}/${id}`, {}, Boolean(id));
  const reasons = useReasons();
  const settings = useProductionSettings();
  const perms = { create: useCan(PRD.create), close: useCan(PRD.close), reopen: useCan(PRD.reopen), spoilage: useCan(PRD.spoilage) };
  const canRework = useCan(PRD.reworkCreate);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [line, setLine] = useState<PickLine | null>(null);
  const [shortages, setShortages] = useState<ProductionShortage[]>([]);
  const [spoilageRead, setSpoilageRead] = useState<ScaleRead | null>(null);
  const consumeAfterSave = useConsumeAfterSave();
  const order = query.data;
  const notFound = toApiError(query.error).status === 404;
  const stage = order ? orderStage(order) : "planned";
  const actions = order ? orderActions(order, perms) : [];
  const transfers = useTransfers({ page: 1, limit: 50, sourceWarehouseId: order?.warehouse_id }, sheet === "transfer" && Boolean(order));
  const rows = settings.data ?? [];
  const settingRow = rows.find((row) => row.branch_id && row.branch_id === order?.branch_id) ?? rows.find((row) => !row.branch_id);
  const requirePin = settingRow?.effective_require_pick_pin ?? true;
  const reasonOptions = (reasons.data ?? []).filter((row) => row.is_active !== false).map((row) => ({ value: row.id, label: reasonName(row, language) }));
  const path = `${ORDERS}/${id}`;
  const close = () => {
    setSheet(null);
    setSpoilageRead(null);
  };

  const facts: [string, string][] = order
    ? [
        [t("orders.plannedQty"), `${qty(order.planned_qty)} ${order.uom_code ?? ""}`],
        [t("orders.actualQty"), `${qty(order.actual_qty)} ${order.uom_code ?? ""}`],
        [t("orders.variance"), order.variance_qty ? `${qty(order.variance_qty)} (${pct(order.variance_pct)})` : "—"],
        [t("orders.yield"), pct(order.yield_pct)],
        [t("orders.tolerance"), `${pct(order.tolerance_pct_snapshot ?? order.tolerance_pct)}${order.tolerance_source ? ` · ${t(`orders.toleranceSources.${order.tolerance_source}`)}` : ""}`],
        [t("orders.withinTolerance"), order.within_tolerance === null || order.within_tolerance === undefined ? "—" : order.within_tolerance ? t("kit.yes") : t("kit.no")],
        [t("orders.financialImpact"), qty(order.financial_impact)],
        [t("orders.reworkRecovered"), qty(order.rework_recovered)],
        [t("orders.netImpact"), qty(order.net_financial_impact)],
        [t("orders.journal"), order.journal_status ? t(`orders.journalStatuses.${order.journal_status}`) : "—"],
        [t("orders.pickStrategy"), order.pick_strategy ? t(`settings.strategies.${order.pick_strategy}`) : "—"],
        [t("orders.reopenCount"), String(order.reopen_count ?? 0)],
      ]
    : [];

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : notFound ? "notFound" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        back={{ to: "/production/orders", label: t("orders.back") }}
        header={{
          title: order ? <bdi>{nameOf(order)}</bdi> : "",
          subtitle: order ? (
            <span className="flex flex-wrap items-center gap-2">
              <Pill tone={stageTone(stage)}>{t(`orders.stages.${stage}`)}</Pill>
              {order.warehouse_name && <bdi>{order.warehouse_name}</bdi>}
              {order.order_no && <bdi dir="ltr">{order.order_no}</bdi>}
            </span>
          ) : undefined,
          actions: (
            <span className="flex flex-wrap gap-2">
              {actions
                .filter((action) => action !== "spoilage" && action !== "transfer")
                .map((action) => (
                  <Button
                    key={action}
                    size="sm"
                    variant={action === "cancel" ? "outline" : "primary"}
                    disabled={send.isPending}
                    onClick={() => {
                      if (action === "start") {
                        void run(async () => {
                          try {
                            await send.mutateAsync({ path: `${path}/start` });
                            setShortages([]);
                          } catch (failure) {
                            setShortages(productionShortages(toApiError(failure).data));
                            throw failure;
                          }
                        }, t("orders.started"));
                      } else setSheet(action);
                    }}
                  >
                    {t(`orders.actions.${action}`)}
                  </Button>
                ))}
              {canRework && order?.committed_at && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setSheet("rework")}
                >
                  {t("reworks.new")}
                </Button>
              )}
            </span>
          ),
        }}
        notices={
          order?.warnings?.length || shortages.length ? (
            <div className="space-y-2">
              {shortages.length > 0 && (
                <InfoBanner
                  tone="danger"
                  title={t("orders.shortages.title")}
                  description={
                    <ul className="list-disc space-y-1 ps-5">
                      {shortages.map((row) => (
                        <li key={row.itemId}>
                          {t("orders.shortages.row", { item: row.itemName || t("orders.shortages.unknownItem"), required: qty(row.required), onHand: qty(row.onHand), shortage: qty(row.shortage) })}
                        </li>
                      ))}
                    </ul>
                  }
                />
              )}
              {(order?.warnings ?? []).map((code) => (
                <InfoBanner
                  key={code}
                  tone="warning"
                  title={t(`orders.warnings.${code}`, { defaultValue: t("orders.warnings.other") })}
                />
              ))}
            </div>
          ) : undefined
        }
        tabsLabel={t("orders.tabs")}
        tabs={[
          {
            value: "pick",
            label: t("orders.pickList"),
            icon: <ClipboardList />,
            content: order ? (
              <div className="space-y-5">
                <SectionCard title={t("orders.summary")}>
                  <Facts items={facts} />
                </SectionCard>
                {stage === "picking" && requirePin && <InfoBanner title={t("pick.pinRule")} />}
                {(order.pick_lines ?? []).length ? (
                  <RowsTable
                    rows={order.pick_lines ?? []}
                    rowKey={(row) => row.id}
                    columns={[
                      { key: "item", label: t("pick.item"), render: (row) => <bdi className="font-semibold text-fg">{row.item_name}</bdi> },
                      { key: "required", label: t("pick.requiredQty"), end: true, render: (row) => <bdi dir="ltr">{`${qty(row.required_qty ?? row.planned_qty)} ${row.uom_code ?? row.base_uom_code ?? ""}`}</bdi> },
                      { key: "picked", label: t("pick.pickedQty"), end: true, render: (row) => <bdi dir="ltr">{qty(row.picked_qty)}</bdi> },
                      { key: "batches", label: t("pick.batches"), render: (row) => (row.override_batches?.length ? <span>{batchesText(row.override_batches)} <Pill tone="warning">{t("pick.overridden")}</Pill></span> : batchesText(row.suggested_batches) || "—") },
                      {
                        key: "by",
                        label: t("pick.pickedBy"),
                        render: (row) =>
                          row.picked_at ? (
                            <span className="flex flex-col">
                              <bdi>{row.picked_by_name ?? "—"}</bdi>
                              <span className="type-caption text-fg-secondary">
                                {formatDateTime(row.picked_at, language)}
                                {row.pin_confirmed_at && ` · ${t("pick.pinConfirmed")}`}
                              </span>
                            </span>
                          ) : (
                            "—"
                          ),
                      },
                      {
                        key: "act",
                        label: <span className="sr-only">{t("kit.actions")}</span>,
                        render: (row) =>
                          stage === "picking" && perms.create ? (
                            <Button
                              size="sm"
                              variant={row.picked_at ? "ghost" : "outline"}
                              onClick={() => {
                                setLine(row);
                                setSheet("pick");
                              }}
                            >
                              {row.picked_at ? t("pick.again") : t("pick.action")}
                            </Button>
                          ) : null,
                      },
                    ]}
                  />
                ) : (
                  <p className="type-body-sm text-fg-secondary">{stage === "planned" ? t("pick.notStarted") : t("pick.empty")}</p>
                )}
              </div>
            ) : null,
          },
          {
            value: "spoilage",
            label: t("spoilage.title"),
            icon: <Trash2 />,
            count: order?.spoilage?.length,
            content: order ? (
              <div className="space-y-4">
                {actions.includes("spoilage") && (
                  <Button
                    size="sm"
                    onClick={() => setSheet("spoilage")}
                  >
                    {t("spoilage.add")}
                  </Button>
                )}
                {(order.spoilage ?? []).length ? (
                  <RowsTable
                    rows={order.spoilage ?? []}
                    rowKey={(row) => row.id}
                    columns={[
                      { key: "reason", label: t("spoilage.reason"), render: (row) => row.reason_name ?? reasonName(reasons.data?.find((reason) => reason.id === row.reason_id), language) },
                      { key: "item", label: t("pick.item"), render: (row) => <bdi>{row.item_name ?? "—"}</bdi> },
                      { key: "batch", label: t("pick.batch"), render: (row) => <bdi dir="ltr">{row.batch_no ?? "—"}</bdi> },
                      { key: "supplier", label: t("spoilage.supplier"), render: (row) => <bdi>{row.supplier_name ?? "—"}</bdi> },
                      { key: "qty", label: t("pick.qty"), end: true, render: (row) => <bdi dir="ltr">{qty(row.qty)}</bdi> },
                      { key: "amount", label: t("spoilage.amount"), end: true, render: (row) => <bdi dir="ltr">{qty(row.amount)}</bdi> },
                      {
                        key: "act",
                        label: <span className="sr-only">{t("kit.actions")}</span>,
                        render: (row) =>
                          actions.includes("spoilage") ? (
                            <IconButton
                              aria-label={t("spoilage.remove")}
                              variant="ghost"
                              icon={<Trash2 />}
                              onClick={() => void run(() => send.mutateAsync({ method: "delete", path: `${path}/spoilage/${row.id}` }))}
                            />
                          ) : null,
                      },
                    ]}
                  />
                ) : (
                  <p className="type-body-sm text-fg-secondary">{t("spoilage.empty")}</p>
                )}
              </div>
            ) : null,
          },
          {
            value: "links",
            label: t("orders.links"),
            icon: <Truck />,
            content: order ? (
              <div className="space-y-5">
                <SectionCard
                  title={t("orders.transfers")}
                  actions={
                    actions.includes("transfer") ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSheet("transfer")}
                      >
                        {t("orders.linkTransfer")}
                      </Button>
                    ) : undefined
                  }
                >
                  {(order.transfers ?? []).length ? (
                    <ul className="space-y-2">
                      {(order.transfers ?? []).map((row) => (
                        <li
                          key={row.id}
                          className="flex items-center justify-between gap-3"
                        >
                          <bdi dir="ltr">{row.transfer_no ?? "—"}</bdi>
                          {actions.includes("transfer") && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => void run(() => send.mutateAsync({ method: "delete", path: `${path}/transfers/${row.id}` }))}
                            >
                              {t("orders.unlink")}
                            </Button>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="type-body-sm text-fg-secondary">{t("orders.noTransfers")}</p>
                  )}
                </SectionCard>
                <SectionCard title={t("reworks.title")}>
                  {(order.reworks ?? []).length ? (
                    <RowsTable
                      rows={order.reworks ?? []}
                      rowKey={(row) => row.id}
                      columns={[
                        { key: "from", label: t("reworks.source"), render: (row) => <bdi>{`${row.source_item_name ?? ""} × ${qty(row.source_qty)}`}</bdi> },
                        { key: "to", label: t("reworks.target"), render: (row) => <bdi>{`${row.target_item_name ?? ""} × ${qty(row.target_qty)}`}</bdi> },
                        { key: "status", label: t("orders.status"), render: (row) => <Pill tone={row.status === "approved" ? "success" : row.status === "rejected" ? "danger" : "warning"}>{t(`reworks.statuses.${row.status}`, { defaultValue: row.status })}</Pill> },
                      ]}
                    />
                  ) : (
                    <p className="type-body-sm text-fg-secondary">{t("reworks.empty")}</p>
                  )}
                </SectionCard>
              </div>
            ) : null,
          },
          {
            value: "history",
            label: t("orders.history"),
            icon: <History />,
            content: order ? (
              (order.history ?? []).length ? (
                <ol className="space-y-3">
                  {(order.history ?? []).map((event, index) => (
                    <li
                      key={event.id ?? index}
                      className="rounded-card border border-border p-3"
                    >
                      <p className="type-body-sm font-semibold text-fg">{t(`orders.events.${event.action ?? event.event ?? event.status ?? "other"}`, { defaultValue: t("orders.events.other") })}</p>
                      <p className="type-caption text-fg-secondary">
                        {[event.actor_name, event.at || event.created_at ? formatDateTime((event.at ?? event.created_at) as string, language) : null].filter(Boolean).join(" · ")}
                      </p>
                      {(event.note ?? event.reason) && <p className="type-body-sm text-fg">{event.note ?? event.reason}</p>}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="type-body-sm text-fg-secondary">{t("orders.noHistory")}</p>
              )
            ) : null,
          },
        ]}
      />

      {order && sheet === "pick" && line && (
        <PickSheet
          order={order}
          line={line}
          requirePin={requirePin}
          onOpenChange={close}
        />
      )}
      {order && sheet === "commit" && (
        <CommitSheet
          order={order}
          onOpenChange={close}
        />
      )}
      {order && sheet === "close" && (
        <SpecSheet
          title={t("orders.closeTitle")}
          description={t("orders.closeHint", { variance: pct(order.variance_pct), tolerance: pct(order.tolerance_pct_snapshot ?? order.tolerance_pct) })}
          submitLabel={t("orders.actions.close")}
          initial={{ reason_id: order.variance_reason_id ?? "" }}
          specs={[
            { key: "reason_id", label: t("orders.varianceReason"), kind: "select", required: order.within_tolerance === false, options: reasonOptions },
            { key: "variance_note", label: t("orders.varianceNote"), kind: "textarea" },
          ]}
          onSubmit={(values) => send.mutateAsync({ path: `${path}/close`, body: { ...(values.reason_id ? { reason_id: values.reason_id } : {}), ...(values.variance_note?.trim() ? { variance_note: values.variance_note.trim() } : {}) } })}
          onOpenChange={close}
        />
      )}
      {order && (sheet === "reopen" || sheet === "cancel") && (
        <SpecSheet
          title={t(`orders.${sheet}Title`)}
          submitLabel={t(`orders.actions.${sheet}`)}
          destructive={sheet === "cancel"}
          specs={[{ key: "reason", label: t("kit.reason"), kind: "textarea", required: true, minLength: 3 }]}
          onSubmit={(values) => send.mutateAsync({ path: `${path}/${sheet}`, body: { reason: values.reason.trim() } })}
          onOpenChange={close}
        />
      )}
      {order && sheet === "spoilage" && (
        <SpecSheet
          title={t("spoilage.add")}
          description={t("spoilage.hint")}
          initial={{ warehouse_id: order.warehouse_id }}
          specs={[
            { key: "reason_id", label: t("spoilage.reason"), kind: "select", required: true, options: reasonOptions },
            { key: "batch_id", label: t("pick.batch"), kind: "batch", hint: t("spoilage.batchHint") },
            { key: "qty", label: t("pick.qty"), kind: "number", required: true, min: 0.0001 },
            { key: "notes", label: t("orders.notes"), kind: "textarea" },
          ]}
          extra={(_values, set) => (
            <ScaleReadButton
              branchId={order.branch_id}
              unit={weightUnitOf(order.uom_code)}
              onRead={(read) => {
                setSpoilageRead(read);
                set({ qty: read.qty });
              }}
            />
          )}
          onSubmit={async (values) => {
            await send.mutateAsync({
              path: `${path}/spoilage`,
              body: { reason_id: values.reason_id, ...(values.batch_id ? { batch_id: values.batch_id } : {}), qty: Number(values.qty.replace(",", ".")), ...(values.notes?.trim() ? { notes: values.notes.trim() } : {}) },
            });

            if (shouldConsume(spoilageRead, values.qty)) await consumeAfterSave(spoilageRead?.readingId, "other", order.id);
          }}
          onOpenChange={close}
        />
      )}
      {order && sheet === "transfer" && (
        <SpecSheet
          title={t("orders.linkTransfer")}
          specs={[{ key: "transfer_id", label: t("orders.transfer"), kind: "select", required: true, options: (transfers.data?.items ?? []).map((row) => ({ value: row.id, label: `${row.number} · ${row.destinationWarehouseName}` })) }]}
          onSubmit={(values) => send.mutateAsync({ path: `${path}/transfers`, body: { transfer_id: values.transfer_id } })}
          onOpenChange={close}
        />
      )}
      {order && sheet === "rework" && (
        <ReworkSheet
          orderId={order.id}
          warehouseId={order.warehouse_id}
          onOpenChange={close}
        />
      )}
    </>
  );
}

/*
 * Turn one item into another (K2 rework).
 * Above the threshold it waits for approval.
 */
export function ReworkSheet({ orderId, warehouseId, onOpenChange }: { orderId?: string; warehouseId?: string; onOpenChange: () => void }) {
  const { t } = useTranslation("restaurant/production");
  const send = prd.useAreaSend();

  return (
    <SpecSheet
      title={t("reworks.new")}
      description={t("reworks.hint")}
      size="lg"
      initial={{ warehouse_id: warehouseId ?? "" }}
      specs={[
        { key: "warehouse_id", label: t("orders.warehouse"), kind: "warehouse", required: true },
        { key: "source_item_id", label: t("reworks.source"), kind: "item", required: true },
        { key: "source_qty", label: t("reworks.sourceQty"), kind: "number", required: true, min: 0.0001 },
        { key: "target_item_id", label: t("reworks.target"), kind: "item", required: true },
        { key: "target_qty", label: t("reworks.targetQty"), kind: "number", required: true, min: 0.0001 },
        { key: "expiry_date", label: t("commit.expiry"), kind: "date", required: true },
        { key: "reason", label: t("kit.reason"), kind: "textarea", required: true, minLength: 3 },
      ]}
      onSubmit={(values) =>
        send.mutateAsync({
          path: "/recipes/production-reworks",
          body: {
            ...(orderId ? { order_id: orderId } : {}),
            warehouse_id: values.warehouse_id,
            source_item_id: values.source_item_id,
            target_item_id: values.target_item_id,
            source_qty: Number(values.source_qty.replace(",", ".")),
            target_qty: Number(values.target_qty.replace(",", ".")),
            expiry_date: values.expiry_date,
            reason: values.reason.trim(),
          },
        })
      }
      onOpenChange={onOpenChange}
    />
  );
}

