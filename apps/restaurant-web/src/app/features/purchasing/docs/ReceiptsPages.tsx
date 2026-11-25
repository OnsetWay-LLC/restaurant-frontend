import {
  useState,
} from "react";

import {
  ClipboardCheck,
  FileText,
  History,
  PackageCheck,
  Plus,
  ScrollText,
  Trash2,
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
  usePurErrorToast,
} from "../gaps/gaps-ui";
import {
  BarcodeScanBox,
} from "../barcodes/BarcodeScanBox";
import {
  addScannedLine,
} from "../barcodes/pur-barcodes";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  Amount,
} from "../../accounting/components/accounting-ui";

import {
  ItemPicker,
} from "../../inventory/items/components/ItemPicker";

import {
  useLocations,
} from "../../inventory/locations/locations.queries";

import {
  UnitPicker,
} from "../../inventory/uom/components/UnitPicker";

import {
  PUR,
} from "../purchasing-permissions";
import {
  ReceiptPrintActions,
} from "../../../lib/ReceiptPrintActions";

import {
  ReceiptSuggestionLinks,
} from "../gaps/ReceiptSuggestionLinks";

import {
  useSuppliers,
} from "../suppliers/suppliers.queries";

import {
  fmtQty,
} from "./doc-common";

import {
  DocStatusBadge,
  EntryLinks,
  EventsList,
  ReasonDialog,
  StatusFilter,
  WarehouseSelect,
} from "./doc-ui";

import {
  useOrders,
} from "./orders";

import {
  inspectBody,
  inspectValues,
  QC_TONE,
  RECEIPT_STATUSES,
  receiptActions,
  receiptBody,
  receiptProblem,
  receiptValues,
  REJECT_CODES,
  useReceipt,
  useReceiptAction,
  useReceipts,
  useReceiveOrder,
  useSaveReceipt,
  type GoodsReceipt,
  type InspectValues,
  type QcStatus,
  type ReceiptLineValues,
  type ReceiptValues,
} from "./receipts";

import {
  Fact,
} from "./RequestsPages";

const PAGE_SIZE = 25;

function useRejectOptions() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  return REJECT_CODES.map((code) => ({ value: code, label: t(`receipts.rejectReasons.${code}`) }));
}

function QcBadge({
  status,
}: {
  status: QcStatus;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  return <Badge variant={QC_TONE[status]}>{t(`receipts.qc.${status}`)}</Badge>;
}

/*
 * ==========================================
 * GOODS RECEIPTS — /purchasing/receipts
 * ==========================================
 */
export function GoodsReceiptsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const canCreate =
    useCan(PUR.receiptCreate);

  const list =
    useListUrlState(["status"]);

  const query =
    useReceipts({ status: list.filters.status ?? undefined, search: list.search || undefined, page: list.page, limit: PAGE_SIZE });

  const [
    dialog,
    setDialog,
  ] =
    useState<"order" | "free" | null>(null);

  const pageCount =
    Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));

  return (
    <>
      <ListPageTemplate
        title={t("receipts.title")}
        description={t("receipts.description")}
        primaryAction={
          canCreate ? (
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => setDialog("order")}>
                <PackageCheck
                  aria-hidden="true"
                  className="size-4"
                />
                {t("receipts.fromOrder")}
              </Button>
              <Button
                variant="outline"
                onClick={() => setDialog("free")}
              >
                <Plus
                  aria-hidden="true"
                  className="size-4"
                />
                {t("receipts.withoutOrder")}
              </Button>
            </div>
          ) : undefined
        }
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("receipts.search") }}
        filters={
          <StatusFilter
            statuses={RECEIPT_STATUSES}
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
            <PackageCheck
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("receipts.empty"),
          description: t("receipts.emptyHint"),
        }}
        pagination={{ page: Math.min(list.page, pageCount), pageCount, onPageChange: list.setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("docs.fields.number")}</TableHead>
                <TableHead>{t("docs.fields.supplier")}</TableHead>
                <TableHead>{t("receipts.order")}</TableHead>
                <TableHead>{t("receipts.date")}</TableHead>
                <TableHead className="text-end">{t("docs.fields.total")}</TableHead>
                <TableHead>{t("receipts.quality")}</TableHead>
                <TableHead>{t("docs.fields.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(query.data?.items ?? []).map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link
                      dir="ltr"
                      to={`/purchasing/receipts/${row.id}`}
                      className="font-semibold text-fg hover:text-brand-primary hover:underline"
                    >
                      {row.grn_number}
                    </Link>
                  </TableCell>
                  <TableCell><bdi>{row.supplier_name ?? "—"}</bdi></TableCell>
                  <TableCell dir="ltr">{row.order_number ?? "—"}</TableCell>
                  <TableCell>{formatDate(row.receipt_date, locale)}</TableCell>
                  <TableCell className="text-end"><Amount value={row.total_cost} /></TableCell>
                  <TableCell><QcBadge status={row.qc_status} /></TableCell>
                  <TableCell><DocStatusBadge status={row.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {dialog === "order" && <FromOrderSheet onOpenChange={() => setDialog(null)} />}
      {dialog === "free" && <ReceiptSheet onOpenChange={() => setDialog(null)} />}
    </>
  );
}

function FromOrderSheet({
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

  const navigate =
    useNavigate();

  const sent =
    useOrders({ status: "sent", page: 1, limit: 100 });

  const partial =
    useOrders({ status: "partially_received", page: 1, limit: 100 });

  const receive =
    useReceiveOrder();

  const showError =
    usePurErrorToast();

  const [
    orderId,
    setOrderId,
  ] =
    useState("");

  const orders =
    [...(sent.data?.items ?? []), ...(partial.data?.items ?? [])];

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("receipts.fromOrder")}
      description={t("receipts.fromOrderHint")}
      submitLabel={t("receipts.startReceipt")}
      submitDisabled={!orderId}
      isSubmitting={receive.isPending}
      isDirty={Boolean(orderId)}
      onSubmit={async () => {
        try {
          const saved = await receive.mutateAsync(orderId);

          navigate(`/purchasing/receipts/${saved.id}`);
        } catch (error) {
          showError(error);
        }
      }}
      size="sm"
    >
      <FormField
        id="receipt-order"
        label={t("receipts.order")}
        required
      >
        <Combobox
          id="receipt-order"
          value={orderId}
          placeholder={t("receipts.pickOrder")}
          emptyLabel={t("receipts.noOrders")}
          onValueChange={setOrderId}
          options={orders.map((order) => ({ value: order.id, label: `${order.po_number} · ${order.supplier_name ?? ""}` }))}
        />
      </FormField>
    </FormSheet>
  );
}

let freeLineSeq = 0;

function emptyReceiptLine(): ReceiptLineValues {
  freeLineSeq += 1;

  return { key: `free-${freeLineSeq}`, order_line_id: "", item_id: "", item_name: "", uom_id: "", qty_received: "", qty_rejected: "", unit_cost: "", batch_no: "", expiry_date: "", location_id: "", reject_reason_code: "", reject_reason: "" };
}

/*
 * New (without an order) or edit a draft. Lines
 * of an order keep their item, unit and cost.
 */
function ReceiptSheet({
  receipt,
  onOpenChange,
}: {
  receipt?: GoodsReceipt;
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
    useSaveReceipt();

  const showError =
    usePurErrorToast();

  const rejectOptions =
    useRejectOptions();

  const linked =
    Boolean(receipt?.order_id);

  const suppliers =
    useSuppliers({ page: 1, limit: 100, status: "active" }, !receipt);

  const [
    values,
    setValues,
  ] =
    useState<ReceiptValues>(() => (receipt ? receiptValues(receipt) : { supplier_id: "", warehouse_id: "", receipt_date: todayDay(), delivery_note_no: "", notes: "", lines: [emptyReceiptLine()] }));

  const locations =
    useLocations(values.warehouse_id || null, { enabled: Boolean(values.warehouse_id) });

  const problem =
    receiptProblem(values, linked);

  const set =
    (patch: Partial<ReceiptValues>) => setValues((current) => ({ ...current, ...patch }));

  const setLine =
    (index: number, patch: Partial<ReceiptLineValues>) =>
      setValues((current) => ({ ...current, lines: current.lines.map((line, at) => (at === index ? { ...line, ...patch } : line)) }));

  const locationOptions =
    [{ value: "none", label: t("receipts.defaultLocation") }, ...(locations.data ?? []).filter((location) => location.isActive).map((location) => ({ value: location.id, label: location.name }))];

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={receipt ? t("receipts.editTitle", { number: receipt.grn_number }) : t("receipts.withoutOrder")}
      description={t("receipts.formDescription")}
      submitLabel={receipt ? t("common.save") : t("requests.saveDraft")}
      submitDisabled={Boolean(problem)}
      isSubmitting={save.isPending}
      isDirty
      onSubmit={async () => {
        try {
          const saved = await save.mutateAsync({ id: receipt?.id, body: receiptBody(values, Boolean(receipt), linked) });

          toast.success(t("receipts.saved", { number: saved.grn_number }));
          onOpenChange();

          if (!receipt) navigate(`/purchasing/receipts/${saved.id}`);
        } catch (error) {
          showError(error);
        }
      }}
      size="lg"
    >
      {!receipt && (
        <FormField
          id="receipt-supplier"
          label={t("docs.fields.supplier")}
          required
        >
          <Combobox
            id="receipt-supplier"
            value={values.supplier_id}
            placeholder={t("docs.pickSupplier")}
            emptyLabel={t("docs.noSuppliers")}
            onValueChange={(supplier_id) => set({ supplier_id })}
            options={(suppliers.data?.items ?? []).map((supplier) => ({ value: supplier.id, label: supplier.name }))}
          />
        </FormField>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField
          id="receipt-warehouse"
          label={t("docs.fields.warehouse")}
          required
        >
          <WarehouseSelect
            value={values.warehouse_id}
            onChange={(warehouse_id) => set({ warehouse_id })}
          />
        </FormField>
        <FormField
          id="receipt-date"
          label={t("receipts.date")}
          description={values.receipt_date > todayDay() ? t("receipts.futureHint") : undefined}
          required
        >
          <Input
            id="receipt-date"
            type="date"
            value={values.receipt_date}
            onChange={(event) => set({ receipt_date: event.target.value })}
          />
        </FormField>
        <FormField
          id="receipt-note"
          label={t("receipts.deliveryNote")}
        >
          <Input
            id="receipt-note"
            dir="ltr"
            maxLength={100}
            value={values.delivery_note_no}
            onChange={(event) => set({ delivery_note_no: event.target.value })}
          />
        </FormField>
      </div>

      {!linked && (
        <BarcodeScanBox
          supplierId={values.supplier_id || undefined}
          onScanned={(scanned) =>
            setValues((current) => ({
              ...current,
              lines: addScannedLine(current.lines, scanned, {
                qty: (line) => line.qty_received,
                withQty: (line, qty_received) => ({ ...line, qty_received }),
                fill: (line) => ({ ...line, item_id: scanned.item_id, item_name: scanned.item_name, uom_id: scanned.uom_id, unit_cost: line.unit_cost || scanned.unit_price }),
                make: emptyReceiptLine,
              }),
            }))
          }
        />
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="type-body font-semibold text-fg">{t("docs.lines")}</h3>
          {!linked && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => set({ lines: [...values.lines, emptyReceiptLine()] })}
            >
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("docs.addLine")}
            </Button>
          )}
        </div>
        {values.lines.map((line, index) => (
          <div
            key={line.key}
            className="space-y-3 rounded-card border border-border p-3"
          >
            {linked ? (
              <p className="type-body-sm font-semibold text-fg"><bdi>{line.item_name}</bdi></p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-start">
                <FormField
                  id={`rl-item-${index}`}
                  label={t("docs.fields.item")}
                  required
                >
                  <ItemPicker
                    id={`rl-item-${index}`}
                    value={line.item_id}
                    selected={line.item_id ? { id: line.item_id, name: line.item_name, sku: null, baseUomId: line.uom_id } : null}
                    placeholder={t("docs.pickItem")}
                    onSelect={(picked) => setLine(index, { item_id: picked?.id ?? "", item_name: picked?.name ?? "", uom_id: picked?.baseUomId ?? "" })}
                  />
                </FormField>
                <FormField
                  id={`rl-unit-${index}`}
                  label={t("docs.fields.unit")}
                  required
                >
                  <UnitPicker
                    id={`rl-unit-${index}`}
                    value={line.uom_id}
                    placeholder={t("docs.pickUnit")}
                    onChange={(uom_id) => setLine(index, { uom_id })}
                  />
                </FormField>
                <FormField
                  id={`rl-cost-${index}`}
                  label={t("receipts.unitCost")}
                  required
                >
                  <Input
                    id={`rl-cost-${index}`}
                    inputMode="decimal"
                    dir="ltr"
                    value={line.unit_cost}
                    onChange={(event) => setLine(index, { unit_cost: event.target.value })}
                  />
                </FormField>
                <div className="sm:pt-7">
                  <IconButton
                    type="button"
                    variant="ghost"
                    aria-label={t("docs.removeLine", { number: index + 1 })}
                    icon={<Trash2 />}
                    disabled={values.lines.length === 1}
                    onClick={() => set({ lines: values.lines.filter((_, at) => at !== index) })}
                  />
                </div>
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <FormField
                id={`rl-received-${index}`}
                label={t("receipts.accepted")}
                required
              >
                <Input
                  id={`rl-received-${index}`}
                  inputMode="decimal"
                  dir="ltr"
                  value={line.qty_received}
                  onChange={(event) => setLine(index, { qty_received: event.target.value })}
                />
              </FormField>
              <FormField
                id={`rl-rejected-${index}`}
                label={t("receipts.rejected")}
              >
                <Input
                  id={`rl-rejected-${index}`}
                  inputMode="decimal"
                  dir="ltr"
                  value={line.qty_rejected}
                  onChange={(event) => setLine(index, { qty_rejected: event.target.value })}
                />
              </FormField>
              <FormField
                id={`rl-batch-${index}`}
                label={t("receipts.batch")}
              >
                <Input
                  id={`rl-batch-${index}`}
                  dir="ltr"
                  maxLength={100}
                  value={line.batch_no}
                  onChange={(event) => setLine(index, { batch_no: event.target.value })}
                />
              </FormField>
              <FormField
                id={`rl-expiry-${index}`}
                label={t("receipts.expiry")}
              >
                <Input
                  id={`rl-expiry-${index}`}
                  type="date"
                  value={line.expiry_date}
                  onChange={(event) => setLine(index, { expiry_date: event.target.value })}
                />
              </FormField>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField
                id={`rl-location-${index}`}
                label={t("receipts.location")}
              >
                <Select
                  aria-label={t("receipts.location")}
                  dir={i18n.dir()}
                  value={line.location_id || "none"}
                  onValueChange={(value) => setLine(index, { location_id: value === "none" ? "" : value })}
                  options={locationOptions}
                />
              </FormField>
              {Number(line.qty_rejected.replace(",", ".")) > 0 && (
                <FormField
                  id={`rl-reason-${index}`}
                  label={t("receipts.rejectReason")}
                  required
                >
                  <Select
                    aria-label={t("receipts.rejectReason")}
                    dir={i18n.dir()}
                    value={line.reject_reason_code}
                    placeholder={t("receipts.pickReason")}
                    onValueChange={(reject_reason_code) => setLine(index, { reject_reason_code })}
                    options={rejectOptions}
                  />
                </FormField>
              )}
            </div>
          </div>
        ))}
      </section>

      {problem && <p className="type-caption text-fg-secondary">{t(problem)}</p>}

      <FormField
        id="receipt-notes"
        label={t("docs.fields.notes")}
      >
        <Textarea
          id="receipt-notes"
          rows={2}
          maxLength={500}
          value={values.notes}
          onChange={(event) => set({ notes: event.target.value })}
        />
      </FormField>
    </FormSheet>
  );
}

function InspectSheet({
  receipt,
  onOpenChange,
}: {
  receipt: GoodsReceipt;
  onOpenChange: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const action =
    useReceiptAction();

  const showError =
    usePurErrorToast();

  const rejectOptions =
    useRejectOptions();

  const [
    lines,
    setLines,
  ] =
    useState<InspectValues[]>(() => inspectValues(receipt));

  const [
    notes,
    setNotes,
  ] =
    useState(receipt.qc_notes ?? "");

  const body =
    inspectBody(lines, notes);

  const setLine =
    (index: number, patch: Partial<InspectValues>) => setLines((current) => current.map((line, at) => (at === index ? { ...line, ...patch } : line)));

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("receipts.inspectTitle", { number: receipt.grn_number })}
      description={t("receipts.inspectDescription")}
      submitLabel={t("receipts.saveInspection")}
      submitDisabled={!body}
      isSubmitting={action.isPending}
      isDirty
      onSubmit={async () => {
        if (!body) return;

        try {
          await action.mutateAsync({ id: receipt.id, action: "inspect", body });
          toast.success(t("receipts.inspected"));
          onOpenChange();
        } catch (error) {
          showError(error);
        }
      }}
      size="md"
    >
      <ul className="space-y-3">
        {receipt.lines.map((line, index) => {
          const value = lines[index];
          const accepted = Number((value?.qty_received ?? "").replace(",", "."));
          const rejected = value ? Math.round((value.total - accepted) * 10000) / 10000 : 0;

          return (
            <li
              key={line.id}
              className="space-y-2 rounded-card border border-border p-3"
            >
              <p className="type-body-sm font-semibold text-fg">
                <bdi>{line.item_name}</bdi>
                <span className="ms-2 type-caption text-fg-muted">{t("receipts.arrived", { qty: value?.total ?? 0 })}</span>
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField
                  id={`inspect-${index}`}
                  label={t("receipts.accepted")}
                  required
                >
                  <Input
                    id={`inspect-${index}`}
                    inputMode="decimal"
                    dir="ltr"
                    value={value?.qty_received ?? ""}
                    onChange={(event) => setLine(index, { qty_received: event.target.value })}
                  />
                </FormField>
                <div>
                  <p className="type-caption text-fg-muted">{t("receipts.rejected")}</p>
                  <p className="type-body font-semibold tabular-nums text-fg">{Number.isFinite(rejected) && rejected >= 0 ? rejected : "—"}</p>
                </div>
              </div>
              {rejected > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField
                    id={`inspect-reason-${index}`}
                    label={t("receipts.rejectReason")}
                    required
                  >
                    <Select
                      aria-label={t("receipts.rejectReason")}
                      dir={i18n.dir()}
                      value={value?.reject_reason_code ?? ""}
                      placeholder={t("receipts.pickReason")}
                      onValueChange={(reject_reason_code) => setLine(index, { reject_reason_code })}
                      options={rejectOptions}
                    />
                  </FormField>
                  <FormField
                    id={`inspect-note-${index}`}
                    label={t("receipts.rejectNote")}
                  >
                    <Input
                      id={`inspect-note-${index}`}
                      maxLength={500}
                      value={value?.reject_reason ?? ""}
                      onChange={(event) => setLine(index, { reject_reason: event.target.value })}
                    />
                  </FormField>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <FormField
        id="inspect-notes"
        label={t("docs.fields.notes")}
      >
        <Textarea
          id="inspect-notes"
          rows={2}
          maxLength={500}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </FormField>
    </FormSheet>
  );
}

export function GoodsReceiptDetailPage() {
  const {
    receiptId = "",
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
    useReceipt(receiptId);

  const action =
    useReceiptAction();

  const showError =
    usePurErrorToast();

  const receipt =
    query.data;

  const can = {
    create: useCan(PUR.receiptCreate),
    post: useCan(PUR.receiptPost),
    reverse: useCan(PUR.receiptReverse),
    qc: useCan(PUR.receiptQc),
  };

  const canApproveOver =
    useCan(PUR.receiptApproveOver);

  const [
    dialog,
    setDialog,
  ] =
    useState<"edit" | "inspect" | "cancel" | "reverse" | "over" | null>(null);

  /*
   * Posting over the tolerance is refused until
   * someone approves it; that's when it's offered.
   */
  const [
    needsOverApproval,
    setNeedsOverApproval,
  ] =
    useState(false);

  const actions =
    receipt ? receiptActions(receipt.status, can) : [];

  const notFound =
    query.isError && toApiError(query.error).code === "GOODS_RECEIPT_NOT_FOUND";

  const postIt =
    () => {
      if (!receipt) return;

      action
        .mutateAsync({ id: receipt.id, action: "post" })
        .then(() => toast.success(t("receipts.posted", { number: receipt.grn_number })))
        .catch((error: unknown) => {
          if (toApiError(error).code === "OVER_RECEIPT_APPROVAL_REQUIRED") setNeedsOverApproval(true);

          showError(error);
        });
    };

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : notFound ? "notFound" : query.isError || !receipt ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        back={{ to: "/purchasing/receipts", label: t("receipts.title") }}
        tabsLabel={t("docs.tabsLabel")}
        header={{
          title: <span dir="ltr">{receipt?.grn_number ?? ""}</span>,
          subtitle: receipt ? <bdi>{receipt.supplier_name ?? ""}</bdi> : undefined,
          badges: receipt ? (
            <>
              <DocStatusBadge status={receipt.status} />
              <QcBadge status={receipt.qc_status} />
            </>
          ) : undefined,
          actions: receipt ? (
            <div className="flex flex-wrap gap-2">
              {actions.includes("post") && (
                <Button
                  disabled={receipt.qc_status === "pending"}
                  isLoading={action.isPending}
                  loadingText={t("common.saving")}
                  onClick={postIt}
                >
                  {t("receipts.post")}
                </Button>
              )}
              {actions.includes("inspect") && (
                <Button
                  variant="outline"
                  onClick={() => setDialog("inspect")}
                >
                  <ClipboardCheck
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("receipts.inspect")}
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
              {receipt.status !== "cancelled" && <ReceiptPrintActions doc="purchasing/goods-receipts" id={receipt.id} fileName={receipt.grn_number} />}
            </div>
          ) : undefined,
        }}
        notices={
          receipt?.status === "draft" && receipt.qc_status === "pending" ? (
            <InfoBanner
              tone="warning"
              icon={<ClipboardCheck />}
              title={t("receipts.qcNeeded")}
              description={t("receipts.qcNeededHint")}
            />
          ) : receipt?.status === "draft" && needsOverApproval && !receipt.over_receipt_approved_at ? (
            <InfoBanner
              tone="warning"
              icon={<TriangleAlert />}
              title={t("receipts.overTitle")}
              description={canApproveOver ? t("receipts.overHint") : t("receipts.overAsk")}
              action={
                canApproveOver ? (
                  <Button
                    size="sm"
                    onClick={() => setDialog("over")}
                  >
                    {t("receipts.approveOver")}
                  </Button>
                ) : undefined
              }
            />
          ) : receipt?.reverse_reason || receipt?.cancel_reason ? (
            <InfoBanner
              tone="neutral"
              icon={<ScrollText />}
              title={receipt.reverse_reason ? t("receipts.reversedTitle") : t("docs.cancelledTitle")}
              description={receipt.reverse_reason ?? receipt.cancel_reason ?? ""}
            />
          ) : undefined
        }
        tabs={
          receipt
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
                        <Fact label={t("docs.fields.warehouse")} value={receipt.warehouse_name ?? "—"} />
                        <Fact label={t("receipts.date")} value={formatDate(receipt.receipt_date, locale)} />
                        <Fact label={t("receipts.deliveryNote")} value={receipt.delivery_note_no ?? "—"} />
                        <Fact label={t("docs.fields.notes")} value={receipt.notes ?? "—"} />
                        {receipt.qc_notes && <Fact label={t("receipts.quality")} value={receipt.qc_notes} />}
                        {receipt.over_receipt_reason && <Fact label={t("receipts.overReason")} value={receipt.over_receipt_reason} />}
                        <EntryLinks label={t("docs.entries")} entries={receipt.journal_entries ?? []} />
                      </dl>
                      {receipt.order_id && (
                        <Link
                          dir="ltr"
                          to={`/purchasing/orders/${receipt.order_id}`}
                          className="font-semibold text-brand-primary hover:underline"
                        >
                          {receipt.order_number}
                        </Link>
                      )}
                      <ReceiptSuggestionLinks
                        receiptId={receipt.id}
                        status={receipt.status}
                        lines={receipt.lines}
                      />
                      <div className="overflow-x-auto rounded-card border border-border">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>{t("docs.fields.item")}</TableHead>
                              <TableHead>{t("docs.fields.unit")}</TableHead>
                              <TableHead className="text-end">{t("receipts.accepted")}</TableHead>
                              <TableHead className="text-end">{t("receipts.rejected")}</TableHead>
                              <TableHead>{t("receipts.batch")}</TableHead>
                              <TableHead>{t("receipts.expiry")}</TableHead>
                              <TableHead className="text-end">{t("docs.fields.total")}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {receipt.lines.map((line) => (
                              <TableRow key={line.id}>
                                <TableCell><bdi>{line.item_name ?? "—"}</bdi></TableCell>
                                <TableCell dir="ltr">{line.uom_code ?? "—"}</TableCell>
                                <TableCell className="text-end tabular-nums">{fmtQty(line.qty_received)}</TableCell>
                                <TableCell className="text-end">
                                  <span className="tabular-nums">{fmtQty(line.qty_rejected)}</span>
                                  {line.reject_reason_code && <span className="block type-caption text-fg-muted">{t(`receipts.rejectReasons.${line.reject_reason_code}`, { defaultValue: t("receipts.rejectReasons.other") })}</span>}
                                </TableCell>
                                <TableCell dir="ltr">{line.batch_no ?? "—"}</TableCell>
                                <TableCell>{line.expiry_date ? formatDate(line.expiry_date, locale) : "—"}</TableCell>
                                <TableCell className="text-end"><Amount value={line.total_cost} /></TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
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
                  content: <EventsList events={receipt.events} />,
                },
              ]
            : []
        }
      />

      {receipt && dialog === "edit" && (
        <ReceiptSheet
          receipt={receipt}
          onOpenChange={() => setDialog(null)}
        />
      )}

      {receipt && dialog === "inspect" && (
        <InspectSheet
          receipt={receipt}
          onOpenChange={() => setDialog(null)}
        />
      )}

      {receipt && dialog === "cancel" && (
        <ReasonDialog
          title={t("receipts.cancelTitle", { number: receipt.grn_number })}
          description={t("receipts.cancelDescription")}
          confirmLabel={t("docs.cancel")}
          successMessage={t("receipts.cancelled", { number: receipt.grn_number })}
          onOpenChange={() => setDialog(null)}
          onConfirm={(reason) => action.mutateAsync({ id: receipt.id, action: "cancel", body: { reason } })}
        />
      )}

      {receipt && dialog === "reverse" && (
        <ReasonDialog
          title={t("receipts.reverseTitle", { number: receipt.grn_number })}
          description={t("receipts.reverseDescription")}
          confirmLabel={t("receipts.reverse")}
          successMessage={t("receipts.reversed", { number: receipt.grn_number })}
          onOpenChange={() => setDialog(null)}
          onConfirm={(reason) => action.mutateAsync({ id: receipt.id, action: "reverse", body: { reason } })}
        />
      )}

      {receipt && dialog === "over" && (
        <ReasonDialog
          title={t("receipts.approveOver")}
          description={t("receipts.overHint")}
          confirmLabel={t("receipts.approveOver")}
          destructive={false}
          minLength={5}
          successMessage={t("receipts.overApproved")}
          onOpenChange={() => setDialog(null)}
          onConfirm={(reason) => action.mutateAsync({ id: receipt.id, action: "approve-over-receipt", body: { reason } })}
        />
      )}
    </>
  );
}
