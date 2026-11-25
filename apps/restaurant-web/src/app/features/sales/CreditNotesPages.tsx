import {
  useState,
} from "react";

import {
  FileText,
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
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  EmptyState,
  FormField,
  Input,
  Select,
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
  fromUnits,
} from "../../lib/money";

import {
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  FormSheet,
} from "../../templates/FormSheet";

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
  PaymentVoucherFormSheet,
} from "./ReceiptSheets";

import {
  SAL,
  useCreditNote,
  useCreditNoteAction,
  useCreditNotes,
  useInvoices,
  type CreditNote,
} from "./sales-common";

import {
  useSalErrorToast,
} from "./sales-errors";

import {
  useBranchName,
  useDay,
} from "./sales-hooks";

import {
  allocationProblem,
  amountOf,
  CREDIT_NOTE_STATUSES,
  creditNoteActions,
  goodsReturnKey,
  invoiceBalance,
  nonZeroAmount,
  numberOf,
  unitsOf,
} from "./sales-logic";

import {
  BranchSelect,
  CustomerName,
  DocNo,
  Money,
  SalStatusBadge,
  SellerFact,
  SellerMissingBanner,
  StatusSelect,
} from "./sales-ui";

import {
  ReceiptPrintActions,
} from "../../lib/ReceiptPrintActions";

const LIMIT = 25;

/*
 * ==========================================
 * CREDIT NOTES — /sales/credit-notes (§6)
 * ==========================================
 *
 * Made from a posted invoice (its page). Here:
 * the list, post, and spending what's left.
 */
export function CreditNotesPage() {
  const { t } = useTranslation("restaurant/sales");
  const day = useDay();
  const list = useListUrlState(["status", "branch", "from", "to"]);
  const query = useCreditNotes({ q: list.search.trim() || undefined, status: list.filters.status, branch_id: list.filters.branch, from: list.filters.from, to: list.filters.to, page: list.page, limit: LIMIT });
  const rows = query.data?.items ?? [];

  return (
    <ListPageTemplate
      title={t("creditNotes.title")}
      description={t("creditNotes.description")}
      total={query.data?.total}
      search={{ value: list.search, onChange: list.setSearch, placeholder: t("creditNotes.search") }}
      filters={
        <>
          <StatusSelect label={t("fields.status")} statuses={CREDIT_NOTE_STATUSES} value={list.filters.status} onChange={(value) => list.setFilter("status", value)} />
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
      empty={{ icon: <Undo2 aria-hidden="true" className="size-6" />, title: t("creditNotes.empty"), description: t("creditNotes.emptyHint") }}
      pagination={{ page: list.page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: list.setPage }}
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("fields.number")}</TableHead>
              <TableHead>{t("fields.customer")}</TableHead>
              <TableHead>{t("fields.invoice")}</TableHead>
              <TableHead>{t("fields.date")}</TableHead>
              <TableHead>{t("fields.status")}</TableHead>
              <TableHead className="text-end">{t("fields.total")}</TableHead>
              <TableHead className="text-end">{t("fields.creditLeft")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell><DocNo to={`/sales/credit-notes/${row.id}`}>{numberOf(row) === "—" ? t("creditNotes.draftNo") : numberOf(row)}</DocNo></TableCell>
                <TableCell><CustomerName id={row.customer_id} name={row.customer_name} /></TableCell>
                <TableCell>{row.invoice_no ? <DocNo to={`/sales/invoices/${row.invoice_id}`}>{row.invoice_no}</DocNo> : "—"}</TableCell>
                <TableCell>{day(row.credit_date)}</TableCell>
                <TableCell><SalStatusBadge status={row.status} /></TableCell>
                <TableCell className="text-end"><Money value={row.total} /></TableCell>
                <TableCell className="text-end"><Money value={row.status === "posted" ? (row.available_credit ?? null) : null} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </ListPageTemplate>
  );
}

/*
 * Move what's left of a posted note to another
 * open invoice of the same customer (§6).
 */
function ApplySheet({
  note,
  onClose,
}: {
  note: CreditNote;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/sales");
  const showError = useSalErrorToast();
  const action = useCreditNoteAction();
  const { key, renew } = useIdempotencyKey();
  const invoices = useInvoices({ customer_id: note.customer_id, status: "posted", limit: 200 });
  const open = (invoices.data?.items ?? []).filter((row) => invoiceBalance(row) > 0n && row.collection_status !== "written_off");
  const [invoiceId, setInvoiceId] = useState("");
  const [amount, setAmount] = useState("");
  const [tried, setTried] = useState(false);
  const chosen = open.find((row) => row.id === invoiceId);
  const left = unitsOf(note.available_credit);
  const problem = !chosen ? "validation.invoice" : allocationProblem(amount, left, invoiceBalance(chosen));

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("creditNotes.applyTitle")}
      description={t("creditNotes.applyHint", { amount: fromUnits(left) })}
      submitLabel={t("creditNotes.apply")}
      isSubmitting={action.isPending}
      isDirty={Boolean(amount)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          await action.mutateAsync({ id: note.id, action: "apply", key, body: { invoice_id: invoiceId, amount: amountOf(amount) } });
          renew();
          toast.success(t("creditNotes.applied"));
          onClose();
        } catch (error) {
          if (!shouldKeepIdempotencyKey(error)) renew();
          showError(error);
        }
      }}
    >
      {open.length === 0 ? (
        <EmptyState title={t("allocations.noOpenInvoices")} />
      ) : (
        <>
          <FormField id="cn-apply-invoice" label={t("fields.invoice")} required error={tried && problem === "validation.invoice" ? t(problem) : undefined}>
            <Select aria-label={t("fields.invoice")} dir={i18n.dir()} value={invoiceId} placeholder={t("picker.invoice")} onValueChange={setInvoiceId} options={open.map((row) => ({ value: row.id, label: numberOf(row) }))} />
          </FormField>
          <FormField id="cn-apply-amount" label={t("fields.amount")} required error={tried && problem && problem !== "validation.invoice" ? t(problem) : undefined}>
            <Input id="cn-apply-amount" inputMode="decimal" dir="ltr" value={amount} onChange={(event) => setAmount(event.target.value)} />
          </FormField>
        </>
      )}
    </FormSheet>
  );
}

/*
 * ==========================================
 * CREDIT NOTE — /sales/credit-notes/:id (§6)
 * ==========================================
 */
export function CreditNoteDetailPage() {
  const { t } = useTranslation("restaurant/sales");
  const { id = "" } = useParams();
  const day = useDay();
  const branchName = useBranchName();
  const showError = useSalErrorToast();
  const query = useCreditNote(id);
  const note = query.data && !query.isPlaceholderData ? query.data : undefined;
  const action = useCreditNoteAction();
  const postKey = useIdempotencyKey();
  const canCreate = useCan(SAL.creditNoteCreate);
  const canApprove = useCan(SAL.creditNoteApprove);
  const canRefund = useCan(SAL.paymentCreate);
  const [dialog, setDialog] = useState<"cancel" | "apply" | "refund" | null>(null);
  const allowed = { post: canApprove, cancel: canCreate, apply: canApprove, refund: canRefund };
  const actions = note ? creditNoteActions(note).filter((name) => allowed[name]) : [];
  const notFound = query.isError && toApiError(query.error).status === 404;
  const number = note ? (numberOf(note) === "—" ? t("creditNotes.draftNo") : numberOf(note)) : "";

  const post = () => {
    if (!note) return;

    action
      .mutateAsync({ id: note.id, action: "post", key: postKey.key })
      .then(() => {
        postKey.renew();
        toast.success(t("creditNotes.posted"));
      })
      .catch((error) => {
        if (!shouldKeepIdempotencyKey(error)) postKey.renew();
        showError(error);
      });
  };

  return (
    <>
      <DetailPageTemplate
        status={notFound ? "notFound" : query.isError ? "error" : !note ? "loading" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        back={{ to: "/sales/credit-notes", label: t("creditNotes.title") }}
        tabsLabel={t("common.tabs")}
        header={{
          title: <span dir="ltr">{number}</span>,
          subtitle: note ? <CustomerName id={note.customer_id} name={note.customer_name} /> : undefined,
          status: note ? <SalStatusBadge status={note.status} /> : undefined,
          actions: note ? (
            <div className="flex flex-wrap items-center gap-2">
              {actions.includes("post") && (
                <Button isLoading={action.isPending} onClick={post}>
                  {t("creditNotes.post")}
                </Button>
              )}
              {actions.includes("apply") && <Button onClick={() => setDialog("apply")}>{t("creditNotes.apply")}</Button>}
              {actions.includes("refund") && (
                <Button variant="outline" onClick={() => setDialog("refund")}>
                  {t("creditNotes.refund")}
                </Button>
              )}
              {actions.includes("cancel") && (
                <Button variant="destructive-outline" onClick={() => setDialog("cancel")}>
                  {t("creditNotes.cancel")}
                </Button>
              )}
              {note.status !== "draft" && note.status !== "cancelled" && <ReceiptPrintActions doc="sales/credit-notes" id={note.id} fileName={number} />}
            </div>
          ) : undefined,
        }}
        notices={note?.seller?.source === "missing" && note.status === "draft" ? <SellerMissingBanner /> : undefined}
        tabs={
          note
            ? [
                {
                  value: "details",
                  label: t("tabs.details"),
                  icon: <FileText />,
                  content: (
                    <div className="space-y-5">
                      <dl className="grid gap-4 rounded-card border border-border bg-surface p-4 sm:grid-cols-3">
                        <Fact label={t("fields.invoice")} value={<DocNo to={`/sales/invoices/${note.invoice_id}`}>{note.invoice_no ?? t("allocations.openInvoice")}</DocNo>} />
                        <Fact label={t("fields.date")} value={day(note.credit_date)} />
                        <Fact label={t("fields.branch")} value={branchName(note.branch_id)} />
                        <SellerFact seller={note.seller} />
                        <Fact label={t("fields.total")} value={<Money value={note.total} className="font-semibold" />} />
                        {nonZeroAmount(note.special_tax_amount) && <Fact label={t("fields.specialTaxIncluded")} value={<Money value={note.special_tax_amount} />} />}
                        {note.applied_amount != null && <Fact label={t("fields.applied")} value={<Money value={note.applied_amount} />} />}
                        {note.refunded_amount != null && <Fact label={t("fields.refunded")} value={<Money value={note.refunded_amount} />} />}
                        {note.available_credit != null && <Fact label={t("fields.creditLeft")} value={<Money value={note.available_credit} />} />}
                        {note.journal_entry_id !== undefined && <Fact label={t("fields.entry")} value={<EntryLink id={note.journal_entry_id} />} />}
                        {goodsReturnKey(note) && <Fact label={t("creditNotes.goodsReturned")} value={t(goodsReturnKey(note) ?? "")} />}
                        <Fact label={t("fields.reason")} value={note.reason} />
                      </dl>
                      {note.lines?.length ? (
                        <div className="overflow-x-auto">
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>{t("fields.item")}</TableHead>
                                <TableHead className="text-end">{t("fields.qty")}</TableHead>
                                <TableHead className="text-end">{t("fields.amount")}</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {note.lines.map((line, index) => (
                                <TableRow key={line.id ?? `${line.invoice_line_id}-${index}`}>
                                  <TableCell><bdi>{line.item_name || line.description || "—"}</bdi></TableCell>
                                  <TableCell className="text-end tabular-nums" dir="ltr">{Number(line.qty).toLocaleString(i18n.resolvedLanguage ?? "en")}</TableCell>
                                  <TableCell className="text-end">
                                    <Money value={line.amount ?? null} />
                                    {nonZeroAmount(line.line_special_tax_amount) && (
                                      <span className="block type-caption text-fg-secondary">
                                        {t("fields.specialTax")} <Money value={line.line_special_tax_amount} />
                                      </span>
                                    )}
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      ) : null}
                    </div>
                  ),
                },
              ]
            : []
        }
      />

      {note && dialog === "apply" && <ApplySheet note={note} onClose={() => setDialog(null)} />}
      {note && dialog === "refund" && (
        <PaymentVoucherFormSheet customer={{ id: note.customer_id, name: note.customer_name ?? "" }} creditNote={{ id: note.id, label: number, branchId: note.branch_id, amount: note.available_credit }} onClose={() => setDialog(null)} />
      )}
      {note && dialog === "cancel" && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDialog(null)}
          title={t("creditNotes.cancelTitle", { number })}
          description={t("creditNotes.cancelHint")}
          cancelLabel={t("common.back")}
          confirmLabel={t("creditNotes.cancel")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await action.mutateAsync({ id: note.id, action: "cancel" });
            toast.success(t("creditNotes.cancelled"));
            setDialog(null);
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
