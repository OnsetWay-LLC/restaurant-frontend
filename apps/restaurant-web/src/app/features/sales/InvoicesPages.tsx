import {
  useState,
} from "react";

import {
  FileText,
  History,
  Plus,
  Printer,
  Receipt,
  ScrollText,
  Undo2,
} from "lucide-react";

import {
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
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
  ConfirmDialog,
  EmptyState,
  InfoBanner,
  Input,
  RowActionsMenu,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../lib/idempotency";

import {
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  EntryLink,
  Fact,
} from "../banking/banking-ui";

import {
  pageCount,
} from "../pos/pos-logic";

import {
  ActivitySheet,
  CreditNoteSheet,
  InvoiceFormSheet,
} from "./InvoiceSheets";

import {
  ReceiptFormSheet,
} from "./ReceiptSheets";

import {
  SAL,
  useCollectionActivities,
  useCreditNotes,
  useInvoice,
  useInvoiceAction,
  useInvoices,
  useSalCustomer,
  useSalSettings,
  type Invoice,
  type InvoiceServerAction,
} from "./sales-common";

import {
  useSalErrorToast,
} from "./sales-errors";

import {
  useBranchName,
  useDay,
  usePrintContext,
} from "./sales-hooks";

import {
  COLLECTION_STATUSES,
  customerNameOf,
  INVOICE_STATUSES,
  invoiceActions,
  invoiceBalance,
  nonZeroAmount,
  numberOf,
  type InvoiceAction,
} from "./sales-logic";

import {
  printInvoice,
} from "./sales-print";

import {
  SaleEinvoiceCard,
} from "../tax/einvoicing/SaleEinvoiceCard";

import {
  useSaleQr,
} from "../tax/einvoicing/ein.api";

import {
  effectiveEinvoice,
  printableQr,
  saleEinvoiceOf,
} from "../tax/einvoicing/sale-einvoice";

import {
  AllocationsTable,
  BranchSelect,
  CustomerName,
  DocNo,
  LinesTable,
  Money,
  ReasonDialog,
  SalStatusBadge,
  SellerFact,
  SellerMissingBanner,
  StatusSelect,
  Totals,
  VoidDialog,
} from "./sales-ui";

import {
  fromUnits,
} from "../../lib/money";

import {
  ReceiptPrintActions,
} from "../../lib/ReceiptPrintActions";

const LIMIT = 25;

export function InvoicesTable({
  rows,
  showCustomer = true,
}: {
  rows: readonly Invoice[];
  showCustomer?: boolean;
}) {
  const { t } = useTranslation("restaurant/sales");
  const day = useDay();
  const branchName = useBranchName();

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("fields.number")}</TableHead>
            {showCustomer && <TableHead>{t("fields.customer")}</TableHead>}
            <TableHead>{t("fields.branch")}</TableHead>
            <TableHead>{t("fields.invoiceDate")}</TableHead>
            <TableHead>{t("fields.dueDate")}</TableHead>
            <TableHead>{t("fields.status")}</TableHead>
            <TableHead className="text-end">{t("fields.total")}</TableHead>
            <TableHead className="text-end">{t("fields.balance")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              <TableCell><DocNo to={`/sales/invoices/${row.id}`}>{numberOf(row) === "—" ? t("invoices.draftNo") : numberOf(row)}</DocNo></TableCell>
              {showCustomer && <TableCell><CustomerName id={row.customer_id} name={row.customer_name} /></TableCell>}
              <TableCell>{branchName(row.branch_id)}</TableCell>
              <TableCell>{day(row.invoice_date)}</TableCell>
              <TableCell>{day(row.due_date)}</TableCell>
              <TableCell>
                <span className="flex flex-wrap gap-1">
                  <SalStatusBadge status={row.status} />
                  {row.status === "posted" && <SalStatusBadge status={row.collection_status} />}
                </span>
              </TableCell>
              <TableCell className="text-end"><Money value={row.total} /></TableCell>
              <TableCell className="text-end"><Money value={row.status === "posted" ? fromUnits(invoiceBalance(row)) : null} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/*
 * ==========================================
 * INVOICES — /sales/invoices (§2)
 * ==========================================
 */
export function InvoicesPage() {
  const { t } = useTranslation("restaurant/sales");
  const canCreate = useCan(SAL.invoiceCreate);
  const list = useListUrlState(["status", "collection", "branch", "from", "to"]);
  const [creating, setCreating] = useState(false);
  const query = useInvoices({ q: list.search.trim() || undefined, status: list.filters.status, collection_status: list.filters.collection, branch_id: list.filters.branch, from: list.filters.from, to: list.filters.to, page: list.page, limit: LIMIT });
  const rows = query.data?.items ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("invoices.title")}
        description={t("invoices.description")}
        total={query.data?.total}
        primaryAction={
          canCreate ? (
            <Button onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" className="size-4" />
              {t("invoices.add")}
            </Button>
          ) : undefined
        }
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("invoices.search") }}
        filters={
          <>
            <StatusSelect label={t("fields.status")} statuses={INVOICE_STATUSES} value={list.filters.status} onChange={(value) => list.setFilter("status", value)} />
            <StatusSelect label={t("fields.collection")} statuses={COLLECTION_STATUSES} value={list.filters.collection} onChange={(value) => list.setFilter("collection", value)} />
            <div className="sm:w-48">
              <BranchSelect value={list.filters.branch ?? ""} allLabel={t("common.allBranches")} onChange={(value) => list.setFilter("branch", value || null)} />
            </div>
            <Input aria-label={t("fields.from")} type="date" dir="ltr" className="sm:w-40" value={list.filters.from ?? ""} onChange={(event) => list.setFilter("from", event.target.value || null)} />
            <Input aria-label={t("fields.to")} type="date" dir="ltr" className="sm:w-40" value={list.filters.to ?? ""} onChange={(event) => list.setFilter("to", event.target.value || null)} />
          </>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(list.search || Object.values(list.filters).some(Boolean))}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{ icon: <FileText aria-hidden="true" className="size-6" />, title: t("invoices.empty"), description: t("invoices.emptyHint") }}
        pagination={{ page: list.page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: list.setPage }}
      >
        <InvoicesTable rows={rows} />
      </ListPageTemplate>

      {creating && <InvoiceFormSheet onClose={() => setCreating(false)} />}
    </>
  );
}

type Dialog = "edit" | "cancel" | "void" | "write_off" | "receipt" | "credit_note" | "collect" | null;

/*
 * ==========================================
 * INVOICE — /sales/invoices/:id (§2)
 * ==========================================
 *
 * draft → (pending approval) → approved →
 * posted. Posting checks the credit limit and
 * writes the entry; a posted invoice is never
 * edited — credit notes, write-off or void.
 */
export function InvoiceDetailPage() {
  const { t } = useTranslation("restaurant/sales");
  const language = i18n.resolvedLanguage ?? "en";
  const { id = "" } = useParams();
  const day = useDay();
  const branchName = useBranchName();
  const showError = useSalErrorToast();
  const printContext = usePrintContext();
  const query = useInvoice(id);
  const invoice = query.data && !query.isPlaceholderData ? query.data : undefined;
  const customer = useSalCustomer(invoice?.customer_id);
  /*
   * EIN §6: only issued invoices go to the tax
   * authority (posted, or reversed after).
   */
  const issued = invoice?.status === "posted" || invoice?.status === "reversed";
  const einvoiceField = saleEinvoiceOf(invoice?.einvoice);
  const saleQr = useSaleQr("sal_invoice", invoice?.id, issued);
  const canSettings = useCan(SAL.settingsView);
  const settings = useSalSettings(canSettings);
  const action = useInvoiceAction();
  const postKey = useIdempotencyKey();
  const [dialog, setDialog] = useState<Dialog>(null);
  const canVoidInvoice = useCan(SAL.invoiceVoid);
  const canVoidEntry = useCan(SAL.journalVoid);
  const can = {
    create: useCan(SAL.invoiceCreate),
    approve: useCan(SAL.invoiceApprove),
    post: useCan(SAL.invoicePost),
    cancel: useCan(SAL.invoiceCancel),
    void: canVoidInvoice && canVoidEntry,
    writeOff: useCan(SAL.invoiceWriteOff),
    receipt: useCan(SAL.receiptCreate),
    creditNote: useCan(SAL.creditNoteCreate),
    creditNoteView: useCan(SAL.creditNoteView),
    collect: useCan(SAL.collectionManage),
  };
  const allowed: Record<InvoiceAction, boolean> = {
    edit: can.create,
    submit: can.create,
    approve: can.approve,
    post: can.post,
    cancel: can.cancel,
    void: can.void,
    write_off: can.writeOff,
    receipt: can.receipt,
    credit_note: can.creditNote,
    collect: can.collect,
  };
  const actions = invoice ? invoiceActions(invoice, canSettings ? (settings.data?.invoice_approval_required ?? null) : null).filter((name) => allowed[name]) : [];
  const notFound = query.isError && (toApiError(query.error).status === 404 || toApiError(query.error).code === "SAL_INVOICE_NOT_FOUND");
  const number = invoice ? (numberOf(invoice) === "—" ? t("invoices.draftNo") : numberOf(invoice)) : "";
  const customerLabel = invoice ? (invoice.customer_name ?? (customer.data ? customerNameOf(customer.data, language) : "")) : "";

  const run = (name: InvoiceServerAction, message: string) => {
    if (!invoice) return;

    action
      .mutateAsync({ id: invoice.id, action: name, key: name === "post" ? postKey.key : undefined })
      .then(() => {
        if (name === "post") postKey.renew();
        toast.success(message);
      })
      .catch((error) => {
        if (name === "post" && !shouldKeepIdempotencyKey(error)) postKey.renew();
        // A stock shortage names the invoice line it hit.
        showError(error, { lines: invoice.lines });
      });
  };

  const more = invoice
    ? [
        ...(actions.includes("credit_note") ? [{ id: "credit", label: t("invoices.creditNote"), onSelect: () => setDialog("credit_note") }] : []),
        ...(actions.includes("collect") ? [{ id: "collect", label: t("collection.add"), onSelect: () => setDialog("collect") }] : []),
        ...(actions.includes("write_off") ? [{ id: "write-off", label: t("invoices.writeOff"), destructive: true, separatorBefore: true, onSelect: () => setDialog("write_off") }] : []),
        ...(actions.includes("void") ? [{ id: "void", label: t("void.action"), destructive: true, onSelect: () => setDialog("void") }] : []),
        ...(actions.includes("cancel") ? [{ id: "cancel", label: t("invoices.cancel"), destructive: true, separatorBefore: true, onSelect: () => setDialog("cancel") }] : []),
      ]
    : [];

  return (
    <>
      <DetailPageTemplate
        status={notFound ? "notFound" : query.isError ? "error" : !invoice ? "loading" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        back={{ to: "/sales/invoices", label: t("invoices.title") }}
        tabsLabel={t("common.tabs")}
        header={{
          title: <span dir="ltr">{number}</span>,
          subtitle: invoice ? <CustomerName id={invoice.customer_id} name={customerLabel} /> : undefined,
          status: invoice ? (
            <span className="flex flex-wrap gap-1.5">
              <SalStatusBadge status={invoice.status} />
              {invoice.status === "posted" && <SalStatusBadge status={invoice.collection_status} />}
            </span>
          ) : undefined,
          actions: invoice ? (
            <div className="flex flex-wrap items-center gap-2">
              {actions.includes("approve") && (
                <Button isLoading={action.isPending} onClick={() => run("approve", t("invoices.approved"))}>
                  {t("invoices.approve")}
                </Button>
              )}
              {actions.includes("post") && (
                <Button isLoading={action.isPending} onClick={() => run("post", t("invoices.posted"))}>
                  {t("invoices.post")}
                </Button>
              )}
              {actions.includes("submit") && (
                <Button variant={actions.includes("post") ? "outline" : "primary"} isLoading={action.isPending} onClick={() => run("submit", t("invoices.submitted"))}>
                  {t("invoices.submit")}
                </Button>
              )}
              {actions.includes("receipt") && (
                <Button onClick={() => setDialog("receipt")}>
                  <Receipt aria-hidden="true" className="size-4" />
                  {t("receipts.add")}
                </Button>
              )}
              {actions.includes("edit") && (
                <Button variant="outline" onClick={() => setDialog("edit")}>
                  {t("common.edit")}
                </Button>
              )}
              {/* X5 §1: an issued invoice prints from the server (72 mm / A4 / PDF); a draft keeps the page print. */}
              {issued ? (
                <ReceiptPrintActions doc="sales/invoices" id={invoice.id} fileName={number} />
              ) : (
                <Button variant="outline" onClick={() => printInvoice(invoice, customer.data, printContext({ branchId: invoice.branch_id, customerName: customerLabel }), printableQr(effectiveEinvoice(einvoiceField, saleQr.data)))}>
                  <Printer aria-hidden="true" className="size-4" />
                  {t("common.print")}
                </Button>
              )}
              {more.length > 0 && <RowActionsMenu items={more} label={t("common.more")} dir={i18n.dir()} />}
            </div>
          ) : undefined,
        }}
        notices={
          invoice ? (
            <div className="space-y-3">
              {invoice.status === "draft" && settings.data?.invoice_approval_required && <InfoBanner tone="info" title={t("invoices.approvalNeeded")} />}
              {invoice.seller?.source === "missing" && <SellerMissingBanner />}
              {invoice.collection_status === "overdue" && <InfoBanner tone="danger" title={t("invoices.overdueNotice", { date: day(invoice.due_date) })} />}
              {(invoice.void_reason || invoice.cancel_reason || invoice.write_off_reason) && (
                <InfoBanner tone="neutral" icon={<ScrollText aria-hidden="true" className="size-4" />} title={invoice.void_reason ? t("invoices.voidedNotice") : invoice.write_off_reason ? t("invoices.writtenOffNotice") : t("invoices.cancelledNotice")} description={invoice.void_reason ?? invoice.write_off_reason ?? invoice.cancel_reason ?? undefined} />
              )}
            </div>
          ) : undefined
        }
        tabs={
          invoice
            ? [
                {
                  value: "details",
                  label: t("tabs.details"),
                  icon: <FileText />,
                  content: (
                    <div className="space-y-5">
                      <dl className="grid gap-4 rounded-card border border-border bg-surface p-4 sm:grid-cols-3">
                        <Fact label={t("fields.branch")} value={branchName(invoice.branch_id)} />
                        <SellerFact seller={invoice.seller} />
                        <Fact label={t("fields.invoiceDate")} value={day(invoice.invoice_date)} />
                        <Fact label={t("fields.dueDate")} value={day(invoice.due_date)} />
                        <Fact label={t("fields.poReference")} value={invoice.po_reference || "—"} />
                        <Fact label={t("fields.taxChannel")} value={invoice.tax_channel ? t(`taxChannel.${invoice.tax_channel}`) : "—"} />
                        <Fact label={t("fields.currency")} value={invoice.currency_code ?? "—"} />
                        {invoice.journal_entry_id !== undefined && <Fact label={t("fields.entry")} value={<EntryLink id={invoice.journal_entry_id} />} />}
                        {invoice.notes && <Fact label={t("fields.notes")} value={invoice.notes} />}
                      </dl>
                      <LinesTable lines={invoice.lines} />
                      <Totals
                        rows={[
                          { label: t("fields.subtotal"), value: invoice.subtotal },
                          { label: t("fields.discount"), value: invoice.discount_total },
                          { label: t("fields.serviceCharge"), value: invoice.service_charge },
                          { label: t("fields.tax"), value: invoice.tax_total },
                          { label: t("fields.specialTaxIncluded"), value: nonZeroAmount(invoice.special_tax_amount) },
                          { label: t("fields.total"), value: invoice.total, strong: true },
                          { label: t("fields.paid"), value: invoice.paid_amount },
                          { label: t("fields.credited"), value: invoice.credited_amount },
                          { label: t("fields.balance"), value: invoice.status === "posted" ? fromUnits(invoiceBalance(invoice)) : null, strong: true },
                        ]}
                      />
                      {issued && <SaleEinvoiceCard sourceType="sal_invoice" sourceId={invoice.id} field={einvoiceField} fallbackStatus={invoice.e_invoice_status} />}
                    </div>
                  ),
                },
                { value: "allocations", label: t("tabs.allocations"), icon: <Receipt />, hidden: invoice.status !== "posted" && invoice.status !== "reversed", content: <AllocationsTable invoiceId={invoice.id} /> },
                { value: "credit-notes", label: t("tabs.creditNotes"), icon: <Undo2 />, hidden: !can.creditNoteView || invoice.status !== "posted", content: <InvoiceCreditNotes invoiceId={invoice.id} /> },
                { value: "collection", label: t("tabs.collection"), icon: <History />, hidden: !can.collect || invoice.status !== "posted", content: <ActivitiesList invoiceId={invoice.id} onAdd={() => setDialog("collect")} /> },
              ]
            : []
        }
      />

      {invoice && dialog === "edit" && <InvoiceFormSheet invoice={invoice} onClose={() => setDialog(null)} />}
      {invoice && dialog === "receipt" && <ReceiptFormSheet customer={{ id: invoice.customer_id, name: customerLabel }} branchId={invoice.branch_id} onClose={() => setDialog(null)} />}
      {invoice && dialog === "credit_note" && <CreditNoteSheet invoice={invoice} onClose={() => setDialog(null)} />}
      {invoice && dialog === "collect" && <ActivitySheet invoiceId={invoice.id} onClose={() => setDialog(null)} />}
      {invoice && dialog === "cancel" && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDialog(null)}
          title={t("invoices.cancelTitle", { number })}
          description={t("invoices.cancelHint")}
          cancelLabel={t("common.back")}
          confirmLabel={t("invoices.cancel")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await action.mutateAsync({ id: invoice.id, action: "cancel" });
            toast.success(t("invoices.cancelled"));
            setDialog(null);
          }}
          onConfirmError={showError}
        />
      )}
      {invoice && dialog === "void" && (
        <VoidDialog title={t("invoices.voidTitle", { number })} description={`${t("invoices.voidHint")} ${t("invoices.voidStockNote")}`} onConfirm={(body) => action.mutateAsync({ id: invoice.id, action: "void", body })} onClose={() => setDialog(null)} successMessage={t("invoices.voided")} />
      )}
      {invoice && dialog === "write_off" && (
        <ReasonDialog
          title={t("invoices.writeOffTitle", { number })}
          description={t("invoices.writeOffHint")}
          confirmLabel={t("invoices.writeOff")}
          min={20}
          onConfirm={(reason) => action.mutateAsync({ id: invoice.id, action: "write-off", body: { reason } })}
          onClose={() => setDialog(null)}
          successMessage={t("invoices.writtenOff")}
        />
      )}
    </>
  );
}

function InvoiceCreditNotes({
  invoiceId,
}: {
  invoiceId: string;
}) {
  const { t } = useTranslation("restaurant/sales");
  const day = useDay();
  const query = useCreditNotes({ invoice_id: invoiceId, limit: 100 });
  const rows = query.data?.items ?? [];

  if (!rows.length) return <EmptyState title={query.isPending ? t("common.loading") : t("creditNotes.emptyForInvoice")} />;

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("fields.number")}</TableHead>
            <TableHead>{t("fields.date")}</TableHead>
            <TableHead>{t("fields.status")}</TableHead>
            <TableHead className="text-end">{t("fields.total")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              <TableCell><DocNo to={`/sales/credit-notes/${row.id}`}>{numberOf(row) === "—" ? t("creditNotes.draftNo") : numberOf(row)}</DocNo></TableCell>
              <TableCell>{day(row.credit_date)}</TableCell>
              <TableCell><SalStatusBadge status={row.status} /></TableCell>
              <TableCell className="text-end"><Money value={row.total} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function ActivitiesList({
  invoiceId,
  onAdd,
}: {
  invoiceId: string;
  onAdd: () => void;
}) {
  const { t } = useTranslation("restaurant/sales");
  const language = i18n.resolvedLanguage ?? "en";
  const day = useDay();
  const query = useCollectionActivities(invoiceId);
  const rows = query.data ?? [];

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={onAdd}>
          <Plus aria-hidden="true" className="size-4" />
          {t("collection.add")}
        </Button>
      </div>
      {rows.length === 0 ? (
        <EmptyState icon={<History aria-hidden="true" className="size-6" />} title={query.isPending ? t("common.loading") : t("collection.empty")} />
      ) : (
        <ol className="space-y-2">
          {rows.map((row) => (
            <li key={row.id} className="rounded-card border border-border bg-surface p-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={row.activity_type === "promise_to_pay" ? "warning" : "neutral"}>{t(`activity.${row.activity_type}`)}</Badge>
                {row.promised_pay_date && <span className="type-body-sm text-fg">{t("collection.promisedOn", { date: day(row.promised_pay_date) })}</span>}
              </div>
              {row.note && <p className="mt-1 type-body-sm text-fg-secondary">{row.note}</p>}
              <p className="mt-1 type-caption text-fg-muted">
                {row.created_by_name ? <bdi>{row.created_by_name}</bdi> : null}
                {row.created_by_name ? " · " : null}
                {formatDateTime(row.created_at, language)}
              </p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
