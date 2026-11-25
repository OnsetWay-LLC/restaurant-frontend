import {
  useRef,
  useState,
} from "react";

import {
  Banknote,
  FileCheck2,
  FileText,
  History,
  Plus,
  ReceiptText,
  Scale,
  ScrollText,
  Trash2,
  Wallet,
} from "lucide-react";

import {
  Link,
  useNavigate,
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useCan,
} from "@onsetway/access-control";

import {
} from "@onsetway/app-kit";

import {
  formatDate,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Checkbox,
  Combobox,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  Skeleton,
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
  todayDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  DetailPageTemplate,
} from "../../../templates/DetailPageTemplate";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  useBooks,
  usePostableAccounts,
} from "../../accounting/accounting.queries";

import {
  ACC,
} from "../../accounting/accounting-permissions";

import {
  dedupeAccountsByCode,
} from "../../accounting/accounting-logic";

import {
  keepAccountFor,
} from "../../accounting/vouchers/method-accounts";

import {
  PayingAccountNotice,
} from "../../accounting/vouchers/PayingAccountNotice";

import {
  usePayingAccountHint,
  usePayingAccounts,
  type PayingAccounts,
} from "../../accounting/vouchers/use-paying-accounts";

import {
  useVoucher,
} from "../../accounting/vouchers/vouchers.api";

import {
  AccountPicker,
  Amount,
} from "../../accounting/components/accounting-ui";

import {
  mapApproval,
} from "../../approvals/approvals-logic";

import {
  ApprovalPath,
} from "../../approvals/components/ApprovalPath";

import {
  usePurErrorToast,
} from "../gaps/gaps-ui";

import {
  currencyKey,
  intentKey,
  isForeign,
  rateValue,
} from "../pur-gaps";

import {
  DecisionDialog,
} from "../../approvals/components/DecisionDialog";

import {
  useTaxGroups,
} from "../../tax/tax.queries";

import {
  apiGet,
  toNumber,
} from "../pur-api";

import {
  PUR,
} from "../purchasing-permissions";
import {
  ReceiptPrintActions,
} from "../../../lib/ReceiptPrintActions";

import {
  useSuppliers,
} from "../suppliers/suppliers.queries";

import {
  fmtQty,
  openQty,
} from "./doc-common";

import {
  DocStatusBadge,
  EventsList,
  ReasonDialog,
  StatusFilter,
} from "./doc-ui";

import {
  INVOICE_STATUSES,
  invoiceActions,
  freeQtyOf,
  invoiceBody,
  lineTotalQty,
  priceVariance,
  invoiceProblem,
  invoiceValues,
  MATCH_TONE,
  moneyString,
  newIdempotencyKey,
  PAYMENT_METHODS,
  PAYMENT_TONE,
  paymentBody,
  receiptPickRows,
  useAllocate,
  useInvoice,
  useInvoiceAction,
  useInvoices,
  usePay,
  usePayments,
  useSaveInvoice,
  useVoidPayment,
  type InvoiceLineValues,
  type InvoiceListItem,
  type InvoicePayment,
  type InvoiceValues,
  type MatchStatus,
  type PaidFromAccount,
  type PaymentStatus,
  type PurchaseInvoice,
  type ReceiptPickRow,
  type SupplierPayment,
} from "./invoices";

import {
  useReceipts,
  type GoodsReceipt,
} from "./receipts";

import {
  Fact,
} from "./RequestsPages";

const PAGE_SIZE = 25;

function MatchBadge({
  status,
}: {
  status: MatchStatus;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  return <Badge variant={MATCH_TONE[status]}>{t(`invoices.match.${status}`)}</Badge>;
}

function PaidBadge({
  status,
}: {
  status: PaymentStatus;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  return <Badge variant={PAYMENT_TONE[status]}>{t(`invoices.paid.${status}`)}</Badge>;
}

/*
 * ==========================================
 * SUPPLIER INVOICES — /purchasing/invoices
 * ==========================================
 */
export function InvoicesPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const canCreate =
    useCan(PUR.invoiceCreate);

  const canPay =
    useCan(PUR.paymentCreate);

  const [
    paying,
    setPaying,
  ] =
    useState<InvoiceListItem | null>(null);

  const list =
    useListUrlState(["status"]);

  const query =
    useInvoices({ status: list.filters.status ?? undefined, search: list.search || undefined, page: list.page, limit: PAGE_SIZE });

  const [
    creating,
    setCreating,
  ] =
    useState(false);

  const pageCount =
    Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));

  return (
    <>
      <ListPageTemplate
        title={t("invoices.title")}
        description={t("invoices.description")}
        primaryAction={
          canCreate ? (
            <Button onClick={() => setCreating(true)}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("invoices.add")}
            </Button>
          ) : undefined
        }
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("invoices.search") }}
        filters={
          <StatusFilter
            statuses={INVOICE_STATUSES}
            value={list.filters.status}
            onChange={(value) => list.setFilter("status", value)}
          />
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(list.search || list.filters.status)}
        onClearFilters={list.clearAll}
        isEmpty={(query.data?.items.length ?? 0) === 0}
        empty={{
          icon: (
            <ReceiptText
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("invoices.empty"),
          description: t("invoices.emptyHint"),
        }}
        pagination={{ page: Math.min(list.page, pageCount), pageCount, onPageChange: list.setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("docs.fields.number")}</TableHead>
                <TableHead>{t("docs.fields.supplier")}</TableHead>
                <TableHead>{t("invoices.date")}</TableHead>
                <TableHead>{t("invoices.dueDate")}</TableHead>
                <TableHead className="text-end">{t("docs.fields.total")}</TableHead>
                <TableHead className="text-end">{t("invoices.balance")}</TableHead>
                <TableHead>{t("invoices.matching")}</TableHead>
                <TableHead>{t("docs.fields.status")}</TableHead>
                {canPay && <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {(query.data?.items ?? []).map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link
                      dir="ltr"
                      to={`/purchasing/invoices/${row.id}`}
                      className="font-semibold text-fg hover:text-brand-primary hover:underline"
                    >
                      {row.invoice_number}
                    </Link>
                    <span
                      dir="ltr"
                      className="block type-caption text-fg-muted"
                    >
                      {row.supplier_invoice_no}
                    </span>
                  </TableCell>
                  <TableCell><bdi>{row.supplier_name ?? "—"}</bdi></TableCell>
                  <TableCell>{formatDate(row.invoice_date, locale)}</TableCell>
                  <TableCell>{row.due_date ? formatDate(row.due_date, locale) : "—"}</TableCell>
                  <TableCell className="text-end"><Amount value={row.total} /></TableCell>
                  <TableCell className="text-end">
                    <Amount value={row.balance} />
                    {row.status === "posted" && <span className="block"><PaidBadge status={row.payment_status} /></span>}
                  </TableCell>
                  <TableCell><MatchBadge status={row.match_status} /></TableCell>
                  <TableCell><DocStatusBadge status={row.status} /></TableCell>
                  {canPay && (
                    <TableCell className="text-end">
                      {row.status === "posted" && Number(row.balance) > 0 && (
                        <Button
                          size="sm"
                          variant="outline"
                          aria-label={t("payments.payInvoice", { number: row.invoice_number })}
                          onClick={() => setPaying(row)}
                        >
                          <Banknote
                            aria-hidden="true"
                            className="size-4"
                          />
                          {t("payments.pay")}
                        </Button>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && <InvoiceSheet onOpenChange={() => setCreating(false)} />}
      {paying && (
        <PayInvoiceSheet
          invoice={paying}
          onOpenChange={() => setPaying(null)}
        />
      )}
    </>
  );
}

let invoiceLineSeq = 0;

function serviceLine(): InvoiceLineValues {
  invoiceLineSeq += 1;

  return { key: `svc-${invoiceLineSeq}`, receipt_line_id: "", label: "", max: null, expense_account_id: "", description: "", qty: "1", unit_price: "", tax_group_code: "" };
}

/*
 * The goods come from posted receipts, of one or
 * several orders of the same supplier and branch
 * (§10 of v1.0); services take an expense account.
 */
function InvoiceSheet({
  invoice,
  onOpenChange,
}: {
  invoice?: PurchaseInvoice;
  onOpenChange: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const navigate =
    useNavigate();

  const save =
    useSaveInvoice();

  const showError =
    usePurErrorToast();

  const groups =
    useTaxGroups();

  const suppliers =
    useSuppliers({ page: 1, limit: 100, status: "active" }, !invoice);

  const [
    values,
    setValues,
  ] =
    useState<InvoiceValues>(() => (invoice ? invoiceValues(invoice) : { supplier_id: "", supplier_invoice_no: "", invoice_date: todayDay(), due_date: "", declared_total: "", notes: "", lines: [], currency_code: "", exchange_rate: "" }));

  /*
   * P2: what the draft was when opened — a
   * header-only change doesn't resend the lines.
   */
  const [
    original,
  ] =
    useState<InvoiceValues | undefined>(() => (invoice ? invoiceValues(invoice) : undefined));

  const [
    branchId,
    setBranchId,
  ] =
    useState<string | null>(invoice?.branch_id ?? null);

  const [
    pickedReceipt,
    setPickedReceipt,
  ] =
    useState("");

  /*
   * The chosen receipt's lines, shown before
   * they're added (open ones ticked).
   */
  const [
    preview,
    setPreview,
  ] =
    useState<{ receipt: GoodsReceipt; rows: ReceiptPickRow[]; chosen: string[] } | null>(null);

  const receipts =
    useReceipts({ status: "posted", supplier_id: values.supplier_id || undefined, page: 1, limit: 100 }, Boolean(values.supplier_id));

  /*
   * A service line's account comes from the
   * invoice's book: the receipts' branch, else
   * the mother's (PUR v1.1 §8: branch_id
   * defaults to the receipts' branch, else the
   * mother). Asking with no book listed every
   * book's copy of the chart — each account
   * twice (testing note 2026-11-23).
   */
  const books =
    useBooks();

  const motherBookId =
    books.data?.find((book) => book.isMother && book.initialized)?.branchId ?? null;

  const accountsBook =
    branchId ?? motherBookId;

  const accountsQuery =
    usePostableAccounts(Boolean(accountsBook) || books.isError, accountsBook);

  const accounts =
    { data: accountsQuery.data ? dedupeAccountsByCode(accountsQuery.data) : undefined };

  const problem =
    invoiceProblem(values);

  const set =
    (patch: Partial<InvoiceValues>) => setValues((current) => ({ ...current, ...patch }));

  const setLine =
    (key: string, patch: Partial<InvoiceLineValues>) => setValues((current) => ({ ...current, lines: current.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)) }));

  /*
   * What's received and not invoiced yet.
   */
  const addReceipt =
    async (id: string) => {
      setPickedReceipt(id);

      if (!id) {
        setPreview(null);

        return;
      }

      try {
        const receipt = await apiGet<GoodsReceipt>(`/purchasing/goods-receipts/${id}`);
        const rows = receiptPickRows(receipt.lines, new Set(values.lines.map((line) => line.receipt_line_id)));

        setPreview({ receipt, rows, chosen: rows.filter((row) => row.selectable).map((row) => row.id) });
      } catch (error) {
        showError(error);
      }
    };

  const addChosenLines =
    () => {
      if (!preview) return;

      const { receipt, chosen } = preview;

      setBranchId(receipt.branch_id);

      setValues((current) => {
        const have = new Set(current.lines.map((line) => line.receipt_line_id));
        const lines = receipt.lines
          .map((line) => ({ line, open: openQty(line.qty_received, line.qty_invoiced) }))
          .filter(({ line, open }) => chosen.includes(line.id) && open > 0 && !have.has(line.id))
          .map(({ line, open }) => ({ key: line.id, receipt_line_id: line.id, label: `${line.item_name ?? ""} · ${receipt.grn_number}`, max: open, expense_account_id: "", description: "", qty: String(open), unit_price: "", tax_group_code: line.tax_group_code ?? "", receipt_cost: line.unit_cost }));

        return { ...current, lines: [...current.lines, ...lines] };
      });

      setPreview(null);
      setPickedReceipt("");
    };

  const taxOptions =
    (groups.data ?? []).filter((group) => group.isActive).map((group) => ({ value: group.code, label: group.name }));

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={invoice ? t("invoices.editTitle", { number: invoice.invoice_number }) : t("invoices.add")}
      description={t("invoices.formDescription")}
      submitLabel={invoice ? t("common.save") : t("requests.saveDraft")}
      submitDisabled={Boolean(problem)}
      isSubmitting={save.isPending}
      isDirty
      onSubmit={async () => {
        try {
          const saved = await save.mutateAsync({ id: invoice?.id, body: invoiceBody(values, Boolean(invoice), original) });

          toast.success(t("invoices.saved", { number: saved.invoice_number }));
          onOpenChange();

          if (!invoice) navigate(`/purchasing/invoices/${saved.id}`);
        } catch (error) {
          showError(error);
        }
      }}
      size="lg"
    >
      {!invoice && (
        <FormField
          id="invoice-supplier"
          label={t("docs.fields.supplier")}
          required
        >
          <Combobox
            id="invoice-supplier"
            value={values.supplier_id}
            placeholder={t("docs.pickSupplier")}
            emptyLabel={t("docs.noSuppliers")}
            onValueChange={(supplier_id) => set({ supplier_id, lines: [] })}
            options={(suppliers.data?.items ?? []).map((supplier) => ({ value: supplier.id, label: supplier.name }))}
          />
        </FormField>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="invoice-no"
          label={t("invoices.supplierNo")}
          required
        >
          <Input
            id="invoice-no"
            dir="ltr"
            maxLength={100}
            value={values.supplier_invoice_no}
            onChange={(event) => set({ supplier_invoice_no: event.target.value })}
          />
        </FormField>
        <FormField
          id="invoice-declared"
          label={t("invoices.declared")}
          description={t("invoices.declaredHint")}
        >
          <Input
            id="invoice-declared"
            inputMode="decimal"
            dir="ltr"
            value={values.declared_total}
            onChange={(event) => set({ declared_total: event.target.value })}
          />
        </FormField>
        <FormField
          id="invoice-currency"
          label={t("gaps.fx.currency")}
          description={t("gaps.fx.currencyHint")}
        >
          <Input
            id="invoice-currency"
            dir="ltr"
            maxLength={3}
            autoCapitalize="characters"
            value={values.currency_code ?? ""}
            onChange={(event) => set({ currency_code: event.target.value.toUpperCase(), ...(event.target.value ? {} : { exchange_rate: "" }) })}
          />
        </FormField>
        <FormField
          id="invoice-rate"
          label={t("gaps.fx.rate")}
          description={values.currency_code ? t("gaps.fx.rateHint", { currency: values.currency_code }) : t("gaps.fx.rateNeedsCurrency")}
        >
          <Input
            id="invoice-rate"
            inputMode="decimal"
            dir="ltr"
            disabled={!values.currency_code}
            value={values.exchange_rate ?? ""}
            onChange={(event) => set({ exchange_rate: event.target.value })}
          />
        </FormField>
        <FormField
          id="invoice-date"
          label={t("invoices.date")}
          required
        >
          <Input
            id="invoice-date"
            type="date"
            value={values.invoice_date}
            onChange={(event) => set({ invoice_date: event.target.value })}
          />
        </FormField>
        <FormField
          id="invoice-due"
          label={t("invoices.dueDate")}
          description={t("invoices.dueHint")}
        >
          <Input
            id="invoice-due"
            type="date"
            value={values.due_date}
            onChange={(event) => set({ due_date: event.target.value })}
          />
        </FormField>
      </div>

      <section className="space-y-3">
        <h3 className="type-body font-semibold text-fg">{t("docs.lines")}</h3>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <FormField
              id="invoice-receipt"
              label={t("invoices.addReceipt")}
            >
              <Combobox
                id="invoice-receipt"
                value={pickedReceipt}
                disabled={!values.supplier_id}
                placeholder={t("invoices.pickReceipt")}
                emptyLabel={t("invoices.noReceipts")}
                onValueChange={(id) => {
                  void addReceipt(id);
                }}
                options={(receipts.data?.items ?? []).map((receipt) => ({ value: receipt.id, label: `${receipt.grn_number}${receipt.order_number ? ` · ${receipt.order_number}` : ""}` }))}
              />
            </FormField>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => set({ lines: [...values.lines, serviceLine()] })}
          >
            <Plus
              aria-hidden="true"
              className="size-4"
            />
            {t("invoices.addService")}
          </Button>
        </div>
        {preview && (
          <div className="space-y-3 rounded-card border border-border-strong bg-surface-subtle p-3">
            <p className="type-body-sm font-semibold text-fg">
              {t("invoices.receiptLines.title", { number: preview.receipt.grn_number })}
            </p>
            <ul className="divide-y divide-border">
              {preview.rows.map((row) => (
                <li
                  key={row.id}
                  className="flex items-center gap-3 py-2"
                >
                  <Checkbox
                    id={`receipt-line-${row.id}`}
                    checked={preview.chosen.includes(row.id)}
                    disabled={!row.selectable}
                    onCheckedChange={(checked) =>
                      setPreview((current) =>
                        current ? { ...current, chosen: checked === true ? [...current.chosen, row.id] : current.chosen.filter((id) => id !== row.id) } : current,
                      )
                    }
                  />
                  <label
                    htmlFor={`receipt-line-${row.id}`}
                    className={`min-w-0 flex-1 ${row.selectable ? "cursor-pointer" : "text-fg-muted"}`}
                  >
                    <span className="block type-body-sm font-medium"><bdi>{row.name}</bdi></span>
                    <span className="block type-caption text-fg-secondary">
                      {t("invoices.receiptLines.qtys", { received: fmtQty(row.received), invoiced: fmtQty(row.invoiced), open: fmtQty(row.open) })}
                      {row.unit ? ` ${row.unit}` : ""}
                    </span>
                  </label>
                  {!row.selectable && <Badge variant="neutral">{row.onInvoice ? t("invoices.receiptLines.onInvoice") : t("invoices.receiptLines.fullyInvoiced")}</Badge>}
                </li>
              ))}
            </ul>
            {preview.rows.every((row) => !row.selectable) && (
              <InfoBanner
                tone="info"
                title={t("invoices.receiptLines.nothingOpen")}
              />
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setPreview(null);
                  setPickedReceipt("");
                }}
              >
                {t("invoices.receiptLines.close")}
              </Button>
              <Button
                type="button"
                disabled={preview.chosen.length === 0}
                onClick={addChosenLines}
              >
                <Plus
                  aria-hidden="true"
                  className="size-4"
                />
                {t("invoices.receiptLines.add", { count: preview.chosen.length })}
              </Button>
            </div>
          </div>
        )}
        {values.lines.map((line, index) => (
          <div
            key={line.key}
            className="space-y-3 rounded-card border border-border p-3"
          >
            <div className="flex items-start justify-between gap-2">
              {line.receipt_line_id ? (
                <p className="type-body-sm font-semibold text-fg">
                  <bdi>{line.label}</bdi>
                  {line.max !== null && <span className="ms-2 type-caption text-fg-muted">{t("invoices.open", { qty: line.max })}</span>}
                </p>
              ) : (
                <div className="grid flex-1 gap-3 sm:grid-cols-2">
                  <FormField
                    id={`il-account-${index}`}
                    label={t("invoices.account")}
                    required
                  >
                    <AccountPicker
                      id={`il-account-${index}`}
                      accounts={accounts.data ?? []}
                      value={line.expense_account_id}
                      onChange={(expense_account_id) => setLine(line.key, { expense_account_id })}
                    />
                  </FormField>
                  <FormField
                    id={`il-desc-${index}`}
                    label={t("invoices.lineDescription")}
                    required
                  >
                    <Input
                      id={`il-desc-${index}`}
                      maxLength={300}
                      value={line.description}
                      onChange={(event) => setLine(line.key, { description: event.target.value })}
                    />
                  </FormField>
                </div>
              )}
              <IconButton
                type="button"
                variant="ghost"
                aria-label={t("docs.removeLine", { number: index + 1 })}
                icon={<Trash2 />}
                onClick={() => set({ lines: values.lines.filter((row) => row.key !== line.key) })}
              />
            </div>
            <div className={line.receipt_line_id ? "grid gap-3 sm:grid-cols-2 lg:grid-cols-4" : "grid gap-3 sm:grid-cols-3"}>
              <FormField
                id={`il-qty-${index}`}
                label={line.receipt_line_id ? t("invoices.paidQty") : t("docs.fields.qty")}
                required
              >
                <Input
                  id={`il-qty-${index}`}
                  inputMode="decimal"
                  dir="ltr"
                  value={line.qty}
                  onChange={(event) => setLine(line.key, { qty: event.target.value })}
                />
              </FormField>
              {line.receipt_line_id && (
                <FormField
                  id={`il-free-${index}`}
                  label={t("invoices.freeQty")}
                  description={freeQtyOf(line) > 0 ? t("invoices.totalQty", { total: lineTotalQty(line), paid: toNumber(line.qty || "0"), free: freeQtyOf(line) }) : t("invoices.freeQtyHint")}
                >
                  <Input
                    id={`il-free-${index}`}
                    inputMode="decimal"
                    dir="ltr"
                    placeholder="0"
                    value={line.free_qty ?? ""}
                    onChange={(event) => setLine(line.key, { free_qty: event.target.value })}
                  />
                </FormField>
              )}
              <FormField
                id={`il-price-${index}`}
                label={t("docs.fields.unitPrice")}
                description={line.receipt_line_id ? <PriceVarianceNote line={line} /> : undefined}
              >
                <Input
                  id={`il-price-${index}`}
                  inputMode="decimal"
                  dir="ltr"
                  value={line.unit_price}
                  onChange={(event) => setLine(line.key, { unit_price: event.target.value })}
                />
              </FormField>
              <FormField
                id={`il-tax-${index}`}
                label={t("docs.fields.taxGroup")}
              >
                <Select
                  aria-label={t("docs.fields.taxGroup")}
                  dir={i18n.dir()}
                  value={line.tax_group_code}
                  placeholder={t("docs.pickTax")}
                  onValueChange={(tax_group_code) => setLine(line.key, { tax_group_code })}
                  options={taxOptions}
                />
              </FormField>
            </div>
          </div>
        ))}
      </section>

      {problem && <p className="type-caption text-fg-secondary">{t(problem)}</p>}

      <FormField
        id="invoice-notes"
        label={t("docs.fields.notes")}
      >
        <Textarea
          id="invoice-notes"
          rows={2}
          maxLength={500}
          value={values.notes}
          onChange={(event) => set({ notes: event.target.value })}
        />
      </FormField>
    </FormSheet>
  );
}

function PayInvoiceSheet({
  invoice,
  onOpenChange,
}: {
  invoice: InvoiceListItem;
  onOpenChange: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const pay =
    usePay();

  const showError =
    usePurErrorToast();

  const foreign =
    isForeign(invoice);

  const [
    key,
  ] =
    useState(newIdempotencyKey);

  const [
    values,
    setValues,
  ] =
    useState({ cash_account_id: "", voucher_date: todayDay(), amount: String(Number(invoice.balance)), payment_method: "", reference: "", settlement_rate: "" });

  const paying =
    usePayingAccounts({ bookId: invoice.branch_id, method: values.payment_method, direction: "payment" });

  const amount =
    moneyString(values.amount);

  const settlement =
    values.settlement_rate.trim() ? rateValue(values.settlement_rate) : null;

  const valid =
    Boolean(values.cash_account_id && amount && Number(amount) <= Number(invoice.balance) && (!values.settlement_rate.trim() || settlement));

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("payments.payTitle", { number: invoice.invoice_number })}
      description={t("payments.payDescription")}
      submitLabel={t("payments.pay")}
      submitDisabled={!valid}
      isSubmitting={pay.isPending}
      isDirty
      onSubmit={async () => {
        if (!amount) return;

        try {
          await pay.mutateAsync({
            invoiceId: invoice.id,
            key,
            body: {
              cash_account_id: values.cash_account_id,
              voucher_date: values.voucher_date,
              amount,
              ...(values.payment_method ? { payment_method: values.payment_method } : {}),
              ...(values.reference.trim() ? { reference: values.reference.trim() } : {}),
              ...(foreign && settlement ? { settlement_rate: settlement } : {}),
            },
          });
          toast.success(t("payments.paid"));
          onOpenChange();
        } catch (error) {
          showError(error);
        }
      }}
      size="sm"
    >
      <dl className="grid gap-3 sm:grid-cols-2">
        <Fact
          label={t("docs.fields.supplier")}
          value={invoice.supplier_name ?? "—"}
        />
        <Fact
          label={t("payments.invoice")}
          value={invoice.supplier_invoice_no ? `${invoice.invoice_number} · ${invoice.supplier_invoice_no}` : invoice.invoice_number}
        />
      </dl>
      <PaymentFields
        paying={paying}
        values={values}
        onChange={(patch) => setValues((current) => ({ ...current, ...patch }))}
      />
      <FormField
        id="pay-amount"
        label={t("payments.amount")}
        description={t("payments.due", { amount: Number(invoice.balance) })}
        required
      >
        <Input
          id="pay-amount"
          inputMode="decimal"
          dir="ltr"
          value={values.amount}
          onChange={(event) => setValues((current) => ({ ...current, amount: event.target.value }))}
        />
      </FormField>
      {foreign && (
        <SettlementRateField
          currency={invoice.currency_code ?? ""}
          invoiceRate={invoice.exchange_rate ?? null}
          value={values.settlement_rate}
          onChange={(settlement_rate) => setValues((current) => ({ ...current, settlement_rate }))}
        />
      )}
    </FormSheet>
  );
}

/*
 * PUR Gaps §6: paying a foreign invoice — the
 * rate of the day of payment (empty = the FX
 * table's). The gain or loss goes to its own
 * entry.
 */
function SettlementRateField({
  currency,
  invoiceRate,
  value,
  onChange,
}: {
  currency: string;
  invoiceRate: string | null;
  value: string;
  onChange: (value: string) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const invalid =
    Boolean(value.trim() && !rateValue(value));

  return (
    <FormField
      id="pay-settlement"
      label={t("gaps.fx.settlementRate", { currency })}
      description={invoiceRate ? t("gaps.fx.settlementHint", { rate: Number(invoiceRate) }) : t("gaps.fx.settlementHintNoRate")}
      error={invalid ? t("gaps.fx.badRate") : undefined}
    >
      <Input
        id="pay-settlement"
        inputMode="decimal"
        dir="ltr"
        isInvalid={invalid}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </FormField>
  );
}

function PaymentFields({
  paying,
  values,
  onChange,
}: {
  paying: PayingAccounts;
  values: { cash_account_id: string; voucher_date: string; payment_method: string; reference: string };
  onChange: (patch: Partial<{ cash_account_id: string; voucher_date: string; payment_method: string; reference: string }>) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  /*
   * 2026-11-23 §1: the method narrows "pay
   * from" (cash → 1101 boxes, the others →
   * 1102 banks), so the server never answers
   * PAYMENT_METHOD_ACCOUNT_MISMATCH.
   */
  const hint =
    usePayingAccountHint(values.payment_method, "payment");

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="pay-method"
          label={t("payments.method")}
        >
          <Select
            aria-label={t("payments.method")}
            dir={i18n.dir()}
            value={values.payment_method}
            placeholder={t("payments.pickMethod")}
            onValueChange={(payment_method) => onChange({ payment_method, cash_account_id: keepAccountFor(paying.all, values.cash_account_id, payment_method, "payment") })}
            options={PAYMENT_METHODS.map((method) => ({ value: method, label: t(`payments.methods.${method}`) }))}
          />
        </FormField>
        <FormField
          id="pay-date"
          label={t("payments.date")}
          required
        >
          <Input
            id="pay-date"
            type="date"
            value={values.voucher_date}
            onChange={(event) => onChange({ voucher_date: event.target.value })}
          />
        </FormField>
      </div>
      <FormField
        id="pay-cash"
        label={t("payments.cashAccount")}
        description={hint}
        required
      >
        <AccountPicker
          id="pay-cash"
          accounts={paying.accounts}
          value={values.cash_account_id}
          disabled={paying.isPending}
          onChange={(cash_account_id) => onChange({ cash_account_id })}
        />
      </FormField>
      <PayingAccountNotice
        problem={paying.problem}
        method={values.payment_method}
        direction="payment"
        onRetry={paying.retry}
      />
      <FormField
        id="pay-reference"
        label={t("payments.reference")}
        description={t("payments.referenceHint")}
      >
        <Input
          id="pay-reference"
          dir="ltr"
          maxLength={100}
          value={values.reference}
          onChange={(event) => onChange({ reference: event.target.value })}
        />
      </FormField>
    </>
  );
}

/*
 * Put an unallocated payment on this invoice.
 */
function AllocateSheet({
  invoice,
  onOpenChange,
}: {
  invoice: PurchaseInvoice;
  onOpenChange: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const allocate =
    useAllocate();

  const showError =
    usePurErrorToast();

  const [
    allocateKey,
  ] =
    useState(newIdempotencyKey);

  const payments =
    usePayments({ supplier_id: invoice.supplier_id, page: 1, limit: 200 });

  const open =
    (payments.data?.items ?? []).filter((payment) => payment.status === "posted" && Number(payment.unallocated_amount) > 0);

  const [
    voucherId,
    setVoucherId,
  ] =
    useState("");

  const [
    amount,
    setAmount,
  ] =
    useState("");

  const voucher =
    open.find((payment) => payment.voucher_id === voucherId);

  const money =
    moneyString(amount);

  const valid =
    Boolean(voucher && money && Number(money) <= Number(voucher.unallocated_amount) && Number(money) <= Number(invoice.balance));

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("payments.allocateTitle", { number: invoice.invoice_number })}
      description={t("payments.allocateDescription")}
      submitLabel={t("payments.allocate")}
      submitDisabled={!valid}
      isSubmitting={allocate.isPending}
      isDirty={Boolean(voucherId)}
      onSubmit={async () => {
        if (!money) return;

        try {
          await allocate.mutateAsync({ invoiceId: invoice.id, body: { cash_voucher_id: voucherId, amount: money }, key: allocateKey });
          toast.success(t("payments.allocated"));
          onOpenChange();
        } catch (error) {
          showError(error);
        }
      }}
      size="sm"
    >
      <FormField
        id="allocate-voucher"
        label={t("payments.voucher")}
        required
      >
        <Select
          aria-label={t("payments.voucher")}
          dir={i18n.dir()}
          value={voucherId}
          placeholder={open.length ? t("payments.pickVoucher") : t("payments.noVouchers")}
          disabled={!open.length}
          onValueChange={setVoucherId}
          options={open.map((payment) => ({ value: payment.voucher_id, label: `${payment.voucher_number} · ${Number(payment.unallocated_amount)}` }))}
        />
      </FormField>
      <FormField
        id="allocate-amount"
        label={t("payments.amount")}
        required
      >
        <Input
          id="allocate-amount"
          inputMode="decimal"
          dir="ltr"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
        />
      </FormField>
    </FormSheet>
  );
}

export function InvoiceDetailPage() {
  const {
    invoiceId = "",
  } =
    useParams();

  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const query =
    useInvoice(invoiceId);

  const action =
    useInvoiceAction();

  const voidPayment =
    useVoidPayment();

  const showError =
    usePurErrorToast();

  const invoice =
    query.data;

  // 2026-11: the free qty column only when a line has some.
  const hasFree =
    (invoice?.lines ?? []).some((line) => Number(line.free_qty ?? 0) > 0);

  const can = {
    create: useCan(PUR.invoiceCreate),
    post: useCan(PUR.invoicePost),
    reverse: useCan(PUR.invoiceReverse),
    override: useCan(PUR.invoiceOverride),
    pay: useCan(PUR.paymentCreate),
  };

  const canVoid =
    useCan(PUR.paymentVoid);

  const [
    dialog,
    setDialog,
  ] =
    useState<"edit" | "override" | "cancel" | "reverse" | "pay" | "allocate" | "approve" | "reject" | null>(null);

  const [
    paymentDetails,
    setPaymentDetails,
  ] =
    useState<InvoicePayment | null>(null);

  const [
    voiding,
    setVoiding,
  ] =
    useState<string | null>(null);

  const approval =
    mapApproval(invoice?.approval);

  /*
   * A foreign invoice can't take an earlier
   * payment (FX_ALLOCATE_UNSUPPORTED).
   */
  /*
   * PUR §9: an invoice goes to approval only
   * under an approval policy; otherwise submit
   * answers APPROVAL_NOT_REQUIRED and it posts
   * straight away (mode "permission"/"none").
   */
  const needsApproval =
    Boolean(approval?.requiresApproval) && approval?.mode === "policy";

  const actions =
    invoice ? invoiceActions(invoice, needsApproval, can).filter((name) => !(name === "allocate" && isForeign(invoice))) : [];

  const voidKeys =
    useRef(new Map<string, string>());

  const notFound =
    query.isError && toApiError(query.error).code === "PURCHASE_INVOICE_NOT_FOUND";

  const run =
    (kind: "match" | "submit" | "post", message: string) => {
      if (!invoice) return;

      action
        .mutateAsync({ id: invoice.id, action: kind })
        .then(() => toast.success(message))
        .catch(showError);
    };

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : notFound ? "notFound" : query.isError || !invoice ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        back={{ to: "/purchasing/invoices", label: t("invoices.title") }}
        tabsLabel={t("docs.tabsLabel")}
        header={{
          title: <span dir="ltr">{invoice?.invoice_number ?? ""}</span>,
          subtitle: invoice ? <bdi>{invoice.supplier_name ?? ""}</bdi> : undefined,
          badges: invoice ? (
            <>
              <DocStatusBadge status={invoice.status} />
              <MatchBadge status={invoice.match_status} />
              {invoice.status === "posted" && <PaidBadge status={invoice.payment_status} />}
            </>
          ) : undefined,
          actions: invoice ? (
            <div className="flex flex-wrap gap-2">
              {invoice.status === "pending_approval" && (
                <>
                  <Button onClick={() => setDialog("approve")}>{t("docs.approve")}</Button>
                  <Button
                    variant="outline"
                    onClick={() => setDialog("reject")}
                  >
                    {t("docs.reject")}
                  </Button>
                </>
              )}
              {actions.includes("post") && (
                <Button
                  isLoading={action.isPending}
                  loadingText={t("common.saving")}
                  onClick={() => run("post", t("invoices.posted", { number: invoice.invoice_number }))}
                >
                  {t("invoices.post")}
                </Button>
              )}
              {actions.includes("submit") && (
                <Button
                  isLoading={action.isPending}
                  loadingText={t("common.saving")}
                  onClick={() => run("submit", t("invoices.submitted", { number: invoice.invoice_number }))}
                >
                  {t("docs.submit")}
                </Button>
              )}
              {actions.includes("pay") && (
                <Button onClick={() => setDialog("pay")}>
                  <Banknote
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("payments.pay")}
                </Button>
              )}
              {actions.includes("allocate") && (
                <Button
                  variant="outline"
                  onClick={() => setDialog("allocate")}
                >
                  {t("payments.allocate")}
                </Button>
              )}
              {actions.includes("match") && (
                <Button
                  variant="outline"
                  isLoading={action.isPending}
                  loadingText={t("common.saving")}
                  onClick={() => run("match", t("invoices.matched"))}
                >
                  <Scale
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("invoices.runMatch")}
                </Button>
              )}
              {actions.includes("override") && invoice.match_status === "blocked" && (
                <Button
                  variant="outline"
                  onClick={() => setDialog("override")}
                >
                  {t("invoices.override")}
                </Button>
              )}
              {actions.includes("edit") && (
                <Button
                  variant="outline"
                  onClick={() => setDialog("edit")}
                >
                  {t("docs.edit")}
                </Button>
              )}
              {actions.includes("reverse") && (
                <Button
                  variant="destructive-outline"
                  onClick={() => setDialog("reverse")}
                >
                  {t("receipts.reverse")}
                </Button>
              )}
              {actions.includes("cancel") && (
                <Button
                  variant="destructive-outline"
                  onClick={() => setDialog("cancel")}
                >
                  {t("docs.cancel")}
                </Button>
              )}
              {invoice.status !== "cancelled" && <ReceiptPrintActions doc="purchasing/invoices" id={invoice.id} fileName={invoice.invoice_number} />}
            </div>
          ) : undefined,
        }}
        notices={
          invoice?.status === "blocked" ? (
            <InfoBanner
              tone="danger"
              icon={<Scale />}
              title={t("invoices.blockedTitle")}
              description={t("invoices.blockedHint")}
            />
          ) : invoice?.rejected_reason && invoice.status === "draft" ? (
            <InfoBanner
              tone="danger"
              icon={<ScrollText />}
              title={t("docs.rejectedTitle")}
              description={invoice.rejected_reason}
            />
          ) : invoice?.override_reason ? (
            <InfoBanner
              tone="warning"
              icon={<Scale />}
              title={t("invoices.overriddenTitle")}
              description={invoice.override_reason}
            />
          ) : invoice?.reverse_reason || invoice?.cancel_reason ? (
            <InfoBanner
              tone="neutral"
              icon={<ScrollText />}
              title={invoice.reverse_reason ? t("receipts.reversedTitle") : t("docs.cancelledTitle")}
              description={invoice.reverse_reason ?? invoice.cancel_reason ?? ""}
            />
          ) : undefined
        }
        tabs={
          invoice
            ? [
                {
                  value: "details",
                  label: t("docs.tabs.details"),
                  icon: (
                    <FileText
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: (
                    <div className="space-y-4">
                      <dl className="grid gap-3 sm:grid-cols-3">
                        <Fact label={t("invoices.supplierNo")} value={invoice.supplier_invoice_no} />
                        <Fact label={t("invoices.date")} value={formatDate(invoice.invoice_date, locale)} />
                        <Fact label={t("invoices.dueDate")} value={invoice.due_date ? formatDate(invoice.due_date, locale) : "—"} />
                      </dl>
                      {invoice.orders && invoice.orders.length > 0 && (
                        <p className="flex flex-wrap gap-2 type-body-sm text-fg-secondary">
                          {t("invoices.orders")}
                          {invoice.orders.map((order) => (
                            <Link
                              key={order.id}
                              dir="ltr"
                              to={`/purchasing/orders/${order.id}`}
                              className="font-semibold text-brand-primary hover:underline"
                            >
                              {order.po_number}
                            </Link>
                          ))}
                        </p>
                      )}
                      <div className="overflow-x-auto rounded-card border border-border">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>{t("docs.fields.item")}</TableHead>
                              <TableHead className="text-end">{hasFree ? t("invoices.paidQty") : t("docs.fields.qty")}</TableHead>
                              {hasFree && <TableHead className="text-end">{t("invoices.freeQty")}</TableHead>}
                              <TableHead className="text-end">{t("docs.fields.unitPrice")}</TableHead>
                              <TableHead className="text-end">{t("docs.fields.tax")}</TableHead>
                              <TableHead className="text-end">{t("docs.fields.total")}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {invoice.lines.map((line) => (
                              <TableRow key={line.id}>
                                <TableCell>
                                  <bdi>{line.item_name ?? line.description ?? line.expense_account_name ?? "—"}</bdi>
                                  {line.receipt_number && (
                                    <span
                                      dir="ltr"
                                      className="block type-caption text-fg-muted"
                                    >
                                      {line.receipt_number}
                                    </span>
                                  )}
                                </TableCell>
                                <TableCell className="text-end tabular-nums">
                                  {fmtQty(line.qty)} <span dir="ltr">{line.uom_code}</span>
                                </TableCell>
                                {hasFree && (
                                  <TableCell className="text-end tabular-nums">
                                    {Number(line.free_qty ?? 0) > 0 ? (
                                      <>
                                        {fmtQty(line.free_qty ?? "0")}
                                        <span className="block type-caption text-fg-muted">{t("invoices.totalQty", { total: Number(line.qty) + Number(line.free_qty), paid: Number(line.qty), free: Number(line.free_qty) })}</span>
                                        {line.free_cost_adjustment !== null && line.free_cost_adjustment !== undefined && Number(line.free_cost_adjustment) !== 0 && (
                                          <span className="block type-caption text-fg-muted">
                                            {t("invoices.freeCostAdjustment")} <Amount value={line.free_cost_adjustment} />
                                          </span>
                                        )}
                                      </>
                                    ) : (
                                      "—"
                                    )}
                                  </TableCell>
                                )}
                                <TableCell className="text-end"><Amount value={line.unit_price} /></TableCell>
                                <TableCell className="text-end"><Amount value={line.tax_amount} /></TableCell>
                                <TableCell className="text-end"><Amount value={line.line_total} /></TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                      {isForeign(invoice) && (
                        <InfoBanner
                          tone={invoice.exchange_rate_stale ? "warning" : "info"}
                          icon={<Wallet />}
                          title={t("gaps.fx.invoiceIn", { currency: invoice.currency_code ?? "", rate: Number(invoice.exchange_rate), date: invoice.exchange_rate_date ? formatDate(invoice.exchange_rate_date, locale) : "—" })}
                          description={[
                            t("gaps.fx.amountsInBook"),
                            invoice.original_declared_total ? t("gaps.fx.originalDeclared", { amount: Number(invoice.original_declared_total), currency: invoice.currency_code ?? "" }) : "",
                            invoice.exchange_rate_stale ? t("gaps.fx.stale") : "",
                          ].filter(Boolean).join(" ")}
                        />
                      )}
                      <dl className="ms-auto max-w-xs space-y-1 type-body-sm">
                        <Money label={t("docs.fields.subtotal")} value={invoice.subtotal} />
                        <Money label={t("docs.fields.tax")} value={invoice.tax_total} />
                        <Money label={t("docs.fields.total")} value={invoice.total} strong />
                        {invoice.declared_total !== null && <Money label={t("invoices.declared")} value={invoice.declared_total} />}
                        {invoice.declared_total_diff !== null && Number(invoice.declared_total_diff) !== 0 && <Money label={t("invoices.declaredDiff")} value={invoice.declared_total_diff} />}
                        {invoice.status === "posted" && <Money label={t("invoices.paidAmount")} value={invoice.paid_amount} />}
                        {invoice.status === "posted" && Number(invoice.credited_amount) > 0 && <Money label={t("invoices.credited")} value={invoice.credited_amount} />}
                        {invoice.status === "posted" && <Money label={t("invoices.balance")} value={invoice.balance} strong />}
                      </dl>
                      <ApprovalPath approval={approval} />
                    </div>
                  ),
                },
                {
                  value: "matching",
                  label: t("invoices.matching"),
                  icon: (
                    <FileCheck2
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: (
                    <div className="overflow-x-auto rounded-card border border-border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>{t("docs.fields.item")}</TableHead>
                            <TableHead className="text-end">{t("invoices.matchQty")}</TableHead>
                            <TableHead className="text-end">{t("invoices.matchPrice")}</TableHead>
                            <TableHead>{t("docs.fields.status")}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {invoice.match_results.map((row) => (
                            <TableRow key={row.id}>
                              <TableCell><bdi>{row.item_name ?? "—"}</bdi></TableCell>
                              <TableCell className="text-end tabular-nums">{t("invoices.matchQtyLine", { invoice: fmtQty(row.qty_invoice), received: fmtQty(row.qty_received), ordered: fmtQty(row.qty_ordered) })}</TableCell>
                              <TableCell className="text-end tabular-nums">{t("invoices.matchPriceLine", { invoice: fmtQty(row.invoice_price), order: fmtQty(row.order_price), pct: Number(row.price_variance_pct) })}</TableCell>
                              <TableCell>
                                <MatchBadge status={row.status} />
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  ),
                },
                {
                  value: "payments",
                  label: t("payments.title"),
                  count: invoice.payments.filter((payment) => !payment.voided).length,
                  hidden: invoice.status !== "posted",
                  icon: (
                    <Wallet
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: (
                    <ul className="space-y-2">
                      {invoice.payments.map((payment) => (
                        <li
                          key={payment.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-border bg-surface p-3"
                        >
                          <span>
                            <button
                              type="button"
                              dir="ltr"
                              className="rounded-sm type-body-sm font-semibold text-brand-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                              aria-label={t("payments.details.open", { number: payment.voucher_number })}
                              onClick={() => setPaymentDetails(payment)}
                            >
                              {payment.voucher_number}
                            </button>
                            <span className="ms-2 type-caption text-fg-muted">{formatDate(payment.voucher_date, locale)}</span>
                          </span>
                          <span className="flex items-center gap-2">
                            <Amount value={payment.amount} />
                            {payment.voided && <Badge variant="neutral">{t("payments.voided")}</Badge>}
                            {!payment.voided && canVoid && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setVoiding(payment.cash_voucher_id)}
                              >
                                {t("payments.void")}
                              </Button>
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ),
                },
                {
                  value: "history",
                  label: t("docs.tabs.history"),
                  icon: (
                    <History
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: <EventsList events={invoice.events} />,
                },
              ]
            : []
        }
      />

      {invoice && dialog === "edit" && (
        <InvoiceSheet
          invoice={invoice}
          onOpenChange={() => setDialog(null)}
        />
      )}
      {invoice && dialog === "pay" && (
        <PayInvoiceSheet
          invoice={invoice}
          onOpenChange={() => setDialog(null)}
        />
      )}
      {invoice && paymentDetails && (
        <PaymentDetailsSheet
          payment={invoicePaymentDetails(paymentDetails, invoice)}
          onClose={() => setPaymentDetails(null)}
        />
      )}
      {invoice && dialog === "allocate" && (
        <AllocateSheet
          invoice={invoice}
          onOpenChange={() => setDialog(null)}
        />
      )}
      {invoice && dialog === "override" && (
        <ReasonDialog
          title={t("invoices.overrideTitle", { number: invoice.invoice_number })}
          description={t("invoices.overrideDescription")}
          confirmLabel={t("invoices.override")}
          destructive={false}
          successMessage={t("invoices.overridden")}
          onOpenChange={() => setDialog(null)}
          onConfirm={(reason) => action.mutateAsync({ id: invoice.id, action: "override-match", reason })}
        />
      )}
      {invoice && dialog === "cancel" && (
        <ReasonDialog
          title={t("invoices.cancelTitle", { number: invoice.invoice_number })}
          description={t("invoices.cancelDescription")}
          confirmLabel={t("docs.cancel")}
          successMessage={t("invoices.cancelled", { number: invoice.invoice_number })}
          onOpenChange={() => setDialog(null)}
          onConfirm={(reason) => action.mutateAsync({ id: invoice.id, action: "cancel", reason })}
        />
      )}
      {invoice && dialog === "reverse" && (
        <ReasonDialog
          title={t("invoices.reverseTitle", { number: invoice.invoice_number })}
          description={t("invoices.reverseDescription")}
          confirmLabel={t("receipts.reverse")}
          successMessage={t("invoices.reversed", { number: invoice.invoice_number })}
          onOpenChange={() => setDialog(null)}
          onConfirm={(reason) => action.mutateAsync({ id: invoice.id, action: "reverse", reason })}
        />
      )}
      {invoice && (dialog === "approve" || dialog === "reject") && (
        <DecisionDialog
          key={dialog}
          documentType="pur_invoice"
          documentId={invoice.id}
          documentNumber={invoice.invoice_number}
          decision={dialog}
          onOpenChange={() => setDialog(null)}
        />
      )}
      {voiding && (
        <ReasonDialog
          title={t("payments.voidTitle")}
          description={t("payments.voidDescription")}
          confirmLabel={t("payments.void")}
          successMessage={t("payments.voidedDone")}
          onOpenChange={() => setVoiding(null)}
          onConfirm={(reason) => voidPayment.mutateAsync({ voucherId: voiding, reason, key: intentKey(voidKeys.current, voiding) })}
        />
      )}
    </>
  );
}

function Money({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex justify-between gap-4">
      <dt className={strong ? "font-semibold text-fg" : "text-fg-secondary"}>{label}</dt>
      <dd><Amount value={value} strong={strong} /></dd>
    </div>
  );
}

/*
 * ==========================================
 * SUPPLIER PAYMENTS — /purchasing/payments
 * ==========================================
 */
export function PaymentsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const canPay =
    useCan(PUR.paymentCreate);

  const canVoid =
    useCan(PUR.paymentVoid);

  const voidPayment =
    useVoidPayment();

  const voidKeys =
    useRef(new Map<string, string>());

  const list =
    useListUrlState([]);

  const query =
    usePayments({ page: list.page, limit: PAGE_SIZE });

  const [
    creating,
    setCreating,
  ] =
    useState(false);

  const [
    voiding,
    setVoiding,
  ] =
    useState<SupplierPayment | null>(null);

  const [
    details,
    setDetails,
  ] =
    useState<SupplierPayment | null>(null);

  const pageCount =
    Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));

  return (
    <>
      <ListPageTemplate
        title={t("payments.title")}
        description={t("payments.description")}
        primaryAction={
          canPay ? (
            <Button onClick={() => setCreating(true)}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("payments.add")}
            </Button>
          ) : undefined
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isEmpty={(query.data?.items.length ?? 0) === 0}
        empty={{
          icon: (
            <Wallet
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("payments.empty"),
          description: t("payments.emptyHint"),
        }}
        pagination={{ page: Math.min(list.page, pageCount), pageCount, onPageChange: list.setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("docs.fields.number")}</TableHead>
                <TableHead>{t("docs.fields.supplier")}</TableHead>
                <TableHead>{t("payments.date")}</TableHead>
                <TableHead className="text-end">{t("payments.amount")}</TableHead>
                <TableHead className="text-end">{t("payments.unallocated")}</TableHead>
                <TableHead>{t("payments.invoices")}</TableHead>
                <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(query.data?.items ?? []).map((row) => (
                <TableRow key={row.voucher_id}>
                  <TableCell>
                    <button
                      type="button"
                      dir="ltr"
                      className="font-semibold text-brand-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring rounded-sm"
                      aria-label={t("payments.details.open", { number: row.voucher_number })}
                      onClick={() => setDetails(row)}
                    >
                      {row.voucher_number}
                    </button>
                  </TableCell>
                  <TableCell><bdi>{row.supplier_name ?? "—"}</bdi></TableCell>
                  <TableCell>{formatDate(row.voucher_date, locale)}</TableCell>
                  <TableCell className="text-end"><Amount value={row.amount} /></TableCell>
                  <TableCell className="text-end">
                    <Amount value={row.unallocated_amount} />
                    {row.bounced_amount && Number(row.bounced_amount) > 0 && (
                      <Badge
                        variant="danger"
                        className="mt-1"
                      >
                        {t("gaps.payments.bounced", { amount: Number(row.bounced_amount) })}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="flex flex-wrap gap-2">
                      {row.allocations.filter((allocation) => !allocation.voided || allocation.bounced).map((allocation) => (
                        <span
                          key={allocation.id}
                          className="inline-flex flex-wrap items-center gap-1"
                        >
                          <Link
                            dir="ltr"
                            to={`/purchasing/invoices/${allocation.invoice_id}`}
                            className={allocation.bounced ? "text-fg-muted line-through hover:underline" : "text-brand-primary hover:underline"}
                          >
                            {allocation.invoice_number}
                          </Link>
                          {allocation.bounced && <Badge variant="danger">{t("gaps.payments.bouncedTag")}</Badge>}
                          {allocation.fx_diff && Number(allocation.fx_diff) !== 0 && (
                            <span className="type-caption text-fg-muted">
                              {t("gaps.payments.fxDiff", { amount: Number(allocation.fx_diff), rate: allocation.settlement_rate ? Number(allocation.settlement_rate) : "—" })}
                            </span>
                          )}
                        </span>
                      ))}
                    </span>
                  </TableCell>
                  <TableCell className="text-end">
                    {row.status === "voided" ? (
                      <Badge variant="neutral">{t("payments.voided")}</Badge>
                    ) : (
                      canVoid && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setVoiding(row)}
                        >
                          {t("payments.void")}
                        </Button>
                      )
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && <NewPaymentSheet onOpenChange={() => setCreating(false)} />}

      {details && (
        <PaymentDetailsSheet
          payment={paymentDetailsOf(details)}
          onClose={() => setDetails(null)}
        />
      )}

      {voiding && (
        <ReasonDialog
          title={t("payments.voidTitle")}
          description={t("payments.voidDescription")}
          confirmLabel={t("payments.void")}
          successMessage={t("payments.voidedDone")}
          onOpenChange={() => setVoiding(null)}
          onConfirm={(reason) => voidPayment.mutateAsync({ voucherId: voiding.voucher_id, reason, key: intentKey(voidKeys.current, voiding.voucher_id) })}
        />
      )}
    </>
  );
}

/*
 * Pay several invoices of one supplier and one
 * branch at once (MIXED_BRANCHES): the first
 * invoice with an amount fixes the branch.
 */
function NewPaymentSheet({
  onOpenChange,
}: {
  onOpenChange: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const pay =
    usePay();

  const showError =
    usePurErrorToast();

  const suppliers =
    useSuppliers({ page: 1, limit: 100 });

  const [
    key,
    setKey,
  ] =
    useState(newIdempotencyKey);

  const [
    values,
    setValues,
  ] =
    useState({ supplier_id: "", cash_account_id: "", voucher_date: todayDay(), payment_method: "", reference: "", amounts: {} as Record<string, string>, settlement_rate: "" });

  const invoices =
    useInvoices({ status: "posted", supplier_id: values.supplier_id || undefined, page: 1, limit: 200 }, Boolean(values.supplier_id));

  const open =
    (invoices.data?.items ?? []).filter((invoice) => Number(invoice.balance) > 0);

  const firstPicked =
    open.find((invoice) => (values.amounts[invoice.id] ?? "").trim());

  const firstBranch =
    firstPicked?.branch_id ?? open[0]?.branch_id ?? null;

  /*
   * One currency per payment (MIXED_CURRENCIES):
   * the first invoice with an amount fixes it.
   */
  const pickedCurrency =
    firstPicked ? currencyKey(firstPicked) : null;

  const paying =
    usePayingAccounts({ bookId: firstBranch, method: values.payment_method, direction: "payment", enabled: Boolean(firstBranch) });

  const body =
    paymentBody(firstPicked && isForeign(firstPicked) ? values : { ...values, settlement_rate: "" }, open);

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("payments.add")}
      description={t("payments.addDescription")}
      submitLabel={t("payments.pay")}
      submitDisabled={!body}
      isSubmitting={pay.isPending}
      isDirty={Boolean(values.supplier_id)}
      onSubmit={async () => {
        if (!body) return;

        try {
          await pay.mutateAsync({ body, key });
          setKey(newIdempotencyKey());
          toast.success(t("payments.paid"));
          onOpenChange();
        } catch (error) {
          showError(error);
        }
      }}
      size="md"
    >
      <FormField
        id="payment-supplier"
        label={t("docs.fields.supplier")}
        required
      >
        <Combobox
          id="payment-supplier"
          value={values.supplier_id}
          placeholder={t("docs.pickSupplier")}
          emptyLabel={t("docs.noSuppliers")}
          onValueChange={(supplier_id) => setValues((current) => ({ ...current, supplier_id, cash_account_id: "", amounts: {} }))}
          options={(suppliers.data?.items ?? []).map((supplier) => ({ value: supplier.id, label: supplier.name }))}
        />
      </FormField>

      {values.supplier_id && (
        <>
          <PaymentFields
            paying={paying}
            values={values}
            onChange={(patch) => setValues((current) => ({ ...current, ...patch }))}
          />
          {open.length === 0 ? (
            <p className="type-body-sm text-fg-secondary">{t("payments.nothingDue")}</p>
          ) : (
            <ul className="space-y-2">
              {open.map((invoice) => (
                <li
                  key={invoice.id}
                  className="flex items-center justify-between gap-3 rounded-card border border-border p-3"
                >
                  <span className="min-w-0 type-body-sm">
                    <span
                      dir="ltr"
                      className="font-semibold text-fg"
                    >
                      {invoice.invoice_number}
                    </span>
                    <span className="block type-caption text-fg-muted">{t("payments.due", { amount: Number(invoice.balance) })}</span>
                    {isForeign(invoice) && <span className="block type-caption text-fg-muted">{t("gaps.fx.inCurrency", { currency: invoice.currency_code ?? "" })}</span>}
                  </span>
                  <Input
                    aria-label={t("payments.amount")}
                    inputMode="decimal"
                    dir="ltr"
                    className="w-28"
                    disabled={Boolean((firstBranch && invoice.branch_id !== firstBranch) || (pickedCurrency !== null && currencyKey(invoice) !== pickedCurrency))}
                    value={values.amounts[invoice.id] ?? ""}
                    onChange={(event) => setValues((current) => ({ ...current, amounts: { ...current.amounts, [invoice.id]: event.target.value } }))}
                  />
                </li>
              ))}
            </ul>
          )}
          {firstPicked && isForeign(firstPicked) && (
            <SettlementRateField
              currency={firstPicked.currency_code ?? ""}
              invoiceRate={firstPicked.exchange_rate ?? null}
              value={values.settlement_rate}
              onChange={(settlement_rate) => setValues((current) => ({ ...current, settlement_rate }))}
            />
          )}
        </>
      )}
    </FormSheet>
  );
}

/*
 * ==========================================
 * ONE SUPPLIER PAYMENT
 * ==========================================
 *
 * Testing note 2026-11-23: the payment's
 * details show which account it was paid
 * from. The supplier payment doesn't carry
 * the account yet (asked of the backend,
 * 2026-11-24); until it does, the account,
 * method and reference are read from the
 * payment's own voucher — for whoever may
 * see vouchers (acc.cash-voucher.view).
 */
interface PaymentDetails {
  voucherId: string;
  number: string;
  date: string;
  supplierName: string | null;
  amount: string;
  method: string | null;
  reference: string | null;
  account: PaidFromAccount | null;
  voided: boolean;
  allocations: { id: string; invoiceId: string; invoiceNumber: string; amount: string; voided: boolean }[];
}

function paymentDetailsOf(payment: SupplierPayment): PaymentDetails {
  return {
    voucherId: payment.voucher_id,
    number: payment.voucher_number,
    date: payment.voucher_date,
    supplierName: payment.supplier_name,
    amount: payment.amount,
    method: payment.payment_method,
    reference: payment.reference,
    account: payment.cash_account ?? null,
    voided: payment.status === "voided",
    allocations: payment.allocations.map((allocation) => ({ id: allocation.id, invoiceId: allocation.invoice_id, invoiceNumber: allocation.invoice_number, amount: allocation.amount, voided: allocation.voided })),
  };
}

function invoicePaymentDetails(payment: InvoicePayment, invoice: Pick<InvoiceListItem, "supplier_name">): PaymentDetails {
  return {
    voucherId: payment.cash_voucher_id,
    number: payment.voucher_number,
    date: payment.voucher_date,
    supplierName: invoice.supplier_name,
    amount: payment.amount,
    method: payment.payment_method ?? null,
    reference: payment.reference ?? null,
    account: payment.cash_account ?? null,
    voided: payment.voided,
    allocations: [],
  };
}

function PaymentDetailsSheet({
  payment,
  onClose,
}: {
  payment: PaymentDetails;
  onClose: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const canSeeVoucher =
    useCan(ACC.voucherView);

  const needsVoucher =
    canSeeVoucher && (!payment.account || !payment.method);

  const voucher =
    useVoucher(needsVoucher ? payment.voucherId : null);

  const account =
    payment.account ?? voucher.data?.cashAccount ?? null;

  const method =
    payment.method ?? voucher.data?.method ?? null;

  const reference =
    payment.reference ?? voucher.data?.reference ?? null;

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
    >
      <SheetContent
        title={t("payments.details.title", { number: payment.number })}
        description={t("payments.details.description")}
        closeLabel={t("common.close")}
        size="sm"
      >
        <SheetBody>
          <div className="space-y-4">
            {payment.voided && <Badge variant="neutral">{t("payments.voided")}</Badge>}
            <dl className="grid gap-3 sm:grid-cols-2">
              <Fact
                label={t("docs.fields.supplier")}
                value={payment.supplierName ?? "—"}
              />
              <Fact
                label={t("payments.date")}
                value={formatDate(payment.date, locale)}
              />
              <div className="rounded-card border border-border bg-surface p-3">
                <dt className="type-caption text-fg-muted">{t("payments.amount")}</dt>
                <dd className="type-body-sm"><Amount value={payment.amount} strong /></dd>
              </div>
              <Fact
                label={t("payments.method")}
                value={method ? t(`payments.methods.${method}`, { defaultValue: method }) : "—"}
              />
              <div className="rounded-card border border-border bg-surface p-3 sm:col-span-2">
                <dt className="type-caption text-fg-muted">{t("payments.cashAccount")}</dt>
                <dd className="type-body-sm font-medium text-fg">
                  {account ? (
                    <bdi>{`${account.code} · ${account.name}`}</bdi>
                  ) : needsVoucher && voucher.isPending ? (
                    <Skeleton className="h-5 w-40" />
                  ) : (
                    <>
                      <span>—</span>
                      <span className="block type-caption text-fg-muted">{canSeeVoucher ? t("payments.details.accountUnknown") : t("payments.details.accountHidden")}</span>
                    </>
                  )}
                </dd>
              </div>
              <Fact
                label={t("payments.reference")}
                value={reference || "—"}
              />
              {voucher.data?.entryNumber && (
                <Fact
                  label={t("payments.details.entry")}
                  value={voucher.data.entryNumber}
                />
              )}
            </dl>
            {payment.allocations.length > 0 && (
              <section className="space-y-2">
                <h3 className="type-body-sm font-semibold text-fg">{t("payments.invoices")}</h3>
                <ul className="space-y-2">
                  {payment.allocations.map((allocation) => (
                    <li
                      key={allocation.id}
                      className="flex items-center justify-between gap-2 rounded-card border border-border p-3"
                    >
                      <Link
                        dir="ltr"
                        to={`/purchasing/invoices/${allocation.invoiceId}`}
                        className={allocation.voided ? "text-fg-muted line-through hover:underline" : "text-brand-primary hover:underline"}
                      >
                        {allocation.invoiceNumber}
                      </Link>
                      <Amount value={allocation.amount} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

/*
 * P2: a goods line priced away from its
 * receipt — the difference is checked against
 * the matching tolerance on save.
 */
function PriceVarianceNote({
  line,
}: {
  line: InvoiceLineValues;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const variance =
    priceVariance(line);

  if (!variance) return <>{t("invoices.priceHint")}</>;

  return (
    <span className={variance.diff > 0 ? "text-warning" : undefined}>
      {t(variance.pct === null ? "invoices.priceVarianceNoPct" : "invoices.priceVariance", { cost: fmtQty(line.receipt_cost), diff: `${variance.diff > 0 ? "+" : ""}${variance.diff}`, pct: variance.pct })}
    </span>
  );
}
