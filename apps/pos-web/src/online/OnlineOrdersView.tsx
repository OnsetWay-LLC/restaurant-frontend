import {
  useState,
} from "react";

import {
  Bike,
  ChefHat,
  Clock,
  Globe,
  Loader2,
  MapPin,
  Phone,
  ReceiptText,
  ShoppingBag,
  X,
} from "lucide-react";

import {
  useQueryClient,
} from "@tanstack/react-query";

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
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  formatMoney,
} from "../pos/money";

import {
  rejectDirectOrder,
} from "../pos/pos-api";

import {
  usePos,
} from "../pos/pos-context";

import {
  showError,
} from "../pos/pos-errors";

import {
  useNow,
} from "../pos/use-now";

import {
  acceptOnlineOrder,
  onlineKey,
  useOnlineOrders,
} from "./online-api";

import {
  groupOf,
  sortOnline,
  waitedMinutes,
  type OnlineGroup,
  type OnlineOrder,
} from "./online-logic";

type Filter = "active" | OnlineGroup | "all";

const FILTERS: Filter[] = ["active", "new", "kitchen", "ready", "done", "all"];

const MATCH: Record<Filter, (row: OnlineOrder) => boolean> = {
  active: (row) => groupOf(row) !== "done",
  new: (row) => groupOf(row) === "new",
  kitchen: (row) => groupOf(row) === "kitchen",
  ready: (row) => groupOf(row) === "ready",
  done: (row) => groupOf(row) === "done",
  all: () => true,
};

const TONE: Record<OnlineGroup, "danger" | "info" | "success" | "neutral"> = { new: "danger", kitchen: "info", ready: "success", done: "neutral" };

/*
 * ==========================================
 * ONLINE ORDERS — the POS screen
 * ==========================================
 *
 * Only the orders from the restaurant's website
 * and app. A new one: who, where, what, how it is
 * paid, how long it waited — and one button that
 * makes it this cashier's POS order and sends it
 * to the kitchen (the alarm stops). Later: open
 * it on the till, see it in the kitchen, ready.
 */
export function OnlineOrdersView() {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const orders = useOnlineOrders(pos.branchId);
  const [filter, setFilter] = useState<Filter>("active");
  const rows = sortOnline((orders.data ?? []).filter(MATCH[filter]));
  const count = (key: Filter) => (orders.data ?? []).filter(MATCH[key]).length;

  return (
    <div className="space-y-4 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="me-auto flex items-center gap-2 type-page-title text-fg">
          <Globe aria-hidden="true" className="size-6 text-brand-primary" />
          {t("online.title")}
        </h1>
        <p className="type-caption text-fg-secondary">{t("online.hint")}</p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((key) => (
          <ChoiceChip key={key} selected={filter === key} count={count(key)} onClick={() => setFilter(key)}>
            {t(`online.filter.${key}`)}
          </ChoiceChip>
        ))}
      </div>

      {orders.denied ? (
        <div className="rounded-2xl border border-border bg-surface py-10">
          <EmptyState icon={<Globe aria-hidden="true" className="size-6" />} title={t("online.denied")} description={t("online.deniedHint")} />
        </div>
      ) : orders.isLoading ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-56 rounded-2xl" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface py-10">
          <EmptyState icon={<Globe aria-hidden="true" className="size-6" />} title={t(filter === "new" || filter === "active" ? "online.emptyNew" : "online.empty")} />
        </div>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((row) => (
            <li key={row.id}>
              <OnlineCard order={row} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function OnlineCard({ order }: { order: OnlineOrder }) {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const queryClient = useQueryClient();
  const now = useNow(true, 30_000);
  const language = i18n.resolvedLanguage ?? "ar";
  const group = groupOf(order);
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const money = (value: string) => formatMoney(value, order.currency, language);
  const waited = waitedMinutes(order.createdAt, now);
  const TypeIcon = order.orderType === "delivery" ? Bike : ShoppingBag;
  const refresh = () => queryClient.invalidateQueries({ queryKey: onlineKey(pos.branchId) });

  const accept = async () => {
    setBusy(true);

    try {
      await acceptOnlineOrder(order, pos.terminal.id, { web: t("online.note.web"), delivery: t("online.note.delivery"), pickup: t("online.note.pickup") });
      toast.success(t("online.sent", { no: order.orderNo }));
      await refresh();
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  };

  const reject = async () => {
    setBusy(true);

    try {
      await rejectDirectOrder(order.id, reason.trim());
      toast.success(t("online.rejected", { no: order.orderNo }));
      setRejecting(false);
      await refresh();
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className={`flex h-full flex-col gap-3 rounded-2xl border bg-surface p-4 shadow-sm ${group === "new" ? "border-2 border-danger" : "border-border"}`}>
      <header className="flex flex-wrap items-center gap-2">
        <span className="type-section-title text-fg" dir="ltr">{order.orderNo}</span>
        <Badge variant={TONE[group]}>{t(`online.status.${order.status}`)}</Badge>
        <span className={`ms-auto flex items-center gap-1 type-caption ${group === "new" && waited >= 5 ? "font-bold text-danger" : "text-fg-secondary"}`}>
          <Clock aria-hidden="true" className="size-3.5" />
          {t("online.waited", { count: waited })}
        </span>
      </header>

      <div className="flex flex-wrap items-center gap-2 type-body-sm">
        <Badge variant="neutral">
          <TypeIcon aria-hidden="true" className="size-3.5" />
          {t(`online.type.${order.orderType}`)}
        </Badge>
        <Badge variant={order.paymentStatus === "paid" ? "success" : "warning"}>{t(order.paymentStatus === "paid" ? "online.paid" : "online.cashDue")}</Badge>
        {order.scheduledFor && <Badge variant="info">{t("online.scheduled", { time: new Date(order.scheduledFor).toLocaleString(language, { weekday: "short", hour: "2-digit", minute: "2-digit" }) })}</Badge>}
      </div>

      <div className="space-y-1 type-body-sm">
        {(order.guestName || order.guestPhone) && (
          <p className="flex flex-wrap items-center gap-2 font-semibold text-fg">
            <bdi>{order.guestName}</bdi>
            {order.guestPhone && (
              <a href={`tel:${order.guestPhone}`} className="inline-flex items-center gap-1 text-brand-primary underline" dir="ltr">
                <Phone aria-hidden="true" className="size-3.5" />
                {order.guestPhone}
              </a>
            )}
          </p>
        )}
        {order.address ? (
          <p className="flex items-start gap-1.5 text-fg-secondary">
            <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <bdi>
              {order.address}
              {order.addressNotes ? ` — ${order.addressNotes}` : ""}
            </bdi>
          </p>
        ) : order.orderType === "pickup" ? (
          <p className="text-fg-secondary">{t("online.pickupHere")}</p>
        ) : null}
        {order.notes && <p className="rounded-xl bg-surface-muted p-2 text-fg">“<bdi>{order.notes}</bdi>”</p>}
      </div>

      {order.lines && order.lines.length > 0 && (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {order.lines.map((line, index) => (
            <li key={`${line.itemId}-${index}`} className="flex justify-between gap-3 p-2 type-body-sm">
              <span className="min-w-0">
                <bdi className="font-semibold text-fg">{`${line.quantity} × ${line.names[language] || line.name}`}</bdi>
                {line.modifiers.length > 0 && <span className="block type-caption text-fg-secondary">{line.modifiers.map((modifier) => modifier.name).join("، ")}</span>}
                {line.notes && <span className="block type-caption text-fg-secondary">“<bdi>{line.notes}</bdi>”</span>}
              </span>
              <bdi dir="ltr" className="shrink-0 tabular-nums text-fg-secondary">{money(line.lineTotal)}</bdi>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center justify-between gap-2">
        <span className="type-caption text-fg-secondary">{Number(order.deliveryFee) > 0 ? t("online.deliveryFee", { fee: money(order.deliveryFee) }) : ""}</span>
        <span className="type-section-title text-fg" dir="ltr">{money(order.total)}</span>
      </div>

      {rejecting ? (
        <div className="space-y-2 rounded-xl bg-surface-muted p-3">
          <Textarea aria-label={t("online.rejectReason")} placeholder={t("online.rejectReason")} rows={2} maxLength={200} value={reason} onChange={(event) => setReason(event.target.value)} />
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" disabled={busy} onClick={() => setRejecting(false)}>
              {t("online.keep")}
            </Button>
            <Button variant="destructive" className="flex-1" isLoading={busy} onClick={() => void reject()}>
              {t("online.reject")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-auto flex flex-wrap gap-2">
          {group === "new" && (
            <>
              <Button size="lg" className="flex-[2] rounded-xl" disabled={busy || !pos.canSell} onClick={() => void accept()}>
                {busy ? <Loader2 aria-hidden="true" className="size-5 animate-spin" /> : <ChefHat aria-hidden="true" className="size-5" />}
                {t("online.accept")}
              </Button>
              <Button size="lg" variant="outline" className="flex-1 rounded-xl" disabled={busy} onClick={() => setRejecting(true)}>
                <X aria-hidden="true" className="size-4" />
                {t("online.reject")}
              </Button>
            </>
          )}
          {order.posOrderId && (
            <Button size="lg" variant="outline" className="flex-1 rounded-xl" onClick={() => pos.openOrder(order.posOrderId)}>
              <ReceiptText aria-hidden="true" className="size-4" />
              {t("online.openOnTill")}
            </Button>
          )}
        </div>
      )}
      {group === "new" && !pos.canSell && <p className="type-caption text-warning">{t("online.needShift")}</p>}
    </article>
  );
}
