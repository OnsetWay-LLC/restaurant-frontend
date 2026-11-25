import {
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  AlertTriangle,
  ArrowRightLeft,
  BadgePercent,
  CheckCircle2,
  Copy,
  CreditCard,
  Crown,
  Gift,
  History,
  Layers,
  Merge,
  MoveRight,
  NotebookPen,
  Printer,
  ReceiptText,
  RotateCcw,
  Search,
  Split,
  Star,
  UserRound,
  Wallet,
} from "lucide-react";

import {
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  FormField,
  InfoBanner,
  Input,
  SegmentedControl,
  Select,
  Skeleton,
  Stepper,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  formatMoney,
  formatQuantity,
  parseAmount,
  milliToNumber,
} from "./money";

import {
  errorCode,
  errorField,
} from "./pos-errors";

import {
  discountBase,
} from "./promotions/capacity-logic";

import {
  isOfflineNow,
  needsServer,
} from "./offline/sync-store";

import type {
  OrderControls,
  OrderSheet,
} from "./order-types";

import {
  PaymentSheet,
  PaymentsSheet,
} from "./PaymentSheet";

import {
  addCallNote,
  addComp,
  addDiscount,
  cancelOrder,
  confirmOrder,
  getCustomer,
  getTrail,
  listCallNotes,
  listStaff,
  mergeOrders,
  moveLines,
  removeDiscount,
  searchCustomers,
  transferOrder,
  updateOrder,
  voidLine,
} from "./pos-api";

import {
  usePos,
} from "./pos-context";

import {
  COMP_REASONS,
  VOID_REASONS,
  activeLines,
  allowedDispositions,
  defaultDisposition,
  discountProblem,
  type Disposition,
  isActiveOrder,
  isEditable,
  isFrozen,
  isRefundable,
  lineBlocksMove,
} from "./pos-logic";

import type {
  CustomerSummary,
  OrderDetail,
} from "./pos-types";

import {
  RefundSheet,
} from "./RefundSheet";

import {
  ActionTile,
  SheetFrame,
} from "./SheetFrame";

import {
  RatingSheet,
} from "./RatingSheet";

import {
  readCustomerWarning,
} from "./table-hold";

import {
  CopySheet,
  CoursesSheet,
  HoldSheet,
  LineSheet,
  ModifiersSheet,
  SwapSheet,
} from "./LineSheets";

import {
  SplitSheet,
} from "./SplitSheet";

import {
  useLiveFloor,
} from "./use-floor";

import {
  orderKey,
} from "./use-order";

import {
  useOrdersList,
} from "./use-orders-list";

import {
  usePrintInvoice,
} from "./use-print-invoice";

import {
  GiftCardDesk,
} from "./loyalty/GiftCardDesk";

import {
  RewardsSheet,
} from "./loyalty/RewardsSheet";

import {
  useDiscountCapacity,
} from "./promotions/DiscountCapacity";

/*
 * ==========================================
 * ORDER SHEETS — everything beyond the panel
 * ==========================================
 */
export function OrderSheets({ sheet, ctl, onRefresh }: { sheet: OrderSheet | null; ctl: OrderControls; onRefresh: () => void }) {
  const order = ctl.order;
  const close = () => ctl.open(null);

  if (!sheet || !order) {
    return null;
  }

  switch (sheet.kind) {
    case "more":
      return <MoreSheet order={order} ctl={ctl} onClose={close} />;
    case "line":
      return <LineSheet order={order} lineId={sheet.lineId} ctl={ctl} onClose={close} />;
    case "discount":
      return sheet.lineId?.startsWith("remove:") ? <RemoveDiscount order={order} discountId={sheet.lineId.slice(7)} ctl={ctl} onClose={close} /> : <DiscountSheet order={order} lineId={sheet.lineId} ctl={ctl} onClose={close} />;
    case "comp":
      return <CompSheet order={order} lineId={sheet.lineId} ctl={ctl} onClose={close} />;
    case "void":
      return <VoidSheet order={order} lineId={sheet.lineId} ctl={ctl} onClose={close} />;
    case "customer":
      return <CustomerSheet order={order} ctl={ctl} onClose={close} />;
    case "notes":
      return <NotesSheet order={order} ctl={ctl} onClose={close} />;
    case "cancel":
      return <CancelSheet order={order} ctl={ctl} onClose={close} />;
    case "transfer":
      return <TransferSheet order={order} ctl={ctl} onClose={close} />;
    case "move":
    case "merge":
      return <MoveMergeSheet order={order} mode={sheet.kind} ctl={ctl} onClose={close} />;
    case "split":
      return <SplitSheet order={order} ctl={ctl} onClose={close} />;
    case "pay":
      return <PaymentSheet order={order} ctl={ctl} method={sheet.method} shareId={sheet.shareId} shareAmount={sheet.shareAmount} onClose={close} />;
    case "payments":
      return <PaymentsSheet order={order} ctl={ctl} onClose={close} />;
    case "trail":
      return <TrailSheet order={order} onClose={close} />;
    case "modifiers":
      return <ModifiersSheet order={order} lineId={sheet.lineId} ctl={ctl} onClose={close} />;
    case "swap":
      return <SwapSheet order={order} lineId={sheet.lineId} itemId={sheet.itemId} ctl={ctl} onClose={close} />;
    case "hold":
      return <HoldSheet order={order} lineId={sheet.lineId} ctl={ctl} onClose={close} />;
    case "courses":
      return <CoursesSheet order={order} ctl={ctl} onClose={close} />;
    case "copy":
      return <CopySheet order={order} ctl={ctl} onClose={close} />;
    case "rating":
      return <RatingSheet order={order} onClose={close} />;
    case "refund":
      return (
        <RefundSheet
          order={order}
          ctl={ctl}
          onClose={() => {
            close();
            onRefresh();
          }}
        />
      );
    default:
      return null;
  }
}

function MoreSheet({ order, ctl, onClose }: { order: OrderDetail; ctl: OrderControls; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const { print, reprint } = usePrintInvoice();
  const editable = isEditable(order.status) && !ctl.lockedByOther;
  const frozen = isFrozen(order);
  const hasLines = activeLines(order).length > 0;
  const go = (sheet: OrderSheet, server = true) => (server && needsServer() ? undefined : ctl.open(sheet));
  const icon = (node: ReactNode) => <span className="text-brand-primary">{node}</span>;
  const [giftDesk, setGiftDesk] = useState(false);
  const [rewards, setRewards] = useState(false);

  if (giftDesk) return <GiftCardDesk currency={order.currency_code} onClose={onClose} />;
  if (rewards) return <RewardsSheet order={order} ctl={ctl} onClose={onClose} />;

  return (
    <SheetFrame title={t("more.title")} onClose={onClose}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {order.status === "draft" && hasLines && (
          <ActionTile icon={icon(<CheckCircle2 className="size-6" />)} label={t("more.confirm")} onClick={() => void ctl.run("confirm", () => confirmOrder(order.id), { onResult: onClose })} />
        )}
        <ActionTile icon={icon(<BadgePercent className="size-6" />)} label={t("more.discount")} disabled={!editable || frozen || !hasLines} onClick={() => go({ kind: "discount" })} />
        <ActionTile icon={icon(<Gift className="size-6" />)} label={t("more.comp")} disabled={!editable || frozen || !hasLines} onClick={() => go({ kind: "comp" })} />
        <ActionTile icon={icon(<UserRound className="size-6" />)} label={t("more.customer")} onClick={() => go({ kind: "customer" }, false)} />
        <ActionTile icon={icon(<NotebookPen className="size-6" />)} label={t("more.notes")} onClick={() => go({ kind: "notes" })} />
        <ActionTile icon={icon(<Copy className="size-6" />)} label={t("copy.action")} disabled={!editable || frozen} onClick={() => go({ kind: "copy" })} />
        <ActionTile icon={icon(<Layers className="size-6" />)} label={t("courses.title")} disabled={!editable || !hasLines} onClick={() => go({ kind: "courses" }, false)} />
        <ActionTile icon={icon(<Split className="size-6" />)} label={t("more.split")} disabled={!editable || !hasLines} onClick={() => go({ kind: "split" })} />
        <ActionTile icon={icon(<ArrowRightLeft className="size-6" />)} label={t("more.transfer")} disabled={!isActiveOrder(order.status)} onClick={() => go({ kind: "transfer" })} />
        <ActionTile icon={icon(<MoveRight className="size-6" />)} label={t("more.move")} disabled={!editable || frozen || !hasLines} onClick={() => go({ kind: "move" })} />
        <ActionTile icon={icon(<Merge className="size-6" />)} label={t("more.merge")} disabled={!editable || frozen} onClick={() => go({ kind: "merge" })} />
        <ActionTile icon={icon(<Wallet className="size-6" />)} label={t("more.payments")} onClick={() => go({ kind: "payments" }, false)} />
        <ActionTile icon={icon(<History className="size-6" />)} label={t("more.trail")} onClick={() => go({ kind: "trail" })} />
        {order.invoice_id && (
          <>
            <ActionTile icon={icon(<Printer className="size-6" />)} label={t("more.print")} onClick={() => void print(order.id, order.tracker_token)} />
            <ActionTile icon={icon(<ReceiptText className="size-6" />)} label={t("more.reprint")} onClick={() => !needsServer() && void reprint(order.id, pos.terminal.id, order.tracker_token)} />
          </>
        )}
        {isRefundable(order.status) && <ActionTile icon={icon(<RotateCcw className="size-6" />)} label={t("more.refund")} onClick={() => go({ kind: "refund" })} />}
        {order.invoice_id && <ActionTile icon={icon(<Star className="size-6" />)} label={t("rating.action")} onClick={() => go({ kind: "rating" })} />}
        {order.customer_id && <ActionTile icon={icon(<Crown className="size-6" />)} label={t("rewards.action")} disabled={!editable || frozen} onClick={() => !needsServer() && setRewards(true)} />}
        <ActionTile icon={icon(<CreditCard className="size-6" />)} label={t("giftDesk.title")} onClick={() => !needsServer() && setGiftDesk(true)} />
      </div>
    </SheetFrame>
  );
}

function DiscountSheet({ order, lineId, ctl, onClose }: { order: OrderDetail; lineId?: string; ctl: OrderControls; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");
  const [kind, setKind] = useState<"percent" | "amount">("percent");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const amount = parseAmount(value);
  const line = lineId ? order.lines.find((row) => row.id === lineId) : null;
  const base = discountBase(order, lineId);
  const problem = discountProblem(kind, amount, base);
  const invalid = problem !== null;
  const room = useDiscountCapacity(order, lineId, kind, amount);
  const money = (amountValue: unknown) => formatMoney(typeof amountValue === "string" || typeof amountValue === "number" ? String(amountValue) : null, order.currency_code, i18n.language);
  const problemText = problem === "percentOver" ? t("discount.percentOver") : problem === "amountOver" ? t("discount.amountOver", { max: money(base) }) : t("discount.invalid");

  return (
    <SheetFrame
      title={line ? t("discount.lineTitle", { name: line.name }) : t("discount.title")}
      description={t("discount.hint")}
      onClose={onClose}
      footer={
        <Button
          isLoading={ctl.busy === "discount"}
          disabled={invalid || room.verdict === "blocked" || room.verdict === "over"}
          onClick={() =>
            void ctl.run("discount", (approval) => addDiscount(order.id, { line_id: lineId, kind, value: milliToNumber(amount!), reason: reason.trim() || undefined }, approval), {
              onResult: () => {
                ctl.markUndoable();
                onClose();
              },
              // P1 §2: the server names the most it allows
              onError: (error) => {
                if (errorCode(error) !== "POS_DISCOUNT_EXCEEDS_TOTAL") return false;

                const max = errorField(error, "max_amount");

                toast.error(max === undefined || max === null ? i18n.t("errors:server.POS_DISCOUNT_EXCEEDS_TOTAL") : t("discount.amountOver", { max: money(max) }));

                return true;
              },
            })
          }
        >
          {t("discount.apply")}
        </Button>
      }
    >
      <SegmentedControl aria-label={t("discount.title")}
        dir={i18n.dir()}
        value={kind}
        onValueChange={(next) => setKind(next as "percent" | "amount")}
        options={[
          { value: "percent", label: t("discount.percent") },
          { value: "amount", label: t("discount.amount") },
        ]}
      />
      <FormField id="discount-value" label={kind === "percent" ? t("discount.percentLabel") : t("discount.amountLabel")} error={value && invalid ? problemText : undefined}>
        <Input inputMode="decimal" dir="ltr" value={value} onChange={(event) => setValue(event.target.value)} className="h-12 text-lg" />
      </FormField>
      <FormField id="discount-reason" label={t("discount.reason")}>
        <Input maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
      {room.notice}
    </SheetFrame>
  );
}

function RemoveDiscount({ order, discountId, ctl, onClose }: { order: OrderDetail; discountId: string; ctl: OrderControls; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={t("discount.removeTitle")}
      description={t("discount.removeHint")}
      cancelLabel={t("common.cancel")}
      confirmLabel={t("summary.removeDiscount")}
      confirmVariant="destructive"
      onConfirm={async () => {
        await ctl.run("remove-discount", () => removeDiscount(order.id, discountId));
        onClose();
      }}
    />
  );
}

function CompSheet({ order, lineId, ctl, onClose }: { order: OrderDetail; lineId?: string; ctl: OrderControls; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");
  const [code, setCode] = useState<string>(COMP_REASONS[0]);
  const [reason, setReason] = useState("");
  const line = lineId ? order.lines.find((row) => row.id === lineId) : null;

  return (
    <SheetFrame
      title={line ? t("comp.lineTitle", { name: line.name }) : t("comp.title")}
      description={t("comp.hint")}
      onClose={onClose}
      footer={
        <Button
          isLoading={ctl.busy === "comp"}
          disabled={reason.trim().length < 3}
          onClick={() =>
            void ctl.run("comp", (approval) => addComp(order.id, { line_id: lineId, reason_code: code, reason: reason.trim() }, approval), {
              onResult: () => {
                ctl.markUndoable();
                onClose();
              },
            })
          }
        >
          {t("comp.apply")}
        </Button>
      }
    >
      <FormField id="comp-code" label={t("comp.reasonCode")}>
        <Select aria-label={t("comp.reasonCode")} dir={i18n.dir()} value={code} onValueChange={setCode} options={COMP_REASONS.map((value) => ({ value, label: t(`compReason.${value}`) }))} />
      </FormField>
      <FormField id="comp-reason" label={t("comp.reason")} required>
        <Textarea maxLength={300} rows={3} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
    </SheetFrame>
  );
}

function VoidSheet({ order, lineId, ctl, onClose }: { order: OrderDetail; lineId: string; ctl: OrderControls; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");
  const line = order.lines.find((row) => row.id === lineId);
  const [code, setCode] = useState<string>(VOID_REASONS[0]);
  const [reason, setReason] = useState("");
  const [quantity, setQuantity] = useState(() => Number(formatQuantity(line?.quantity ?? "1")) || 1);

  /*
   * W2 §4: where the food goes. Follows the
   * reason until the cashier picks one.
   */
  const [picked, setPicked] = useState<Disposition | null>(null);

  if (!line) return null;

  const max = Number(formatQuantity(line.quantity)) || 1;
  const choices = allowedDispositions(line);
  const disposition = picked && choices.includes(picked) ? picked : defaultDisposition(line, code);

  return (
    <SheetFrame
      title={t("void.title", { name: line.name })}
      description={disposition === "returned" ? t("void.stockBack") : t("void.stockStays")}
      onClose={onClose}
      footer={
        <Button
          variant="destructive"
          isLoading={ctl.busy === "void"}
          disabled={reason.trim().length < 3}
          onClick={() =>
            void ctl.run("void", (approval) => voidLine(order.id, line.id, { reason_code: code, reason: reason.trim(), quantity: quantity < max ? quantity : undefined, disposition }, approval), {
              onResult: () => {
                ctl.markUndoable();
                onClose();
              },
            })
          }
        >
          {t("panel.void")}
        </Button>
      }
    >
      <FormField id="void-code" label={t("void.reasonCode")}>
        <Select aria-label={t("void.reasonCode")} dir={i18n.dir()} value={code} onValueChange={setCode} options={VOID_REASONS.map((value) => ({ value, label: t(`voidReason.${value}`) }))} />
      </FormField>
      <FormField id="void-reason" label={t("void.reason")} required>
        <Textarea maxLength={300} rows={3} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
      <div className="space-y-2">
        <p className="type-label text-fg">{t("disposition.label")}</p>
        <SegmentedControl
          aria-label={t("disposition.label")}
          dir={i18n.dir()}
          value={disposition}
          onValueChange={(next) => setPicked(next as Disposition)}
          options={choices.map((value) => ({ value, label: t(`disposition.${value}`) }))}
        />
        <p className="type-caption text-fg-secondary">{t(`disposition.${disposition}Hint`)}</p>
      </div>
      {max > 1 && (
        <div className="space-y-2">
          <p className="type-label text-fg">{t("void.quantity")}</p>
          <Stepper aria-label={t("void.quantity")} value={quantity} onValueChange={setQuantity} min={1} max={max} decreaseLabel={t("common.decrease")} increaseLabel={t("common.increase")} />
        </div>
      )}
    </SheetFrame>
  );
}

/*
 * Customer on the order (+ guests). Allergy
 * and blacklist warnings (CRM §13); the VIP
 * discount appears by itself in discounts[].
 */
function CustomerSheet({ order, ctl, onClose }: { order: OrderDetail; ctl: OrderControls; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CustomerSummary[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [guests, setGuests] = useState(order.guests ?? 1);
  const recentKey = ["pos", "customers", "recent"] as const;
  const recent = queryClient.getQueryData<CustomerSummary[]>(recentKey) ?? [];
  const current = useQuery({
    queryKey: ["pos", "customers", "one", order.customer_id],
    queryFn: () => getCustomer(order.customer_id!),
    enabled: Boolean(order.customer_id),
  });

  const remember = (rows: CustomerSummary[]) => {
    const merged = [...rows, ...recent.filter((row) => !rows.some((other) => other.id === row.id))].slice(0, 50);

    queryClient.setQueryData(recentKey, merged);
  };

  const search = async () => {
    const term = query.trim();

    if (term.length < 2) return;

    if (isOfflineNow()) {
      const lower = term.toLowerCase();

      setResults(recent.filter((row) => row.name.toLowerCase().includes(lower) || (row.phone ?? "").includes(term)));
      return;
    }

    setSearching(true);

    try {
      const rows = await searchCustomers(term);

      setResults(rows);
      remember(rows);
    } catch {
      const lower = term.toLowerCase();

      setResults(recent.filter((row) => row.name.toLowerCase().includes(lower) || (row.phone ?? "").includes(term)));
    } finally {
      setSearching(false);
    }
  };

  const attach = (customer: CustomerSummary) => {
    if (needsServer()) return;

    void ctl.run("customer", () => updateOrder(order.id, { customer_id: customer.id }), {
      onResult: (result) => {
        queryClient.setQueryData(["pos", "customers", "one", customer.id], customer);
        remember([customer]);

        /*
         * X1 §3: in warn mode the server attaches
         * the blocked customer and says so.
         */
        const warning = readCustomerWarning(result.customer_warning);

        if (customer.isBlacklisted || warning) {
          toast.warning(t("customer.blacklistedToast", { name: customer.name }), warning?.message ? { description: warning.message } : undefined);
        }
      },
    });
  };

  const shown = current.data;

  return (
    <SheetFrame title={t("customer.title")} onClose={onClose}>
      {shown && <CustomerCard customer={shown} />}

      {order.order_type === "dine_in" && isEditable(order.status) && (
        <div className="flex items-end gap-3">
          <div className="space-y-2">
            <p className="type-label text-fg">{t("floor.guests")}</p>
            <Stepper aria-label={t("floor.guests")} value={guests} onValueChange={setGuests} min={1} max={500} decreaseLabel={t("common.decrease")} increaseLabel={t("common.increase")} />
          </div>
          <Button variant="outline" disabled={guests === order.guests} isLoading={ctl.busy === "guests"} onClick={() => !needsServer() && void ctl.run("guests", () => updateOrder(order.id, { guests }))}>
            {t("common.save")}
          </Button>
        </div>
      )}

      <div className="flex gap-2">
        <Input
          aria-label={t("customer.search")}
          placeholder={t("customer.search")}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => event.key === "Enter" && void search()}
          className="h-11 flex-1"
        />
        <Button isLoading={searching} onClick={() => void search()} aria-label={t("customer.searchButton")}>
          <Search aria-hidden="true" className="size-4" />
        </Button>
      </div>
      {isOfflineNow() && <p className="type-caption text-fg-secondary">{t("offline.customersCached")}</p>}

      {results && results.length === 0 && <EmptyState title={t("customer.none")} />}
      {results && results.length > 0 && (
        <ul className="space-y-2">
          {results.map((row) => (
            <li key={row.id}>
              <button type="button" onClick={() => attach(row)} className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3 text-start hover:bg-surface-muted">
                <span>
                  <span className="block type-body-sm font-semibold text-fg">{row.name}</span>
                  {row.phone && (
                    <span className="block type-caption text-fg-secondary" dir="ltr">
                      {row.phone}
                    </span>
                  )}
                </span>
                <span className="flex flex-wrap gap-1">
                  {row.vipTier && <Badge variant="primary">{row.vipTier}</Badge>}
                  {row.allergies.length > 0 && <Badge variant="warning">{t("customer.allergy")}</Badge>}
                  {row.isBlacklisted && <Badge variant="danger">{t("customer.blacklisted")}</Badge>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </SheetFrame>
  );
}

function CustomerCard({ customer }: { customer: CustomerSummary }) {
  const { t } = useTranslation("pos/pos");

  return (
    <div className="space-y-2 rounded-2xl bg-surface-muted p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="type-body font-semibold text-fg">{customer.name}</span>
        {customer.vipTier && <Badge variant="primary">{t("customer.vip", { tier: customer.vipTier })}</Badge>}
      </div>
      {customer.phone && (
        <p className="type-caption text-fg-secondary" dir="ltr">
          {customer.phone}
        </p>
      )}
      {customer.isBlacklisted && <InfoBanner tone="danger" icon={<AlertTriangle className="size-4" />} title={t("customer.blacklistedTitle")} description={customer.blacklistReason ?? t("customer.blacklistedHint")} />}
      {customer.allergies.length > 0 && <InfoBanner tone={customer.allergyAlert ? "danger" : "warning"} icon={<AlertTriangle className="size-4" />} title={t("customer.allergyTitle")} description={customer.allergies.join("، ")} />}
    </div>
  );
}

function NotesSheet({ order, ctl, onClose }: { order: OrderDetail; ctl: OrderControls; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");
  const [notes, setNotes] = useState(order.notes ?? "");
  const [text, setText] = useState("");
  const query = useQuery({ queryKey: ["pos", "notes", order.id], queryFn: () => listCallNotes(order.id), initialData: order.call_notes });

  return (
    <SheetFrame title={t("notes.title")} onClose={onClose}>
      <FormField id="order-notes" label={t("notes.orderNotes")}>
        <Textarea maxLength={500} rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
      </FormField>
      <Button variant="outline" disabled={notes === (order.notes ?? "")} isLoading={ctl.busy === "notes"} onClick={() => void ctl.run("notes", () => updateOrder(order.id, { notes: notes.trim() }))}>
        {t("common.save")}
      </Button>

      <div className="space-y-2 border-t border-border pt-4">
        <h3 className="type-label text-fg">{t("notes.callNotes")}</h3>
        <p className="type-caption text-fg-secondary">{t("notes.appendOnly")}</p>
        <ul className="space-y-2">
          {(query.data ?? []).map((note) => (
            <li key={note.id} className="rounded-xl bg-surface-muted p-3">
              <p className="type-body-sm text-fg">{note.text}</p>
              <p className="type-caption text-fg-secondary">
                {note.created_by_name ? `${note.created_by_name} · ` : ""}
                <bdi>{new Date(note.created_at).toLocaleString(i18n.language)}</bdi>
              </p>
            </li>
          ))}
        </ul>
        <Textarea maxLength={1000} rows={2} value={text} placeholder={t("notes.newNote")} onChange={(event) => setText(event.target.value)} />
        <Button
          disabled={!text.trim()}
          isLoading={ctl.busy === "call-note"}
          onClick={() =>
            void ctl.run("call-note", () => addCallNote(order.id, text.trim()), {
              onResult: () => {
                setText("");
                void query.refetch();
              },
            })
          }
        >
          {t("notes.add")}
        </Button>
      </div>
    </SheetFrame>
  );
}

function CancelSheet({ order, ctl, onClose }: { order: OrderDetail; ctl: OrderControls; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const [reason, setReason] = useState("");

  return (
    <SheetFrame
      title={t("cancel.title")}
      description={t("cancel.hint")}
      onClose={onClose}
      footer={
        <Button
          variant="destructive"
          disabled={!reason.trim()}
          isLoading={ctl.busy === "cancel"}
          onClick={() =>
            !needsServer() &&
            void ctl.run("cancel", () => cancelOrder(order.id, reason.trim()), {
              onResult: () => {
                onClose();
                pos.openOrder(null);
              },
            })
          }
        >
          {t("cancel.confirm")}
        </Button>
      }
    >
      <FormField id="cancel-reason" label={t("cancel.reason")} required>
        <Textarea maxLength={300} rows={3} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
    </SheetFrame>
  );
}

function TransferSheet({ order, ctl, onClose }: { order: OrderDetail; ctl: OrderControls; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const floor = useLiveFloor(pos.branchId);
  const staff = useQuery({ queryKey: ["pos", "staff"], queryFn: listStaff, staleTime: 10 * 60_000 });
  const [tableId, setTableId] = useState("");
  const [waiterId, setWaiterId] = useState("");
  const freeTables = useMemo(() => (floor.data?.sections ?? []).flatMap((section) => section.tables.filter((table) => table.is_active && table.status === "available" && !table.merged_into)), [floor.data]);

  return (
    <SheetFrame
      title={t("transfer.title")}
      onClose={onClose}
      footer={
        <Button
          disabled={!tableId && !waiterId}
          isLoading={ctl.busy === "transfer"}
          onClick={() =>
            void ctl.run("transfer", () => transferOrder(order.id, { ...(tableId ? { table_id: tableId === "none" ? null : tableId } : {}), ...(waiterId ? { responsible_user_id: waiterId } : {}) }), {
              onResult: () => {
                toast.success(t("transfer.done"));
                onClose();

                if (waiterId && waiterId !== pos.operator.userId) pos.openOrder(null);
              },
            })
          }
        >
          {t("transfer.confirm")}
        </Button>
      }
    >
      {order.order_type === "dine_in" && (
        <FormField id="transfer-table" label={t("transfer.table")}>
          <Select aria-label={t("transfer.table")}
            dir={i18n.dir()}
            value={tableId}
            onValueChange={setTableId}
            placeholder={t("transfer.keepTable")}
            options={[...(order.table_id ? [{ value: "none", label: t("transfer.noTable") }] : []), ...freeTables.map((table) => ({ value: table.id, label: table.code }))]}
          />
        </FormField>
      )}
      <FormField id="transfer-waiter" label={t("transfer.waiter")} description={staff.data && staff.data.length === 0 ? t("transfer.noStaff") : undefined}>
        <Select aria-label={t("transfer.waiter")} dir={i18n.dir()} value={waiterId} onValueChange={setWaiterId} placeholder={t("transfer.keepWaiter")} options={(staff.data ?? []).map((row) => ({ value: row.id, label: row.name }))} />
      </FormField>
    </SheetFrame>
  );
}

/*
 * Move lines to another open order, or merge
 * another order into this one (§8): lines
 * with a discount can't move.
 */
function MoveMergeSheet({ order, mode, ctl, onClose }: { order: OrderDetail; mode: "move" | "merge"; ctl: OrderControls; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");
  const orders = useOrdersList();
  const [targetId, setTargetId] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const queryClient = useQueryClient();
  const others = (orders.data ?? []).filter((row) => row.id !== order.id && isEditable(row.status) && !row.payable_total);
  const lines = activeLines(order);

  /*
   * P1 §3: promotions are worked out again on
   * both orders, so both totals may change.
   */
  const refreshBoth = () => {
    for (const id of [order.id, targetId]) {
      if (id) void queryClient.invalidateQueries({ queryKey: orderKey(id) });
    }
  };

  return (
    <SheetFrame
      title={mode === "move" ? t("move.title") : t("merge.title")}
      description={mode === "move" ? t("move.hintManual") : t("merge.hint")}
      onClose={onClose}
      footer={
        <Button
          disabled={!targetId || (mode === "move" && picked.length === 0)}
          isLoading={ctl.busy === mode}
          onClick={() =>
            void ctl.run(mode, () => (mode === "move" ? moveLines(order.id, targetId, picked) : mergeOrders(order.id, targetId)), {
              onResult: () => {
                refreshBoth();
                toast.success(mode === "move" ? t("move.done") : t("merge.done"));
                onClose();
              },
            })
          }
        >
          {mode === "move" ? t("move.confirm") : t("merge.confirm")}
        </Button>
      }
    >
      {orders.isLoading ? (
        <Skeleton className="h-10 w-full" />
      ) : (
        <FormField id="target-order" label={mode === "move" ? t("move.target") : t("merge.source")}>
          <Select aria-label={mode === "move" ? t("move.target") : t("merge.source")}
            dir={i18n.dir()}
            value={targetId}
            onValueChange={setTargetId}
            placeholder={t("move.pick")}
            options={others.map((row) => ({ value: row.id, label: `#${row.daily_no} · ${t(`orderType.${row.order_type}`, { defaultValue: "" })}` }))}
          />
        </FormField>
      )}
      {mode === "move" && (
        <ul className="space-y-2">
          {lines.map((line) => {
            const discounted = lineBlocksMove(order, line.id);

            return (
              <li key={line.id}>
                <label className={`flex min-h-12 items-center gap-3 rounded-xl border border-border p-3 ${discounted ? "opacity-50" : ""}`}>
                  <Checkbox
                    disabled={discounted}
                    checked={picked.includes(line.id)}
                    onCheckedChange={(checked) => setPicked((current) => (checked ? [...current, line.id] : current.filter((id) => id !== line.id)))}
                  />
                  <span className="flex-1 type-body-sm text-fg">
                    {formatQuantity(line.quantity)} × {line.name}
                  </span>
                  {discounted && <Badge variant="neutral">{t("move.hasManualDiscount")}</Badge>}
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </SheetFrame>
  );
}

const TRAIL_TYPES = new Set([
  "order_created",
  "line_added",
  "line_updated",
  "line_removed",
  "line_voided",
  "sent_to_kitchen",
  "discount_applied",
  "discount_removed",
  "comp_applied",
  "payment_added",
  "payment_reversed",
  "invoice_issued",
  "refund_created",
  "order_parked",
  "order_resumed",
  "order_cancelled",
  "order_closed",
  "order_transferred",
  "lines_moved",
  "order_merged",
  "order_split",
  "call_note_added",
  "operation_undone",
  "credit_limit_overridden",
  "cheque_risk_approved",
]);

function TrailSheet({ order, onClose }: { order: OrderDetail; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");
  const query = useQuery({ queryKey: ["pos", "trail", order.id], queryFn: () => getTrail(order.id) });

  return (
    <SheetFrame title={t("trail.title")} onClose={onClose}>
      {query.data && !query.data.integrity.valid && <InfoBanner tone="danger" title={t("trail.broken")} />}
      {query.data?.integrity.valid && <InfoBanner tone="success" title={t("trail.intact")} />}
      {query.isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <ol className="space-y-2">
          {(query.data?.events ?? []).map((event) => (
            <li key={event.id} className="flex items-start justify-between gap-3 rounded-xl bg-surface-muted p-3">
              <span>
                <span className="block type-body-sm font-medium text-fg">{TRAIL_TYPES.has(event.event_type) ? t(`trail.event.${event.event_type}`) : t("trail.event.other")}</span>
                {event.reason && <span className="block type-caption text-fg-secondary">{event.reason}</span>}
              </span>
              <bdi className="shrink-0 type-caption text-fg-secondary">{new Date(event.created_at).toLocaleTimeString(i18n.language)}</bdi>
            </li>
          ))}
        </ol>
      )}
    </SheetFrame>
  );
}
