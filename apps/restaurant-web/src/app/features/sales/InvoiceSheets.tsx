import {
  useState,
} from "react";

import {
  useNavigate,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Checkbox,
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
} from "../../lib/idempotency";

import {
  currencyDecimals,
  fromUnits,
} from "../../lib/money";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  SAL,
  useAddActivity,
  useCreateCreditNote,
  useCreateInvoice,
  useUpdateInvoice,
  type Invoice,
} from "./sales-common";

import {
  useSalErrorToast,
} from "./sales-errors";

import {
  useDefaultBranch,
  useToday,
} from "./sales-hooks";

import {
  ACTIVITY_TYPES,
  activityProblem,
  creditableQty,
  creditEstimate,
  creditGoodsBody,
  creditLinesBody,
  creditPicksProblem,
  emptyInvoice,
  emptyLine,
  freeQtyOf,
  GOODS_CONDITIONS,
  invoiceBody,
  invoiceProblems,
  linesEstimate,
  numberOf,
  reasonOk,
  type ActivityType,
  type GoodsCondition,
  type InvoiceValues,
  type LineValues,
} from "./sales-logic";

import {
  BranchSelect,
  LinesEditor,
  Money,
  RevenueKeySelect,
  SalCustomerPicker,
  TaxChannelSelect,
} from "./sales-ui";

function linesOf(invoice: Invoice): LineValues[] {
  const lines = (invoice.lines ?? []).map((line) => ({
    ...emptyLine(),
    item_id: line.item_id ?? "",
    item_name: line.item_name ?? "",
    description: line.description ?? "",
    qty: String(Number(line.qty)),
    unit_price: line.unit_price != null ? String(Number(line.unit_price)) : "",
    discount_amount: line.discount_amount != null && Number(line.discount_amount) ? String(Number(line.discount_amount)) : "",
    free_qty: line.item_id ? String(freeQtyOf(line) ?? "") : "",
  }));

  return lines.length ? lines : [emptyLine()];
}

/*
 * ------------------------------------------
 * New / edit invoice (§2) — a draft only.
 * ------------------------------------------
 */
export function InvoiceFormSheet({
  invoice,
  customer,
  onClose,
}: {
  invoice?: Invoice;
  customer?: { id: string; name: string };
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/sales");
  const navigate = useNavigate();
  const showError = useSalErrorToast();
  const today = useToday();
  const defaultBranch = useDefaultBranch();
  const canOverride = useCan(SAL.creditHoldOverride);
  const create = useCreateInvoice();
  const update = useUpdateInvoice();
  const [clientId] = useState(createIdempotencyKey);
  const [customerName, setCustomerName] = useState(invoice?.customer_name ?? customer?.name ?? "");
  const [values, setValues] = useState<InvoiceValues>(() =>
    invoice
      ? {
          customer_id: invoice.customer_id,
          branch_id: invoice.branch_id,
          invoice_date: invoice.invoice_date?.slice(0, 10) ?? "",
          due_date_override_days: "",
          tax_channel: invoice.tax_channel ?? "",
          revenue_key: invoice.revenue_key ?? "",
          po_reference: invoice.po_reference ?? "",
          notes: invoice.notes ?? "",
          credit_override_reason: "",
          lines: linesOf(invoice),
        }
      : { ...emptyInvoice(defaultBranch, today), customer_id: customer?.id ?? "" },
  );
  const [tried, setTried] = useState(false);
  const problems = invoiceProblems(values);
  const shown = (key: keyof typeof problems) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const set = <K extends keyof InvoiceValues>(key: K, value: InvoiceValues[K]) => setValues({ ...values, [key]: value });

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={invoice ? t("invoices.editTitle", { number: numberOf(invoice) }) : t("invoices.newTitle")}
      description={t("invoices.formHint")}
      submitLabel={invoice ? t("common.save") : t("invoices.saveDraft")}
      isSubmitting={create.isPending || update.isPending}
      isDirty={tried || Boolean(values.customer_id && !customer) || values.lines.some((line) => line.item_id || line.description)}
      size="lg"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          if (invoice) {
            await update.mutateAsync({ id: invoice.id, body: invoiceBody(values, { create: false }) });
            toast.success(t("invoices.saved"));
            onClose();
          } else {
            const row = await create.mutateAsync(invoiceBody(values, { create: true, clientId }));

            toast.success(t("invoices.created"));
            onClose();
            navigate(`/sales/invoices/${row.id}`);
          }
        } catch (error) {
          showError(error);
        }
      }}
    >
      {!invoice && (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="inv-customer" label={t("fields.customer")} required error={shown("customer_id")}>
            <SalCustomerPicker
              id="inv-customer"
              value={values.customer_id}
              selectedLabel={customerName || undefined}
              invalid={Boolean(shown("customer_id"))}
              disabled={Boolean(customer)}
              onPick={(picked) => {
                setCustomerName(picked?.name ?? "");
                set("customer_id", picked?.id ?? "");
              }}
            />
          </FormField>
          <FormField id="inv-branch" label={t("fields.branch")} description={t("invoices.branchHint")} required error={shown("branch_id")}>
            <BranchSelect value={values.branch_id} invalid={Boolean(shown("branch_id"))} onChange={(value) => set("branch_id", value)} />
          </FormField>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="inv-date" label={t("fields.invoiceDate")} error={shown("invoice_date")}>
          <Input id="inv-date" type="date" dir="ltr" value={values.invoice_date} onChange={(event) => set("invoice_date", event.target.value)} />
        </FormField>
        <FormField id="inv-due" label={t("fields.dueDays")} description={t("invoices.dueHint")} error={shown("due_date_override_days")}>
          <Input id="inv-due" inputMode="numeric" dir="ltr" value={values.due_date_override_days} onChange={(event) => set("due_date_override_days", event.target.value)} />
        </FormField>
        <FormField id="inv-channel" label={t("fields.taxChannel")} description={t("invoices.channelHint")}>
          <TaxChannelSelect value={values.tax_channel} onChange={(value) => set("tax_channel", value)} />
        </FormField>
        <FormField id="inv-revenue" label={t("fields.revenueKey")}>
          <RevenueKeySelect value={values.revenue_key} onChange={(value) => set("revenue_key", value)} />
        </FormField>
      </div>
      <FormField id="inv-po" label={t("fields.poReference")} error={shown("po_reference")}>
        <Input id="inv-po" maxLength={100} value={values.po_reference} onChange={(event) => set("po_reference", event.target.value)} />
      </FormField>

      <LinesEditor lines={values.lines} onChange={(lines) => set("lines", lines)} tried={tried} withFreeQty />
      {shown("lines") && <p className="type-caption text-danger">{shown("lines")}</p>}
      <p className="text-end type-body-sm text-fg-secondary">
        {t("invoices.estimate")} <Money value={fromUnits(linesEstimate(values.lines))} className="font-semibold text-fg" />
      </p>

      <FormField id="inv-notes" label={t("fields.notes")} error={shown("notes")}>
        <Textarea id="inv-notes" rows={2} maxLength={1000} value={values.notes} onChange={(event) => set("notes", event.target.value)} />
      </FormField>
      {canOverride && (
        <FormField id="inv-override" label={t("fields.creditOverrideReason")} description={t("invoices.overrideHint")} error={shown("credit_override_reason")}>
          <Textarea id="inv-override" rows={2} maxLength={500} value={values.credit_override_reason} onChange={(event) => set("credit_override_reason", event.target.value)} />
        </FormField>
      )}
    </FormSheet>
  );
}

/*
 * A call, a visit or a promise to pay (§2);
 * the promise needs a date from today on.
 */
export function ActivitySheet({
  invoiceId,
  onClose,
}: {
  invoiceId: string;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/sales");
  const showError = useSalErrorToast();
  const today = useToday();
  const add = useAddActivity();
  const [type, setType] = useState<ActivityType>("call");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const problem = activityProblem(type, date, note, today);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("collection.addTitle")}
      submitLabel={t("common.save")}
      isSubmitting={add.isPending}
      isDirty={Boolean(note || date)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          await add.mutateAsync({ id: invoiceId, body: { activity_type: type, note: note.trim() || undefined, promised_pay_date: type === "promise_to_pay" ? date : undefined } });
          toast.success(t("collection.added"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="act-type" label={t("fields.activityType")} required>
        <Select aria-label={t("fields.activityType")} dir={i18n.dir()} value={type} onValueChange={(value) => setType(value as ActivityType)} options={ACTIVITY_TYPES.map((value) => ({ value, label: t(`activity.${value}`) }))} />
      </FormField>
      {type === "promise_to_pay" && (
        <FormField id="act-date" label={t("fields.promisedDate")} required error={tried && problem && problem !== "validation.max1000" ? t(problem) : undefined}>
          <Input id="act-date" type="date" dir="ltr" min={today} value={date} onChange={(event) => setDate(event.target.value)} />
        </FormField>
      )}
      <FormField id="act-note" label={t("fields.note")} error={tried && problem === "validation.max1000" ? t(problem) : undefined}>
        <Textarea id="act-note" rows={3} maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

/*
 * ------------------------------------------
 * Credit note from a posted invoice (§6)
 * ------------------------------------------
 * Quantities per line, capped by what's left;
 * amounts follow by share, rounded to the
 * invoice currency (W6 §5.2). The estimate is
 * a guide — the server's figure counts.
 */
export function CreditNoteSheet({
  invoice,
  onClose,
}: {
  invoice: Invoice;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/sales");
  const navigate = useNavigate();
  const showError = useSalErrorToast();
  const today = useToday();
  const create = useCreateCreditNote();
  const [clientId] = useState(createIdempotencyKey);
  const [reason, setReason] = useState("");
  const [date, setDate] = useState(today);
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [returned, setReturned] = useState(false);
  const [condition, setCondition] = useState<GoodsCondition>("good");
  const [tried, setTried] = useState(false);
  const lines = invoice.lines ?? [];
  const problem = creditPicksProblem(lines, picks);
  const reasonBad = !reasonOk(reason);
  const estimate = creditEstimate(lines, picks, currencyDecimals(invoice.currency_code));

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("creditNotes.newTitle", { number: numberOf(invoice) })}
      description={t("creditNotes.formHint")}
      submitLabel={t("creditNotes.create")}
      isSubmitting={create.isPending}
      isDirty={Boolean(reason) || Object.values(picks).some(Boolean)}
      size="lg"
      onSubmit={async () => {
        setTried(true);

        if (problem || reasonBad) return;

        try {
          const row = await create.mutateAsync({ invoice_id: invoice.id, reason: reason.trim(), credit_date: date || undefined, lines: creditLinesBody(picks), ...creditGoodsBody(returned, condition), client_generated_id: clientId });

          toast.success(t("creditNotes.created"));
          onClose();
          navigate(`/sales/credit-notes/${row.id}`);
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="cn-reason" label={t("fields.reason")} description={t("common.reasonHint", { min: 3, max: 500 })} required error={tried && reasonBad ? t("validation.reason3") : undefined}>
        <Textarea id="cn-reason" rows={2} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
      <FormField id="cn-date" label={t("fields.creditDate")}>
        <Input id="cn-date" type="date" dir="ltr" value={date} onChange={(event) => setDate(event.target.value)} />
      </FormField>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("fields.item")}</TableHead>
              <TableHead className="text-end">{t("creditNotes.left")}</TableHead>
              <TableHead className="w-32">{t("creditNotes.creditQty")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.map((line) => {
              const left = creditableQty(line);

              return (
                <TableRow key={line.id}>
                  <TableCell><bdi>{line.item_name || line.description || "—"}</bdi></TableCell>
                  <TableCell className="text-end tabular-nums" dir="ltr">{Number(fromUnits(left)).toLocaleString(i18n.resolvedLanguage ?? "en")}</TableCell>
                  <TableCell>
                    <Input aria-label={t("creditNotes.creditQty")} inputMode="decimal" dir="ltr" disabled={left <= 0n} value={picks[line.id] ?? ""} onChange={(event) => setPicks({ ...picks, [line.id]: event.target.value })} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {tried && problem && <p className="type-caption text-danger">{t(problem)}</p>}
      {/* Sales return: good goods go back to stock on post, damaged ones don't. */}
      <div className="space-y-3 rounded-card border border-border p-3">
        <label className="flex items-start gap-2 type-body-sm text-fg">
          <Checkbox className="mt-0.5" checked={returned} onCheckedChange={(checked) => setReturned(checked === true)} />
          <span>
            {t("creditNotes.goodsReturned")}
            <span className="block type-caption text-fg-secondary">{t("creditNotes.goodsReturnedHint")}</span>
          </span>
        </label>
        {returned && (
          <FormField id="cn-condition" label={t("creditNotes.goodsCondition")} description={condition === "good" ? t("creditNotes.conditionGoodHint") : t("creditNotes.conditionDamagedHint")}>
            <SegmentedControl aria-label={t("creditNotes.goodsCondition")} dir={i18n.dir()} value={condition} onValueChange={(value) => setCondition(value as GoodsCondition)} options={GOODS_CONDITIONS.map((value) => ({ value, label: t(`creditNotes.condition.${value}`) }))} />
          </FormField>
        )}
      </div>
      <InfoBanner tone="info" title={t("creditNotes.estimate")} description={<Money value={fromUnits(estimate)} className="font-semibold" />} />
    </FormSheet>
  );
}
