import {
  useState,
  type ReactNode,
} from "react";

import {
  Link,
} from "react-router-dom";

import {
  Plus,
  Trash2,
} from "lucide-react";

import {
  useAccessProfile,
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Combobox,
  ConfirmDialog,
  EmptyState,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  useMoney,
} from "../../lib/money";

import {
  useDebouncedValue,
} from "../../lib/use-debounced-value";

import {
  useStaff,
} from "../pos/pos-common";

import {
  useMenuItemSearch,
} from "../tax/tax.queries";

import {
  Fact,
} from "../banking/banking-ui";

import {
  SAL,
  useAllocations,
  useSalCustomers,
  useVoidAllocation,
  useVoucherTypes,
  type Seller,
} from "./sales-common";

import {
  useSalErrorToast,
} from "./sales-errors";

import {
  customerNameOf,
  emptyLine,
  freeQtyOf,
  lineProblems,
  nonZeroAmount,
  PAYMENT_METHODS,
  reasonOk,
  sellerLine,
  STATUS_TONE,
  TAX_CHANNELS,
  REVENUE_KEYS,
  voidReasonOk,
  type LineValues,
  type PaymentMethod,
  type VoucherDirection,
} from "./sales-logic";

/*
 * ==========================================
 * SAL — SHARED PIECES
 * ==========================================
 */
export function SalStatusBadge({
  status,
}: {
  status: string | null | undefined;
}) {
  const { t } = useTranslation("restaurant/sales");

  if (!status) return null;

  return <Badge variant={STATUS_TONE[status] ?? "neutral"}>{t(`status.${status}`, { defaultValue: t("status.unknown") })}</Badge>;
}

export function Money({
  value,
  className,
}: {
  value: string | number | null | undefined;
  className?: string;
}) {
  const { format } = useMoney();

  return (
    <span dir="ltr" className={`tabular-nums ${className ?? ""}`}>
      {format(value)}
    </span>
  );
}

export function DocNo({
  to,
  children,
}: {
  to: string;
  children: ReactNode;
}) {
  return (
    <Link to={to} dir="ltr" className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline">
      {children}
    </Link>
  );
}

export function CustomerName({
  id,
  name,
}: {
  id: string | null | undefined;
  name: string | null | undefined;
}) {
  if (!id) return <bdi>{name ?? "—"}</bdi>;

  return (
    <Link to={`/sales/customers/${id}`} className="text-fg underline-offset-4 hover:underline focus-visible:underline">
      <bdi>{name || "—"}</bdi>
    </Link>
  );
}

export function StatusSelect({
  statuses,
  value,
  onChange,
  label,
  group = "status",
}: {
  statuses: readonly string[];
  value: string | null | undefined;
  onChange: (value: string | null) => void;
  label: string;
  group?: string;
}) {
  const { t } = useTranslation("restaurant/sales");

  return (
    <div className="sm:w-52">
      <Select
        aria-label={label}
        dir={i18n.dir()}
        value={value ?? "all"}
        onValueChange={(next) => onChange(next === "all" ? null : next)}
        options={[{ value: "all", label: t("common.allOf", { what: label }) }, ...statuses.map((status) => ({ value: status, label: t(`${group}.${status}`) }))]}
      />
    </div>
  );
}

/*
 * A corporate customer, searched by name or
 * number (GET /sales/customers?q=).
 */
export function SalCustomerPicker({
  id,
  value,
  selectedLabel,
  onPick,
  invalid,
  disabled,
}: {
  id: string;
  value: string;
  selectedLabel?: string;
  onPick: (customer: { id: string; name: string; currency: string | null } | null) => void;
  invalid?: boolean;
  disabled?: boolean;
}) {
  const { t } = useTranslation("restaurant/sales");
  const language = i18n.resolvedLanguage ?? "en";
  const [search, setSearch] = useState("");
  const term = useDebouncedValue(search);
  const query = useSalCustomers({ q: term.trim() || undefined, limit: 20 });
  const rows = query.data?.items ?? [];

  return (
    <Combobox
      id={id}
      aria-label={t("fields.customer")}
      value={value}
      disabled={disabled}
      isInvalid={invalid}
      selectedLabel={selectedLabel}
      placeholder={t("picker.customer")}
      emptyLabel={t("picker.noCustomer")}
      isLoading={query.isFetching}
      onQueryChange={setSearch}
      onValueChange={(next) => {
        const row = rows.find((item) => item.id === next);

        onPick(row ? { id: row.id, name: customerNameOf(row, language), currency: row.default_currency_code } : null);
      }}
      options={rows.map((row) => ({ value: row.id, label: customerNameOf(row, language), description: row.customer_no ?? undefined }))}
    />
  );
}

export function BranchSelect({
  value,
  onChange,
  invalid,
  disabled,
  allLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  allLabel?: string;
}) {
  const { t } = useTranslation("restaurant/sales");
  const { branches } = useBranchContext();
  const options = branches.map((branch) => ({ value: branch.id, label: branch.name }));

  return (
    <Select
      aria-label={t("fields.branch")}
      dir={i18n.dir()}
      value={value || (allLabel ? "all" : "")}
      disabled={disabled}
      isInvalid={invalid}
      placeholder={t("picker.branch")}
      onValueChange={(next) => onChange(next === "all" ? "" : next)}
      options={allLabel ? [{ value: "all", label: allLabel }, ...options] : options}
    />
  );
}

/*
 * A user of the restaurant (sales rep,
 * collector, void approver). `excludeSelf`:
 * the approver must be someone else (§0).
 */
export function UserSelect({
  id,
  value,
  onChange,
  label,
  noneLabel,
  excludeSelf,
  invalid,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  label: string;
  noneLabel?: string;
  excludeSelf?: boolean;
  invalid?: boolean;
}) {
  const { t } = useTranslation("restaurant/sales");
  const staff = useStaff();
  const { profile } = useAccessProfile();
  const me = profile?.user.id;
  const options = staff.items.filter((user) => !excludeSelf || user.id !== me).map((user) => ({ value: user.id, label: user.fullName || user.username }));

  return (
    <Combobox
      id={id}
      aria-label={label}
      value={value}
      isInvalid={invalid}
      selectedLabel={value ? staff.nameOf(value) : undefined}
      placeholder={t("picker.user")}
      emptyLabel={t("picker.noUser")}
      isLoading={staff.query.isFetching}
      onValueChange={onChange}
      options={noneLabel ? [{ value: "", label: noneLabel }, ...options] : options}
    />
  );
}

export function UserName({
  id,
}: {
  id: string | null | undefined;
}) {
  const staff = useStaff();

  return <bdi>{staff.nameOf(id)}</bdi>;
}

export function MethodSelect({
  value,
  onChange,
}: {
  value: PaymentMethod;
  onChange: (value: PaymentMethod) => void;
}) {
  const { t } = useTranslation("restaurant/sales");

  return (
    <Select
      aria-label={t("fields.method")}
      dir={i18n.dir()}
      value={value}
      onValueChange={(next) => onChange(next as PaymentMethod)}
      options={PAYMENT_METHODS.map((method) => ({ value: method, label: t(`method.${method}`) }))}
    />
  );
}

export function VoucherTypeSelect({
  direction,
  value,
  onChange,
}: {
  direction: VoucherDirection;
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation("restaurant/sales");
  const canView = useCan(SAL.voucherTypeView);
  const query = useVoucherTypes({ direction, active_only: true }, canView);

  if (!canView) return <Input disabled value={t("voucherTypes.default")} aria-label={t("fields.voucherType")} />;

  return (
    <Select
      aria-label={t("fields.voucherType")}
      dir={i18n.dir()}
      value={value || "default"}
      onValueChange={(next) => onChange(next === "default" ? "" : next)}
      options={[{ value: "default", label: t("voucherTypes.default") }, ...(query.data ?? []).map((row) => ({ value: row.code, label: row.name }))]}
    />
  );
}

export function OptionSelect({
  label,
  group,
  values,
  value,
  onChange,
  noneLabel,
}: {
  label: string;
  group: string;
  values: readonly string[];
  value: string;
  onChange: (value: string) => void;
  noneLabel: string;
}) {
  const { t } = useTranslation("restaurant/sales");

  return (
    <Select
      aria-label={label}
      dir={i18n.dir()}
      value={value || "none"}
      onValueChange={(next) => onChange(next === "none" ? "" : next)}
      options={[{ value: "none", label: noneLabel }, ...values.map((item) => ({ value: item, label: t(`${group}.${item}`) }))]}
    />
  );
}

export function TaxChannelSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation("restaurant/sales");

  return <OptionSelect label={t("fields.taxChannel")} group="taxChannel" values={TAX_CHANNELS} value={value} onChange={onChange} noneLabel={t("common.fromSettings")} />;
}

export function RevenueKeySelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation("restaurant/sales");

  return <OptionSelect label={t("fields.revenueKey")} group="revenueKey" values={REVENUE_KEYS} value={value} onChange={onChange} noneLabel={t("common.fromSettings")} />;
}

/*
 * A menu item to sell (GET /menu/items search).
 */
export function SaleItemPicker({
  id,
  value,
  selectedLabel,
  onPick,
  invalid,
}: {
  id: string;
  value: string;
  selectedLabel?: string;
  onPick: (item: { id: string; name: string; price: string | null } | null) => void;
  invalid?: boolean;
}) {
  const { t } = useTranslation("restaurant/sales");
  const [search, setSearch] = useState("");
  const term = useDebouncedValue(search);
  const query = useMenuItemSearch(term.trim());
  const rows = query.data ?? [];

  return (
    <Combobox
      id={id}
      aria-label={t("fields.item")}
      value={value}
      isInvalid={invalid}
      selectedLabel={selectedLabel}
      placeholder={t("picker.item")}
      emptyLabel={t("picker.noItem")}
      isLoading={query.isFetching}
      onQueryChange={setSearch}
      onValueChange={(next) => {
        const row = rows.find((item) => item.id === next);

        onPick(row ? { id: row.id, name: row.name, price: row.base_price } : null);
      }}
      options={rows.map((row) => ({ value: row.id, label: row.name, description: row.category_name ?? undefined }))}
    />
  );
}

/*
 * Lines of an invoice / quote / order: a menu
 * item or free text, a quantity, an optional
 * price (empty = the customer's agreed price,
 * then the item's) and discount (§2).
 */
export function LinesEditor({
  lines,
  onChange,
  tried,
  withFreeQty = false,
}: {
  lines: LineValues[];
  onChange: (lines: LineValues[]) => void;
  tried: boolean;
  // Credit invoices only: free qty on menu-item lines.
  withFreeQty?: boolean;
}) {
  const { t } = useTranslation("restaurant/sales");
  const set = (index: number, patch: Partial<LineValues>) => onChange(lines.map((line, at) => (at === index ? { ...line, ...patch } : line)));

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="type-body font-semibold text-fg">{t("lines.title")}</h3>
        <Button type="button" variant="outline" size="sm" disabled={lines.length >= 500} onClick={() => onChange([...lines, emptyLine()])}>
          <Plus aria-hidden="true" className="size-4" />
          {t("lines.add")}
        </Button>
      </div>
      <p className="type-caption text-fg-secondary">{t("lines.hint")}</p>

      {lines.map((line, index) => {
        const problems = tried ? lineProblems(line) : {};
        const shown = (key: keyof typeof problems) => (problems[key] ? t(problems[key] ?? "") : undefined);

        return (
          <div key={line.key} className="space-y-3 rounded-card border border-border p-3">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField id={`line-item-${line.key}`} label={t("fields.item")} error={shown("item")}>
                  <SaleItemPicker
                    id={`line-item-${line.key}`}
                    value={line.item_id}
                    selectedLabel={line.item_name || undefined}
                    invalid={Boolean(shown("item"))}
                    onPick={(item) => set(index, { item_id: item?.id ?? "", item_name: item?.name ?? "", ...(item ? {} : { free_qty: "" }) })}
                  />
                </FormField>
                <FormField id={`line-desc-${line.key}`} label={t("fields.description")} description={t("lines.descriptionHint")}>
                  <Input id={`line-desc-${line.key}`} maxLength={300} value={line.description} onChange={(event) => set(index, { description: event.target.value })} />
                </FormField>
              </div>
              <div className="sm:pt-7">
                <IconButton type="button" variant="ghost" aria-label={t("lines.remove", { number: index + 1 })} icon={<Trash2 />} disabled={lines.length === 1} onClick={() => onChange(lines.filter((_, at) => at !== index))} />
              </div>
            </div>
            <div className={withFreeQty && line.item_id ? "grid gap-3 sm:grid-cols-2 lg:grid-cols-4" : "grid gap-3 sm:grid-cols-3"}>
              <FormField id={`line-qty-${line.key}`} label={t("fields.qty")} required error={shown("qty")}>
                <Input id={`line-qty-${line.key}`} inputMode="decimal" dir="ltr" isInvalid={Boolean(shown("qty"))} value={line.qty} onChange={(event) => set(index, { qty: event.target.value })} />
              </FormField>
              <FormField id={`line-price-${line.key}`} label={t("fields.unitPrice")} description={t("lines.priceHint")} error={shown("unit_price")}>
                <Input id={`line-price-${line.key}`} inputMode="decimal" dir="ltr" isInvalid={Boolean(shown("unit_price"))} value={line.unit_price} onChange={(event) => set(index, { unit_price: event.target.value })} />
              </FormField>
              <FormField id={`line-discount-${line.key}`} label={t("fields.discount")} error={shown("discount_amount")}>
                <Input id={`line-discount-${line.key}`} inputMode="decimal" dir="ltr" isInvalid={Boolean(shown("discount_amount"))} value={line.discount_amount} onChange={(event) => set(index, { discount_amount: event.target.value })} />
              </FormField>
              {withFreeQty && line.item_id && (
                <FormField id={`line-free-${line.key}`} label={t("lines.freeQty")} description={t("lines.freeQtyHint")} error={shown("free_qty")}>
                  <Input id={`line-free-${line.key}`} inputMode="decimal" dir="ltr" placeholder="0" isInvalid={Boolean(shown("free_qty"))} value={line.free_qty} onChange={(event) => set(index, { free_qty: event.target.value })} />
                </FormField>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
}

/*
 * Read-only lines of a saved document.
 */
export function LinesTable({
  lines,
}: {
  lines: readonly { id: string; item_name?: string | null; description: string | null; qty: string; unit_price: string | null; discount_amount: string | null; tax_amount?: string | null; line_total?: string | null; line_special_tax_amount?: string | null; free_qty?: string | null }[] | undefined;
}) {
  const { t } = useTranslation("restaurant/sales");
  const language = i18n.resolvedLanguage ?? "en";

  if (!lines?.length) return <EmptyState title={t("lines.none")} />;

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("fields.item")}</TableHead>
            <TableHead className="text-end">{t("fields.qty")}</TableHead>
            <TableHead className="text-end">{t("fields.unitPrice")}</TableHead>
            <TableHead className="text-end">{t("fields.discount")}</TableHead>
            <TableHead className="text-end">{t("fields.tax")}</TableHead>
            <TableHead className="text-end">{t("fields.lineTotal")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {lines.map((line) => (
            <TableRow key={line.id}>
              <TableCell>
                <bdi>{line.item_name || line.description || "—"}</bdi>
                {line.item_name && line.description ? <span className="block type-caption text-fg-secondary">{line.description}</span> : null}
              </TableCell>
              <TableCell className="text-end">
                <span className="tabular-nums" dir="ltr">{Number(line.qty).toLocaleString(language)}</span>
                {/* Free qty: on top of the paid qty, not charged or taxed. */}
                {freeQtyOf(line) !== null && <span className="block type-caption text-success">{t("lines.freeShort", { qty: (freeQtyOf(line) ?? 0).toLocaleString(language) })}</span>}
              </TableCell>
              <TableCell className="text-end"><Money value={line.unit_price} /></TableCell>
              <TableCell className="text-end"><Money value={line.discount_amount ?? "0"} /></TableCell>
              <TableCell className="text-end">
                <Money value={line.tax_amount ?? null} />
                {/* X5 §2: the special tax inside the line's tax. */}
                {nonZeroAmount(line.line_special_tax_amount) && (
                  <span className="block type-caption text-fg-secondary">
                    {t("fields.specialTax")} <Money value={line.line_special_tax_amount} />
                  </span>
                )}
              </TableCell>
              <TableCell className="text-end font-medium"><Money value={line.line_total ?? null} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/*
 * Cancel / reject / write off… with a reason
 * of `min` to `max` letters.
 */
export function ReasonDialog({
  title,
  description,
  confirmLabel,
  min = 3,
  max = 500,
  optional = false,
  destructive = true,
  hint,
  onConfirm,
  onClose,
  successMessage,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  min?: number;
  max?: number;
  optional?: boolean;
  destructive?: boolean;
  hint?: string;
  onConfirm: (reason: string) => Promise<unknown>;
  onClose: () => void;
  successMessage: string;
}) {
  const { t } = useTranslation("restaurant/sales");
  const showError = useSalErrorToast();
  const [reason, setReason] = useState("");
  const ok = optional ? reason.trim().length <= max : reasonOk(reason, min, max);

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={title}
      description={description}
      cancelLabel={t("common.cancel")}
      confirmLabel={confirmLabel}
      confirmLoadingLabel={t("common.saving")}
      confirmVariant={destructive ? "destructive" : "primary"}
      confirmDisabled={!ok}
      onConfirm={async () => {
        await onConfirm(reason.trim());
        toast.success(successMessage);
        onClose();
      }}
      onConfirmError={showError}
    >
      <FormField id="sal-reason" label={t("fields.reason")} description={hint ?? t("common.reasonHint", { min, max })} required={!optional}>
        <Textarea id="sal-reason" rows={3} maxLength={max} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
    </ConfirmDialog>
  );
}

/*
 * Void a posted document (§0): a reason and a
 * different user who may approve voids. A
 * reversing entry is posted.
 */
export function VoidDialog({
  title,
  description,
  onConfirm,
  onClose,
  successMessage,
}: {
  title: string;
  description: string;
  onConfirm: (body: { reason: string; approved_by: string }) => Promise<unknown>;
  onClose: () => void;
  successMessage: string;
}) {
  const { t } = useTranslation("restaurant/sales");
  const showError = useSalErrorToast();
  const [reason, setReason] = useState("");
  const [approver, setApprover] = useState("");

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={title}
      description={description}
      cancelLabel={t("common.cancel")}
      confirmLabel={t("void.confirm")}
      confirmLoadingLabel={t("common.saving")}
      confirmVariant="destructive"
      confirmDisabled={!voidReasonOk(reason) || !approver}
      onConfirm={async () => {
        await onConfirm({ reason: reason.trim(), approved_by: approver });
        toast.success(successMessage);
        onClose();
      }}
      onConfirmError={showError}
    >
      <div className="space-y-3">
        <FormField id="sal-void-reason" label={t("fields.reason")} description={t("common.reasonHint", { min: 5, max: 500 })} required>
          <Textarea id="sal-void-reason" rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
        </FormField>
        <FormField id="sal-void-approver" label={t("void.approver")} description={t("void.approverHint")} required>
          <UserSelect id="sal-void-approver" label={t("void.approver")} value={approver} onChange={setApprover} excludeSelf />
        </FormField>
      </div>
    </ConfirmDialog>
  );
}

/*
 * Allocations of a receipt or an invoice (§5);
 * one can be undone with a reason.
 */
export function AllocationsTable({
  receiptId,
  invoiceId,
}: {
  receiptId?: string;
  invoiceId?: string;
}) {
  const { t } = useTranslation("restaurant/sales");
  const language = i18n.resolvedLanguage ?? "en";
  const canView = useCan(SAL.allocationView);
  const canManage = useCan(SAL.allocationManage);
  const [showVoided, setShowVoided] = useState(false);
  const [voiding, setVoiding] = useState<string | null>(null);
  const query = useAllocations({ receipt_voucher_id: receiptId, invoice_id: invoiceId, include_voided: showVoided || undefined, limit: 200 }, canView);
  const remove = useVoidAllocation();
  const rows = query.data?.items ?? [];

  if (!canView) return <EmptyState title={t("allocations.noAccess")} />;

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button variant="ghost" size="sm" onClick={() => setShowVoided(!showVoided)}>
          {showVoided ? t("allocations.hideVoided") : t("allocations.showVoided")}
        </Button>
      </div>
      {rows.length === 0 ? (
        <EmptyState title={query.isPending ? t("common.loading") : t("allocations.empty")} />
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{receiptId ? t("fields.invoice") : t("fields.receipt")}</TableHead>
                <TableHead className="text-end">{t("fields.amount")}</TableHead>
                <TableHead>{t("fields.date")}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    {receiptId ? <DocNo to={`/sales/invoices/${row.invoice_id}`}>{row.invoice_no ?? t("allocations.openInvoice")}</DocNo> : <DocNo to={`/sales/receipts/${row.receipt_voucher_id}`}>{row.receipt_voucher_no ?? t("allocations.openReceipt")}</DocNo>}
                    {row.voided_at && <Badge variant="neutral" className="ms-2">{t("allocations.voided")}</Badge>}
                  </TableCell>
                  <TableCell className="text-end"><Money value={row.allocated_amount} /></TableCell>
                  <TableCell>{row.created_at ? formatDateTime(row.created_at, language) : "—"}</TableCell>
                  <TableCell className="text-end">
                    {canManage && !row.voided_at && (
                      <Button variant="ghost" size="sm" onClick={() => setVoiding(row.id)}>
                        {t("allocations.undo")}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {voiding && (
        <ReasonDialog
          title={t("allocations.undoTitle")}
          description={t("allocations.undoHint")}
          confirmLabel={t("allocations.undo")}
          min={5}
          onConfirm={(reason) => remove.mutateAsync({ id: voiding, reason })}
          onClose={() => setVoiding(null)}
          successMessage={t("allocations.undone")}
        />
      )}
    </div>
  );
}

export function Totals({
  rows,
}: {
  rows: { label: string; value: string | number | null | undefined; strong?: boolean }[];
}) {
  return (
    <dl className="ms-auto w-full max-w-sm space-y-1.5 rounded-card border border-border bg-surface p-3">
      {rows
        .filter((row) => row.value != null)
        .map((row) => (
          <div key={row.label} className={`flex items-center justify-between gap-3 ${row.strong ? "border-t border-border pt-1.5 font-semibold text-fg" : "type-body-sm text-fg-secondary"}`}>
            <dt>{row.label}</dt>
            <dd>
              <Money value={row.value} />
            </dd>
          </div>
        ))}
    </dl>
  );
}

/*
 * O1 §4: the legal seller on an invoice or a
 * credit note (a franchise branch's own
 * identity, else the restaurant's).
 */
export function SellerFact({
  seller,
}: {
  seller: Seller | null | undefined;
}) {
  const { t } = useTranslation("restaurant/sales");
  const line = sellerLine(seller);

  if (!line) return null;

  return (
    <Fact
      label={t("fields.seller")}
      value={
        <>
          <bdi>{line.name}</bdi>
          {line.taxNumber && <span className="block type-caption text-fg-secondary">{t("fields.sellerTaxNo", { number: line.taxNumber })}</span>}
        </>
      }
    />
  );
}

/*
 * O1 §4: no tax identity for the seller —
 * posting will be refused for a franchise
 * branch until one is added.
 */
export function SellerMissingBanner() {
  const { t } = useTranslation("restaurant/sales");

  return (
    <InfoBanner
      tone="warning"
      title={t("seller.missingTitle")}
      description={
        <Link to="/organization/tax-identities" className="text-brand-primary underline-offset-4 hover:underline">
          {t("seller.missingLink")}
        </Link>
      }
    />
  );
}
