import {
  useState,
} from "react";

import {
  Plus,
  ReceiptText,
  Store,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ChoiceChip,
  EmptyState,
  Skeleton,
} from "@onsetway/ui";

import {
  formatMoney,
} from "./money";

import {
  useSync,
} from "./offline/sync-store";

import {
  usePos,
} from "./pos-context";

import {
  EDITABLE_STATUSES,
  SETTLED_STATUSES,
} from "./pos-logic";

import type {
  OrderRow,
} from "./pos-types";

import {
  kioskDueFirst,
  kioskInfo,
} from "./kiosk-order";

import {
  useOrdersList,
} from "./use-orders-list";

/*
 * ==========================================
 * ORDERS — open, parked, paid (for reprint
 * and refunds)
 * ==========================================
 */
type Filter = "open" | "kiosk" | "parked" | "paid" | "all";

const MATCH: Record<Filter, (row: OrderRow) => boolean> = {
  open: (row) => EDITABLE_STATUSES.includes(row.status),
  kiosk: (row) => kioskInfo(row).counterDue,
  parked: (row) => row.status === "parked",
  paid: (row) => SETTLED_STATUSES.includes(row.status),
  all: () => true,
};

export function OrdersView() {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const orders = useOrdersList();
  const sync = useSync();
  const [filter, setFilter] = useState<Filter>("open");
  // Kiosk «pay at counter» orders waiting for the cashier come first.
  const rows = kioskDueFirst((orders.data ?? []).filter(MATCH[filter]));
  const count = (key: Filter) => (orders.data ?? []).filter(MATCH[key]).length;
  const kioskDue = count("kiosk");

  return (
    <div className="space-y-4 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="me-auto type-page-title text-fg">{t("orders.title")}</h1>
        <Button
          size="lg"
          className="rounded-xl"
          onClick={() => {
            pos.openOrder(null);
            pos.setView("order");
          }}
        >
          <Plus aria-hidden="true" className="size-4" />
          {t("nav.order")}
        </Button>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {(["open", "kiosk", "parked", "paid", "all"] as Filter[])
          .filter((key) => key !== "kiosk" || kioskDue > 0 || filter === "kiosk")
          .map((key) => (
          <ChoiceChip key={key} selected={filter === key} count={count(key)} onClick={() => setFilter(key)}>
            {t(`orders.filter.${key}`)}
          </ChoiceChip>
        ))}
      </div>

      {sync.localOrders.length > 0 && (filter === "open" || filter === "all") && (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {sync.localOrders.map((row) => (
            <li key={row.id}>
              <button type="button" onClick={() => pos.openOrder(row.id)} className="flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-warning/40 bg-surface p-4 text-start shadow-sm hover:bg-surface-muted">
                <span className="type-section-title text-fg">{t("offline.orderLabel", { no: row.label })}</span>
                <Badge variant="warning">{t("offline.notSynced")}</Badge>
              </button>
            </li>
          ))}
        </ul>
      )}

      {orders.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-24 rounded-2xl" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface py-10">
          <EmptyState icon={<ReceiptText aria-hidden="true" className="size-6" />} title={t("orders.empty")} />
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((row) => {
            const kiosk = kioskInfo(row);

            return (
            <li key={row.id}>
              <button type="button" onClick={() => pos.openOrder(row.id)} className={`flex w-full flex-col gap-2 rounded-2xl border bg-surface p-4 text-start shadow-sm transition-colors hover:bg-surface-muted ${kiosk.counterDue ? "border-2 border-warning" : "border-border"}`}>
                {kiosk.kiosk && (
                  <Badge variant={kiosk.counterDue ? "warning" : "neutral"} className="self-start">
                    <Store aria-hidden="true" className="size-3.5" />
                    {kiosk.counterDue ? t("kiosk.payAtCounter") : t("kiosk.badge")}
                    {kiosk.guestName ? ` · ${kiosk.guestName}` : ""}
                  </Badge>
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="type-section-title text-fg">#{row.daily_no}</span>
                  <Badge variant={row.status === "paid" || row.status === "closed" ? "success" : row.status === "parked" ? "warning" : row.status === "cancelled" ? "neutral" : "info"}>{t(`orderStatus.${row.status}`)}</Badge>
                </div>
                <div className="flex items-center justify-between gap-2 type-caption text-fg-secondary">
                  <span>
                    {t(`orderType.${row.order_type}`, { defaultValue: "" })}
                    {row.split_label ? ` · ${row.split_label}` : ""}
                  </span>
                  <bdi>{new Date(row.created_at).toLocaleTimeString(i18n.language, { hour: "2-digit", minute: "2-digit" })}</bdi>
                </div>
                {row.payable_total && (
                  <span className="type-body font-bold text-fg" dir="ltr">
                    {formatMoney(row.payable_total, row.currency_code ?? "JOD", i18n.language)}
                  </span>
                )}
              </button>
            </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
