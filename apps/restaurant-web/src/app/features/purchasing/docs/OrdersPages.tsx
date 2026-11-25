import {
  useState,
} from "react";

import {
  Controller,
  useWatch,
  type UseFormReturn,
} from "react-hook-form";

import {
  FileText,
  History,
  PackageCheck,
  Plus,
  ScrollText,
  Send,
  ShoppingCart,
  TriangleAlert,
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
  Badge,
  Button,
  Combobox,
  ConfirmDialog,
  FormField,
  InfoBanner,
  Input,
  Meter,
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
  Amount,
} from "../../accounting/components/accounting-ui";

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
  useTaxGroups,
} from "../../tax/tax.queries";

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
  emptyLine,
  fmtQty,
  ORDER_STATUSES,
  type LineValues,
} from "./doc-common";

import {
  BarcodeScanBox,
} from "../barcodes/BarcodeScanBox";

import {
  addScannedLine,
  scanSupplierFor,
} from "../barcodes/pur-barcodes";

import {
  DocLinesEditor,
  DocStatusBadge,
  EventsList,
  ReasonDialog,
  StatusFilter,
  WarehouseSelect,
} from "./doc-ui";

import {
  lookupAgreedPrice,
  orderActions,
  orderBody,
  orderSchema,
  orderValues,
  PRICE_SOURCE_TONE,
  useOrder,
  useOrderAction,
  useOrderProgress,
  useOrders,
  useSaveOrder,
  type OrderValues,
  type PurchaseOrder,
} from "./orders";

import {
  useReceiveOrder,
} from "./receipts";

import {
  confirmExpiredPrices,
  expiredPrice,
  isBelowMinimum,
} from "../pur-gaps";

import {
  Fact,
} from "./RequestsPages";

const PAGE_SIZE = 25;

/*
 * ==========================================
 * PURCHASE ORDERS — /purchasing/orders
 * ==========================================
 */
export function PurchaseOrdersPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const canCreate =
    useCan(PUR.orderCreate);

  const list =
    useListUrlState(["status", "overdue"]);

  const query =
    useOrders({
      status: list.filters.status ?? undefined,
      search: list.search || undefined,
      overdue: list.filters.overdue === "1" ? true : undefined,
      page: list.page,
      limit: PAGE_SIZE,
    });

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
        title={t("orders.title")}
        description={t("orders.description")}
        primaryAction={
          canCreate ? (
            <Button onClick={() => setCreating(true)}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("orders.add")}
            </Button>
          ) : undefined
        }
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("orders.search") }}
        filters={
          <div className="flex flex-wrap items-center gap-4">
            <StatusFilter
              statuses={ORDER_STATUSES}
              value={list.filters.status}
              onChange={(value) => list.setFilter("status", value)}
            />
            <label className="flex items-center gap-3">
              <span className="type-body-sm text-fg">{t("orders.overdueOnly")}</span>
              <Switch
                checked={list.filters.overdue === "1"}
                onCheckedChange={(checked) => list.setFilter("overdue", checked ? "1" : null)}
              />
            </label>
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(list.search || list.filters.status || list.filters.overdue)}
        onClearFilters={list.clearAll}
        isEmpty={(query.data?.items.length ?? 0) === 0}
        empty={{
          icon: (
            <ShoppingCart
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("orders.empty"),
          description: t("orders.emptyHint"),
        }}
        pagination={{ page: Math.min(list.page, pageCount), pageCount, onPageChange: list.setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("docs.fields.number")}</TableHead>
                <TableHead>{t("docs.fields.supplier")}</TableHead>
                <TableHead>{t("docs.fields.orderDate")}</TableHead>
                <TableHead>{t("docs.fields.expectedDate")}</TableHead>
                <TableHead className="text-end">{t("docs.fields.total")}</TableHead>
                <TableHead>{t("docs.fields.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(query.data?.items ?? []).map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link
                      dir="ltr"
                      to={`/purchasing/orders/${row.id}`}
                      className="font-semibold text-fg hover:text-brand-primary hover:underline"
                    >
                      {row.po_number}
                    </Link>
                  </TableCell>
                  <TableCell><bdi>{row.supplier_name ?? "—"}</bdi></TableCell>
                  <TableCell>{formatDate(row.order_date, locale)}</TableCell>
                  <TableCell>{row.expected_date ? formatDate(row.expected_date, locale) : "—"}</TableCell>
                  <TableCell className="text-end"><Amount value={row.total} /></TableCell>
                  <TableCell><DocStatusBadge status={row.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && <OrderSheet onOpenChange={setCreating} />}
    </>
  );
}

function OrderSheet({
  order,
  onOpenChange,
}: {
  order?: PurchaseOrder;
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
    useSaveOrder();

  const showError =
    useErrorToast();

  const suppliers =
    useSuppliers({ page: 1, limit: 100, status: "active" });

  const [
    belowMinimum,
    setBelowMinimum,
  ] =
    useState<Record<number, string>>({});

  const [
    expiredLines,
    setExpiredLines,
  ] =
    useState<Record<number, { name: string; price: string; validTo: string | null }>>({});

  const [
    confirmExpired,
    setConfirmExpired,
  ] =
    useState<{ values: OrderValues; price: string | null; validTo: string | null } | null>(null);

  const locale =
    i18n.resolvedLanguage ?? "en";

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<OrderValues>({
      schema: orderSchema,
      defaultValues: order
        ? orderValues(order)
        : { supplier_id: "", warehouse_id: "", order_date: "", expected_date: "", payment_terms_days: "", supplier_reference: "", notes: "", lines: [emptyLine()] },
      fieldCodes: {
        SUPPLIER_NOT_FOUND: "supplier_id",
        SUPPLIER_NOT_ACTIVE: "supplier_id",
        SUPPLIER_BLACKLISTED: "supplier_id",
        WAREHOUSE_NOT_FOUND: "warehouse_id",
        WAREHOUSE_ARCHIVED: "warehouse_id",
        WAREHOUSE_NOT_ACTIVE: "warehouse_id",
        SYSTEM_WAREHOUSE_LOCKED: "warehouse_id",
        INVALID_EXPECTED_DATE: "expected_date",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const supplierId =
    useWatch({ control: form.control, name: "supplier_id" });

  /*
   * Fill the price and tax group from the
   * agreement (BR-PUR-01) when empty; they can
   * still be changed by hand.
   */
  const fillLine =
    async (index: number) => {
      const line = form.getValues(`lines.${index}`);
      const supplier = form.getValues("supplier_id");

      if (!supplier || !line?.item_id || !line.uom_id) return;

      const qty = Number(line.qty.replace(",", "."));
      const found = await lookupAgreedPrice({ supplier_id: supplier, item_id: line.item_id, uom_id: line.uom_id, ...(qty > 0 ? { qty } : {}) }).catch(() => null);

      /*
       * An ended agreement (PUR Gaps §2): its price
       * isn't filled in — the server asks to
       * confirm it on save (AGREED_PRICE_EXPIRED).
       */
      setExpiredLines((current) => {
        const next = { ...current };

        if (found?.expired && found.agreed_price) next[index] = { name: line.item_name ?? "", price: String(Number(found.agreed_price)), validTo: found.valid_to ?? null };
        else delete next[index];

        return next;
      });

      if (found?.agreed_price && !found.expired && !form.getValues(`lines.${index}.unit_price`)) form.setValue(`lines.${index}.unit_price`, String(Number(found.agreed_price)), { shouldDirty: true });
      if (found?.tax_group_code && !form.getValues(`lines.${index}.tax_group_code`)) form.setValue(`lines.${index}.tax_group_code`, found.tax_group_code, { shouldDirty: true });

      setBelowMinimum((current) => {
        const next = { ...current };

        if (found?.below_min_order_qty && found.min_order_qty) next[index] = String(Number(found.min_order_qty));
        else delete next[index];

        return next;
      });
    };

  const finish =
    (saved: PurchaseOrder) => {
      toast.success(t(order ? "orders.saved" : "orders.created", { number: saved.po_number }));
      onOpenChange(false);

      if (!order) navigate(`/purchasing/orders/${saved.id}`);
    };

  const onSubmit =
    submit(async (values) => {
      let saved: PurchaseOrder;

      try {
        saved = await save.mutateAsync({ id: order?.id, body: orderBody(values, Boolean(order)) });
      } catch (error) {
        const expired = expiredPrice(error);

        if (!expired) throw error;

        setConfirmExpired({ values, price: expired.price, validTo: expired.validTo });

        return;
      }

      finish(saved);
    });

  const minimums =
    Object.values(belowMinimum);

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={order ? t("orders.editTitle", { number: order.po_number }) : t("orders.add")}
      description={t("orders.formDescription")}
      submitLabel={order ? t("common.save") : t("requests.saveDraft")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="lg"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="supplier_id"
          render={({ field }) => (
            <FormField
              id="order-supplier"
              label={t("docs.fields.supplier")}
              required
              error={fieldErrorText(errors.supplier_id, t)}
            >
              <Combobox
                id="order-supplier"
                value={field.value}
                placeholder={t("docs.pickSupplier")}
                emptyLabel={t("docs.noSuppliers")}
                onValueChange={field.onChange}
                options={(suppliers.data?.items ?? []).map((supplier) => ({ value: supplier.id, label: supplier.name }))}
              />
            </FormField>
          )}
        />
        <Controller
          control={form.control}
          name="warehouse_id"
          render={({ field }) => (
            <FormField
              id="order-warehouse"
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
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <FormField
          id="order-date"
          label={t("docs.fields.orderDate")}
          error={fieldErrorText(errors.order_date, t)}
        >
          <Input
            id="order-date"
            type="date"
            {...form.register("order_date")}
          />
        </FormField>
        <FormField
          id="order-expected"
          label={t("docs.fields.expectedDate")}
          error={fieldErrorText(errors.expected_date, t)}
        >
          <Input
            id="order-expected"
            type="date"
            isInvalid={Boolean(errors.expected_date)}
            {...form.register("expected_date")}
          />
        </FormField>
        <FormField
          id="order-terms"
          label={t("docs.fields.paymentTerms")}
          description={t("docs.termsHint")}
          error={fieldErrorText(errors.payment_terms_days, t)}
        >
          <Input
            id="order-terms"
            inputMode="numeric"
            dir="ltr"
            isInvalid={Boolean(errors.payment_terms_days)}
            {...form.register("payment_terms_days")}
          />
        </FormField>
      </div>

      <BarcodeScanBox
          supplierId={supplierId || undefined}
          onScanned={(scanned, result) => {
            /*
             * No supplier yet: take the one the
             * scan prices for (preferred / only),
             * else ask for it.
             */
            if (!form.getValues("supplier_id")) {
              const pick = scanSupplierFor(result);

              if (!pick) {
                toast.info(t("barcodes.pickSupplierFirst"));

                return;
              }

              form.setValue("supplier_id", pick, { shouldDirty: true });
            }

            form.setValue(
              "lines",
              addScannedLine(form.getValues("lines"), scanned, {
                qty: (line) => line.qty,
                withQty: (line, qty) => ({ ...line, qty }),
                fill: (line) => ({ ...line, item_id: scanned.item_id, item_name: scanned.item_name, uom_id: scanned.uom_id, unit_price: line.unit_price || scanned.unit_price, tax_group_code: line.tax_group_code || scanned.tax_group_code }),
                make: emptyLine,
              }),
              { shouldDirty: true, shouldValidate: form.formState.isSubmitted },
            );
          }}
        />

      {supplierId && (
        <DocLinesEditor
          form={form as unknown as UseFormReturn<{ lines: LineValues[] }>}
          priced
          onLineChanged={(index) => {
            void fillLine(index);
          }}
        />
      )}

      {Object.values(expiredLines).length > 0 && (
        <InfoBanner
          tone="warning"
          icon={<TriangleAlert />}
          title={t("gaps.orders.expiredTitle")}
          description={Object.values(expiredLines)
            .map((line) => t("gaps.orders.expiredLine", { name: line.name, price: line.price, date: line.validTo ? formatDate(line.validTo, locale) : "—" }))
            .join(" · ")}
        />
      )}

      {confirmExpired && (
        <ConfirmDialog
          open
          onOpenChange={() => setConfirmExpired(null)}
          title={t("gaps.orders.confirmExpiredTitle")}
          description={t("gaps.orders.confirmExpiredDescription", { price: confirmExpired.price ? String(Number(confirmExpired.price)) : "—", date: confirmExpired.validTo ? formatDate(confirmExpired.validTo, locale) : "—" })}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("gaps.orders.useExpired")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="primary"
          onConfirm={async () => {
            const saved = await save.mutateAsync({ id: order?.id, body: confirmExpiredPrices(orderBody(confirmExpired.values, Boolean(order))) });

            setConfirmExpired(null);
            finish(saved);
          }}
          onConfirmError={showError}
        />
      )}

      {minimums.length > 0 && (
        <InfoBanner
          tone="warning"
          icon={<TriangleAlert />}
          title={t("orders.belowMinimum", { qty: minimums.join("، ") })}
        />
      )}

      <FormField
        id="order-reference"
        label={t("docs.fields.supplierReference")}
        error={fieldErrorText(errors.supplier_reference, t)}
      >
        <Input
          id="order-reference"
          dir="ltr"
          {...form.register("supplier_reference")}
        />
      </FormField>
      <FormField
        id="order-notes"
        label={t("docs.fields.notes")}
        error={fieldErrorText(errors.notes, t)}
      >
        <Textarea
          id="order-notes"
          rows={2}
          {...form.register("notes")}
        />
      </FormField>
    </FormSheet>
  );
}

export function PurchaseOrderDetailPage() {
  const {
    orderId = "",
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
    useOrder(orderId);

  const action =
    useOrderAction();

  const showError =
    useErrorToast();

  const groups =
    useTaxGroups();

  const receive =
    useReceiveOrder();

  const canReceive =
    useCan(PUR.receiptCreate);

  const order =
    query.data;

  const can = {
    create: useCan(PUR.orderCreate),
    send: useCan(PUR.orderSend),
    revise: useCan(PUR.orderRevise),
    cancel: useCan(PUR.orderCancel),
    close: useCan(PUR.orderClose),
  };

  const [
    dialog,
    setDialog,
  ] =
    useState<"edit" | "revise" | "cancel" | "close" | "approve" | "reject" | null>(null);

  const showProgress =
    Boolean(order && ["partially_received", "received", "invoiced", "closed"].includes(order.status));

  const progress =
    useOrderProgress(orderId, showProgress);

  const approval =
    mapApproval(order?.approval);

  const notFound =
    query.isError && toApiError(query.error).code === "PURCHASE_ORDER_NOT_FOUND";

  const actions =
    order ? orderActions(order.status, can) : [];

  const [
    belowMoq,
    setBelowMoq,
  ] =
    useState<string | null>(null);

  /*
   * PUR Gaps §3: a quantity under the supplier's
   * minimum is a warning — confirm and resend
   * with confirm_below_moq.
   */
  const run =
    (kind: "submit" | "send", message: string) => {
      if (!order) return;

      action
        .mutateAsync({ id: order.id, action: kind })
        .then(() => toast.success(message))
        .catch((error: unknown) => {
          if (kind === "submit" && isBelowMinimum(error)) {
            setBelowMoq(message);

            return;
          }

          showError(error);
        });
    };

  const hasAgreements =
    Boolean(order?.lines.some((line) => line.agreed_price !== null && line.agreed_price !== undefined));

  const groupName =
    (code: string | null) => (code ? (groups.data?.find((group) => group.code === code)?.name ?? code) : "—");

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : notFound ? "notFound" : query.isError || !order ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        back={{ to: "/purchasing/orders", label: t("orders.title") }}
        tabsLabel={t("docs.tabsLabel")}
        header={{
          title: <span dir="ltr">{order?.po_number ?? ""}</span>,
          subtitle: order ? <bdi>{order.supplier_name ?? ""}</bdi> : undefined,
          badges: order ? <DocStatusBadge status={order.status} /> : undefined,
          actions: order ? (
            <div className="flex flex-wrap gap-2">
              {order.status === "pending_approval" && (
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
                  onClick={() => run("submit", t("orders.submitted", { number: order.po_number }))}
                >
                  <Send
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("docs.submit")}
                </Button>
              )}
              {actions.includes("send") && (
                <Button
                  isLoading={action.isPending}
                  loadingText={t("common.saving")}
                  onClick={() => run("send", t("orders.sent", { number: order.po_number }))}
                >
                  {t("orders.send")}
                </Button>
              )}
              {canReceive && (order.status === "sent" || order.status === "partially_received") && (
                <Button
                  isLoading={receive.isPending}
                  loadingText={t("common.saving")}
                  onClick={() => {
                    receive
                      .mutateAsync(order.id)
                      .then((saved) => navigate(`/purchasing/receipts/${saved.id}`))
                      .catch(showError);
                  }}
                >
                  <PackageCheck
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("orders.receive")}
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
              {actions.includes("revise") && (
                <Button
                  variant="outline"
                  onClick={() => setDialog("revise")}
                >
                  {t("orders.revise")}
                </Button>
              )}
              {actions.includes("close") && (
                <Button
                  variant="outline"
                  onClick={() => setDialog("close")}
                >
                  {t("orders.close")}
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
              {order.status !== "cancelled" && <ReceiptPrintActions doc="purchasing/orders" id={order.id} fileName={order.po_number} />}
            </div>
          ) : undefined,
        }}
        notices={
          order?.status === "superseded" && order.superseded_by_id ? (
            <InfoBanner
              tone="neutral"
              icon={<ScrollText />}
              title={t("orders.superseded")}
              action={
                <Link
                  to={`/purchasing/orders/${order.superseded_by_id}`}
                  className="font-semibold text-brand-primary hover:underline"
                >
                  {t("orders.openNew")}
                </Link>
              }
            />
          ) : order?.rejected_reason && order.status === "draft" ? (
            <InfoBanner
              tone="danger"
              icon={<ScrollText />}
              title={t("docs.rejectedTitle")}
              description={order.rejected_reason}
            />
          ) : order?.revision_of_id && order.revision_reason ? (
            <InfoBanner
              tone="info"
              icon={<ScrollText />}
              title={t("orders.revisionOf")}
              description={order.revision_reason}
            />
          ) : order?.cancel_reason || order?.close_reason ? (
            <InfoBanner
              tone="neutral"
              icon={<ScrollText />}
              title={order.cancel_reason ? t("docs.cancelledTitle") : t("orders.closedTitle")}
              description={order.cancel_reason ?? order.close_reason ?? ""}
            />
          ) : undefined
        }
        tabs={
          order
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
                        <Fact label={t("docs.fields.warehouse")} value={order.warehouse_name ?? "—"} />
                        <Fact label={t("docs.fields.orderDate")} value={formatDate(order.order_date, locale)} />
                        <Fact label={t("docs.fields.expectedDate")} value={order.expected_date ? formatDate(order.expected_date, locale) : "—"} />
                        <Fact label={t("docs.fields.paymentTerms")} value={order.payment_terms_days === null ? "—" : t("items.days", { count: order.payment_terms_days })} />
                        <Fact label={t("docs.fields.supplierReference")} value={order.supplier_reference ?? "—"} />
                        <Fact label={t("docs.fields.notes")} value={order.notes ?? "—"} />
                      </dl>
                      <div className="overflow-x-auto rounded-card border border-border">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>{t("docs.fields.item")}</TableHead>
                              <TableHead>{t("docs.fields.unit")}</TableHead>
                              <TableHead className="text-end">{t("docs.fields.qty")}</TableHead>
                              <TableHead className="text-end">{t("docs.fields.unitPrice")}</TableHead>
                              {hasAgreements && <TableHead className="text-end">{t("gaps.orders.agreedPrice")}</TableHead>}
                              {hasAgreements && <TableHead className="text-end">{t("gaps.orders.priceDiff")}</TableHead>}
                              <TableHead>{t("docs.fields.taxGroup")}</TableHead>
                              <TableHead className="text-end">{t("docs.fields.total")}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {order.lines.map((line) => (
                              <TableRow key={line.id}>
                                <TableCell><bdi>{line.item_name ?? "—"}</bdi></TableCell>
                                <TableCell dir="ltr">{line.uom_symbol ?? line.uom_code ?? "—"}</TableCell>
                                <TableCell className="text-end tabular-nums">{fmtQty(line.qty_ordered)}</TableCell>
                                <TableCell className="text-end">
                                  <span className="inline-flex flex-col items-end gap-1">
                                    {line.unit_price === null ? t("orders.noPrice") : <Amount value={line.unit_price} />}
                                    {line.price_source && <Badge variant={PRICE_SOURCE_TONE[line.price_source] ?? "neutral"}>{t(`gaps.orders.source.${line.price_source}`)}</Badge>}
                                  </span>
                                </TableCell>
                                {hasAgreements && <TableCell className="text-end">{line.agreed_price ? <Amount value={line.agreed_price} /> : "—"}</TableCell>}
                                {hasAgreements && <TableCell className="text-end">{line.price_diff && Number(line.price_diff) !== 0 ? <Amount value={line.price_diff} /> : "—"}</TableCell>}
                                <TableCell>{groupName(line.tax_group_code)}</TableCell>
                                <TableCell className="text-end"><Amount value={line.line_total} /></TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                      <dl className="ms-auto max-w-xs space-y-1 type-body-sm">
                        <Total label={t("docs.fields.subtotal")} value={order.subtotal} />
                        <Total label={t("docs.fields.tax")} value={order.tax_total} />
                        <Total label={t("docs.fields.total")} value={order.total} strong />
                      </dl>
                      <ApprovalPath approval={approval} />
                    </div>
                  ),
                },
                {
                  value: "progress",
                  label: t("orders.progress"),
                  hidden: !showProgress,
                  icon: (
                    <PackageCheck
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: (
                    <ul className="space-y-3">
                      {(progress.data?.lines ?? []).map((line) => (
                        <li
                          key={line.line_id}
                          className="space-y-1.5 rounded-card border border-border bg-surface p-3"
                        >
                          <div className="flex flex-wrap justify-between gap-2 type-body-sm">
                            <bdi className="font-semibold text-fg">{line.item_name}</bdi>
                            <span className="text-fg-secondary">
                              {t("orders.progressLine", { received: fmtQty(line.qty_received), ordered: fmtQty(line.qty_ordered), invoiced: fmtQty(line.qty_invoiced) })}
                            </span>
                          </div>
                          <Meter
                            label={line.item_name ?? ""}
                            value={Number(line.percent_received)}
                            max={100}
                          />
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
                  content: <EventsList events={order.events} />,
                },
              ]
            : []
        }
      />

      {order && dialog === "edit" && (
        <OrderSheet
          order={order}
          onOpenChange={() => setDialog(null)}
        />
      )}

      {order && dialog === "revise" && (
        <ReasonDialog
          title={t("orders.reviseTitle", { number: order.po_number })}
          description={t("orders.reviseDescription")}
          confirmLabel={t("orders.revise")}
          destructive={false}
          successMessage={t("orders.revised")}
          onOpenChange={() => setDialog(null)}
          onConfirm={async (reason) => {
            const next = await action.mutateAsync({ id: order.id, action: "revise", reason });

            navigate(`/purchasing/orders/${next.id}`);
          }}
        />
      )}

      {order && dialog === "cancel" && (
        <ReasonDialog
          title={t("orders.cancelTitle", { number: order.po_number })}
          description={t("orders.cancelDescription")}
          confirmLabel={t("docs.cancel")}
          successMessage={t("orders.cancelled", { number: order.po_number })}
          onOpenChange={() => setDialog(null)}
          onConfirm={(reason) => action.mutateAsync({ id: order.id, action: "cancel", reason })}
        />
      )}

      {order && belowMoq !== null && (
        <ConfirmDialog
          open
          onOpenChange={() => setBelowMoq(null)}
          title={t("gaps.orders.belowMoqTitle")}
          description={t("gaps.orders.belowMoqDescription")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("gaps.orders.submitAnyway")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="primary"
          onConfirm={async () => {
            await action.mutateAsync({ id: order.id, action: "submit", confirmBelowMoq: true });
            toast.success(belowMoq);
          }}
          onConfirmError={showError}
        />
      )}

      {order && dialog === "close" && (
        <ReasonDialog
          title={t("orders.closeTitle", { number: order.po_number })}
          description={t("orders.closeDescription")}
          confirmLabel={t("orders.close")}
          destructive={false}
          successMessage={t("orders.closed", { number: order.po_number })}
          onOpenChange={() => setDialog(null)}
          onConfirm={(reason) => action.mutateAsync({ id: order.id, action: "close", reason })}
        />
      )}

      {order && (dialog === "approve" || dialog === "reject") && (
        <DecisionDialog
          key={dialog}
          documentType="pur_order"
          documentId={order.id}
          documentNumber={order.po_number}
          decision={dialog}
          onOpenChange={() => setDialog(null)}
        />
      )}
    </>
  );
}

function Total({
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
