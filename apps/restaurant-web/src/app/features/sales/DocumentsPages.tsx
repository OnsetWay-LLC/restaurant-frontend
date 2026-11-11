import {
  useState,
} from "react";

import {
  ClipboardList,
  FileText,
  Plus,
} from "lucide-react";

import {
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
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  Input,
  RowActionsMenu,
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
  Fact,
} from "../banking/banking-ui";

import {
  pageCount,
} from "../pos/pos-logic";

import {
  SAL,
  useCreateDocument,
  useDocument,
  useDocumentAction,
  useDocuments,
  useUpdateDocument,
  type DocServerAction,
  type SalesDocument,
} from "./sales-common";

import {
  useSalErrorToast,
} from "./sales-errors";

import {
  useBranchName,
  useDay,
  useDefaultBranch,
  useToday,
} from "./sales-hooks";

import {
  DOC_STATUSES,
  DOC_TYPES,
  documentActions,
  documentBody,
  documentProblems,
  emptyDocument,
  emptyLine,
  fromDocumentBody,
  fromDocumentProblem,
  numberOf,
  reasonOk,
  remainingQty,
  type DocAction,
  type DocumentValues,
  type LineValues,
} from "./sales-logic";

import {
  BranchSelect,
  CustomerName,
  DocNo,
  LinesEditor,
  LinesTable,
  Money,
  ReasonDialog,
  RevenueKeySelect,
  SalCustomerPicker,
  SalStatusBadge,
  StatusSelect,
  TaxChannelSelect,
  Totals,
} from "./sales-ui";

const LIMIT = 25;

/*
 * ==========================================
 * QUOTES, ORDERS, DELIVERY NOTES — /sales/documents (§7)
 * ==========================================
 *
 * Preview tax only; no entry, no stock move.
 * quote → order → delivery note → invoice.
 */
export function DocumentsPage() {
  const { t } = useTranslation("restaurant/sales");
  const day = useDay();
  const canManage = useCan(SAL.documentManage);
  const list = useListUrlState(["type", "status", "branch", "from", "to"]);
  const [creating, setCreating] = useState<"quote" | "order" | null>(null);
  const query = useDocuments({ q: list.search.trim() || undefined, doc_type: list.filters.type, status: list.filters.status, branch_id: list.filters.branch, from: list.filters.from, to: list.filters.to, page: list.page, limit: LIMIT });
  const rows = query.data?.items ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("documents.title")}
        description={t("documents.description")}
        total={query.data?.total}
        primaryAction={
          canManage ? (
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => setCreating("quote")}>
                <Plus aria-hidden="true" className="size-4" />
                {t("documents.newQuote")}
              </Button>
              <Button variant="outline" onClick={() => setCreating("order")}>
                <Plus aria-hidden="true" className="size-4" />
                {t("documents.newOrder")}
              </Button>
            </div>
          ) : undefined
        }
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("documents.search") }}
        filters={
          <>
            <StatusSelect label={t("fields.docType")} group="docType" statuses={DOC_TYPES} value={list.filters.type} onChange={(value) => list.setFilter("type", value)} />
            <StatusSelect label={t("fields.status")} statuses={DOC_STATUSES} value={list.filters.status} onChange={(value) => list.setFilter("status", value)} />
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
        empty={{ icon: <ClipboardList aria-hidden="true" className="size-6" />, title: t("documents.empty"), description: t("documents.emptyHint") }}
        pagination={{ page: list.page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: list.setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("fields.number")}</TableHead>
                <TableHead>{t("fields.docType")}</TableHead>
                <TableHead>{t("fields.customer")}</TableHead>
                <TableHead>{t("fields.date")}</TableHead>
                <TableHead>{t("fields.status")}</TableHead>
                <TableHead className="text-end">{t("fields.total")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell><DocNo to={`/sales/documents/${row.id}`}>{numberOf(row) === "—" ? t("documents.draftNo") : numberOf(row)}</DocNo></TableCell>
                  <TableCell>{t(`docType.${row.doc_type}`)}</TableCell>
                  <TableCell><CustomerName id={row.customer_id} name={row.customer_name} /></TableCell>
                  <TableCell>{day(row.doc_date)}</TableCell>
                  <TableCell><SalStatusBadge status={row.status} /></TableCell>
                  <TableCell className="text-end"><Money value={row.total ?? null} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && <DocumentFormSheet type={creating} onClose={() => setCreating(null)} />}
    </>
  );
}

function linesOf(doc: SalesDocument): LineValues[] {
  const lines = (doc.lines ?? []).map((line) => ({
    ...emptyLine(),
    item_id: line.item_id ?? "",
    item_name: line.item_name ?? "",
    description: line.description ?? "",
    qty: String(Number(line.qty)),
    unit_price: line.unit_price != null ? String(Number(line.unit_price)) : "",
    discount_amount: line.discount_amount != null && Number(line.discount_amount) ? String(Number(line.discount_amount)) : "",
  }));

  return lines.length ? lines : [emptyLine()];
}

function DocumentFormSheet({
  type,
  doc,
  onClose,
}: {
  type: "quote" | "order";
  doc?: SalesDocument;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/sales");
  const navigate = useNavigate();
  const showError = useSalErrorToast();
  const today = useToday();
  const defaultBranch = useDefaultBranch();
  const create = useCreateDocument();
  const update = useUpdateDocument();
  const [customerName, setCustomerName] = useState(doc?.customer_name ?? "");
  const [values, setValues] = useState<DocumentValues>(() =>
    doc
      ? {
          doc_type: type,
          customer_id: doc.customer_id,
          branch_id: doc.branch_id,
          doc_date: doc.doc_date?.slice(0, 10) ?? "",
          valid_until: doc.valid_until?.slice(0, 10) ?? "",
          delivery_date: doc.delivery_date?.slice(0, 10) ?? "",
          delivery_line1: String(doc.delivery_address?.line1 ?? ""),
          delivery_city: String(doc.delivery_address?.city ?? ""),
          po_reference: doc.po_reference ?? "",
          notes: doc.notes ?? "",
          tax_channel: doc.tax_channel ?? "",
          lines: linesOf(doc),
        }
      : emptyDocument(type, defaultBranch, today),
  );
  const [tried, setTried] = useState(false);
  const problems = documentProblems(values);
  const shown = (key: keyof typeof problems) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const set = <K extends keyof DocumentValues>(key: K, value: DocumentValues[K]) => setValues({ ...values, [key]: value });

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={doc ? t("documents.editTitle", { number: numberOf(doc) }) : t(type === "quote" ? "documents.newQuote" : "documents.newOrder")}
      description={t("documents.formHint")}
      submitLabel={doc ? t("common.save") : t("documents.saveDraft")}
      isSubmitting={create.isPending || update.isPending}
      isDirty={tried || Boolean(values.customer_id) || values.lines.some((line) => line.item_id || line.description)}
      size="lg"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          if (doc) {
            await update.mutateAsync({ id: doc.id, body: documentBody(values, false) });
            toast.success(t("documents.saved"));
            onClose();
          } else {
            const row = await create.mutateAsync(documentBody(values, true));

            toast.success(t("documents.created"));
            onClose();
            navigate(`/sales/documents/${row.id}`);
          }
        } catch (error) {
          showError(error);
        }
      }}
    >
      {!doc && (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="doc-customer" label={t("fields.customer")} required error={shown("customer_id")}>
            <SalCustomerPicker
              id="doc-customer"
              value={values.customer_id}
              selectedLabel={customerName || undefined}
              invalid={Boolean(shown("customer_id"))}
              onPick={(picked) => {
                setCustomerName(picked?.name ?? "");
                set("customer_id", picked?.id ?? "");
              }}
            />
          </FormField>
          <FormField id="doc-branch" label={t("fields.branch")} required error={shown("branch_id")}>
            <BranchSelect value={values.branch_id} invalid={Boolean(shown("branch_id"))} onChange={(value) => set("branch_id", value)} />
          </FormField>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="doc-date" label={t("fields.date")} error={shown("doc_date")}>
          <Input id="doc-date" type="date" dir="ltr" value={values.doc_date} onChange={(event) => set("doc_date", event.target.value)} />
        </FormField>
        {type === "quote" && (
          <FormField id="doc-valid" label={t("fields.validUntil")} required error={shown("valid_until")}>
            <Input id="doc-valid" type="date" dir="ltr" min={values.doc_date || undefined} value={values.valid_until} onChange={(event) => set("valid_until", event.target.value)} />
          </FormField>
        )}
        <FormField id="doc-delivery" label={t("fields.deliveryDate")} error={shown("delivery_date")}>
          <Input id="doc-delivery" type="date" dir="ltr" value={values.delivery_date} onChange={(event) => set("delivery_date", event.target.value)} />
        </FormField>
        <FormField id="doc-channel" label={t("fields.taxChannel")}>
          <TaxChannelSelect value={values.tax_channel} onChange={(value) => set("tax_channel", value)} />
        </FormField>
        <FormField id="doc-address" label={t("fields.deliveryAddress")}>
          <Input id="doc-address" maxLength={200} value={values.delivery_line1} onChange={(event) => set("delivery_line1", event.target.value)} />
        </FormField>
        <FormField id="doc-city" label={t("fields.city")}>
          <Input id="doc-city" maxLength={100} value={values.delivery_city} onChange={(event) => set("delivery_city", event.target.value)} />
        </FormField>
      </div>
      <FormField id="doc-po" label={t("fields.poReference")} error={shown("po_reference")}>
        <Input id="doc-po" maxLength={100} value={values.po_reference} onChange={(event) => set("po_reference", event.target.value)} />
      </FormField>
      <LinesEditor lines={values.lines} onChange={(lines) => set("lines", lines)} tried={tried} />
      {shown("lines") && <p className="type-caption text-danger">{shown("lines")}</p>}
      <FormField id="doc-notes" label={t("fields.notes")} error={shown("notes")}>
        <Textarea id="doc-notes" rows={2} maxLength={1000} value={values.notes} onChange={(event) => set("notes", event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

/*
 * Deliver or invoice part of a document: no
 * quantities = everything left (§7).
 */
function FromDocumentSheet({
  doc,
  mode,
  onClose,
}: {
  doc: SalesDocument;
  mode: "deliver" | "invoice";
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/sales");
  const navigate = useNavigate();
  const showError = useSalErrorToast();
  const today = useToday();
  const canOverride = useCan(SAL.creditHoldOverride);
  const action = useDocumentAction();
  const { key, renew } = useIdempotencyKey();
  const lines = doc.lines ?? [];
  const [picks, setPicks] = useState<Record<string, string>>(() => Object.fromEntries(lines.map((line) => [line.id, String(Number(fromUnits(remainingQty(line, mode))))])));
  const [date, setDate] = useState(today);
  const [notes, setNotes] = useState("");
  const [revenueKey, setRevenueKey] = useState("");
  const [override, setOverride] = useState("");
  const [tried, setTried] = useState(false);
  const problem = fromDocumentProblem(lines, picks, mode);
  const overrideBad = override.trim() !== "" && !reasonOk(override);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={mode === "deliver" ? t("documents.deliverTitle") : t("documents.invoiceTitle")}
      description={t("documents.fromHint")}
      submitLabel={mode === "deliver" ? t("documents.deliver") : t("documents.invoice")}
      isSubmitting={action.isPending}
      isDirty={Boolean(notes || override)}
      size="lg"
      onSubmit={async () => {
        setTried(true);

        if (problem || overrideBad) return;

        const body = fromDocumentBody(lines, picks, mode, { doc_date: date, notes });

        if (mode === "invoice") {
          if (revenueKey) body.revenue_key = revenueKey;
          if (override.trim()) body.credit_override_reason = override.trim();
        }

        try {
          const reply = await action.mutateAsync({ id: doc.id, action: mode === "deliver" ? "create-delivery-note" : "create-invoice", body, key: mode === "invoice" ? key : undefined });

          renew();
          toast.success(mode === "deliver" ? t("documents.delivered") : t("documents.invoiced"));
          onClose();

          if (reply?.id) navigate(mode === "deliver" ? `/sales/documents/${reply.id}` : `/sales/invoices/${reply.id}`);
        } catch (error) {
          if (!shouldKeepIdempotencyKey(error)) renew();
          showError(error);
        }
      }}
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("fields.item")}</TableHead>
              <TableHead className="text-end">{t("documents.left")}</TableHead>
              <TableHead className="w-32">{t("fields.qty")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.map((line) => {
              const left = remainingQty(line, mode);

              return (
                <TableRow key={line.id}>
                  <TableCell><bdi>{line.item_name || line.description || "—"}</bdi></TableCell>
                  <TableCell className="text-end tabular-nums" dir="ltr">{Number(fromUnits(left)).toLocaleString(i18n.resolvedLanguage ?? "en")}</TableCell>
                  <TableCell>
                    <Input aria-label={t("fields.qty")} inputMode="decimal" dir="ltr" disabled={left <= 0n} value={picks[line.id] ?? ""} onChange={(event) => setPicks({ ...picks, [line.id]: event.target.value })} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {tried && problem && <p className="type-caption text-danger">{t(problem)}</p>}
      <FormField id="from-date" label={t("fields.date")}>
        <Input id="from-date" type="date" dir="ltr" value={date} onChange={(event) => setDate(event.target.value)} />
      </FormField>
      {mode === "invoice" && (
        <FormField id="from-revenue" label={t("fields.revenueKey")}>
          <RevenueKeySelect value={revenueKey} onChange={setRevenueKey} />
        </FormField>
      )}
      {mode === "invoice" && canOverride && (
        <FormField id="from-override" label={t("fields.creditOverrideReason")} description={t("invoices.overrideHint")} error={tried && overrideBad ? t("validation.reason3") : undefined}>
          <Textarea id="from-override" rows={2} maxLength={500} value={override} onChange={(event) => setOverride(event.target.value)} />
        </FormField>
      )}
      <FormField id="from-notes" label={t("fields.notes")}>
        <Textarea id="from-notes" rows={2} maxLength={1000} value={notes} onChange={(event) => setNotes(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

const SIMPLE: Partial<Record<DocAction, DocServerAction>> = { send: "send", accept: "accept", reject: "reject", confirm: "confirm", convert: "convert-to-order" };

/*
 * ==========================================
 * DOCUMENT — /sales/documents/:id (§7)
 * ==========================================
 */
export function DocumentDetailPage() {
  const { t } = useTranslation("restaurant/sales");
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const day = useDay();
  const branchName = useBranchName();
  const showError = useSalErrorToast();
  const query = useDocument(id);
  const doc = query.data && !query.isPlaceholderData ? query.data : undefined;
  const action = useDocumentAction();
  const canManage = useCan(SAL.documentManage);
  const canInvoice = useCan(SAL.invoiceCreate);
  const [dialog, setDialog] = useState<"edit" | "cancel" | "deliver" | "invoice" | null>(null);
  const actions = doc ? documentActions(doc).filter((name) => (name === "invoice" ? canInvoice : canManage)) : [];
  const notFound = query.isError && toApiError(query.error).status === 404;
  const number = doc ? (numberOf(doc) === "—" ? t("documents.draftNo") : numberOf(doc)) : "";

  const run = (name: DocAction) => {
    const server = SIMPLE[name];

    if (!doc || !server) return;

    action
      .mutateAsync({ id: doc.id, action: server })
      .then((reply) => {
        toast.success(t(`documents.done.${name}`));

        if (name === "convert" && reply?.id && reply.id !== doc.id) navigate(`/sales/documents/${reply.id}`);
      })
      .catch(showError);
  };

  const primary = actions.filter((name) => name in SIMPLE);
  const menu = [
    ...(actions.includes("cancel") ? [{ id: "cancel", label: t("documents.cancel"), destructive: true, onSelect: () => setDialog("cancel") }] : []),
  ];

  return (
    <>
      <DetailPageTemplate
        status={notFound ? "notFound" : query.isError ? "error" : !doc ? "loading" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        back={{ to: "/sales/documents", label: t("documents.title") }}
        tabsLabel={t("common.tabs")}
        header={{
          title: <span dir="ltr">{number}</span>,
          subtitle: doc ? (
            <span className="flex flex-wrap items-center gap-2">
              <span>{t(`docType.${doc.doc_type}`)}</span>
              <CustomerName id={doc.customer_id} name={doc.customer_name} />
            </span>
          ) : undefined,
          status: doc ? <SalStatusBadge status={doc.status} /> : undefined,
          actions: doc ? (
            <div className="flex flex-wrap items-center gap-2">
              {primary.map((name, index) => (
                <Button key={name} variant={index === 0 && name !== "reject" ? "primary" : name === "reject" ? "destructive-outline" : "outline"} isLoading={action.isPending} onClick={() => run(name)}>
                  {t(`documents.actions.${name}`)}
                </Button>
              ))}
              {actions.includes("deliver") && <Button onClick={() => setDialog("deliver")}>{t("documents.deliver")}</Button>}
              {actions.includes("invoice") && (
                <Button variant={actions.includes("deliver") ? "outline" : "primary"} onClick={() => setDialog("invoice")}>
                  {t("documents.invoice")}
                </Button>
              )}
              {actions.includes("edit") && (
                <Button variant="outline" onClick={() => setDialog("edit")}>
                  {t("common.edit")}
                </Button>
              )}
              {menu.length > 0 && <RowActionsMenu items={menu} label={t("common.more")} dir={i18n.dir()} />}
            </div>
          ) : undefined,
        }}
        tabs={
          doc
            ? [
                {
                  value: "details",
                  label: t("tabs.details"),
                  icon: <FileText />,
                  content: (
                    <div className="space-y-5">
                      <dl className="grid gap-4 rounded-card border border-border bg-surface p-4 sm:grid-cols-3">
                        <Fact label={t("fields.branch")} value={branchName(doc.branch_id)} />
                        <Fact label={t("fields.date")} value={day(doc.doc_date)} />
                        {doc.doc_type === "quote" && <Fact label={t("fields.validUntil")} value={day(doc.valid_until)} />}
                        <Fact label={t("fields.deliveryDate")} value={day(doc.delivery_date)} />
                        <Fact label={t("fields.poReference")} value={doc.po_reference || "—"} />
                        {doc.tax_channel && <Fact label={t("fields.taxChannel")} value={t(`taxChannel.${doc.tax_channel}`)} />}
                        {doc.source_document_id && <Fact label={t("documents.source")} value={<DocNo to={`/sales/documents/${doc.source_document_id}`}>{doc.source_document_no ?? t("documents.openSource")}</DocNo>} />}
                        {doc.delivery_address?.line1 && <Fact label={t("fields.deliveryAddress")} value={[doc.delivery_address.line1, doc.delivery_address.city].filter(Boolean).join("، ")} />}
                        {doc.notes && <Fact label={t("fields.notes")} value={doc.notes} />}
                      </dl>
                      <LinesTable lines={doc.lines} />
                      <Totals
                        rows={[
                          { label: t("fields.subtotal"), value: doc.subtotal },
                          { label: t("documents.previewTax"), value: doc.tax_total },
                          { label: t("fields.total"), value: doc.total, strong: true },
                        ]}
                      />
                    </div>
                  ),
                },
              ]
            : []
        }
      />

      {doc && dialog === "edit" && doc.doc_type !== "delivery_note" && <DocumentFormSheet type={doc.doc_type} doc={doc} onClose={() => setDialog(null)} />}
      {doc && (dialog === "deliver" || dialog === "invoice") && <FromDocumentSheet doc={doc} mode={dialog} onClose={() => setDialog(null)} />}
      {doc && dialog === "cancel" && (
        <ReasonDialog
          title={t("documents.cancelTitle", { number })}
          description={t("documents.cancelHint")}
          confirmLabel={t("documents.cancel")}
          optional
          onConfirm={(reason) => action.mutateAsync({ id: doc.id, action: "cancel", body: reason ? { reason } : {} })}
          onClose={() => setDialog(null)}
          successMessage={t("documents.cancelled")}
        />
      )}
    </>
  );
}

