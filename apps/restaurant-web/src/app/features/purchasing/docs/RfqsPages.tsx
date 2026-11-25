import {
  BarcodeScanBox,
} from "../barcodes/BarcodeScanBox";

import {
  addScannedLine,
} from "../barcodes/pur-barcodes";

import {
  useEffect,
  useState,
} from "react";

import {
  Controller,
  type UseFormReturn,
} from "react-hook-form";

import {
  Download,
  FileSearch,
  FileText,
  History,
  Mail,
  Paperclip,
  Plus,
  RotateCw,
  Scale,
  ScrollText,
  Send,
  Star,
} from "lucide-react";

import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useCan,
} from "@onsetway/access-control";

import {
  fieldErrorText,
  useErrorToast,
  useServerForm,
} from "@onsetway/app-kit";

import {
  formatDate,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  formatFileSize,
  Button,
  Checkbox,
  FormField,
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
  Amount,
} from "../../accounting/components/accounting-ui";

import {
  useTaxGroups,
} from "../../tax/tax.queries";

import {
  PUR,
} from "../purchasing-permissions";

import {
  useSuppliers,
} from "../suppliers/suppliers.queries";

import {
  duplicateLines,
  emptyLine,
  fmtQty,
  RFQ_STATUSES,
  type LineValues,
} from "./doc-common";

import {
  DocLinesEditor,
  DocStatusBadge,
  EventsList,
  ReasonDialog,
  StatusFilter,
  WarehouseSelect,
} from "./doc-ui";

import {
  useRequest,
} from "./requests";

import {
  Fact,
} from "./RequestsPages";

import {
  awardLinesBody,
  downloadRfqFile,
  quoteBody,
  rfqActions,
  rfqBody,
  rfqSchema,
  undecidedLines,
  useAwardLines,
  useAwardQuote,
  useRecordQuote,
  useResendRfq,
  useRfq,
  useRfqAction,
  useRfqComparison,
  useRfqs,
  useSaveRfq,
  type EmailStatus,
  type QuoteValues,
  type Rfq,
  type RfqQuote,
  type RfqValues,
  emailErrorKey,
} from "./rfqs";

const PAGE_SIZE = 25;

const EMAIL_TONE: Record<EmailStatus, "neutral" | "info" | "danger" | "primary" | "success"> = {
  not_sent: "neutral",
  sent: "info",
  failed: "danger",
  viewed: "primary",
  responded: "success",
  no_response: "danger",
};

/*
 * ==========================================
 * QUOTATION REQUESTS — /purchasing/rfqs
 * ==========================================
 *
 * ?from_request=<id> opens the form with the
 * request's warehouse and lines.
 */
export function RfqsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const canManage =
    useCan(PUR.rfqManage);

  const list =
    useListUrlState(["status"]);

  const [
    params,
    setParams,
  ] =
    useSearchParams();

  const fromRequest =
    params.get("from_request");

  const query =
    useRfqs({ status: list.filters.status ?? undefined, search: list.search || undefined, page: list.page, limit: PAGE_SIZE });

  const [
    creating,
    setCreating,
  ] =
    useState(false);

  const pageCount =
    Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));

  const closeForm =
    () => {
      setCreating(false);

      if (fromRequest) {
        setParams((current) => {
          const next = new URLSearchParams(current);

          next.delete("from_request");

          return next;
        });
      }
    };

  return (
    <>
      <ListPageTemplate
        title={t("rfqs.title")}
        description={t("rfqs.description")}
        primaryAction={
          canManage ? (
            <Button onClick={() => setCreating(true)}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("rfqs.add")}
            </Button>
          ) : undefined
        }
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("rfqs.search") }}
        filters={
          <StatusFilter
            statuses={RFQ_STATUSES}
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
            <FileSearch
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("rfqs.empty"),
          description: t("rfqs.emptyHint"),
        }}
        pagination={{ page: Math.min(list.page, pageCount), pageCount, onPageChange: list.setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("docs.fields.number")}</TableHead>
                <TableHead>{t("docs.fields.warehouse")}</TableHead>
                <TableHead>{t("docs.fields.deadline")}</TableHead>
                <TableHead className="text-end">{t("rfqs.suppliers")}</TableHead>
                <TableHead className="text-end">{t("rfqs.quotes")}</TableHead>
                <TableHead>{t("docs.fields.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(query.data?.items ?? []).map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link
                      dir="ltr"
                      to={`/purchasing/rfqs/${row.id}`}
                      className="font-semibold text-fg hover:text-brand-primary hover:underline"
                    >
                      {row.rfq_number}
                    </Link>
                  </TableCell>
                  <TableCell><bdi>{row.warehouse_name ?? "—"}</bdi></TableCell>
                  <TableCell>{row.deadline ? formatDate(row.deadline, locale) : "—"}</TableCell>
                  <TableCell className="text-end tabular-nums">{row.supplier_count}</TableCell>
                  <TableCell className="text-end tabular-nums">{row.quote_count}</TableCell>
                  <TableCell><DocStatusBadge status={row.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {(creating || (fromRequest && canManage)) && (
        <RfqSheet
          sourceRequestId={fromRequest}
          onOpenChange={closeForm}
        />
      )}
    </>
  );
}

function RfqSheet({
  rfq,
  sourceRequestId,
  onOpenChange,
}: {
  rfq?: Rfq;
  sourceRequestId?: string | null;
  onOpenChange: (open: boolean) => void;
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
    useSaveRfq();

  const source =
    useRequest(sourceRequestId ?? "");

  const suppliers =
    useSuppliers({ page: 1, limit: 100, status: "active" });

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<RfqValues>({
      schema: rfqSchema,
      defaultValues: rfq
        ? {
            warehouse_id: rfq.warehouse_id,
            deadline: rfq.deadline ?? "",
            notes: rfq.notes ?? "",
            supplier_ids: rfq.suppliers.map((supplier) => supplier.supplier_id),
            lines: rfq.lines.map((line) => ({ ...emptyLine(), key: line.id, item_id: line.item_id, item_name: line.item_name ?? "", uom_id: line.uom_id, qty: String(Number(line.qty)), notes: line.notes ?? "" })),
          }
        : { warehouse_id: "", deadline: "", notes: "", supplier_ids: [], lines: [emptyLine()] },
      fieldCodes: {
        WAREHOUSE_NOT_FOUND: "warehouse_id",
        INVALID_DATE: "deadline",
        SUPPLIER_NOT_ACTIVE: "supplier_ids",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  /*
   * The request's warehouse and what's left on
   * it, once it has loaded.
   */
  const request =
    source.data;

  useEffect(() => {
    if (!request || rfq) return;

    form.setValue("warehouse_id", request.warehouse_id, { shouldDirty: true });
    form.setValue(
      "lines",
      request.lines
        .filter((line) => Number(line.qty) > Number(line.qty_converted))
        .map((line) => ({ ...emptyLine(), item_id: line.item_id, item_name: line.item_name ?? "", uom_id: line.uom_id, qty: String(Number(line.qty) - Number(line.qty_converted)) })),
      { shouldDirty: true },
    );
  }, [request, rfq, form]);

  const onSubmit =
    submit(async (values) => {
      if (duplicateLines(values.lines).length) {
        form.setError("lines", { message: t("docs.errors.duplicateLine") });

        return;
      }

      const saved = await save.mutateAsync({ id: rfq?.id, body: rfqBody(values, sourceRequestId, Boolean(rfq)) });

      toast.success(t(rfq ? "rfqs.saved" : "rfqs.created", { number: saved.rfq_number }));
      onOpenChange(false);

      if (!rfq) navigate(`/purchasing/rfqs/${saved.id}`);
    });

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={rfq ? t("rfqs.editTitle", { number: rfq.rfq_number }) : t("rfqs.add")}
      description={t("rfqs.formDescription")}
      submitLabel={rfq ? t("common.save") : t("requests.saveDraft")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="lg"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="warehouse_id"
          render={({ field }) => (
            <FormField
              id="rfq-warehouse"
              label={t("docs.fields.warehouse")}
              required
              error={fieldErrorText(errors.warehouse_id, t)}
            >
              <WarehouseSelect
                value={field.value}
                onChange={field.onChange}
                isInvalid={Boolean(errors.warehouse_id)}
              />
            </FormField>
          )}
        />
        <FormField
          id="rfq-deadline"
          label={t("docs.fields.deadline")}
          error={fieldErrorText(errors.deadline, t)}
        >
          <Input
            id="rfq-deadline"
            type="date"
            isInvalid={Boolean(errors.deadline)}
            {...form.register("deadline")}
          />
        </FormField>
      </div>

      <Controller
        control={form.control}
        name="supplier_ids"
        render={({ field }) => (
          <fieldset className="space-y-2">
            <legend className="type-body-sm font-semibold text-fg">{t("rfqs.invite")}</legend>
            {errors.supplier_ids?.message && <p className="type-caption text-danger">{t(errors.supplier_ids.message)}</p>}
            <div className="grid max-h-48 gap-2 overflow-y-auto rounded-card border border-border p-3 sm:grid-cols-2">
              {(suppliers.data?.items ?? []).map((supplier) => (
                <label
                  key={supplier.id}
                  className="flex items-center gap-2 type-body-sm text-fg"
                >
                  <Checkbox
                    checked={field.value.includes(supplier.id)}
                    onCheckedChange={(checked) => field.onChange(checked ? [...field.value, supplier.id] : field.value.filter((id) => id !== supplier.id))}
                  />
                  <bdi>{supplier.name}</bdi>
                </label>
              ))}
            </div>
          </fieldset>
        )}
      />

      <BarcodeScanBox
        onScanned={(scanned) => {
          form.setValue(
            "lines",
            addScannedLine(form.getValues("lines"), scanned, {
              qty: (line) => line.qty,
              withQty: (line, qty) => ({ ...line, qty }),
              fill: (line) => ({ ...line, item_id: scanned.item_id, item_name: scanned.item_name, uom_id: scanned.uom_id }),
              make: emptyLine,
            }),
            { shouldDirty: true, shouldValidate: form.formState.isSubmitted },
          );
        }}
      />

      <DocLinesEditor form={form as unknown as UseFormReturn<{ lines: LineValues[] }>} />

      <FormField
        id="rfq-notes"
        label={t("docs.fields.notes")}
        description={t("rfqs.notesHint")}
        error={fieldErrorText(errors.notes, t)}
      >
        <Textarea
          id="rfq-notes"
          rows={2}
          {...form.register("notes")}
        />
      </FormField>
    </FormSheet>
  );
}

export function RfqDetailPage() {
  const {
    rfqId = "",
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
    useRfq(rfqId);

  const action =
    useRfqAction();

  const resend =
    useResendRfq();

  const showError =
    useErrorToast();

  const canManage =
    useCan(PUR.rfqManage);

  const rfq =
    query.data;

  const [
    dialog,
    setDialog,
  ] =
    useState<"edit" | "quote" | "cancel" | null>(null);

  const actions =
    rfq ? rfqActions(rfq.status, canManage) : [];

  const notFound =
    query.isError && toApiError(query.error).code === "RFQ_NOT_FOUND";

  const sendIt =
    () => {
      if (!rfq) return;

      action
        .mutateAsync({ id: rfq.id, action: "send" })
        .then((saved) => {
          const failed = saved.suppliers.filter((supplier) => supplier.email_status === "failed").length;

          if (failed) toast.warning(t("rfqs.sentSomeFailed", { count: failed }));
          else toast.success(t("rfqs.sent", { number: rfq.rfq_number }));
        })
        .catch(showError);
    };

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : notFound ? "notFound" : query.isError || !rfq ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        back={{ to: "/purchasing/rfqs", label: t("rfqs.title") }}
        tabsLabel={t("docs.tabsLabel")}
        header={{
          title: <span dir="ltr">{rfq?.rfq_number ?? ""}</span>,
          subtitle: rfq ? <bdi>{rfq.warehouse_name ?? ""}</bdi> : undefined,
          badges: rfq ? <DocStatusBadge status={rfq.status} /> : undefined,
          actions: rfq ? (
            <div className="flex flex-wrap gap-2">
              {actions.includes("send") && (
                <Button
                  isLoading={action.isPending}
                  loadingText={t("common.saving")}
                  onClick={sendIt}
                >
                  <Send
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("rfqs.send")}
                </Button>
              )}
              {actions.includes("quote") && (
                <Button
                  variant="outline"
                  onClick={() => setDialog("quote")}
                >
                  {t("rfqs.recordQuote")}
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
              {actions.includes("cancel") && (
                <Button
                  variant="destructive-outline"
                  onClick={() => setDialog("cancel")}
                >
                  {t("docs.cancel")}
                </Button>
              )}
            </div>
          ) : undefined,
        }}
        notices={
          rfq?.cancel_reason ? (
            <InfoBanner
              tone="neutral"
              icon={<ScrollText />}
              title={t("docs.cancelledTitle")}
              description={rfq.cancel_reason}
            />
          ) : undefined
        }
        tabs={
          rfq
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
                      <dl className="grid gap-3 sm:grid-cols-2">
                        <Fact label={t("docs.fields.deadline")} value={rfq.deadline ? formatDate(rfq.deadline, locale) : "—"} />
                        <Fact label={t("docs.fields.notes")} value={rfq.notes ?? "—"} />
                      </dl>
                      <div className="overflow-x-auto rounded-card border border-border">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>{t("docs.fields.item")}</TableHead>
                              <TableHead>{t("docs.fields.unit")}</TableHead>
                              <TableHead className="text-end">{t("docs.fields.qty")}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {rfq.lines.map((line) => (
                              <TableRow key={line.id}>
                                <TableCell><bdi>{line.item_name ?? "—"}</bdi></TableCell>
                                <TableCell dir="ltr">{line.uom_symbol ?? line.uom_code ?? "—"}</TableCell>
                                <TableCell className="text-end tabular-nums">{fmtQty(line.qty)}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                      <section className="space-y-2">
                        <h3 className="type-body font-semibold text-fg">{t("rfqs.suppliers")}</h3>
                        <ul className="space-y-2">
                          {rfq.suppliers.map((supplier) => (
                            <li
                              key={supplier.supplier_id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-border bg-surface p-3"
                            >
                              <span className="min-w-0">
                                <span className="block type-body-sm font-semibold text-fg"><bdi>{supplier.name}</bdi></span>
                                <span className="flex items-center gap-1 type-caption text-fg-muted">
                                  <Mail
                                    aria-hidden="true"
                                    className="size-3.5"
                                  />
                                  {supplier.email_to ? <span dir="ltr">{supplier.email_to}</span> : t("rfqs.noEmail")}
                                </span>
                                {supplier.email_status === "failed" && emailErrorKey(supplier.email_error) && (
                                  <span role="alert" className="mt-1 block type-caption text-danger">
                                    {t(emailErrorKey(supplier.email_error) as string, { code: supplier.email_error })}
                                  </span>
                                )}
                                {supplier.quote_mode && (
                                  <span className="mt-1 flex flex-wrap items-center gap-2 type-caption text-fg-secondary">
                                    <Badge variant={supplier.quote_mode === "file" ? "warning" : "success"}>{t(`rfqs.quoteMode.${supplier.quote_mode}`)}</Badge>
                                    {supplier.total_amount && (
                                      <span>
                                        {t("rfqs.supplierTotal")} <Amount value={supplier.total_amount} />
                                      </span>
                                    )}
                                    {supplier.quote_mode === "file" && <span>{t("rfqs.pricesFromFile")}</span>}
                                  </span>
                                )}
                                <QuoteFacts
                                  quote={rfq.quotes.find((quote) => quote.supplier_id === supplier.supplier_id)}
                                  locale={locale}
                                />
                                {(supplier.attachments ?? []).length > 0 && (
                                  <span className="mt-2 flex flex-wrap gap-2">
                                    {(supplier.attachments ?? []).map((file) => (
                                      <Button
                                        key={file.id}
                                        variant="secondary"
                                        size="sm"
                                        aria-label={t("rfqs.downloadFile", { name: file.file_name })}
                                        onClick={() => {
                                          downloadRfqFile(rfq.id, file).catch(showError);
                                        }}
                                      >
                                        <Paperclip
                                          aria-hidden="true"
                                          className="size-4"
                                        />
                                        <bdi className="max-w-[12rem] truncate">{file.file_name}</bdi>
                                        <span className="type-caption text-fg-muted" dir="ltr">{formatFileSize(file.size_bytes, locale)}</span>
                                        <Download
                                          aria-hidden="true"
                                          className="size-4"
                                        />
                                      </Button>
                                    ))}
                                  </span>
                                )}
                              </span>
                              <span className="flex items-center gap-2">
                                <Badge variant={EMAIL_TONE[supplier.email_status]}>{t(`rfqs.email.${supplier.email_status}`)}</Badge>
                                {canManage && (rfq.status === "sent" || rfq.status === "quoted") && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    isLoading={resend.isPending}
                                    loadingText={t("common.saving")}
                                    onClick={() => {
                                      resend
                                        .mutateAsync({ id: rfq.id, supplierId: supplier.supplier_id })
                                        .then((saved) => {
                                          /*
                                           * The server answers 200 even when the
                                           * email didn't go: read the result.
                                           */
                                          const after = saved?.suppliers?.find((one) => one.supplier_id === supplier.supplier_id);
                                          const failedKey = after?.email_status === "failed" ? emailErrorKey(after.email_error) : null;

                                          if (failedKey) {
                                            toast.error(t(failedKey, { code: after?.email_error }));

                                            return;
                                          }

                                          toast.success(t("rfqs.resent", { name: supplier.name }));
                                        })
                                        .catch(showError);
                                    }}
                                  >
                                    <RotateCw
                                      aria-hidden="true"
                                      className="size-4"
                                    />
                                    {t("rfqs.resend")}
                                  </Button>
                                )}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </section>
                    </div>
                  ),
                },
                {
                  value: "comparison",
                  label: t("rfqs.comparison"),
                  count: rfq.quote_count,
                  hidden: rfq.quote_count === 0,
                  icon: (
                    <Scale
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: (
                    <Comparison
                      rfq={rfq}
                      canAward={actions.includes("award")}
                    />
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
                  content: <EventsList events={rfq.events} />,
                },
              ]
            : []
        }
      />

      {rfq && dialog === "edit" && (
        <RfqSheet
          rfq={rfq}
          onOpenChange={() => setDialog(null)}
        />
      )}

      {rfq && dialog === "quote" && (
        <QuoteSheet
          rfq={rfq}
          onOpenChange={() => setDialog(null)}
        />
      )}

      {rfq && dialog === "cancel" && (
        <ReasonDialog
          title={t("rfqs.cancelTitle", { number: rfq.rfq_number })}
          description={t("rfqs.cancelDescription")}
          confirmLabel={t("docs.cancel")}
          successMessage={t("rfqs.cancelled", { number: rfq.rfq_number })}
          onOpenChange={() => setDialog(null)}
          onConfirm={(reason) => action.mutateAsync({ id: rfq.id, action: "cancel", reason })}
        />
      )}
    </>
  );
}

/*
 * The offers side by side, and the award:
 * a whole quote, or each line to its own
 * supplier (a line can also be declined, with
 * a note). Awarding a dearer one above the
 * setting needs a justification — the server
 * says when (AWARD_JUSTIFICATION_REQUIRED).
 */
function Comparison({
  rfq,
  canAward,
}: {
  rfq: Rfq;
  canAward: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const navigate =
    useNavigate();

  const comparison =
    useRfqComparison(rfq.id, rfq.quote_count > 0);

  const awardQuote =
    useAwardQuote();

  const awardLines =
    useAwardLines();

  const showError =
    useErrorToast();

  const [
    picks,
    setPicks,
  ] =
    useState<Record<string, string>>({});

  const [
    declined,
    setDeclined,
  ] =
    useState<Record<string, string>>({});

  const [
    justification,
    setJustification,
  ] =
    useState("");

  const data =
    comparison.data;

  if (!data) return null;

  const open =
    new Set(undecidedLines(rfq).map((line) => line.id));

  const quoteOf =
    (supplierId: string) => data.suppliers.find((supplier) => supplier.supplier_id === supplierId);

  const body =
    awardLinesBody(picks, declined, justification);

  const done =
    (orders: { order_id: string; po_number: string }[]) => {
      toast.success(t("rfqs.awarded", { numbers: orders.map((order) => order.po_number).join("، ") }));

      if (orders.length === 1 && orders[0]) navigate(`/purchasing/orders/${orders[0].order_id}`);
    };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2">
        {data.suppliers.map((supplier) => (
          <div
            key={supplier.quote_id}
            className="space-y-2 rounded-card border border-border bg-surface p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="type-body-sm font-semibold text-fg"><bdi>{supplier.supplier_name}</bdi></span>
              {supplier.quote_id === data.recommended_quote_id && (
                <Badge variant="success">
                  <Star
                    aria-hidden="true"
                    className="size-3"
                  />
                  {t("rfqs.recommended")}
                </Badge>
              )}
              {supplier.expired && <Badge variant="warning">{t("rfqs.expired")}</Badge>}
            </div>
            <p className="type-caption text-fg-secondary">{t("rfqs.linesQuoted", { quoted: supplier.lines_quoted, total: data.lines.length })}</p>
            <p className="type-body font-semibold"><Amount value={supplier.subtotal} /></p>
            {canAward && rfq.status === "quoted" && (
              <Button
                variant="outline"
                size="sm"
                disabled={!supplier.covers_all_lines || supplier.expired}
                isLoading={awardQuote.isPending}
                loadingText={t("common.saving")}
                onClick={() => {
                  awardQuote
                    .mutateAsync({ id: rfq.id, quoteId: supplier.quote_id })
                    .then((result) => done([result]))
                    .catch(showError);
                }}
              >
                {t("rfqs.awardAll")}
              </Button>
            )}
          </div>
        ))}
      </div>

      <div className="overflow-x-auto rounded-card border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("docs.fields.item")}</TableHead>
              <TableHead className="text-end">{t("docs.fields.qty")}</TableHead>
              <TableHead>{t("rfqs.offers")}</TableHead>
              {canAward && <TableHead className="min-w-56">{t("rfqs.award")}</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.lines.map((line) => (
              <TableRow key={line.rfq_line_id}>
                <TableCell><bdi>{line.item_name ?? "—"}</bdi></TableCell>
                <TableCell className="text-end tabular-nums">
                  {fmtQty(line.qty)} <span dir="ltr">{line.uom_code}</span>
                </TableCell>
                <TableCell>
                  <ul className="space-y-1">
                    {line.offers.map((offer) => (
                      <li
                        key={offer.supplier_id}
                        className="flex flex-wrap items-center gap-2 type-body-sm"
                      >
                        <bdi>{quoteOf(offer.supplier_id)?.supplier_name}</bdi>
                        <Amount value={offer.unit_price} strong={offer.is_lowest} />
                        {offer.is_lowest && <Badge variant="success">{t("rfqs.lowest")}</Badge>}
                        {offer.lead_time_days !== null && <span className="type-caption text-fg-muted">{t("items.days", { count: offer.lead_time_days })}</span>}
                      </li>
                    ))}
                  </ul>
                </TableCell>
                {canAward && (
                  <TableCell>
                    {open.has(line.rfq_line_id) ? (
                      <div className="space-y-2">
                        <Select
                          aria-label={t("rfqs.award")}
                          dir={i18n.dir()}
                          value={picks[line.rfq_line_id] ?? "none"}
                          onValueChange={(value) => setPicks((current) => ({ ...current, [line.rfq_line_id]: value === "none" ? "" : value }))}
                          options={[
                            { value: "none", label: t("rfqs.noAward") },
                            ...line.offers.flatMap((offer) => {
                              const quote = quoteOf(offer.supplier_id);

                              return quote && !quote.expired ? [{ value: quote.quote_id, label: quote.supplier_name }] : [];
                            }),
                          ]}
                        />
                        {!picks[line.rfq_line_id] && (
                          <Input
                            aria-label={t("rfqs.declineNote")}
                            placeholder={t("rfqs.declineNote")}
                            value={declined[line.rfq_line_id] ?? ""}
                            onChange={(event) => setDeclined((current) => ({ ...current, [line.rfq_line_id]: event.target.value }))}
                          />
                        )}
                      </div>
                    ) : (
                      <Badge variant="neutral">{t("rfqs.decided")}</Badge>
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {canAward && (
        <div className="space-y-3 rounded-card border border-border bg-surface p-4">
          <FormField
            id="award-justification"
            label={t("rfqs.justification")}
            description={t("rfqs.justificationHint")}
          >
            <Textarea
              id="award-justification"
              rows={2}
              maxLength={1000}
              value={justification}
              onChange={(event) => setJustification(event.target.value)}
            />
          </FormField>
          <div className="flex justify-end">
            <Button
              disabled={!body}
              isLoading={awardLines.isPending}
              loadingText={t("common.saving")}
              onClick={() => {
                if (!body) return;

                awardLines
                  .mutateAsync({ id: rfq.id, body })
                  .then((result) => {
                    setPicks({});
                    setDeclined({});
                    setJustification("");
                    done(result.orders);
                  })
                  .catch(showError);
              }}
            >
              {t("rfqs.awardLines")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function QuoteSheet({
  rfq,
  onOpenChange,
}: {
  rfq: Rfq;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const record =
    useRecordQuote();

  const showError =
    useErrorToast();

  const groups =
    useTaxGroups();

  const [
    values,
    setValues,
  ] =
    useState<QuoteValues>({
      supplier_id: "",
      valid_until: "",
      payment_terms_days: "",
      notes: "",
      lines: rfq.lines.map((line) => ({ rfq_line_id: line.id, unit_price: "", tax_group_code: "", lead_time_days: "" })),
    });

  const body =
    values.supplier_id ? quoteBody(values, { taxOptional: true }) : null;

  const setLine =
    (index: number, patch: Partial<QuoteValues["lines"][number]>) =>
      setValues((current) => ({ ...current, lines: current.lines.map((line, at) => (at === index ? { ...line, ...patch } : line)) }));

  const onSubmit =
    async () => {
      if (!body) return;

      try {
        await record.mutateAsync({ id: rfq.id, body });
        toast.success(t("rfqs.quoteRecorded"));
        onOpenChange(false);
      } catch (error) {
        if (toApiError(error).code === "TAX_GROUP_REQUIRED") {
          toast.error(t("rfqs.taxNotSet"));

          return;
        }

        showError(error);
      }
    };

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("rfqs.recordQuote")}
      description={t("rfqs.quoteDescription")}
      submitLabel={t("rfqs.recordQuote")}
      submitDisabled={!body}
      isSubmitting={record.isPending}
      isDirty={Boolean(values.supplier_id)}
      onSubmit={onSubmit}
      size="lg"
    >
      <FormField
        id="quote-supplier"
        label={t("docs.fields.supplier")}
        required
      >
        <Select
          aria-label={t("docs.fields.supplier")}
          dir={i18n.dir()}
          value={values.supplier_id}
          placeholder={t("docs.pickSupplier")}
          onValueChange={(supplier_id) => setValues((current) => ({ ...current, supplier_id }))}
          options={rfq.suppliers.map((supplier) => ({ value: supplier.supplier_id, label: supplier.name }))}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="quote-valid"
          label={t("rfqs.validUntil")}
        >
          <Input
            id="quote-valid"
            type="date"
            value={values.valid_until}
            onChange={(event) => setValues((current) => ({ ...current, valid_until: event.target.value }))}
          />
        </FormField>
        <FormField
          id="quote-terms"
          label={t("docs.fields.paymentTerms")}
        >
          <Input
            id="quote-terms"
            inputMode="numeric"
            dir="ltr"
            value={values.payment_terms_days}
            onChange={(event) => setValues((current) => ({ ...current, payment_terms_days: event.target.value.replace(/\D/g, "") }))}
          />
        </FormField>
      </div>
      <ul className="space-y-3">
        {rfq.lines.map((line, index) => (
          <li
            key={line.id}
            className="space-y-2 rounded-card border border-border p-3"
          >
            <p className="type-body-sm font-semibold text-fg">
              <bdi>{line.item_name}</bdi>
              <span className="ms-2 type-caption text-fg-muted">
                {fmtQty(line.qty)} <span dir="ltr">{line.uom_symbol ?? line.uom_code}</span>
              </span>
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <Input
                aria-label={t("docs.fields.unitPrice")}
                placeholder={t("docs.fields.unitPrice")}
                inputMode="decimal"
                dir="ltr"
                value={values.lines[index]?.unit_price ?? ""}
                onChange={(event) => setLine(index, { unit_price: event.target.value })}
              />
              <Select
                aria-label={t("docs.fields.taxGroup")}
                dir={i18n.dir()}
                value={values.lines[index]?.tax_group_code ?? ""}
                placeholder={t("docs.pickTax")}
                onValueChange={(tax_group_code) => setLine(index, { tax_group_code })}
                options={(groups.data ?? []).filter((group) => group.isActive).map((group) => ({ value: group.code, label: group.name }))}
              />
              <Input
                aria-label={t("rfqs.leadTime")}
                placeholder={t("rfqs.leadTime")}
                inputMode="numeric"
                dir="ltr"
                value={values.lines[index]?.lead_time_days ?? ""}
                onChange={(event) => setLine(index, { lead_time_days: event.target.value.replace(/\D/g, "") })}
              />
            </div>
          </li>
        ))}
      </ul>
    </FormSheet>
  );
}

/*
 * What the supplier wrote with the reply
 * (2026-11-16): shown on its card, the file
 * alone doesn't say it.
 */
function QuoteFacts({
  quote,
  locale,
}: {
  quote: RfqQuote | undefined;
  locale: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  if (!quote) return null;

  const facts = [
    { label: t("rfqs.repliedAt"), value: formatDate(quote.received_at, locale) },
    quote.valid_until ? { label: t("rfqs.validUntil"), value: formatDate(quote.valid_until, locale) } : null,
    quote.payment_terms_days !== null && quote.payment_terms_days !== undefined ? { label: t("docs.fields.paymentTerms"), value: String(quote.payment_terms_days) } : null,
  ].filter((fact): fact is { label: string; value: string } => fact !== null);

  return (
    <span className="mt-2 block space-y-1 type-caption text-fg-secondary">
      <span className="flex flex-wrap gap-x-4 gap-y-1">
        {facts.map((fact) => (
          <span key={fact.label}>
            {fact.label}: <span className="text-fg">{fact.value}</span>
          </span>
        ))}
      </span>
      {quote.notes && (
        <span className="block rounded-input bg-surface-muted px-2 py-1.5 text-fg">
          <span className="text-fg-secondary">{t("rfqs.supplierNotes")}: </span>
          {quote.notes}
        </span>
      )}
    </span>
  );
}
