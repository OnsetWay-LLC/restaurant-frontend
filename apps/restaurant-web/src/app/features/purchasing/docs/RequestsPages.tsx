import {
  BarcodeScanBox,
} from "../barcodes/BarcodeScanBox";

import {
  addScannedLine,
} from "../barcodes/pur-barcodes";

import {
  useState,
} from "react";

import {
  Controller,
  type UseFormReturn,
} from "react-hook-form";

import {
  ClipboardList,
  FileText,
  History,
  Plus,
  ScrollText,
  Send,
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
  Button,
  Combobox,
  FormField,
  InfoBanner,
  Input,
  Switch,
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
  mapApproval,
} from "../../approvals/approvals-logic";

import {
  ApprovalPath,
} from "../../approvals/components/ApprovalPath";

import {
  DecisionDialog,
} from "../../approvals/components/DecisionDialog";

import {
  useSuppliers,
} from "../suppliers/suppliers.queries";

import {
  PUR,
} from "../purchasing-permissions";
import {
  ReceiptPrintActions,
} from "../../../lib/ReceiptPrintActions";

import {
  emptyLine,
  fmtQty,
  REQUEST_STATUSES,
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
  convertBody,
  openLines,
  requestActions,
  requestBody,
  requestSchema,
  requestValues,
  useConvertRequest,
  useRequest,
  useRequestAction,
  useRequests,
  useSaveRequest,
  type ConvertValues,
  type PurchaseRequest,
  type RequestValues,
} from "./requests";

const PAGE_SIZE = 25;

/*
 * ==========================================
 * PURCHASE REQUESTS — /purchasing/requests
 * ==========================================
 *
 * Someone asks for stock → the request is
 * approved through the approvals screen →
 * bit by bit it becomes purchase orders (or a
 * quotation request first).
 */
export function PurchaseRequestsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const canCreate =
    useCan(PUR.requestCreate);

  const list =
    useListUrlState(["status"]);

  const query =
    useRequests({ status: list.filters.status ?? undefined, search: list.search || undefined, page: list.page, limit: PAGE_SIZE });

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
        title={t("requests.title")}
        description={t("requests.description")}
        primaryAction={
          canCreate ? (
            <Button onClick={() => setCreating(true)}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("requests.add")}
            </Button>
          ) : undefined
        }
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("requests.search") }}
        filters={
          <StatusFilter
            statuses={REQUEST_STATUSES}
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
            <ClipboardList
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("requests.empty"),
          description: t("requests.emptyHint"),
        }}
        pagination={{ page: Math.min(list.page, pageCount), pageCount, onPageChange: list.setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("docs.fields.number")}</TableHead>
                <TableHead>{t("docs.fields.warehouse")}</TableHead>
                <TableHead>{t("docs.fields.neededBy")}</TableHead>
                <TableHead>{t("docs.fields.createdBy")}</TableHead>
                <TableHead className="text-end">{t("docs.lines")}</TableHead>
                <TableHead>{t("docs.fields.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(query.data?.items ?? []).map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link
                      dir="ltr"
                      to={`/purchasing/requests/${row.id}`}
                      className="font-semibold text-fg hover:text-brand-primary hover:underline"
                    >
                      {row.request_number}
                    </Link>
                  </TableCell>
                  <TableCell><bdi>{row.warehouse_name ?? "—"}</bdi></TableCell>
                  <TableCell>{row.needed_by ? formatDate(row.needed_by, locale) : "—"}</TableCell>
                  <TableCell><bdi>{row.created_by_name ?? "—"}</bdi></TableCell>
                  <TableCell className="text-end tabular-nums">{row.line_count}</TableCell>
                  <TableCell><DocStatusBadge status={row.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && <RequestSheet onOpenChange={setCreating} />}
    </>
  );
}

function RequestSheet({
  request,
  onOpenChange,
}: {
  request?: PurchaseRequest;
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
    useSaveRequest();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<RequestValues>({
      schema: requestSchema,
      defaultValues: request ? requestValues(request) : { warehouse_id: "", needed_by: "", notes: "", lines: [emptyLine()] },
      fieldCodes: {
        WAREHOUSE_REQUIRED: "warehouse_id",
        WAREHOUSE_NOT_FOUND: "warehouse_id",
        INVALID_DATE: "needed_by",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const onSubmit =
    submit(async (values) => {
      const saved = await save.mutateAsync({ id: request?.id, body: requestBody(values, Boolean(request)) });

      toast.success(t(request ? "requests.saved" : "requests.created", { number: saved.request_number }));
      onOpenChange(false);

      if (!request) navigate(`/purchasing/requests/${saved.id}`);
    });

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={request ? t("requests.editTitle", { number: request.request_number }) : t("requests.add")}
      description={t("requests.formDescription")}
      submitLabel={request ? t("common.save") : t("requests.saveDraft")}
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
              id="request-warehouse"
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
          id="request-needed"
          label={t("docs.fields.neededBy")}
          error={fieldErrorText(errors.needed_by, t)}
        >
          <Input
            id="request-needed"
            type="date"
            isInvalid={Boolean(errors.needed_by)}
            {...form.register("needed_by")}
          />
        </FormField>
      </div>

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
        id="request-notes"
        label={t("docs.fields.notes")}
        error={fieldErrorText(errors.notes, t)}
      >
        <Textarea
          id="request-notes"
          rows={2}
          {...form.register("notes")}
        />
      </FormField>
    </FormSheet>
  );
}

export function PurchaseRequestDetailPage() {
  const {
    requestId = "",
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

  const navigate =
    useNavigate();

  const query =
    useRequest(requestId);

  const action =
    useRequestAction();

  const showError =
    useErrorToast();

  const request =
    query.data;

  const can = {
    create: useCan(PUR.requestCreate),
    cancel: useCan(PUR.requestCancel),
    convert: useCan(PUR.orderCreate),
    rfq: useCan(PUR.rfqManage),
  };

  const [
    dialog,
    setDialog,
  ] =
    useState<"edit" | "cancel" | "convert" | "approve" | "reject" | null>(null);

  const approval =
    mapApproval(request?.approval);

  const notFound =
    query.isError && toApiError(query.error).code === "PURCHASE_REQUEST_NOT_FOUND";

  const actions =
    request ? requestActions(request.status, can) : [];

  const submitIt =
    () => {
      if (!request) return;

      action
        .mutateAsync({ id: request.id, action: "submit" })
        .then(() => toast.success(t("requests.submitted", { number: request.request_number })))
        .catch(showError);
    };

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : notFound ? "notFound" : query.isError || !request ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        back={{ to: "/purchasing/requests", label: t("requests.title") }}
        tabsLabel={t("docs.tabsLabel")}
        header={{
          title: <span dir="ltr">{request?.request_number ?? ""}</span>,
          subtitle: request ? <bdi>{request.warehouse_name ?? ""}</bdi> : undefined,
          badges: request ? <DocStatusBadge status={request.status} /> : undefined,
          actions: request ? (
            <div className="flex flex-wrap gap-2">
              {request.status === "pending_approval" && (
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
              {actions.includes("submit") && (
                <Button
                  isLoading={action.isPending}
                  loadingText={t("common.saving")}
                  onClick={submitIt}
                >
                  <Send
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("docs.submit")}
                </Button>
              )}
              {actions.includes("convert") && <Button onClick={() => setDialog("convert")}>{t("requests.convert")}</Button>}
              {actions.includes("rfq") && (
                <Button
                  variant="outline"
                  onClick={() => navigate(`/purchasing/rfqs?from_request=${request.id}`)}
                >
                  {t("requests.toRfq")}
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
              {request.status !== "cancelled" && <ReceiptPrintActions doc="purchasing/requests" id={request.id} fileName={request.request_number} />}
            </div>
          ) : undefined,
        }}
        notices={
          request?.rejected_reason && request.status === "draft" ? (
            <InfoBanner
              tone="danger"
              icon={<ScrollText />}
              title={t("docs.rejectedTitle")}
              description={request.rejected_reason}
            />
          ) : request?.cancel_reason ? (
            <InfoBanner
              tone="neutral"
              icon={<ScrollText />}
              title={t("docs.cancelledTitle")}
              description={request.cancel_reason}
            />
          ) : undefined
        }
        tabs={
          request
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
                        <Fact label={t("docs.fields.neededBy")} value={request.needed_by ? formatDate(request.needed_by, locale) : "—"} />
                        <Fact label={t("docs.fields.createdBy")} value={request.created_by_name ?? "—"} />
                        <Fact label={t("docs.fields.notes")} value={request.notes ?? "—"} />
                      </dl>
                      {request.converted_order_id && (
                        <Link
                          dir="ltr"
                          to={`/purchasing/orders/${request.converted_order_id}`}
                          className="font-semibold text-brand-primary hover:underline"
                        >
                          {request.converted_order_number}
                        </Link>
                      )}
                      <div className="overflow-x-auto rounded-card border border-border">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>{t("docs.fields.item")}</TableHead>
                              <TableHead>{t("docs.fields.unit")}</TableHead>
                              <TableHead className="text-end">{t("docs.fields.qty")}</TableHead>
                              <TableHead className="text-end">{t("requests.converted")}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {request.lines.map((line) => (
                              <TableRow key={line.id}>
                                <TableCell><bdi>{line.item_name ?? "—"}</bdi></TableCell>
                                <TableCell dir="ltr">{line.uom_symbol ?? line.uom_code ?? "—"}</TableCell>
                                <TableCell className="text-end tabular-nums">{fmtQty(line.qty)}</TableCell>
                                <TableCell className="text-end tabular-nums">{fmtQty(line.qty_converted)}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                      <ApprovalPath approval={approval} />
                    </div>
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
                  content: <EventsList events={request.events} />,
                },
              ]
            : []
        }
      />

      {request && dialog === "edit" && (
        <RequestSheet
          request={request}
          onOpenChange={() => setDialog(null)}
        />
      )}

      {request && dialog === "convert" && (
        <ConvertSheet
          request={request}
          onOpenChange={() => setDialog(null)}
        />
      )}

      {request && dialog === "cancel" && (
        <ReasonDialog
          title={t("requests.cancelTitle", { number: request.request_number })}
          description={t(request.status === "partially_converted" ? "requests.cancelRest" : "requests.cancelDescription")}
          confirmLabel={t("docs.cancel")}
          successMessage={t("requests.cancelled", { number: request.request_number })}
          onOpenChange={() => setDialog(null)}
          onConfirm={(reason) => action.mutateAsync({ id: request.id, action: "cancel", reason })}
        />
      )}

      {request && (dialog === "approve" || dialog === "reject") && (
        <DecisionDialog
          key={dialog}
          documentType="pur_request"
          documentId={request.id}
          documentNumber={request.request_number}
          decision={dialog}
          onOpenChange={() => setDialog(null)}
        />
      )}
    </>
  );
}

export function Fact({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-card border border-border bg-surface p-3">
      <dt className="type-caption text-fg-muted">{label}</dt>
      <dd className="type-body-sm font-medium text-fg"><bdi>{value}</bdi></dd>
    </div>
  );
}

/*
 * Turn it into an order: all that's left, or
 * chosen amounts (the rest can go to another
 * supplier later).
 */
function ConvertSheet({
  request,
  onOpenChange,
}: {
  request: PurchaseRequest;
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

  const convert =
    useConvertRequest();

  const showError =
    useErrorToast();

  const suppliers =
    useSuppliers({ page: 1, limit: 100, status: "active" });

  const open =
    openLines(request);

  const [
    values,
    setValues,
  ] =
    useState<ConvertValues>({ supplier_id: "", warehouse_id: "", expected_date: "", payment_terms_days: "", notes: "", partial: false, qty: {} });

  const body =
    values.supplier_id ? convertBody(values, open) : null;

  const set =
    (patch: Partial<ConvertValues>) => setValues((current) => ({ ...current, ...patch }));

  const onConvert =
    async () => {
      if (!body) return;

      try {
        const result = await convert.mutateAsync({ id: request.id, body });

        toast.success(t("requests.convertedTo", { number: result.po_number }));
        navigate(`/purchasing/orders/${result.order_id}`);
      } catch (error) {
        showError(error);
      }
    };

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("requests.convertTitle", { number: request.request_number })}
      submitLabel={t("requests.convert")}
      submitDisabled={!body}
      isSubmitting={convert.isPending}
      isDirty={Boolean(values.supplier_id)}
      onSubmit={onConvert}
      size="md"
    >
          <FormField
            id="convert-supplier"
            label={t("docs.fields.supplier")}
            required
          >
            <Combobox
              id="convert-supplier"
              value={values.supplier_id}
              placeholder={t("docs.pickSupplier")}
              emptyLabel={t("docs.noSuppliers")}
              onValueChange={(supplier_id: string) => set({ supplier_id })}
              options={(suppliers.data?.items ?? []).map((supplier) => ({ value: supplier.id, label: supplier.name }))}
            />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="convert-date"
              label={t("docs.fields.expectedDate")}
            >
              <Input
                id="convert-date"
                type="date"
                value={values.expected_date}
                onChange={(event) => set({ expected_date: event.target.value })}
              />
            </FormField>
            <FormField
              id="convert-terms"
              label={t("docs.fields.paymentTerms")}
            >
              <Input
                id="convert-terms"
                inputMode="numeric"
                dir="ltr"
                value={values.payment_terms_days}
                onChange={(event) => set({ payment_terms_days: event.target.value.replace(/\D/g, "") })}
              />
            </FormField>
          </div>
          <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3">
            <span className="type-body-sm font-semibold text-fg">{t("requests.partial")}</span>
            <Switch
              checked={values.partial}
              onCheckedChange={(partial) => set({ partial })}
            />
          </label>
          {values.partial && (
            <ul className="space-y-2">
              {open.map((line) => (
                <li
                  key={line.id}
                  className="flex items-center justify-between gap-3"
                >
                  <span className="min-w-0 type-body-sm text-fg">
                    <bdi>{line.item_name}</bdi>
                    <span className="block type-caption text-fg-muted">{t("requests.open", { qty: line.open, unit: line.uom_symbol ?? line.uom_code ?? "" })}</span>
                  </span>
                  <Input
                    aria-label={t("docs.fields.qty")}
                    inputMode="decimal"
                    dir="ltr"
                    className="w-28"
                    value={values.qty[line.id] ?? ""}
                    onChange={(event) => set({ qty: { ...values.qty, [line.id]: event.target.value } })}
                  />
                </li>
              ))}
            </ul>
          )}
    </FormSheet>
  );
}
