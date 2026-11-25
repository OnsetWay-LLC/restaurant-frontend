import {
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  AlertTriangle,
  Banknote,
  BookUser,
  Car,
  ChefHat,
  CreditCard,
  FileText,
  Layers,
  MoreHorizontal,
  NotebookPen,
  Pencil,
  Printer,
  ShoppingBag,
  Store,
  Trash2,
  Undo2,
  UserRound,
  Users,
  UtensilsCrossed,
  Wallet,
  X,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  EmptyState,
  IconButton,
  InfoBanner,
  SegmentedControl,
  Stepper,
} from "@onsetway/ui";

import {
  formatMoney,
  formatQuantity,
  isSettled,
} from "./money";

import type {
  OrderControls,
} from "./order-types";

import {
  resumeOrder,
} from "./pos-api";

import {
  smartClose,
  smartPark,
  smartSend,
} from "./offline/offline-actions";

import {
  usePos,
} from "./pos-context";

import {
  activeLines,
  amountDue,
  canCancel,
  discountsTotal,
  isEditable,
  isFrozen,
  isGiftLine,
  isHeld,
  leftToPay,
  lineAmount,
} from "./pos-logic";

import {
  GiftBadge,
  HeldBadge,
} from "./LineSheets";

import {
  useNow,
} from "./use-now";

import {
  COUNTER_ORDER_TYPES,
  type CounterOrderType,
  type PaymentMethod,
} from "./pos-types";

import {
  usePrintInvoice,
} from "./use-print-invoice";

import {
  OrderPromotions,
} from "./promotions/OrderPromotions";

import {
  LoyaltyChip,
} from "./loyalty/LoyaltyChip";

import {
  toast,
} from "@onsetway/ui";
import {
  tableLabel,
} from "./table-label";

import {
  kioskInfo,
} from "./kiosk-order";

/*
 * ==========================================
 * ORDER PANEL (end side)
 * ==========================================
 *
 * Header, order type, line cards, summary,
 * payment tiles and the one big action:
 * send to kitchen → pay → close.
 */
const TILES: { method: PaymentMethod; icon: ReactNode }[] = [
  { method: "cash", icon: <Banknote aria-hidden="true" className="size-6" /> },
  { method: "card", icon: <CreditCard aria-hidden="true" className="size-6" /> },
  { method: "cheque", icon: <FileText aria-hidden="true" className="size-6" /> },
  { method: "on_account", icon: <BookUser aria-hidden="true" className="size-6" /> },
  { method: "credit", icon: <Wallet aria-hidden="true" className="size-6" /> },
];

const TYPE_ICONS: Record<CounterOrderType, ReactNode> = {
  dine_in: <UtensilsCrossed aria-hidden="true" className="size-4" />,
  takeaway: <ShoppingBag aria-hidden="true" className="size-4" />,
  drive_thru: <Car aria-hidden="true" className="size-4" />,
};

export function OrderPanel({ ctl, images, undoLeftMs, onUndo, customerName }: { ctl: OrderControls; images: Map<string, string | null>; undoLeftMs: number; onUndo: () => void; customerName: string | null }) {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const { print, printProvisional } = usePrintInvoice();
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const order = ctl.order;
  const language = i18n.language;
  const currency = order?.currency_code ?? order?.totals?.currency_code ?? "JOD";
  const money = (value: string | bigint | null | undefined) => formatMoney(value ?? null, currency, language);
  const lines = useMemo(() => (order ? activeLines(order) : []), [order]);
  const editable = Boolean(order && isEditable(order.status) && !ctl.lockedByOther);
  const frozen = Boolean(order && isFrozen(order));
  /*
   * Held lines (W2 §6) wait for their time or
   * a manual fire: the normal send skips them.
   */
  const hasPending = lines.some((line) => line.kitchen_status === "pending" && !isHeld(line));
  const anyHeld = lines.some(isHeld);
  const now = useNow(lines.some((line) => isHeld(line) && line.fire_at));
  const courseCount = new Set(lines.map((line) => line.course ?? 1)).size;
  const allergies = order?.allergy_warnings ?? [];
  const due = order ? amountDue(order) : null;
  const left = order ? leftToPay(order, ctl.payments?.paid) : null;
  const paidSomething = Boolean(ctl.payments && (ctl.payments.items ?? []).some((row) => row.status === "completed"));
  const type = (order?.order_type ?? pos.draft.type) as CounterOrderType;
  const tableCode = order?.table?.code ?? pos.draft.tableCode;
  const discounts = order?.discounts.filter((row) => row.status === "active") ?? [];
  const kiosk = kioskInfo(order);

  const title = tableCode ? tableLabel(tableCode, t, "panel.table") : t(`orderType.${type}`, { defaultValue: t("panel.newOrder") });

  /*
   * The big button.
   */
  let primary: { label: string; onClick: () => void; key: string; disabled?: boolean } | null = null;

  if (order && editable && hasPending) {
    primary = {
      key: "send",
      label: t("panel.send"),
      onClick: () =>
        void ctl.run("send", () => smartSend(order), {
          onResult: (result) => {
            ctl.apply(result.order);

            if (result.queued) {
              toast.info(t("offline.sendQueued"));
              return;
            }

            toast.success(t("panel.sent"));

            if (result.withoutRecipe.length) {
              toast.warning(t("panel.withoutRecipe", { items: result.withoutRecipe.join("، ") }));
            }
          },
        }),
    };
  } else if (order && editable && lines.length > 0 && left !== null && !isSettled(left)) {
    primary = { key: "pay", label: t("panel.pay", { total: money(left) }), onClick: () => ctl.open({ kind: "pay", method }) };
  } else if (order?.status === "paid") {
    primary = { key: "close", label: t("panel.closeOrder"), onClick: () => void ctl.run("close", () => smartClose(order), { onResult: () => toast.success(t("panel.closed")) }) };
  } else if (order && ["closed", "refunded", "cancelled", "merged"].includes(order.status)) {
    primary = { key: "new", label: t("panel.newOrder"), onClick: () => pos.openOrder(null) };
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface">
      {/* Header */}
      <div className="space-y-3 border-b border-border p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate type-section-title text-fg">{title}</h2>
            <p className="type-caption text-fg-secondary">{order ? (order.offline_label ? t("offline.orderLabel", { no: order.offline_label }) : t("panel.orderNo", { no: order.daily_no })) : t("panel.notStarted")}</p>
          </div>
          {order && <Badge variant={order.status === "paid" || order.status === "closed" ? "success" : order.status === "parked" ? "warning" : "primary"}>{t(`orderStatus.${order.status}`)}</Badge>}
          {order && (
            <IconButton icon={<Pencil className="size-4" />} aria-label={t("panel.editCustomer")} size="sm" onClick={() => ctl.open({ kind: "customer" })} />
          )}
        </div>
        {order && kiosk.kiosk && (
          <div role={kiosk.counterDue ? "status" : undefined} className={kiosk.counterDue ? "flex items-center gap-2 rounded-xl border-2 border-warning bg-warning/10 px-3 py-2" : "flex"}>
            <Badge variant={kiosk.counterDue ? "warning" : "neutral"}>
              <Store aria-hidden="true" className="size-3.5" />
              {kiosk.counterDue ? t("kiosk.payAtCounter") : t("kiosk.badge")}
            </Badge>
            {kiosk.guestName && <bdi className="type-caption font-semibold text-fg">{kiosk.guestName}</bdi>}
            {kiosk.counterDue && <span className="type-caption text-fg-secondary">{t("kiosk.collectHint")}</span>}
          </div>
        )}
        {order && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => ctl.open({ kind: "customer" })} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-surface-muted px-3 type-caption text-fg hover:border-brand-primary">
              <UserRound aria-hidden="true" className="size-3.5" />
              {customerName ?? t("panel.addCustomer")}
            </button>
            <LoyaltyChip customerId={order.customer_id} />
            {order.guests ? (
              <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-surface-muted px-3 type-caption text-fg">
                <Users aria-hidden="true" className="size-3.5" />
                {t("panel.guests", { count: order.guests })}
              </span>
            ) : null}
          </div>
        )}
        <SegmentedControl aria-label={t("panel.orderType")}
          dir={i18n.dir()}
          size="sm"
          value={type}
          disabled={Boolean(order)}
          onValueChange={(value) => pos.setDraft({ ...pos.draft, type: value as CounterOrderType, tableId: value === "dine_in" ? pos.draft.tableId : null, tableCode: value === "dine_in" ? pos.draft.tableCode : null })}
          options={COUNTER_ORDER_TYPES.map((value) => ({ value, label: t(`orderType.${value}`), icon: TYPE_ICONS[value] }))}
        />
        {!order && type === "dine_in" && !pos.draft.tableId && (
          <Button variant="outline" className="w-full rounded-xl" onClick={() => pos.setView("floor")}>
            {t("panel.chooseTable")}
          </Button>
        )}
        {allergies.length > 0 && (
          <div role="alert">
            <InfoBanner
              tone="danger"
              icon={<AlertTriangle className="size-4" />}
              title={t("allergy.title")}
              description={allergies.map((row) => (row.severity ? t("allergy.withSeverity", { value: row.value, severity: t(`allergy.severity.${row.severity}`, { defaultValue: row.severity }) }) : row.value)).join(" · ")}
            />
          </div>
        )}
        {ctl.lockedByOther && <InfoBanner tone="warning" title={t("panel.lockedByOther")} />}
        {order?.provisional && <InfoBanner tone="warning" title={t("offline.provisional")} description={t("offline.provisionalHint")} />}
        {order?.totals_error && <InfoBanner tone="danger" title={t("panel.totalsError")} />}
      </div>

      {/* Lines */}
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4">
        {lines.length === 0 ? (
          <EmptyState icon={<UtensilsCrossed aria-hidden="true" className="size-6" />} title={t("panel.empty")} description={t("panel.emptyHint")} />
        ) : (
          lines.map((line) => {
            const image = images.get(line.item_id) ?? null;
            const pending = line.kitchen_status === "pending";

            return (
              <div key={line.id} className="flex gap-3 rounded-2xl border border-border bg-surface p-3 shadow-sm">
                <button type="button" onClick={() => ctl.open({ kind: "line", lineId: line.id })} className="size-14 shrink-0 overflow-hidden rounded-xl bg-surface-muted" aria-label={t("panel.lineDetails", { name: line.name })}>
                  {image ? <img src={image} alt="" className="size-full object-cover" /> : <UtensilsCrossed aria-hidden="true" className="m-auto size-5 text-fg-muted" />}
                </button>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <button type="button" onClick={() => ctl.open({ kind: "line", lineId: line.id })} className="line-clamp-2 text-start type-body-sm font-semibold text-fg">
                      {line.name}
                    </button>
                    <span className="shrink-0 type-body-sm font-semibold text-fg" dir="ltr">
                      {money(lineAmount(order!, line))}
                    </span>
                  </div>
                  {line.modifiers.length > 0 && <p className="type-caption text-fg-secondary">{line.modifiers.map((modifier) => modifier.name).join(" · ")}</p>}
                  {line.notes && <p className="type-caption italic text-fg-secondary">“{line.notes}”</p>}
                  {(isGiftLine(line) || isHeld(line)) && (
                    <div className="flex flex-wrap gap-1">
                      {isGiftLine(line) && <GiftBadge />}
                      {isHeld(line) && <HeldBadge line={line} now={now} />}
                    </div>
                  )}
                  {isHeld(line) && line.fire_error && <p className="type-caption text-danger">{line.fire_error}</p>}
                  <div className="flex items-center justify-between gap-2">
                    {pending && editable && !frozen ? (
                      <Stepper aria-label={t("item.quantity")}
                        value={Number(formatQuantity(line.quantity)) || 1}
                        min={0}
                        max={9999}
                        disabled={ctl.busy !== null}
                        onValueChange={(next) => ctl.changeQuantity(line, next - (Number(formatQuantity(line.quantity)) || 1))}
                        decreaseLabel={t("common.decrease")}
                        increaseLabel={t("common.increase")}
                      />
                    ) : (
                      <span className="type-caption text-fg-secondary">× {formatQuantity(line.quantity)}</span>
                    )}
                    <div className="flex items-center gap-1">
                      {!pending && (
                        <Badge variant={line.kitchen_status === "ready" ? "success" : line.kitchen_status === "served" ? "neutral" : "info"}>
                          <ChefHat aria-hidden="true" className="size-3" />
                          {t(`kitchen.${line.kitchen_status}`)}
                        </Badge>
                      )}
                      {editable && !frozen && (
                        <IconButton
                          size="sm"
                          variant="ghost"
                          icon={<Trash2 className="size-4 text-danger" />}
                          aria-label={pending ? t("panel.remove") : t("panel.void")}
                          onClick={() => (pending ? ctl.changeQuantity(line, -Infinity) : ctl.open({ kind: "void", lineId: line.id }))}
                        />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}

        {order && (
          <Button variant="ghost" size="sm" className="w-full" onClick={() => ctl.open({ kind: "notes" })}>
            <NotebookPen aria-hidden="true" className="size-4" />
            {order.notes ? order.notes : t("panel.addNote")}
          </Button>
        )}

        {order && <OrderPromotions order={order} editable={editable && !frozen} currency={currency} />}
      </div>

      {/* Summary + pay */}
      <div className="space-y-3 border-t border-border p-4">
        {undoLeftMs > 0 && (
          <Button variant="secondary" className="w-full rounded-xl" disabled={ctl.busy !== null} onClick={onUndo}>
            <Undo2 aria-hidden="true" className="size-4" />
            {t("panel.undo", { seconds: Math.ceil(undoLeftMs / 1000) })}
          </Button>
        )}

        {order?.totals && (
          <div className="space-y-1.5 rounded-2xl bg-surface-muted p-4 type-body-sm">
            <Row label={t("summary.subtotal")} value={money(order.totals.subtotal)} />
            {discounts.map((row) => (
              <div key={row.id} className="flex items-center justify-between gap-2 text-success">
                <span className="flex items-center gap-1">
                  {row.source === "vip_auto" ? t("summary.vipDiscount") : row.source === "comp" ? t("summary.comp") : t("summary.discount")}
                  {row.kind === "percent" && <bdi>({formatQuantity(row.value)}%)</bdi>}
                  {editable && !frozen && row.source !== "vip_auto" && (
                    <IconButton size="sm" variant="ghost" icon={<X className="size-3.5" />} aria-label={t("summary.removeDiscount")} onClick={() => ctl.open({ kind: "discount", lineId: `remove:${row.id}` })} />
                  )}
                </span>
                <span dir="ltr">−{money(row.amount)}</span>
              </div>
            ))}
            {discounts.length > 1 && <Row label={t("summary.discounts")} value={`−${money(discountsTotal(order))}`} />}
            {Number(order.totals.service_charge) !== 0 && <Row label={t("summary.service")} value={money(order.totals.service_charge)} />}
            {order.totals.special_tax && Number(order.totals.special_tax) !== 0 && <Row label={t("summary.specialTax")} value={money(order.totals.special_tax)} />}
            <Row label={order.totals.price_includes_tax ? t("summary.taxIncluded") : t("summary.tax")} value={money(order.totals.sales_tax)} />
            <div className="flex items-center justify-between gap-2 border-t border-border pt-2">
              <span className="type-body font-semibold text-fg">{t("summary.total")}</span>
              <span className="text-2xl font-bold text-fg" dir="ltr">
                {money(due)}
              </span>
            </div>
            {paidSomething && (
              <>
                <Row label={t("summary.paid")} value={money(ctl.payments?.paid)} />
                <Row label={t("summary.left")} value={money(left)} strong />
              </>
            )}
          </div>
        )}

        {order && editable && lines.length > 0 && (
          <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label={t("panel.method")}>
            {TILES.map((tile) => (
              <button
                key={tile.method}
                type="button"
                role="radio"
                aria-checked={method === tile.method}
                onClick={() => setMethod(tile.method)}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border-2 px-1 type-caption font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
                  method === tile.method ? "border-brand-primary bg-brand-soft text-brand-primary" : "border-border bg-surface text-fg-secondary hover:bg-surface-muted"
                }`}
              >
                {tile.icon}
                <span className="line-clamp-1">{t(`methodShort.${tile.method}`)}</span>
              </button>
            ))}
          </div>
        )}

        {primary && (
          <Button size="touch" className="w-full rounded-xl text-lg" isLoading={ctl.busy === primary.key} disabled={ctl.busy !== null || primary.disabled} onClick={primary.onClick}>
            {primary.label}
          </Button>
        )}

        <div className="flex flex-wrap gap-2">
          {order && editable && hasPending && lines.length > 0 && left !== null && !isSettled(left) && (
            <Button variant="outline" className="flex-1 rounded-xl" onClick={() => ctl.open({ kind: "pay", method })}>
              {t("panel.payNow")}
            </Button>
          )}
          {order && editable && !paidSomething && (
            <Button variant="outline" className="flex-1 rounded-xl" disabled={ctl.busy !== null} onClick={() => void ctl.run("park", () => smartPark(order), { onResult: () => pos.openOrder(null) })}>
              {t("panel.park")}
            </Button>
          )}
          {order?.status === "parked" && !ctl.lockedByOther && (
            <Button variant="outline" className="flex-1 rounded-xl" disabled={ctl.busy !== null} onClick={() => void ctl.run("resume", () => resumeOrder(order.id))}>
              {t("panel.resume")}
            </Button>
          )}
          {order && canCancel(order) && !ctl.lockedByOther && (
            <Button variant="ghost" className="flex-1 rounded-xl text-danger" onClick={() => ctl.open({ kind: "cancel" })}>
              {t("panel.clear")}
            </Button>
          )}
          {(order?.status === "paid" || order?.status === "closed") && (
            <Button variant="outline" className="flex-1 rounded-xl" onClick={() => void (order.provisional || order.id.startsWith("local-") ? printProvisional(order, ctl.payments) : print(order.id, order.tracker_token))}>
              <Printer aria-hidden="true" className="size-4" />
              {t("panel.print")}
            </Button>
          )}
          {order && editable && (courseCount > 1 || anyHeld) && (
            <Button variant="outline" className="flex-1 rounded-xl" onClick={() => ctl.open({ kind: "courses" })}>
              <Layers aria-hidden="true" className="size-4" />
              {t("courses.title")}
            </Button>
          )}
          {order && (
            <Button variant="ghost" className="rounded-xl" onClick={() => ctl.open({ kind: "more" })}>
              <MoreHorizontal aria-hidden="true" className="size-4" />
              {t("panel.more")}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-center justify-between gap-2 ${strong ? "font-semibold text-fg" : "text-fg-secondary"}`}>
      <span>{label}</span>
      <span dir="ltr">{value}</span>
    </div>
  );
}
