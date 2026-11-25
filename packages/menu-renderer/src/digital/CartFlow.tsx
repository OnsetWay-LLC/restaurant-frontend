import {
  forwardRef,
  useState,
} from "react";

import {
  ArrowLeft,
  Banknote,
  Check,
  CreditCard,
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  UtensilsCrossed,
  ShoppingBasket,
} from "lucide-react";

import {
  cartTotals,
} from "../cart/cart";

import type {
  CartLine,
  CartState,
} from "../cart/cart";

import {
  ItemPicture,
} from "../shared/ItemPicture";

import {
  BottomSheet,
} from "./BottomSheet";

import {
  useDigital,
} from "./digital-context";

/*
 * ==========================================
 * CART BAR → CART → CHECKOUT → SENT
 * ==========================================
 *
 * Checkout is DESIGN ONLY for now: there is
 * no orders module or payment in the
 * contracts yet. "Place order" goes through
 * `onPlaceOrder` (a pretend one by default)
 * so the real call drops in later.
 */

/*
 * What just landed in the cart: a card rises
 * over the bar with its picture and name, the
 * bag gulps, the count jumps, a shine runs
 * across the bar.
 */
export interface JustAdded {
  key: number;
  name: string;
  qty: number;
  imageUrl: string | null;
  art: CartLine["art"];
}

/*
 * One cart line as the guest sees it, already
 * priced — from this cart (QR table, kiosk) or
 * from a host's server quote (online store).
 */
export interface CartLineView {
  key: string;
  name: string;
  detail: string;
  price: string;
  qty: number;
  imageUrl: string | null;
  art: CartLine["art"] | null;

  /*
   * What stops this line (sold out…), in words.
   */
  problem?: string | null;
  canIncrease?: boolean;
}

export interface CartView {
  count: number;
  lines: CartLineView[];
  subtotal: string;

  /*
   * Under the lines (e.g. "add 2.00 more for
   * delivery"), in words.
   */
  notice?: string | null;
  busy?: boolean;
  checkoutLabel?: string;
}

/*
 * This cart → what the cart sheet shows.
 */
export function cartViewOf(cart: CartState, price: (units: bigint) => string): CartView {
  const { count, subtotal } = cartTotals(cart);

  return {
    count,
    subtotal: price(subtotal),
    lines: cart.lines.map((line) => ({
      key: line.key,
      name: line.name,
      detail: line.options.map((option) => option.name).join(" · "),
      price: price(line.unitPrice * BigInt(line.qty)),
      qty: line.qty,
      imageUrl: line.imageUrl,
      art: line.art,
    })),
  };
}

export const CartBar = forwardRef<HTMLButtonElement, { count: number; total: string | null; onOpen: () => void; added?: JustAdded | null; className?: string }>(function CartBar({ count, total, onOpen, added = null, className = "" }, ref) {
  const { t, mediaBase } = useDigital();

  if (count === 0) {
    return null;
  }

  return (
    <div className={`pointer-events-none absolute inset-x-0 bottom-0 z-30 p-3 ${className}`}>
      {added && (
        <div key={added.key} role="status" className="mr-added mx-auto mb-2 flex max-w-xl items-center gap-3 rounded-2xl bg-(--mr-surface) p-2 pe-4 text-(--mr-text) shadow-[0_14px_34px_-10px_rgba(0,0,0,0.45)] ring-1 ring-(--mr-border)">
          <span className="relative size-12 shrink-0 overflow-hidden rounded-xl">
            <ItemPicture name={added.name} imageUrl={added.imageUrl} art={added.art} mediaBase={mediaBase} className="size-full" />
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block text-xs font-semibold text-(--mr-accent-text)">{t("cart.added")}</span>
            <span className="block truncate font-bold" style={{ fontFamily: "var(--mr-font-item)" }}>
              {added.qty > 1 ? `${added.qty} × ${added.name}` : added.name}
            </span>
          </span>
          <span className="flex size-7 items-center justify-center rounded-full bg-(--mr-primary) text-(--mr-on-primary)">
            <Check className="size-4" strokeWidth={3} aria-hidden="true" />
          </span>
        </div>
      )}
      <button
        ref={ref}
        key={added?.key ?? 0}
        type="button"
        onClick={onOpen}
        className={`mr-rise pointer-events-auto relative mx-auto flex h-14 w-full max-w-xl items-center gap-3 overflow-hidden rounded-full bg-(--mr-primary) ps-2 pe-5 text-(--mr-on-primary) shadow-[0_12px_30px_rgba(0,0,0,0.3)] ${added ? "mr-shine" : ""}`}
      >
        <span className={`relative flex size-10 items-center justify-center rounded-full bg-(--mr-on-primary)/15 ${added ? "mr-gulp" : ""}`}>
          <ShoppingBag className="size-5" aria-hidden="true" />
          <span className={`absolute -end-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-(--mr-accent) px-1 text-[0.7rem] leading-5 font-bold text-(--mr-on-accent) ${added ? "mr-count-bump" : ""}`}>
            {count}
          </span>
        </span>
        <span className="flex flex-1 flex-col items-start leading-tight">
          <span className="font-bold">{t("cart.viewOrder")}</span>
          <span className="text-xs opacity-85">{t("cart.items", { count })}</span>
        </span>
        <span className="text-lg font-extrabold" style={{ fontFamily: "var(--mr-font-price)" }}>
          {total}
        </span>
      </button>
    </div>
  );
});

export interface CartContentProps {
  view: CartView;
  onQty: (key: string, qty: number) => void;
  onCheckout: () => void;
}

/*
 * The cart's lines: the same in the phone's
 * sheet and the wide screen's side panel.
 */
function CartLines({ view, onQty }: Pick<CartContentProps, "view" | "onQty">) {
  const { t, mediaBase } = useDigital();

  if (view.count === 0) {
    return (
      <div className="flex flex-col items-center py-10 text-center">
        <div className="flex size-16 items-center justify-center rounded-full bg-(--mr-primary-soft) text-(--mr-primary-text)">
          <ShoppingBasket className="size-7" aria-hidden="true" />
        </div>
        <p className="mt-3 font-bold">{t("cart.empty")}</p>
        <p className="text-sm text-(--mr-muted)">{t("cart.emptyHint")}</p>
      </div>
    );
  }

  return (
    <ul className="mt-3 divide-y divide-(--mr-border)">
      {view.lines.map((line) => (
        <li key={line.key} className="mr-fade flex gap-3 py-3">
          <div className="size-14 shrink-0 overflow-hidden rounded-xl">
            <ItemPicture name={line.name} imageUrl={line.imageUrl} art={line.art} mediaBase={mediaBase} className="size-full" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-bold">{line.name}</p>
            {line.detail && <p className="text-xs text-(--mr-muted)">{line.detail}</p>}
            <p className="mt-0.5 text-sm font-bold text-(--mr-primary-text)">{line.price}</p>
            {line.problem && (
              <p role="alert" className="mt-0.5 text-xs font-semibold text-(--mr-accent-text)">
                {line.problem}
              </p>
            )}
          </div>
          <div className="flex items-center self-center rounded-full ring-1 ring-(--mr-border)">
            <button
              type="button"
              disabled={view.busy}
              aria-label={line.qty === 1 ? t("cart.remove", { name: line.name }) : t("cart.decrease", { name: line.name })}
              onClick={() => onQty(line.key, line.qty - 1)}
              className="flex size-10 items-center justify-center disabled:opacity-40"
            >
              {line.qty === 1 ? <Trash2 className="size-4" aria-hidden="true" /> : <Minus className="size-4" aria-hidden="true" />}
            </button>
            <span className="w-6 text-center text-sm font-bold tabular-nums">{line.qty}</span>
            <button
              type="button"
              disabled={view.busy || line.canIncrease === false}
              aria-label={t("cart.increase", { name: line.name })}
              onClick={() => onQty(line.key, line.qty + 1)}
              className="flex size-10 items-center justify-center disabled:opacity-40"
            >
              <Plus className="size-4" aria-hidden="true" />
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}

function CartFooter({ view, onCheckout }: Pick<CartContentProps, "view" | "onCheckout">) {
  const { t } = useDigital();

  if (view.count === 0) {
    return null;
  }

  return (
    <div className="space-y-3">
      {view.notice && <p className="rounded-2xl bg-(--mr-primary-soft) p-2.5 text-sm font-semibold text-(--mr-primary-text)">{view.notice}</p>}
      <div className="flex items-center justify-between font-bold">
        <span>{t("cart.subtotal")}</span>
        <span className="text-lg">{view.subtotal}</span>
      </div>
      <button type="button" disabled={view.busy} onClick={onCheckout} className="flex h-12 w-full items-center justify-center rounded-full bg-(--mr-primary) font-bold text-(--mr-on-primary) shadow-md disabled:opacity-60">
        {view.checkoutLabel ?? t("cart.checkout")}
      </button>
    </div>
  );
}

export interface CartSheetProps extends CartContentProps {
  open: boolean;
  onClose: () => void;

  /*
   * From a tablet's width: a drawer from the
   * side (off for the kiosk, whose cart stays
   * at the bottom, under the finger).
   */
  side?: boolean;
}

export function CartSheet({ open, view, onQty, onClose, onCheckout, side = true }: CartSheetProps) {
  const { t } = useDigital();

  return (
    <BottomSheet side={side} open={open} onClose={onClose} label={t("cart.title")} footer={view.count > 0 && <CartFooter view={view} onCheckout={onCheckout} />}>
      <div className="px-5 pt-3 pb-4">
        <h2 className="text-2xl font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>
          {t("cart.title")}
        </h2>
        {view.count > 0 && <p className="text-sm text-(--mr-muted)">{t("cart.items", { count: view.count })}</p>}
        <CartLines view={view} onQty={onQty} />
      </div>
    </BottomSheet>
  );
}

/*
 * Wide screens (tablet landscape, desktop,
 * kiosk): the same cart, always open beside the
 * menu.
 */
export function CartPanel({ view, onQty, onCheckout, className = "" }: CartContentProps & { className?: string }) {
  const { t } = useDigital();

  return (
    <aside aria-label={t("cart.title")} className={`flex-col border-s border-(--mr-border) bg-(--mr-bg) ${className}`}>
      <div className="mr-scroll min-h-0 flex-1 overflow-y-auto px-5 pt-5 pb-4">
        <h2 className="text-2xl font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>
          {t("cart.title")}
        </h2>
        {view.count > 0 && <p className="text-sm text-(--mr-muted)">{t("cart.items", { count: view.count })}</p>}
        <CartLines view={view} onQty={onQty} />
      </div>
      {view.count > 0 && (
        <div className="shrink-0 border-t border-(--mr-border) p-4">
          <CartFooter view={view} onCheckout={onCheckout} />
        </div>
      )}
    </aside>
  );
}

/* ------------------------------------------
 * CHECKOUT (design) + SENT
 * ------------------------------------------ */

export interface PlacedOrder {
  number: string;
}

export interface OrderRequest {
  orderType: "dine_in" | "takeaway";
  table: string;
  name: string;
  payment: "counter" | "card";
  note: string;
  cart: CartState;
}

/*
 * Who is ordering decides what checkout asks:
 * - full: the owner's preview (everything).
 * - table: a guest at a known table (the QR on
 *   it): only a note; the waiter takes payment.
 * - kiosk: eat here or take away, a name, and
 *   the payments the kiosk takes, as big touch
 *   steps (KioskSteps). `cardOff`: the card is
 *   set up but its reader is down → the card
 *   tile shows greyed out, with the reason.
 */
export type CheckoutMode =
  | { kind: "full" }
  | { kind: "table"; table: string }
  | { kind: "kiosk"; payments: readonly OrderRequest["payment"][]; cardOff?: boolean };

export interface CheckoutSheetProps {
  open: boolean;
  cart: CartState;
  mode?: CheckoutMode;
  onClose: () => void;
  onBack: () => void;
  onPlace: (order: OrderRequest) => Promise<PlacedOrder>;
  onDone: () => void;
}

function Choice({ on, icon, label, onClick }: { on: boolean; icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`flex flex-1 flex-col items-center gap-1.5 rounded-2xl p-3 text-sm font-bold transition ${on ? "bg-(--mr-primary) text-(--mr-on-primary) shadow-md" : "bg-(--mr-surface) ring-1 ring-(--mr-border)"}`}
    >
      {icon}
      {label}
    </button>
  );
}

export function CheckoutSheet({ open, cart, mode = { kind: "full" }, onClose, onBack, onPlace, onDone }: CheckoutSheetProps) {
  const { t, price } = useDigital();
  const payments: readonly OrderRequest["payment"][] = mode.kind === "kiosk" ? mode.payments : ["counter", "card"];
  const [orderType, setOrderType] = useState<OrderRequest["orderType"]>("dine_in");
  const [table, setTable] = useState("");
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [payment, setPayment] = useState<OrderRequest["payment"]>(payments[0] ?? "counter");
  const [busy, setBusy] = useState(false);
  const [placed, setPlaced] = useState<PlacedOrder | null>(null);
  const [tableError, setTableError] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const { subtotal } = cartTotals(cart);
  const atTable = mode.kind === "table";
  const asksTable = mode.kind === "full" && orderType === "dine_in";

  const place = async () => {
    if (asksTable && !table.trim()) {
      setTableError(true);

      return;
    }

    setBusy(true);
    setFailure(null);

    try {
      setPlaced(await onPlace({ orderType: atTable ? "dine_in" : orderType, table: mode.kind === "table" ? mode.table : table.trim(), name: name.trim(), payment, note: note.trim(), cart }));
    } catch (error) {
      // The caller may throw a message ready for the guest.
      setFailure(error instanceof Error && error.message ? error.message : t("checkout.failed"));
    } finally {
      setBusy(false);
    }
  };

  const finish = () => {
    setPlaced(null);
    setTable("");
    setName("");
    setNote("");
    setFailure(null);
    onDone();
  };

  const field = "h-12 w-full rounded-2xl bg-(--mr-surface) px-4 ring-1 ring-(--mr-border) outline-none focus:ring-2 focus:ring-(--mr-primary)";

  return (
    <BottomSheet open={open} onClose={placed ? finish : onClose} label={t("checkout.title")} tall>
      {placed ? (
        <div className="flex min-h-full flex-col items-center justify-center px-8 py-10 text-center">
          <svg viewBox="0 0 100 100" className="size-28" aria-hidden="true">
            <circle cx="50" cy="50" r="44" fill="var(--mr-primary-soft)" />
            <circle className="mr-draw" pathLength={1} cx="50" cy="50" r="44" fill="none" stroke="var(--mr-primary)" strokeWidth="5" strokeLinecap="round" transform="rotate(-90 50 50)" />
            <path className="mr-draw" pathLength={1} d="M31 52l13 13 26-29" fill="none" stroke="var(--mr-primary)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" style={{ animationDelay: "650ms" }} />
          </svg>
          <h2 className="mr-rise mt-5 text-3xl font-bold" style={{ fontFamily: "var(--mr-font-heading)", animationDelay: "500ms" }}>
            {t(atTable ? "success.tableTitle" : "success.title")}
          </h2>
          <p className="mr-rise mt-1 text-(--mr-muted)" style={{ animationDelay: "650ms" }}>
            {t(atTable ? "success.tableBody" : "success.body")}
          </p>
          {placed.number && (
            <p className={`mr-rise mt-4 rounded-full bg-(--mr-primary-soft) px-4 py-1.5 font-bold text-(--mr-primary-text) ${mode.kind === "kiosk" ? "text-4xl" : ""}`} style={{ animationDelay: "800ms" }}>
              {t("success.number", { number: placed.number })}
            </p>
          )}
          <button type="button" onClick={finish} className="mt-8 h-12 rounded-full bg-(--mr-primary) px-8 font-bold text-(--mr-on-primary) shadow-md">
            {t("success.again")}
          </button>
        </div>
      ) : mode.kind === "kiosk" ? (
        <KioskSteps
          key={open ? "open" : "closed"}
          cart={cart}
          payments={payments}
          cardOff={mode.cardOff === true}
          orderType={orderType}
          payment={payment}
          name={name}
          busy={busy}
          failure={failure}
          onOrderType={setOrderType}
          onPayment={setPayment}
          onName={setName}
          onBack={onBack}
          onPlace={() => void place()}
        />
      ) : (
        <div className="flex min-h-full flex-col">
          <div className="flex items-center gap-2 px-3 pt-2">
            <button type="button" onClick={onBack} aria-label={t("checkout.back")} className="flex size-10 items-center justify-center rounded-full hover:bg-(--mr-primary-soft)">
              <ArrowLeft className="size-5 rtl:rotate-180" aria-hidden="true" />
            </button>
            <h2 className="text-2xl font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>
              {t("checkout.title")}
            </h2>
          </div>

          <div className="flex-1 space-y-6 px-5 py-4">
            {mode.kind === "table" && (
              <p className="flex items-center gap-2 rounded-2xl bg-(--mr-primary-soft) p-4 font-bold text-(--mr-primary-text)">
                <UtensilsCrossed className="size-5" aria-hidden="true" />
                {t("checkout.atTable", { table: mode.table })}
              </p>
            )}

            {!atTable && (
            <div className="space-y-2">
              <p className="font-bold">{t("checkout.orderType")}</p>
              <div className="flex gap-2">
                <Choice on={orderType === "dine_in"} icon={<UtensilsCrossed className="size-5" aria-hidden="true" />} label={t("checkout.dineIn")} onClick={() => setOrderType("dine_in")} />
                <Choice on={orderType === "takeaway"} icon={<ShoppingBag className="size-5" aria-hidden="true" />} label={t("checkout.takeaway")} onClick={() => setOrderType("takeaway")} />
              </div>
            </div>
            )}

            {asksTable && (
              <label className="block space-y-1.5">
                <span className="font-bold">{t("checkout.table")}</span>
                <input
                  value={table}
                  inputMode="numeric"
                  onChange={(event) => {
                    setTable(event.target.value);
                    setTableError(false);
                  }}
                  aria-invalid={tableError}
                  className={`${field} ${tableError ? "ring-2 ring-(--mr-accent)" : ""}`}
                />
                {tableError && <span className="text-sm font-semibold text-(--mr-accent-text)">{t("checkout.tableRequired")}</span>}
              </label>
            )}

            {!atTable && (
              <label className="block space-y-1.5">
                <span className="font-bold">{t("checkout.name")}</span>
                <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="given-name" className={field} />
              </label>
            )}

            {atTable && (
              <label className="block space-y-1.5">
                <span className="font-bold">{t("checkout.note")}</span>
                <textarea value={note} maxLength={300} rows={3} onChange={(event) => setNote(event.target.value)} className={`${field} h-auto py-3`} />
              </label>
            )}

            {atTable ? (
              <p className="text-sm text-(--mr-muted)">{t("checkout.payWaiter")}</p>
            ) : (
              <div className="space-y-2">
                <p className="font-bold">{t("checkout.payment")}</p>
                <div className="flex gap-2">
                  {payments.includes("counter") && <Choice on={payment === "counter"} icon={<Banknote className="size-5" aria-hidden="true" />} label={t("checkout.payCounter")} onClick={() => setPayment("counter")} />}
                  {payments.includes("card") && <Choice on={payment === "card"} icon={<CreditCard className="size-5" aria-hidden="true" />} label={t("checkout.payCard")} onClick={() => setPayment("card")} />}
                </div>
              </div>
            )}

            {failure && (
              <p role="alert" className="rounded-2xl bg-(--mr-primary-soft) p-3 text-sm font-semibold text-(--mr-accent-text)">
                {failure}
              </p>
            )}
          </div>

          <div className="sticky bottom-0 space-y-3 border-t border-(--mr-border) bg-(--mr-bg) p-4">
            <div className="flex items-center justify-between font-bold">
              <span>{t("checkout.total")}</span>
              <span className="text-lg">{price(subtotal)}</span>
            </div>
            <button
              type="button"
              onClick={() => void place()}
              disabled={busy}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-(--mr-primary) font-bold text-(--mr-on-primary) shadow-md disabled:opacity-70"
            >
              {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              {t(atTable ? "checkout.sendTable" : "checkout.place", { total: price(subtotal) })}
            </button>
          </div>
        </div>
      )}
    </BottomSheet>
  );
}

/* ------------------------------------------
 * KIOSK CHECKOUT — big touch steps
 * ------------------------------------------
 * ① eat here / take away ② how to pay (only
 * what the kiosk takes now; the card greyed out
 * with its reason while the reader is down)
 * ③ a name (optional) ④ review and confirm.
 * Tapping a choice moves on; Back goes one step
 * back (from the first: to the cart).
 */
type KioskStep = "type" | "pay" | "name" | "confirm";

interface KioskStepsProps {
  cart: CartState;
  payments: readonly OrderRequest["payment"][];
  cardOff: boolean;
  orderType: OrderRequest["orderType"];
  payment: OrderRequest["payment"];
  name: string;
  busy: boolean;
  failure: string | null;
  onOrderType: (value: OrderRequest["orderType"]) => void;
  onPayment: (value: OrderRequest["payment"]) => void;
  onName: (value: string) => void;
  onBack: () => void;
  onPlace: () => void;
}

function BigChoice({ on, disabled = false, icon, label, hint, onClick }: { on: boolean; disabled?: boolean; icon: React.ReactNode; label: string; hint?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className={`flex min-h-36 flex-1 flex-col items-center justify-center gap-2 rounded-3xl p-5 text-center transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${on ? "bg-(--mr-primary) text-(--mr-on-primary) shadow-lg" : "bg-(--mr-surface) ring-2 ring-(--mr-border)"}`}
    >
      {icon}
      <span className="text-2xl font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>{label}</span>
      {hint && <span className={`text-base ${on ? "" : "text-(--mr-muted)"}`}>{hint}</span>}
    </button>
  );
}

function KioskSteps({ cart, payments, cardOff, orderType, payment, name, busy, failure, onOrderType, onPayment, onName, onBack, onPlace }: KioskStepsProps) {
  const { t, price } = useDigital();
  const { subtotal } = cartTotals(cart);

  // one way to pay and nothing greyed out → no question to ask
  const steps: KioskStep[] = payments.length > 1 || cardOff ? ["type", "pay", "name", "confirm"] : ["type", "name", "confirm"];
  const [step, setStep] = useState<KioskStep>("type");
  const at = Math.max(0, steps.indexOf(step));
  const next = () => setStep(steps[Math.min(at + 1, steps.length - 1)]);
  const back = () => (at === 0 ? onBack() : setStep(steps[at - 1]));
  const icon = "size-12";
  const titles: Record<KioskStep, string> = { type: t("checkout.orderType"), pay: t("checkout.kioskPayTitle"), name: t("checkout.kioskNameTitle"), confirm: t("checkout.kioskReview") };
  const paymentIcon = payment === "card" ? <CreditCard className="size-5" aria-hidden="true" /> : <Banknote className="size-5" aria-hidden="true" />;
  const paymentLabel = payment === "card" ? t("checkout.kioskCard") : t("checkout.kioskCash");
  const chip = "flex min-h-12 items-center gap-2 rounded-full bg-(--mr-primary-soft) px-5 text-(--mr-primary-text)";

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex items-center gap-3 px-3 pt-3">
        <button type="button" onClick={back} disabled={busy} aria-label={t("checkout.back")} className="flex size-14 shrink-0 items-center justify-center rounded-full bg-(--mr-surface) ring-1 ring-(--mr-border) disabled:opacity-50">
          <ArrowLeft className="size-7 rtl:rotate-180" aria-hidden="true" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-(--mr-muted)">{t("checkout.kioskStep", { step: at + 1, count: steps.length })}</p>
          <h2 className="text-3xl font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>{titles[step]}</h2>
        </div>
      </div>
      <ol aria-hidden="true" className="flex gap-2 px-5 pt-3">
        {steps.map((value, index) => (
          <li key={value} className={`h-2 flex-1 rounded-full ${index <= at ? "bg-(--mr-primary)" : "bg-(--mr-border)"}`} />
        ))}
      </ol>

      <div className="flex-1 space-y-5 px-5 py-6">
        {step === "type" && (
          <div className="flex flex-col gap-4 @md/mr:flex-row">
            <BigChoice
              on={orderType === "takeaway"}
              icon={<ShoppingBag className={icon} aria-hidden="true" />}
              label={t("checkout.takeaway")}
              hint={t("checkout.kioskTakeawayHint")}
              onClick={() => {
                onOrderType("takeaway");
                next();
              }}
            />
            <BigChoice
              on={orderType === "dine_in"}
              icon={<UtensilsCrossed className={icon} aria-hidden="true" />}
              label={t("checkout.dineIn")}
              hint={t("checkout.kioskDineInHint")}
              onClick={() => {
                onOrderType("dine_in");
                next();
              }}
            />
          </div>
        )}

        {step === "pay" && (
          <div className="flex flex-col gap-4 @md/mr:flex-row">
            {payments.includes("counter") && (
              <BigChoice
                on={payment === "counter"}
                icon={<Banknote className={icon} aria-hidden="true" />}
                label={t("checkout.kioskCash")}
                hint={t("checkout.kioskCashHint")}
                onClick={() => {
                  onPayment("counter");
                  next();
                }}
              />
            )}
            {(payments.includes("card") || cardOff) && (
              <BigChoice
                on={!cardOff && payment === "card"}
                disabled={cardOff}
                icon={<CreditCard className={icon} aria-hidden="true" />}
                label={t("checkout.kioskCard")}
                hint={cardOff ? t("checkout.kioskCardOff") : t("checkout.kioskCardHint")}
                onClick={() => {
                  onPayment("card");
                  next();
                }}
              />
            )}
          </div>
        )}

        {step === "name" && (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              next();
            }}
          >
            <label className="block space-y-2">
              <span className="text-lg text-(--mr-muted)">{t("checkout.kioskNameHint")}</span>
              <input value={name} maxLength={60} onChange={(event) => onName(event.target.value)} autoComplete="off" enterKeyHint="next" className="h-16 w-full rounded-2xl bg-(--mr-surface) px-5 text-2xl ring-2 ring-(--mr-border) outline-none focus:ring-(--mr-primary)" />
            </label>
            <button type="submit" className="h-16 w-full rounded-full bg-(--mr-primary) text-xl font-bold text-(--mr-on-primary) shadow-md">
              {name.trim() ? t("checkout.kioskNext") : t("checkout.kioskSkip")}
            </button>
          </form>
        )}

        {step === "confirm" && (
          <div className="space-y-4">
            <ul className="divide-y divide-(--mr-border) rounded-3xl bg-(--mr-surface) px-5 ring-1 ring-(--mr-border)">
              {cart.lines.map((line) => (
                <li key={line.key} className="flex items-start gap-3 py-3 text-lg">
                  <span className="font-bold tabular-nums" dir="ltr">{line.qty}×</span>
                  <span className="min-w-0 flex-1">
                    <bdi className="font-semibold">{line.name}</bdi>
                    {line.options.length > 0 && <span className="block text-sm text-(--mr-muted)">{line.options.map((option) => option.name).join(" · ")}</span>}
                  </span>
                  <span className="shrink-0 tabular-nums">{price(line.unitPrice * BigInt(line.qty))}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2 text-lg font-bold">
              <button type="button" onClick={() => setStep("type")} className={chip}>
                {orderType === "takeaway" ? <ShoppingBag className="size-5" aria-hidden="true" /> : <UtensilsCrossed className="size-5" aria-hidden="true" />}
                {t(orderType === "takeaway" ? "checkout.takeaway" : "checkout.dineIn")}
              </button>
              {steps.includes("pay") ? (
                <button type="button" onClick={() => setStep("pay")} className={chip}>
                  {paymentIcon}
                  {paymentLabel}
                </button>
              ) : (
                <span className={chip}>
                  {paymentIcon}
                  {paymentLabel}
                </span>
              )}
              {name.trim() && (
                <button type="button" onClick={() => setStep("name")} className={chip}>
                  <bdi>{name.trim()}</bdi>
                </button>
              )}
            </div>
          </div>
        )}

        {failure && (
          <p role="alert" className="rounded-2xl bg-(--mr-primary-soft) p-4 text-lg font-semibold text-(--mr-accent-text)">
            {failure}
          </p>
        )}
      </div>

      {step === "confirm" && (
        <div className="sticky bottom-0 space-y-2 border-t border-(--mr-border) bg-(--mr-bg) p-4">
          <div className="flex items-center justify-between text-2xl font-bold">
            <span>{t("checkout.total")}</span>
            <span>{price(subtotal)}</span>
          </div>
          <p className="text-sm text-(--mr-muted)">{t("checkout.kioskTotalHint")}</p>
          <button
            type="button"
            onClick={onPlace}
            disabled={busy}
            className="flex min-h-16 w-full items-center justify-center gap-3 rounded-full bg-(--mr-primary) py-4 text-2xl font-bold text-(--mr-on-primary) shadow-lg disabled:opacity-70"
          >
            {busy && <Loader2 className="size-6 animate-spin" aria-hidden="true" />}
            {busy && payment === "card" ? t("checkout.payingCard") : t("checkout.kioskConfirm")}
          </button>
        </div>
      )}
    </div>
  );
}
