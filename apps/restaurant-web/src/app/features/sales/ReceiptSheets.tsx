import {
  useState,
} from "react";

import {
  useNavigate,
} from "react-router-dom";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  EmptyState,
  FormField,
  InfoBanner,
  Input,
  SegmentedControl,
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
  createIdempotencyKey,
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../lib/idempotency";

import {
  fromUnits,
} from "../../lib/money";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  useAllocate,
  useAutoMatch,
  useChequeAction,
  useCreatePaymentVoucher,
  useCreateReceipt,
  useInvoices,
  useReceiptAction,
  useUpdateReceipt,
  type Voucher,
} from "./sales-common";

import {
  useSalErrorToast,
} from "./sales-errors";

import {
  useDay,
  useDefaultBranch,
  useToday,
} from "./sales-hooks";

import {
  allocationProblem,
  autoAllocate,
  chequeActionProblem,
  emptyPaymentVoucher,
  emptyReceipt,
  invoiceBalance,
  numberOf,
  paymentVoucherBody,
  paymentVoucherProblems,
  receiptBody,
  receiptProblems,
  splitBody,
  splitProblem,
  unitsOf,
  type ChequeAction,
  type PaymentVoucherValues,
  type ReceiptValues,
} from "./sales-logic";

import {
  BranchSelect,
  MethodSelect,
  Money,
  SalCustomerPicker,
  VoucherTypeSelect,
} from "./sales-ui";

/*
 * Posted invoices of a customer that still
 * have money to collect.
 */
function useOpenInvoices(customerId: string, enabled = true) {
  const query = useInvoices({ customer_id: customerId, status: "posted", limit: 200 }, enabled && Boolean(customerId));
  const rows = (query.data?.items ?? []).filter((row) => row.collection_status !== "paid" && row.collection_status !== "written_off" && invoiceBalance(row) > 0n);

  return { query, rows };
}

/*
 * ------------------------------------------
 * New / edit receipt voucher (§3)
 * ------------------------------------------
 * Receipts are accepted even for blacklisted
 * or held customers. A cheque needs its
 * number, bank, drawer and due date.
 */
export function ReceiptFormSheet({
  receipt,
  customer,
  branchId,
  onClose,
}: {
  receipt?: Voucher;
  customer?: { id: string; name: string };
  branchId?: string;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/sales");
  const navigate = useNavigate();
  const showError = useSalErrorToast();
  const today = useToday();
  const defaultBranch = useDefaultBranch();
  const create = useCreateReceipt();
  const update = useUpdateReceipt();
  const [clientId] = useState(createIdempotencyKey);
  const [customerName, setCustomerName] = useState(receipt?.customer_name ?? customer?.name ?? "");
  const [values, setValues] = useState<ReceiptValues>(() =>
    receipt
      ? {
          customer_id: receipt.customer_id,
          branch_id: receipt.branch_id,
          amount: String(Number(receipt.amount)),
          payment_method: receipt.payment_method as ReceiptValues["payment_method"],
          voucher_type_code: receipt.voucher_type_code ?? "",
          voucher_date: receipt.voucher_date?.slice(0, 10) ?? "",
          reference: receipt.reference ?? "",
          notes: receipt.notes ?? "",
          cheque_no: receipt.cheque_no ?? "",
          cheque_bank: receipt.cheque_bank ?? "",
          cheque_drawer: receipt.cheque_drawer ?? "",
          cheque_due_date: receipt.cheque_due_date?.slice(0, 10) ?? "",
        }
      : emptyReceipt(branchId ?? defaultBranch, customer?.id ?? "", today),
  );
  const [tried, setTried] = useState(false);
  const problems = receiptProblems(values);
  const shown = (key: keyof ReceiptValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const set = <K extends keyof ReceiptValues>(key: K, value: ReceiptValues[K]) => setValues({ ...values, [key]: value });

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={receipt ? t("receipts.editTitle") : t("receipts.newTitle")}
      description={t("receipts.formHint")}
      submitLabel={receipt ? t("common.save") : t("receipts.saveDraft")}
      isSubmitting={create.isPending || update.isPending}
      isDirty={tried || Boolean(values.amount)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          if (receipt) {
            await update.mutateAsync({ id: receipt.id, body: receiptBody(values, { create: false }) });
            toast.success(t("receipts.saved"));
            onClose();
          } else {
            const row = await create.mutateAsync(receiptBody(values, { create: true, clientId }));

            toast.success(t("receipts.created"));
            onClose();
            navigate(`/sales/receipts/${row.id}`);
          }
        } catch (error) {
          showError(error);
        }
      }}
    >
      {!receipt && (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="rv-customer" label={t("fields.customer")} required error={shown("customer_id")}>
            <SalCustomerPicker
              id="rv-customer"
              value={values.customer_id}
              selectedLabel={customerName || undefined}
              disabled={Boolean(customer)}
              invalid={Boolean(shown("customer_id"))}
              onPick={(picked) => {
                setCustomerName(picked?.name ?? "");
                set("customer_id", picked?.id ?? "");
              }}
            />
          </FormField>
          <FormField id="rv-branch" label={t("fields.branch")} required error={shown("branch_id")}>
            <BranchSelect value={values.branch_id} invalid={Boolean(shown("branch_id"))} onChange={(value) => set("branch_id", value)} />
          </FormField>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="rv-amount" label={t("fields.amount")} required error={shown("amount")}>
          <Input id="rv-amount" inputMode="decimal" dir="ltr" value={values.amount} onChange={(event) => set("amount", event.target.value)} />
        </FormField>
        <FormField id="rv-method" label={t("fields.method")} required>
          <MethodSelect value={values.payment_method} onChange={(value) => set("payment_method", value)} />
        </FormField>
        <FormField id="rv-date" label={t("fields.date")} error={shown("voucher_date")}>
          <Input id="rv-date" type="date" dir="ltr" value={values.voucher_date} onChange={(event) => set("voucher_date", event.target.value)} />
        </FormField>
        <FormField id="rv-type" label={t("fields.voucherType")} description={t("receipts.typeHint")}>
          <VoucherTypeSelect direction="receipt" value={values.voucher_type_code} onChange={(value) => set("voucher_type_code", value)} />
        </FormField>
      </div>
      <FormField id="rv-ref" label={t("fields.reference")} error={shown("reference")}>
        <Input id="rv-ref" maxLength={100} value={values.reference} onChange={(event) => set("reference", event.target.value)} />
      </FormField>
      {values.payment_method === "cheque" && (
        <fieldset className="grid gap-3 rounded-card border border-border p-3 sm:grid-cols-2">
          <legend className="px-1 type-label text-fg">{t("receipts.chequeDetails")}</legend>
          <FormField id="rv-cheque-no" label={t("fields.chequeNo")} required error={shown("cheque_no")}>
            <Input id="rv-cheque-no" dir="ltr" maxLength={40} value={values.cheque_no} onChange={(event) => set("cheque_no", event.target.value)} />
          </FormField>
          <FormField id="rv-cheque-bank" label={t("fields.chequeBank")} required error={shown("cheque_bank")}>
            <Input id="rv-cheque-bank" maxLength={100} value={values.cheque_bank} onChange={(event) => set("cheque_bank", event.target.value)} />
          </FormField>
          <FormField id="rv-cheque-drawer" label={t("fields.chequeDrawer")} required error={shown("cheque_drawer")}>
            <Input id="rv-cheque-drawer" maxLength={150} value={values.cheque_drawer} onChange={(event) => set("cheque_drawer", event.target.value)} />
          </FormField>
          <FormField id="rv-cheque-due" label={t("fields.chequeDue")} required error={shown("cheque_due_date")}>
            <Input id="rv-cheque-due" type="date" dir="ltr" value={values.cheque_due_date} onChange={(event) => set("cheque_due_date", event.target.value)} />
          </FormField>
        </fieldset>
      )}
      <FormField id="rv-notes" label={t("fields.notes")} error={shown("notes")}>
        <Textarea id="rv-notes" rows={2} maxLength={500} value={values.notes} onChange={(event) => set("notes", event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

function OpenInvoicesTable({
  rows,
  picks,
  onPick,
  preview,
}: {
  rows: ReturnType<typeof useOpenInvoices>["rows"];
  picks?: Record<string, string>;
  onPick?: (id: string, value: string) => void;
  preview?: Record<string, bigint>;
}) {
  const { t } = useTranslation("restaurant/sales");
  const day = useDay();

  if (!rows.length) return <EmptyState title={t("allocations.noOpenInvoices")} />;

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("fields.invoice")}</TableHead>
            <TableHead>{t("fields.dueDate")}</TableHead>
            <TableHead className="text-end">{t("fields.balance")}</TableHead>
            <TableHead className={onPick ? "w-32" : "text-end"}>{t("fields.amount")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              <TableCell dir="ltr">{numberOf(row)}</TableCell>
              <TableCell>{day(row.due_date)}</TableCell>
              <TableCell className="text-end"><Money value={fromUnits(invoiceBalance(row))} /></TableCell>
              <TableCell className={onPick ? "" : "text-end"}>
                {onPick ? (
                  <Input aria-label={t("fields.amount")} inputMode="decimal" dir="ltr" value={picks?.[row.id] ?? ""} onChange={(event) => onPick(row.id, event.target.value)} />
                ) : (
                  <Money value={preview?.[row.id] != null ? fromUnits(preview[row.id] ?? 0n) : "0"} />
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/*
 * ------------------------------------------
 * Post a receipt (§3) — optionally spread it
 * over invoices: oldest due first, or by hand.
 * Only receivable (AR) voucher types allocate.
 * ------------------------------------------
 */
export function PostReceiptSheet({
  receipt,
  onClose,
}: {
  receipt: Voucher;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/sales");
  const showError = useSalErrorToast();
  const action = useReceiptAction();
  const { key, renew } = useIdempotencyKey();
  const open = useOpenInvoices(receipt.customer_id);
  const [mode, setMode] = useState<"none" | "auto" | "manual">("auto");
  const [picks, setPicks] = useState<Record<string, string>>({});
  const amount = unitsOf(receipt.amount);
  const preview = Object.fromEntries(autoAllocate(amount, open.rows.map((row) => ({ id: row.id, due_date: row.due_date, invoice_date: row.invoice_date, balance: invoiceBalance(row) }))).map((row) => [row.invoice_id, row.amount]));
  const manualRows = open.rows.map((row) => ({ invoice_id: row.id, amount: picks[row.id] ?? "", balance: invoiceBalance(row) }));
  const problem = mode === "manual" ? splitProblem(manualRows, amount) : null;

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("receipts.postTitle", { number: numberOf(receipt) === "—" ? t("receipts.draftNo") : numberOf(receipt) })}
      description={t("receipts.postHint")}
      submitLabel={t("receipts.post")}
      isSubmitting={action.isPending}
      isDirty={false}
      size="lg"
      onSubmit={async () => {
        if (problem) return;

        const body = mode === "auto" ? { auto_allocate: true } : mode === "manual" ? { allocations: splitBody(manualRows) } : {};

        try {
          await action.mutateAsync({ id: receipt.id, action: "post", body, key });
          renew();
          toast.success(t("receipts.posted"));
          onClose();
        } catch (error) {
          if (!shouldKeepIdempotencyKey(error)) renew();
          showError(error);
        }
      }}
    >
      <p className="type-body text-fg">
        {t("fields.amount")}: <Money value={receipt.amount} className="font-semibold" />
      </p>
      <SegmentedControl
        aria-label={t("receipts.allocationMode")}
        value={mode}
        onValueChange={(value: string) => setMode(value as typeof mode)}
        options={[
          { value: "auto", label: t("receipts.modeAuto") },
          { value: "manual", label: t("receipts.modeManual") },
          { value: "none", label: t("receipts.modeNone") },
        ]}
      />
      {mode === "none" ? (
        <InfoBanner tone="info" title={t("receipts.noneHint")} />
      ) : (
        <>
          <p className="type-caption text-fg-secondary">{mode === "auto" ? t("receipts.autoHint") : t("receipts.manualHint")}</p>
          <OpenInvoicesTable rows={open.rows} preview={mode === "auto" ? preview : undefined} picks={picks} onPick={mode === "manual" ? (id, value) => setPicks({ ...picks, [id]: value }) : undefined} />
          {problem && <p className="type-caption text-danger">{t(problem)}</p>}
        </>
      )}
    </FormSheet>
  );
}

/*
 * Allocate what's left of a posted receipt
 * (§5): one invoice by hand, or auto-match.
 */
export function AllocateSheet({
  receipt,
  onClose,
}: {
  receipt: Voucher;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/sales");
  const showError = useSalErrorToast();
  const allocate = useAllocate();
  const autoMatch = useAutoMatch();
  const { key, renew } = useIdempotencyKey();
  const [clientId] = useState(createIdempotencyKey);
  const open = useOpenInvoices(receipt.customer_id);
  const [mode, setMode] = useState<"auto" | "one">("auto");
  const [invoiceId, setInvoiceId] = useState("");
  const [amount, setAmount] = useState("");
  const [tried, setTried] = useState(false);
  const free = receipt.unallocated_amount != null ? unitsOf(receipt.unallocated_amount) : unitsOf(receipt.amount) - unitsOf(receipt.allocated_amount);
  const chosen = open.rows.find((row) => row.id === invoiceId);
  const problem = mode === "one" ? (!chosen ? "validation.invoice" : allocationProblem(amount, free, invoiceBalance(chosen))) : null;
  const preview = Object.fromEntries(autoAllocate(free, open.rows.map((row) => ({ id: row.id, due_date: row.due_date, invoice_date: row.invoice_date, balance: invoiceBalance(row) }))).map((row) => [row.invoice_id, row.amount]));

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("allocations.title")}
      description={t("allocations.free", { amount: fromUnits(free) })}
      submitLabel={t("allocations.allocate")}
      isSubmitting={allocate.isPending || autoMatch.isPending}
      isDirty={Boolean(amount)}
      size="lg"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          if (mode === "auto") await autoMatch.mutateAsync({ key, body: { receipt_voucher_id: receipt.id } });
          else await allocate.mutateAsync({ key, body: { receipt_voucher_id: receipt.id, invoice_id: invoiceId, allocated_amount: Number(amount.trim().replace(",", ".")), client_generated_id: clientId } });

          renew();
          toast.success(t("allocations.done"));
          onClose();
        } catch (error) {
          if (!shouldKeepIdempotencyKey(error)) renew();
          showError(error);
        }
      }}
    >
      <SegmentedControl
        aria-label={t("receipts.allocationMode")}
        value={mode}
        onValueChange={(value: string) => setMode(value as typeof mode)}
        options={[
          { value: "auto", label: t("receipts.modeAuto") },
          { value: "one", label: t("allocations.oneInvoice") },
        ]}
      />
      {mode === "auto" ? (
        <>
          <p className="type-caption text-fg-secondary">{t("receipts.autoHint")}</p>
          <OpenInvoicesTable rows={open.rows} preview={preview} />
        </>
      ) : (
        <>
          <FormField id="al-invoice" label={t("fields.invoice")} required error={tried && problem === "validation.invoice" ? t(problem) : undefined}>
            <Select
              aria-label={t("fields.invoice")}
              dir={i18n.dir()}
              value={invoiceId}
              placeholder={t("picker.invoice")}
              onValueChange={(value) => {
                setInvoiceId(value);
                const row = open.rows.find((item) => item.id === value);

                if (row && !amount) {
                  const left = invoiceBalance(row) < free ? invoiceBalance(row) : free;

                  setAmount(String(Number(fromUnits(left))));
                }
              }}
              options={open.rows.map((row) => ({ value: row.id, label: numberOf(row) }))}
            />
          </FormField>
          <FormField id="al-amount" label={t("fields.amount")} required error={tried && problem && problem !== "validation.invoice" ? t(problem) : undefined}>
            <Input id="al-amount" inputMode="decimal" dir="ltr" value={amount} onChange={(event) => setAmount(event.target.value)} />
          </FormField>
        </>
      )}
    </FormSheet>
  );
}

/*
 * A cheque step (§3): bounce and write-off
 * need a note; replace needs the new number.
 */
export function ChequeActionSheet({
  receipt,
  action,
  onClose,
}: {
  receipt: Voucher;
  action: ChequeAction;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/sales");
  const showError = useSalErrorToast();
  const run = useChequeAction();
  const [note, setNote] = useState("");
  const [replacement, setReplacement] = useState("");
  const [tried, setTried] = useState(false);
  const problem = chequeActionProblem(action, note, replacement);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t(`chequeAction.${action}`)}
      description={t(`chequeHint.${action}`)}
      submitLabel={t(`chequeAction.${action}`)}
      submitVariant={action === "bounce" || action === "write-off" ? "destructive" : "primary"}
      isSubmitting={run.isPending}
      isDirty={Boolean(note || replacement)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          await run.mutateAsync({ id: receipt.id, action, body: { note: note.trim() || undefined, replaced_by_cheque_no: action === "replace" ? replacement.trim() : undefined } });
          toast.success(t("cheque.done"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      {action === "replace" && (
        <FormField id="cq-new" label={t("fields.newChequeNo")} required error={tried && problem === "validation.chequeReplacement" ? t(problem) : undefined}>
          <Input id="cq-new" dir="ltr" maxLength={40} value={replacement} onChange={(event) => setReplacement(event.target.value)} />
        </FormField>
      )}
      <FormField id="cq-note" label={t("fields.note")} required={action === "bounce" || action === "write-off"} error={tried && problem && problem !== "validation.chequeReplacement" ? t(problem) : undefined}>
        <Textarea id="cq-note" rows={3} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
      </FormField>
      {action === "write-off" && <InfoBanner tone="warning" title={t("cheque.writeOffNote")} />}
    </FormSheet>
  );
}

/*
 * ------------------------------------------
 * New payment voucher (§4): refund, deposit
 * refund or compensation. A posted credit
 * note's balance can be refunded here.
 * ------------------------------------------
 */
export function PaymentVoucherFormSheet({
  customer,
  creditNote,
  onClose,
}: {
  customer?: { id: string; name: string };
  creditNote?: { id: string; label: string; branchId?: string | null; amount?: string | null };
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/sales");
  const navigate = useNavigate();
  const showError = useSalErrorToast();
  const today = useToday();
  const defaultBranch = useDefaultBranch();
  const create = useCreatePaymentVoucher();
  const [clientId] = useState(createIdempotencyKey);
  const [customerName, setCustomerName] = useState(customer?.name ?? "");
  const [values, setValues] = useState<PaymentVoucherValues>(() => ({
    ...emptyPaymentVoucher(creditNote?.branchId ?? defaultBranch, customer?.id ?? "", today),
    credit_note_id: creditNote?.id ?? "",
    amount: creditNote?.amount ? String(Number(creditNote.amount)) : "",
  }));
  const [tried, setTried] = useState(false);
  const problems = paymentVoucherProblems(values);
  const shown = (key: keyof PaymentVoucherValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const set = <K extends keyof PaymentVoucherValues>(key: K, value: PaymentVoucherValues[K]) => setValues({ ...values, [key]: value });

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("paymentVouchers.newTitle")}
      description={t("paymentVouchers.formHint")}
      submitLabel={t("paymentVouchers.saveDraft")}
      isSubmitting={create.isPending}
      isDirty={tried || Boolean(values.amount || values.reason)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          const row = await create.mutateAsync(paymentVoucherBody(values, clientId));

          toast.success(t("paymentVouchers.created"));
          onClose();
          navigate(`/sales/payment-vouchers/${row.id}`);
        } catch (error) {
          showError(error);
        }
      }}
    >
      {creditNote && <InfoBanner tone="info" title={t("paymentVouchers.fromCreditNote", { number: creditNote.label })} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="pv-customer" label={t("fields.customer")} required error={shown("customer_id")}>
          <SalCustomerPicker
            id="pv-customer"
            value={values.customer_id}
            selectedLabel={customerName || undefined}
            disabled={Boolean(customer)}
            invalid={Boolean(shown("customer_id"))}
            onPick={(picked) => {
              setCustomerName(picked?.name ?? "");
              set("customer_id", picked?.id ?? "");
            }}
          />
        </FormField>
        <FormField id="pv-branch" label={t("fields.branch")} required error={shown("branch_id")}>
          <BranchSelect value={values.branch_id} invalid={Boolean(shown("branch_id"))} onChange={(value) => set("branch_id", value)} />
        </FormField>
        <FormField id="pv-amount" label={t("fields.amount")} required error={shown("amount")}>
          <Input id="pv-amount" inputMode="decimal" dir="ltr" value={values.amount} onChange={(event) => set("amount", event.target.value)} />
        </FormField>
        <FormField id="pv-method" label={t("fields.method")} required>
          <MethodSelect value={values.payment_method} onChange={(value) => set("payment_method", value)} />
        </FormField>
        <FormField id="pv-date" label={t("fields.date")} error={shown("voucher_date")}>
          <Input id="pv-date" type="date" dir="ltr" value={values.voucher_date} onChange={(event) => set("voucher_date", event.target.value)} />
        </FormField>
        <FormField id="pv-type" label={t("fields.voucherType")} description={t("paymentVouchers.typeHint")}>
          <VoucherTypeSelect direction="payment" value={values.voucher_type_code} onChange={(value) => set("voucher_type_code", value)} />
        </FormField>
      </div>
      <FormField id="pv-reason" label={t("fields.reason")} description={t("common.reasonHint", { min: 3, max: 500 })} required error={shown("reason")}>
        <Textarea id="pv-reason" rows={2} maxLength={500} value={values.reason} onChange={(event) => set("reason", event.target.value)} />
      </FormField>
      <FormField id="pv-ref" label={t("fields.reference")} error={shown("reference")}>
        <Input id="pv-ref" maxLength={100} value={values.reference} onChange={(event) => set("reference", event.target.value)} />
      </FormField>
    </FormSheet>
  );
}
