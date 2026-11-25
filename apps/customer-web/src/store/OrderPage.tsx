import {
  useEffect,
  useState,
} from "react";

import {
  Check,
  CircleX,
  Copy,
  FileText,
  Loader2,
  PartyPopper,
} from "lucide-react";

import {
  Link,
  useLocation,
  useParams,
} from "react-router-dom";

import {
  errorCode,
} from "../guest-api";

import {
  cancelOrder,
  orderDetail,
} from "./store-api";

import {
  canCancel,
  isFinished,
  ORDER_STEPS,
  orderStep,
  type OrderStatus,
  type StoreOrder,
} from "./store-logic";

import {
  useStoreText,
} from "./store-text";

import {
  rememberedBranch,
  useStoreMenu,
} from "./store-hooks";

import {
  Notice,
  PageSkeleton,
  Section,
  softClass,
  StoreShell,
} from "./store-ui";

const POLL_MS = 20_000;

/*
 * The steps of an order, the current one lit;
 * a cancelled / rejected / failed order says so
 * instead.
 */
export function OrderSteps({ status }: { status: OrderStatus }) {
  const { t } = useStoreText();
  const step = orderStep(status);

  if (status === "cancelled" || status === "rejected" || status === "payment_failed") {
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-red-50 p-4 text-red-900 dark:bg-red-950/40 dark:text-red-100">
        <CircleX aria-hidden="true" className="size-7 shrink-0" />
        <p className="font-bold">{t(`status.${status}`)}</p>
      </div>
    );
  }

  return (
    <ol className="space-y-0">
      {status === "awaiting_payment" && <li className="mb-3 text-sm font-semibold">{t("status.awaiting_payment")}</li>}
      {ORDER_STEPS.map((name, index) => {
        const done = index < step || status === "completed";
        const now = index === step && status !== "completed";

        return (
          <li key={name} className="flex gap-3" aria-current={now ? "step" : undefined}>
            <span className="flex flex-col items-center">
              <span className={`flex size-8 items-center justify-center rounded-full text-sm font-bold ${done ? "bg-(--mr-primary) text-(--mr-on-primary)" : now ? "bg-(--mr-primary-soft) text-(--mr-primary-text) ring-2 ring-(--mr-primary)" : "bg-(--mr-bg) text-(--mr-muted) ring-1 ring-(--mr-border)"}`}>
                {done ? <Check aria-hidden="true" className="size-4" /> : index + 1}
              </span>
              {index < ORDER_STEPS.length - 1 && <span className={`my-1 h-6 w-0.5 ${done ? "bg-(--mr-primary)" : "bg-(--mr-border)"}`} />}
            </span>
            <span className={`pt-1 ${now ? "font-bold" : done ? "" : "text-(--mr-muted)"}`}>{t(`status.${name}`)}</span>
          </li>
        );
      })}
    </ol>
  );
}

/*
 * ==========================================
 * MY ORDER — /order/orders/:id (C1 §5 #18–#19)
 * ==========================================
 *
 * The order as the server keeps it (lines,
 * totals, payment), its progress (asked again
 * every 20 s until it's done), a link anyone can
 * follow, cancelling while the kitchen hasn't
 * started, and the invoice once it's issued.
 */
export function OrderPage() {
  const { id = "" } = useParams();
  const location = useLocation();
  const placed = Boolean((location.state as { placed?: boolean } | null)?.placed);
  const { t, language, problem, money } = useStoreText();
  const [order, setOrder] = useState<StoreOrder | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [asking, setAsking] = useState(false);
  const { menu, branding } = useStoreMenu(order?.branch?.code ?? rememberedBranch());

  useEffect(() => {
    let stop = false;
    let timer = 0;

    const load = () =>
      orderDetail(id)
        .then((next) => {
          if (stop) return;

          setOrder(next);
          if (!isFinished(next.status)) timer = window.setTimeout(() => void load(), POLL_MS);
        })
        .catch((error) => {
          if (stop) return;

          setFailure(error);
        });

    void load();

    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, [id]);

  const cancel = async () => {
    setBusy(true);
    setNotice(null);

    try {
      setOrder(await cancelOrder(id));
      setAsking(false);
    } catch (error) {
      setNotice(problem(error));
      if (errorCode(error) === "DRC_CANNOT_CANCEL") setAsking(false);
    } finally {
      setBusy(false);
    }
  };

  const name = menu?.restaurant_name ?? "";

  if (!order) {
    return failure ? (
      <StoreShell languages={menu?.menu.menu_languages} branding={branding} name={name} title={t("order.title")} back="/order/account">
        <Notice tone="error">{problem(failure)}</Notice>
        <Link to="/order/account" className={softClass}>{t("order.myOrders")}</Link>
      </StoreShell>
    ) : (
      <PageSkeleton />
    );
  }

  const fmt = (value: string | null) => money(value, order.currency);
  const trackUrl = order.trackerToken ? `${window.location.origin}/apps/customer/order/track/${encodeURIComponent(order.trackerToken)}` : null;

  const copy = async () => {
    if (!trackUrl) return;

    try {
      if (navigator.share) await navigator.share({ title: t("order.number", { number: order.orderNo }), url: trackUrl });
      else {
        await navigator.clipboard.writeText(trackUrl);
        setCopied(true);
      }
    } catch {
      // the guest closed the share sheet
    }
  };

  return (
    <StoreShell languages={menu?.menu.menu_languages} branding={branding} name={name} title={t("order.number", { number: order.orderNo })} back={order.branch ? `/order/${encodeURIComponent(order.branch.code)}` : "/order"}>
      {placed && (
        <div className="flex flex-col items-center gap-2 py-2 text-center">
          <PartyPopper aria-hidden="true" className="size-12 text-(--mr-primary)" />
          <h1 className="text-2xl font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>{t("order.thanks")}</h1>
          <p className="text-(--mr-muted)">{t("order.thanksHint")}</p>
        </div>
      )}

      <Section title={t("order.status")}>
        <p className="text-sm text-(--mr-muted)">
          {[
            order.branch?.name,
            order.orderType ? t(`type.${order.orderType}`) : null,
            order.scheduledFor ? t("when.at", { time: new Date(order.scheduledFor).toLocaleString(language, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) }) : order.etaMinutes && !isFinished(order.status) ? t("address.eta", { count: order.etaMinutes }) : null,
          ].filter(Boolean).join(" · ")}
        </p>
        <OrderSteps status={order.status} />
        {trackUrl && !isFinished(order.status) && (
          <button type="button" onClick={() => void copy()} className={softClass}>
            <Copy aria-hidden="true" className="size-4" />
            {copied ? t("order.linkCopied") : t("order.shareLink")}
          </button>
        )}
      </Section>

      <Section title={t("order.items")}>
        <ul className="divide-y divide-(--mr-border)">
          {order.lines.map((line, index) => (
            <li key={`${line.itemId ?? ""}-${index}`} className="flex justify-between gap-3 py-2">
              <span className="min-w-0">
                <span className="font-semibold">{line.quantity} × {line.name}</span>
                {line.modifiers.length > 0 && <span className="block text-xs text-(--mr-muted)">{line.modifiers.join(" · ")}</span>}
              </span>
              {line.lineTotal !== null && <span className="shrink-0 tabular-nums">{fmt(line.lineTotal)}</span>}
            </li>
          ))}
        </ul>
        <dl className="space-y-1 border-t border-(--mr-border) pt-2 text-sm">
          <div className="flex justify-between"><dt>{t("total.subtotal")}</dt><dd className="tabular-nums">{fmt(order.subtotal)}</dd></div>
          {Number(order.discountTotal) > 0 && <div className="flex justify-between"><dt>{t("total.discount")}</dt><dd className="tabular-nums">−{fmt(order.discountTotal)}</dd></div>}
          {order.orderType === "delivery" && <div className="flex justify-between"><dt>{t("total.delivery")}</dt><dd className="tabular-nums">{fmt(order.deliveryFee)}</dd></div>}
          <div className="flex justify-between text-lg font-extrabold"><dt>{t("total.total")}</dt><dd className="tabular-nums">{fmt(order.total)}</dd></div>
        </dl>
        <p className="text-sm text-(--mr-muted)">
          {[order.paymentMethod ? t(`pay.method.${order.paymentMethod}`) : null, order.paymentStatus ? t(`pay.status.${order.paymentStatus}`, { defaultValue: "" }) : null].filter(Boolean).join(" · ")}
        </p>
        {order.address && <p className="text-sm">{t("order.deliverTo", { address: order.address })}</p>}
        {order.notes && <p className="text-sm text-(--mr-muted)">“{order.notes}”</p>}
      </Section>

      {order.invoice && (
        <Section title={t("order.invoice")}>
          <p className="flex items-center gap-2 text-sm">
            <FileText aria-hidden="true" className="size-4" />
            {order.invoice.number ? t("order.invoiceNo", { number: order.invoice.number }) : t("order.invoiceReady")}
          </p>
          {order.invoice.url && <a href={order.invoice.url} target="_blank" rel="noopener noreferrer" className={softClass}>{t("order.invoiceOpen")}</a>}
        </Section>
      )}

      {notice && <Notice tone="error">{notice}</Notice>}

      {canCancel(order.status) && (
        asking ? (
          <Notice
            tone="warn"
            action={
              <div className="flex gap-2">
                <button type="button" disabled={busy} onClick={() => void cancel()} className="inline-flex h-11 items-center gap-1.5 rounded-full bg-red-700 px-4 text-sm font-bold text-white disabled:opacity-50">
                  {busy && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
                  {t("order.cancelYes")}
                </button>
                <button type="button" onClick={() => setAsking(false)} className={softClass}>{t("order.cancelNo")}</button>
              </div>
            }
          >
            {order.paymentMethod === "online" && order.paymentStatus === "paid" ? t("order.cancelRefund") : t("order.cancelSure")}
          </Notice>
        ) : (
          <button type="button" onClick={() => setAsking(true)} className={`${softClass} w-full text-red-700 dark:text-red-300`}>
            {t("order.cancel")}
          </button>
        )
      )}

      <div className="flex flex-wrap justify-center gap-2 pt-2">
        <Link to="/order/account" className={softClass}>{t("order.myOrders")}</Link>
        {order.branch && <Link to={`/order/${encodeURIComponent(order.branch.code)}`} className={softClass}>{t("order.orderAgain")}</Link>}
      </div>
    </StoreShell>
  );
}
