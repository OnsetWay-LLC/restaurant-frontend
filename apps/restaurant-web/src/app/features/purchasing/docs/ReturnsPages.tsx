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
  Banknote,
  FileMinus2,
  FileText,
  History,
  PackageMinus,
  Plus,
  ScrollText,
  Ship,
  Trash2,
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
  useErrorToast,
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
  ConfirmDialog,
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
  useBranchContext,
} from "../../../branch/branch-context";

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
  usePostableAccounts,
} from "../../accounting/accounting.queries";

import {
  AccountPicker,
  Amount,
} from "../../accounting/components/accounting-ui";

import {
  ACC,
} from "../../accounting/accounting-permissions";

import {
  ItemPicker,
} from "../../inventory/items/components/ItemPicker";

import {
  useWarehouses,
} from "../../inventory/warehouses/warehouses.queries";

import {
  UnitPicker,
} from "../../inventory/uom/components/UnitPicker";

import {
  useTaxGroups,
} from "../../tax/tax.queries";

import {
  apiGet,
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
  EntryLinks,
  EventsList,
  ReasonDialog,
  StatusFilter,
  WarehouseSelect,
} from "./doc-ui";

import {
  PAYMENT_METHODS,
  useInvoices,
} from "./invoices";

import {
  keepAccountFor,
} from "../../accounting/vouchers/method-accounts";

import {
  PayingAccountNotice,
} from "../../accounting/vouchers/PayingAccountNotice";

import {
  usePayingAccountHint,
  usePayingAccounts,
} from "../../accounting/vouchers/use-paying-accounts";

import {
  useReceipts,
  type GoodsReceipt,
} from "./receipts";

import {
  Fact,
} from "./RequestsPages";

import {
  usePurErrorToast,
} from "../gaps/gaps-ui";

import {
  ALLOCATION_METHODS,
  canRefund,
  COST_TYPES,
  DEBIT_NOTE_STATUSES,
  debitNoteBody,
  LANDED_STATUSES,
  landedBody,
  linkedReturnBody,
  refundableOf,
  hasRefund,
  refundBody,
  RETURN_STATUSES,
  returnActions,
  returnValue,
  unlinkedReturnBody,
  useCreateDebitNote,
  useCreateLanded,
  useDebitNote,
  useDebitNoteAction,
  useDebitNotes,
  useDeleteLanded,
  useLandedAction,
  useLandedCost,
  useLandedCosts,
  useReturn,
  useReturnAction,
  useReturnRefund,
  useReturns,
  useSaveReturn,
  type DebitNoteValues,
  type LandedValues,
  type LinkedLineValues,
  type RefundValues,
  type SupplierReturn,
  type UnlinkedLineValues,
  type UnlinkedValues,
} from "./returns";

const PAGE_SIZE = 25;

/*
 * ==========================================
 * PURCHASE RETURNS — /purchasing/returns
 * ==========================================
 */
export function ReturnsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const canCreate =
    useCan(PUR.returnCreate);

  const list =
    useListUrlState(["status"]);

  const query =
    useReturns({ status: list.filters.status ?? undefined, search: list.search || undefined, page: list.page, limit: PAGE_SIZE });

  const [
    dialog,
    setDialog,
  ] =
    useState<"linked" | "unlinked" | null>(null);

  const pageCount =
    Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));

  return (
    <>
      <ListPageTemplate
        title={t("returns.title")}
        description={t("returns.description")}
        primaryAction={
          canCreate ? (
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => setDialog("linked")}>
                <Plus
                  aria-hidden="true"
                  className="size-4"
                />
                {t("returns.fromReceipt")}
              </Button>
              <Button
                variant="outline"
                onClick={() => setDialog("unlinked")}
              >
                {t("returns.withoutReceipt")}
              </Button>
            </div>
          ) : undefined
        }
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("returns.search") }}
        filters={
          <StatusFilter
            statuses={RETURN_STATUSES}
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
            <PackageMinus
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("returns.empty"),
          description: t("returns.emptyHint"),
        }}
        pagination={{ page: Math.min(list.page, pageCount), pageCount, onPageChange: list.setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("docs.fields.number")}</TableHead>
                <TableHead>{t("docs.fields.supplier")}</TableHead>
                <TableHead>{t("returns.type")}</TableHead>
                <TableHead>{t("returns.date")}</TableHead>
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
                      to={`/purchasing/returns/${row.id}`}
                      className="font-semibold text-fg hover:text-brand-primary hover:underline"
                    >
                      {row.return_number}
                    </Link>
                  </TableCell>
                  <TableCell><bdi>{row.supplier_name ?? "—"}</bdi></TableCell>
                  <TableCell>{row.receipt_number ? <span dir="ltr">{row.receipt_number}</span> : t("returns.unlinked")}</TableCell>
                  <TableCell>{formatDate(row.return_date, locale)}</TableCell>
                  <TableCell className="text-end"><Amount value={row.total} /></TableCell>
                  <TableCell><DocStatusBadge status={row.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {dialog === "linked" && <LinkedReturnSheet onOpenChange={() => setDialog(null)} />}
      {dialog === "unlinked" && <UnlinkedReturnSheet onOpenChange={() => setDialog(null)} />}
    </>
  );
}

/*
 * From a posted receipt: what can still go back,
 * or edit a linked draft.
 */
function LinkedReturnSheet({
  existing,
  onOpenChange,
}: {
  existing?: SupplierReturn;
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
    useSaveReturn();

  const showError =
    useErrorToast();

  const receipts =
    useReceipts({ status: "posted", page: 1, limit: 100 }, !existing);

  const [
    receiptId,
    setReceiptId,
  ] =
    useState(existing?.receipt_id ?? "");

  const [
    values,
    setValues,
  ] =
    useState({
      return_date: existing?.return_date ?? todayDay(),
      reason: existing?.reason ?? "",
      notes: existing?.notes ?? "",
      lines: (existing?.lines ?? []).map((line): LinkedLineValues => ({ receipt_line_id: line.receipt_line_id ?? "", label: line.item_name ?? "", qty: String(Number(line.qty)) })),
    });

  const body =
    receiptId ? linkedReturnBody(values) : null;

  const pick =
    async (id: string) => {
      setReceiptId(id);

      try {
        const receipt = await apiGet<GoodsReceipt>(`/purchasing/goods-receipts/${id}`);

        setValues((current) => ({
          ...current,
          lines: receipt.lines
            .map((line) => ({ line, open: openQty(line.qty_received, line.qty_returned) }))
            .filter(({ open }) => open > 0)
            .map(({ line, open }) => ({ receipt_line_id: line.id, label: t("returns.lineLabel", { name: line.item_name ?? "", qty: open }), qty: "" })),
        }));
      } catch (error) {
        showError(error);
      }
    };

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={existing ? t("returns.editTitle", { number: existing.return_number }) : t("returns.fromReceipt")}
      description={t("returns.linkedDescription")}
      submitLabel={existing ? t("common.save") : t("requests.saveDraft")}
      submitDisabled={!body}
      isSubmitting={save.isPending}
      isDirty
      onSubmit={async () => {
        if (!body) return;

        try {
          const saved = await save.mutateAsync(existing ? { method: "patch", path: `/${existing.id}`, body } : { method: "post", path: "", body: { ...body, receipt_id: receiptId } });

          toast.success(t("returns.saved", { number: saved.return_number }));
          onOpenChange();

          if (!existing) navigate(`/purchasing/returns/${saved.id}`);
        } catch (error) {
          showError(error);
        }
      }}
      size="md"
    >
      {!existing && (
        <FormField
          id="return-receipt"
          label={t("returns.receipt")}
          required
        >
          <Combobox
            id="return-receipt"
            value={receiptId}
            placeholder={t("invoices.pickReceipt")}
            emptyLabel={t("invoices.noReceipts")}
            onValueChange={(id) => {
              void pick(id);
            }}
            options={(receipts.data?.items ?? []).map((receipt) => ({ value: receipt.id, label: `${receipt.grn_number} · ${receipt.supplier_name ?? ""}` }))}
          />
        </FormField>
      )}
      <FormField
        id="return-date"
        label={t("returns.date")}
        required
      >
        <Input
          id="return-date"
          type="date"
          value={values.return_date}
          onChange={(event) => setValues((current) => ({ ...current, return_date: event.target.value }))}
        />
      </FormField>
      <FormField
        id="return-reason"
        label={t("docs.reason")}
        description={t("docs.reasonHint")}
        required
      >
        <Textarea
          id="return-reason"
          rows={2}
          maxLength={500}
          value={values.reason}
          onChange={(event) => setValues((current) => ({ ...current, reason: event.target.value }))}
        />
      </FormField>
      <ul className="space-y-2">
        {values.lines.map((line, index) => (
          <li
            key={line.receipt_line_id}
            className="flex items-center justify-between gap-3 rounded-card border border-border p-3"
          >
            <span className="min-w-0 type-body-sm text-fg"><bdi>{line.label}</bdi></span>
            <Input
              aria-label={t("docs.fields.qty")}
              inputMode="decimal"
              dir="ltr"
              className="w-28"
              value={line.qty}
              onChange={(event) => setValues((current) => ({ ...current, lines: current.lines.map((row, at) => (at === index ? { ...row, qty: event.target.value } : row)) }))}
            />
          </li>
        ))}
      </ul>
    </FormSheet>
  );
}

let unlinkedSeq = 0;

function emptyUnlinkedLine(): UnlinkedLineValues {
  unlinkedSeq += 1;

  return { key: `u-${unlinkedSeq}`, item_id: "", item_name: "", uom_id: "", qty: "", unit_cost: "", tax_group_code: "", batch_no: "" };
}

function UnlinkedReturnSheet({
  existing,
  onOpenChange,
}: {
  existing?: SupplierReturn;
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
    useSaveReturn();

  const showError =
    useErrorToast();

  const groups =
    useTaxGroups();

  const suppliers =
    useSuppliers({ page: 1, limit: 100 }, !existing);

  const [
    values,
    setValues,
  ] =
    useState<UnlinkedValues>(() =>
      existing
        ? {
            supplier_id: existing.supplier_id,
            warehouse_id: existing.warehouse_id,
            return_date: existing.return_date,
            reason: existing.reason,
            notes: existing.notes ?? "",
            lines: existing.lines.map((line) => ({ key: line.id, item_id: line.item_id, item_name: line.item_name ?? "", uom_id: line.uom_id, qty: String(Number(line.qty)), unit_cost: String(Number(line.unit_cost)), tax_group_code: line.tax_group_code ?? "", batch_no: line.batch_no ?? "" })),
          }
        : { supplier_id: "", warehouse_id: "", return_date: todayDay(), reason: "", notes: "", lines: [emptyUnlinkedLine()] },
    );

  const body =
    unlinkedReturnBody(values, Boolean(existing));

  const setLine =
    (key: string, patch: Partial<UnlinkedLineValues>) => setValues((current) => ({ ...current, lines: current.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)) }));

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={existing ? t("returns.editTitle", { number: existing.return_number }) : t("returns.withoutReceipt")}
      description={t("returns.unlinkedDescription")}
      submitLabel={existing ? t("common.save") : t("requests.saveDraft")}
      submitDisabled={!body}
      isSubmitting={save.isPending}
      isDirty
      onSubmit={async () => {
        if (!body) return;

        try {
          const saved = await save.mutateAsync(existing ? { method: "patch", path: `/${existing.id}/unlinked`, body } : { method: "post", path: "/unlinked", body });

          toast.success(t("returns.saved", { number: saved.return_number }));
          onOpenChange();

          if (!existing) navigate(`/purchasing/returns/${saved.id}`);
        } catch (error) {
          showError(error);
        }
      }}
      size="lg"
    >
      {!existing && (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="unlinked-supplier"
            label={t("docs.fields.supplier")}
            required
          >
            <Combobox
              id="unlinked-supplier"
              value={values.supplier_id}
              placeholder={t("docs.pickSupplier")}
              emptyLabel={t("docs.noSuppliers")}
              onValueChange={(supplier_id) => setValues((current) => ({ ...current, supplier_id }))}
              options={(suppliers.data?.items ?? []).map((supplier) => ({ value: supplier.id, label: supplier.name }))}
            />
          </FormField>
          <FormField
            id="unlinked-warehouse"
            label={t("docs.fields.warehouse")}
            required
          >
            <WarehouseSelect
              value={values.warehouse_id}
              onChange={(warehouse_id) => setValues((current) => ({ ...current, warehouse_id }))}
            />
          </FormField>
        </div>
      )}
      <FormField
        id="unlinked-date"
        label={t("returns.date")}
        required
      >
        <Input
          id="unlinked-date"
          type="date"
          value={values.return_date}
          onChange={(event) => setValues((current) => ({ ...current, return_date: event.target.value }))}
        />
      </FormField>
      <FormField
        id="unlinked-reason"
        label={t("docs.reason")}
        description={t("docs.reasonHintLong")}
        required
      >
        <Textarea
          id="unlinked-reason"
          rows={2}
          maxLength={500}
          value={values.reason}
          onChange={(event) => setValues((current) => ({ ...current, reason: event.target.value }))}
        />
      </FormField>
      <BarcodeScanBox
        supplierId={values.supplier_id || undefined}
        onScanned={(scanned) =>
          setValues((current) => ({
            ...current,
            lines: addScannedLine(current.lines, scanned, {
              qty: (line) => line.qty,
              withQty: (line, qty) => ({ ...line, qty }),
              fill: (line) => ({ ...line, item_id: scanned.item_id, item_name: scanned.item_name, uom_id: scanned.uom_id, unit_cost: line.unit_cost || scanned.unit_price, tax_group_code: line.tax_group_code || scanned.tax_group_code }),
              make: emptyUnlinkedLine,
            }),
          }))
        }
      />
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="type-body font-semibold text-fg">{t("docs.lines")}</h3>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setValues((current) => ({ ...current, lines: [...current.lines, emptyUnlinkedLine()] }))}
          >
            <Plus
              aria-hidden="true"
              className="size-4"
            />
            {t("docs.addLine")}
          </Button>
        </div>
        {values.lines.map((line, index) => (
          <div
            key={line.key}
            className="space-y-3 rounded-card border border-border p-3"
          >
            <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] sm:items-start">
              <FormField
                id={`ul-item-${index}`}
                label={t("docs.fields.item")}
                required
              >
                <ItemPicker
                  id={`ul-item-${index}`}
                  value={line.item_id}
                  selected={line.item_id ? { id: line.item_id, name: line.item_name, sku: null, baseUomId: line.uom_id } : null}
                  placeholder={t("docs.pickItem")}
                  onSelect={(picked) => setLine(line.key, { item_id: picked?.id ?? "", item_name: picked?.name ?? "", uom_id: picked?.baseUomId ?? "" })}
                />
              </FormField>
              <FormField
                id={`ul-unit-${index}`}
                label={t("docs.fields.unit")}
                required
              >
                <UnitPicker
                  id={`ul-unit-${index}`}
                  value={line.uom_id}
                  placeholder={t("docs.pickUnit")}
                  onChange={(uom_id) => setLine(line.key, { uom_id })}
                />
              </FormField>
              <div className="sm:pt-7">
                <IconButton
                  type="button"
                  variant="ghost"
                  aria-label={t("docs.removeLine", { number: index + 1 })}
                  icon={<Trash2 />}
                  disabled={values.lines.length === 1}
                  onClick={() => setValues((current) => ({ ...current, lines: current.lines.filter((row) => row.key !== line.key) }))}
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <FormField
                id={`ul-qty-${index}`}
                label={t("docs.fields.qty")}
                required
              >
                <Input
                  id={`ul-qty-${index}`}
                  inputMode="decimal"
                  dir="ltr"
                  value={line.qty}
                  onChange={(event) => setLine(line.key, { qty: event.target.value })}
                />
              </FormField>
              <FormField
                id={`ul-cost-${index}`}
                label={t("receipts.unitCost")}
                required
              >
                <Input
                  id={`ul-cost-${index}`}
                  inputMode="decimal"
                  dir="ltr"
                  value={line.unit_cost}
                  onChange={(event) => setLine(line.key, { unit_cost: event.target.value })}
                />
              </FormField>
              <FormField
                id={`ul-tax-${index}`}
                label={t("docs.fields.taxGroup")}
                required
              >
                <Select
                  aria-label={t("docs.fields.taxGroup")}
                  dir={i18n.dir()}
                  value={line.tax_group_code}
                  placeholder={t("docs.pickTax")}
                  onValueChange={(tax_group_code) => setLine(line.key, { tax_group_code })}
                  options={(groups.data ?? []).filter((group) => group.isActive).map((group) => ({ value: group.code, label: group.name }))}
                />
              </FormField>
              <FormField
                id={`ul-batch-${index}`}
                label={t("receipts.batch")}
              >
                <Input
                  id={`ul-batch-${index}`}
                  dir="ltr"
                  maxLength={100}
                  value={line.batch_no}
                  onChange={(event) => setLine(line.key, { batch_no: event.target.value })}
                />
              </FormField>
            </div>
          </div>
        ))}
      </section>
    </FormSheet>
  );
}

export function ReturnDetailPage() {
  const {
    returnId = "",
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
    useReturn(returnId);

  const action =
    useReturnAction();

  const showError =
    useErrorToast();

  const row =
    query.data;

  const can = {
    create: useCan(PUR.returnCreate),
    post: useCan(PUR.returnPost),
    approve: useCan(PUR.returnApprove),
  };

  const canCreateVoucher =
    useCan(ACC.voucherCreate);

  const [
    dialog,
    setDialog,
  ] =
    useState<"edit" | "cancel" | "approve" | "reject" | "reverse" | "refund" | null>(null);

  const actions =
    row ? returnActions(row, can) : [];

  const notFound =
    query.isError && toApiError(query.error).code === "RETURN_NOT_FOUND";

  // 2026-11: posted at cost (older returns show their total).
  const atCost =
    row ? !returnValue(row).legacy : false;

  const run =
    (kind: "submit" | "post", message: string) => {
      if (!row) return;

      action
        .mutateAsync({ id: row.id, action: kind })
        .then(() => toast.success(message))
        .catch(showError);
    };

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : notFound ? "notFound" : query.isError || !row ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        back={{ to: "/purchasing/returns", label: t("returns.title") }}
        tabsLabel={t("docs.tabsLabel")}
        header={{
          title: <span dir="ltr">{row?.return_number ?? ""}</span>,
          subtitle: row ? <bdi>{row.supplier_name ?? ""}</bdi> : undefined,
          badges: row ? <DocStatusBadge status={row.status} /> : undefined,
          actions: row ? (
            <div className="flex flex-wrap gap-2">
              {actions.includes("post") && (
                <Button
                  isLoading={action.isPending}
                  loadingText={t("common.saving")}
                  onClick={() => run("post", t("returns.posted", { number: row.return_number }))}
                >
                  {t("returns.post")}
                </Button>
              )}
              {actions.includes("submit") && (
                <Button
                  isLoading={action.isPending}
                  loadingText={t("common.saving")}
                  onClick={() => run("submit", t("returns.submitted", { number: row.return_number }))}
                >
                  {t("docs.submit")}
                </Button>
              )}
              {actions.includes("approve") && <Button onClick={() => setDialog("approve")}>{t("docs.approve")}</Button>}
              {actions.includes("reject") && (
                <Button
                  variant="outline"
                  onClick={() => setDialog("reject")}
                >
                  {t("docs.reject")}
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
              {canRefund(row, canCreateVoucher) && (
                <Button
                  variant="outline"
                  onClick={() => setDialog("refund")}
                >
                  <Banknote
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("returns.refund.button")}
                </Button>
              )}
              {actions.includes("reverse") && (
                <Button
                  variant="destructive-outline"
                  onClick={() => setDialog("reverse")}
                >
                  {t("returns.reverse")}
                </Button>
              )}
              {row.status !== "cancelled" && <ReceiptPrintActions doc="purchasing/returns" id={row.id} fileName={row.return_number} />}
            </div>
          ) : undefined,
        }}
        notices={
          row?.cancel_reason ? (
            <InfoBanner
              tone="neutral"
              icon={<ScrollText />}
              title={t("docs.cancelledTitle")}
              description={row.cancel_reason}
            />
          ) : row?.approval_note && row.status === "draft" ? (
            <InfoBanner
              tone="danger"
              icon={<ScrollText />}
              title={t("docs.rejectedTitle")}
              description={row.approval_note}
            />
          ) : undefined
        }
        tabs={
          row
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
                        <Fact label={t("returns.date")} value={formatDate(row.return_date, locale)} />
                        <Fact label={t("returns.type")} value={row.receipt_number ?? t("returns.unlinked")} />
                        <Fact label={t("docs.reason")} value={row.reason} />
                      </dl>
                      <ReturnPostingFacts row={row} />
                      <div className="overflow-x-auto rounded-card border border-border">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>{t("docs.fields.item")}</TableHead>
                              <TableHead className="text-end">{t("docs.fields.qty")}</TableHead>
                              <TableHead className="text-end">{t("receipts.unitCost")}</TableHead>
                              {atCost && <TableHead className="text-end">{t("returns.value.cost")}</TableHead>}
                              <TableHead className="text-end">{t("docs.fields.tax")}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {row.lines.map((line) => (
                              <TableRow key={line.id}>
                                <TableCell><bdi>{line.item_name ?? "—"}</bdi></TableCell>
                                <TableCell className="text-end tabular-nums">{fmtQty(line.qty)}</TableCell>
                                <TableCell className="text-end"><Amount value={line.unit_cost} /></TableCell>
                                {atCost && <TableCell className="text-end"><Amount value={line.cost_amount ?? null} /></TableCell>}
                                <TableCell className="text-end"><Amount value={atCost && line.posted_tax !== null && line.posted_tax !== undefined ? line.posted_tax : line.tax_amount} /></TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                      <p className="flex justify-end gap-4 type-body font-semibold text-fg">
                        {t("docs.fields.total")}
                        <Amount value={atCost ? String(returnValue(row).total) : row.total} strong />
                      </p>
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
                  content: <EventsList events={row.events} />,
                },
              ]
            : []
        }
      />

      {row && dialog === "edit" && (row.return_type === "linked" ? (
        <LinkedReturnSheet
          existing={row}
          onOpenChange={() => setDialog(null)}
        />
      ) : (
        <UnlinkedReturnSheet
          existing={row}
          onOpenChange={() => setDialog(null)}
        />
      ))}
      {row && dialog === "cancel" && (
        <ReasonDialog
          title={t("returns.cancelTitle", { number: row.return_number })}
          description={t("returns.cancelDescription")}
          confirmLabel={t("docs.cancel")}
          successMessage={t("returns.cancelled", { number: row.return_number })}
          onOpenChange={() => setDialog(null)}
          onConfirm={(reason) => action.mutateAsync({ id: row.id, action: "cancel", body: { reason } })}
        />
      )}
      {row && dialog === "reverse" && (
        <ReasonDialog
          title={t("returns.reverseTitle", { number: row.return_number })}
          description={t("returns.reverseDescription")}
          confirmLabel={t("returns.reverse")}
          successMessage={t("returns.reversed", { number: row.return_number })}
          onOpenChange={() => setDialog(null)}
          onConfirm={(reason) => action.mutateAsync({ id: row.id, action: "reverse", body: { reason } })}
        />
      )}
      {row && dialog === "refund" && (
        <RefundSheet
          row={row}
          onOpenChange={() => setDialog(null)}
        />
      )}
      {row && dialog === "reject" && (
        <ReasonDialog
          title={t("returns.rejectTitle", { number: row.return_number })}
          description={t("returns.rejectDescription")}
          confirmLabel={t("docs.reject")}
          successMessage={t("returns.rejected", { number: row.return_number })}
          onOpenChange={() => setDialog(null)}
          onConfirm={(note) => action.mutateAsync({ id: row.id, action: "reject", body: { note } })}
        />
      )}
      {row && dialog === "approve" && (
        <ConfirmDialog
          open
          onOpenChange={() => setDialog(null)}
          title={t("returns.approveTitle", { number: row.return_number })}
          description={t("returns.approveDescription")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("docs.approve")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="primary"
          onConfirm={async () => {
            await action.mutateAsync({ id: row.id, action: "approve", body: {} });
            toast.success(t("returns.approved", { number: row.return_number }));
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}

/*
 * 2026-11: what posting made — value at cost
 * (or the total on older returns), cash
 * refunded / still refundable, the entries,
 * the stock-out and the debit note. Numbers,
 * never ids.
 */
function ReturnPostingFacts({
  row,
}: {
  row: SupplierReturn;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  if (row.status !== "posted" && row.status !== "reversed") return null;

  const value =
    returnValue(row);

  /*
   * New returns move as supplier_return; older
   * ones were issues (filter by day only).
   */
  const stockLink =
    `/inventory/ledger?warehouse=${row.warehouse_id}&from=${row.return_date}${value.legacy ? "" : "&type=supplier_return"}`;

  return (
    <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {value.legacy ? (
        <MoneyFact
          label={t("returns.value.total")}
          hint={t("returns.value.legacyHint")}
          value={row.total}
        />
      ) : (
        <>
          <MoneyFact
            label={t("returns.value.cost")}
            value={String(value.cost)}
          />
          <MoneyFact
            label={t("returns.value.tax")}
            value={String(value.tax)}
          />
        </>
      )}
      {row.refunded_amount !== null && row.refunded_amount !== undefined && (
        <MoneyFact
          label={t("returns.value.refunded")}
          value={row.refunded_amount}
        />
      )}
      {row.refundable_amount !== null && row.refundable_amount !== undefined && (
        <MoneyFact
          label={t("returns.value.refundable")}
          value={String(refundableOf(row))}
        />
      )}
      {row.status === "posted" && hasRefund(row) && (
        <p className="type-body-sm text-fg-secondary">{t("returns.reverseAfterRefund")}</p>
      )}
      <EntryLinks
        label={t("docs.entries")}
        entries={row.journal_entries ?? []}
      />
      {row.stock_movement_group_id && (
        <LinkFact
          label={t("returns.links.stock")}
          to={stockLink}
          text={t("returns.links.stockOpen")}
        />
      )}
      {row.debit_note_id && (
        <LinkFact
          label={t("returns.links.debitNote")}
          to={`/purchasing/debit-notes/${row.debit_note_id}`}
          text={t("returns.links.debitNoteOpen")}
        />
      )}
    </dl>
  );
}

function MoneyFact({
  label,
  hint,
  value,
}: {
  label: string;
  hint?: string;
  value: string;
}) {
  return (
    <div className="rounded-card border border-border bg-surface p-3">
      <dt className="type-caption text-fg-muted">{label}</dt>
      <dd className="type-body-sm font-medium text-fg"><Amount value={value} /></dd>
      {hint && <dd className="mt-1 type-caption text-fg-muted">{hint}</dd>}
    </div>
  );
}

function LinkFact({
  label,
  to,
  text,
}: {
  label: string;
  to: string;
  text: string;
}) {
  return (
    <div className="rounded-card border border-border bg-surface p-3">
      <dt className="type-caption text-fg-muted">{label}</dt>
      <dd className="type-body-sm font-medium">
        <Link
          to={to}
          className="text-brand-primary underline-offset-4 hover:underline"
        >
          {text}
        </Link>
      </dd>
    </div>
  );
}

/*
 * «Cash refund»: the supplier pays back — a
 * receipt voucher linked to the return. The
 * amount starts at what's left; the cash or
 * bank account is of the warehouse's branch
 * (picked here when the warehouse has none).
 */
function RefundSheet({
  row,
  onOpenChange,
}: {
  row: SupplierReturn;
  onOpenChange: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const refund =
    useReturnRefund();

  const showError =
    usePurErrorToast();

  const warehouses =
    useWarehouses();

  const {
    branches,
  } =
    useBranchContext();

  const warehouseBranch =
    warehouses.data?.find((warehouse) => warehouse.id === row.warehouse_id)?.branchId ?? null;

  const left =
    refundableOf(row);

  const [
    values,
    setValues,
  ] =
    useState<RefundValues>({ book_branch_id: "", cash_account_id: "", voucher_date: todayDay(), amount: String(left), payment_method: "cash", notes: "" });

  const bookId =
    values.book_branch_id || warehouseBranch || "";

  /*
   * A refund is a receipt voucher: cash → a
   * 1101 box; the others → a 1102 bank or a
   * 1103 collection account (2026-11-23 §1).
   */
  const paying =
    usePayingAccounts({ bookId, method: values.payment_method, direction: "receipt", enabled: Boolean(bookId) });

  const payingHint =
    usePayingAccountHint(values.payment_method, "receipt");

  const set =
    (patch: Partial<RefundValues>) => setValues((current) => ({ ...current, ...patch }));

  const body =
    refundBody({ ...values, book_branch_id: bookId }, row);

  const tooMuch =
    Number(values.amount.trim().replace(",", ".")) > left;

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("returns.refund.title", { number: row.return_number })}
      description={t("returns.refund.description")}
      submitLabel={t("returns.refund.submit")}
      submitDisabled={!body}
      isSubmitting={refund.isPending}
      isDirty
      onSubmit={async () => {
        if (!body) return;

        try {
          const voucher = await refund.mutateAsync(body);

          toast.success(t("returns.refund.done", { number: voucher.voucher_number }));
          onOpenChange();
        } catch (error) {
          showError(error);
        }
      }}
      size="sm"
    >
      {warehouses.isSuccess && !warehouseBranch && (
        <FormField
          id="refund-book"
          label={t("returns.refund.book")}
          description={t("returns.refund.bookHint")}
          required
        >
          <Select
            aria-label={t("returns.refund.book")}
            dir={i18n.dir()}
            value={values.book_branch_id}
            placeholder={t("returns.refund.pickBook")}
            onValueChange={(book_branch_id) => set({ book_branch_id, cash_account_id: "" })}
            options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
          />
        </FormField>
      )}
      <FormField
        id="refund-amount"
        label={t("payments.amount")}
        description={t("returns.refund.left", { amount: left })}
        error={tooMuch ? t("returns.refund.tooMuch", { amount: left }) : undefined}
        required
      >
        <Input
          id="refund-amount"
          inputMode="decimal"
          dir="ltr"
          isInvalid={tooMuch}
          value={values.amount}
          onChange={(event) => set({ amount: event.target.value })}
        />
      </FormField>
      <FormField
        id="refund-cash"
        label={t("returns.refund.cashAccount")}
        description={`${t("returns.refund.cashHint")} ${payingHint}`}
        required
      >
        <AccountPicker
          id="refund-cash"
          accounts={paying.accounts}
          value={values.cash_account_id}
          disabled={!bookId || paying.isPending}
          onChange={(cash_account_id) => set({ cash_account_id })}
        />
      </FormField>
      <PayingAccountNotice
        problem={paying.problem}
        method={values.payment_method}
        direction="receipt"
        onRetry={paying.retry}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="refund-date"
          label={t("returns.refund.date")}
          required
        >
          <Input
            id="refund-date"
            type="date"
            value={values.voucher_date}
            onChange={(event) => set({ voucher_date: event.target.value })}
          />
        </FormField>
        <FormField
          id="refund-method"
          label={t("payments.method")}
          required
        >
          <Select
            aria-label={t("payments.method")}
            dir={i18n.dir()}
            value={values.payment_method}
            onValueChange={(payment_method) => set({ payment_method, cash_account_id: keepAccountFor(paying.all, values.cash_account_id, payment_method, "receipt") })}
            options={PAYMENT_METHODS.map((method) => ({ value: method, label: t(`payments.methods.${method}`) }))}
          />
        </FormField>
      </div>
      <FormField
        id="refund-notes"
        label={t("docs.fields.notes")}
      >
        <Textarea
          id="refund-notes"
          rows={2}
          maxLength={500}
          value={values.notes}
          onChange={(event) => set({ notes: event.target.value })}
        />
      </FormField>
    </FormSheet>
  );
}

/*
 * ==========================================
 * DEBIT NOTES — /purchasing/debit-notes
 * ==========================================
 *
 * A return's note is made and posted with the
 * return and can't be changed here.
 */
export function DebitNotesPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const canCreate =
    useCan(PUR.debitNoteCreate);

  const list =
    useListUrlState(["status"]);

  const query =
    useDebitNotes({ status: list.filters.status ?? undefined, page: list.page, limit: PAGE_SIZE });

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
        title={t("debitNotes.title")}
        description={t("debitNotes.description")}
        primaryAction={
          canCreate ? (
            <Button onClick={() => setCreating(true)}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("debitNotes.add")}
            </Button>
          ) : undefined
        }
        filters={
          <StatusFilter
            statuses={DEBIT_NOTE_STATUSES}
            value={list.filters.status}
            onChange={(value) => list.setFilter("status", value)}
          />
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(list.filters.status)}
        onClearFilters={list.clearAll}
        isEmpty={(query.data?.items.length ?? 0) === 0}
        empty={{
          icon: (
            <FileMinus2
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("debitNotes.empty"),
          description: t("debitNotes.emptyHint"),
        }}
        pagination={{ page: Math.min(list.page, pageCount), pageCount, onPageChange: list.setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("docs.fields.number")}</TableHead>
                <TableHead>{t("docs.fields.supplier")}</TableHead>
                <TableHead>{t("debitNotes.kind")}</TableHead>
                <TableHead>{t("debitNotes.date")}</TableHead>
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
                      to={`/purchasing/debit-notes/${row.id}`}
                      className="font-semibold text-fg hover:text-brand-primary hover:underline"
                    >
                      {row.debit_note_number}
                    </Link>
                  </TableCell>
                  <TableCell><bdi>{row.supplier_name ?? "—"}</bdi></TableCell>
                  <TableCell>{t(`debitNotes.kinds.${row.kind}`)}</TableCell>
                  <TableCell>{formatDate(row.note_date, locale)}</TableCell>
                  <TableCell className="text-end"><Amount value={row.total} /></TableCell>
                  <TableCell><DocStatusBadge status={row.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && <DebitNoteSheet onOpenChange={() => setCreating(false)} />}
    </>
  );
}

function DebitNoteSheet({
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

  const create =
    useCreateDebitNote();

  const showError =
    useErrorToast();

  const {
    branches,
  } =
    useBranchContext();

  const groups =
    useTaxGroups();

  const suppliers =
    useSuppliers({ page: 1, limit: 100 });

  const [
    values,
    setValues,
  ] =
    useState<DebitNoteValues>({ supplier_id: "", branch_id: branches[0]?.id ?? "", invoice_id: "", note_date: todayDay(), reason: "", subtotal: "", tax_group_code: "", counter_account_id: "" });

  const accounts =
    usePostableAccounts(Boolean(values.branch_id), values.branch_id);

  const invoices =
    useInvoices({ status: "posted", supplier_id: values.supplier_id || undefined, page: 1, limit: 100 }, Boolean(values.supplier_id));

  const body =
    debitNoteBody(values);

  const set =
    (patch: Partial<DebitNoteValues>) => setValues((current) => ({ ...current, ...patch }));

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("debitNotes.add")}
      description={t("debitNotes.formDescription")}
      submitLabel={t("requests.saveDraft")}
      submitDisabled={!body}
      isSubmitting={create.isPending}
      isDirty
      onSubmit={async () => {
        if (!body) return;

        try {
          const saved = await create.mutateAsync(body);

          toast.success(t("debitNotes.saved", { number: saved.debit_note_number }));
          onOpenChange();
          navigate(`/purchasing/debit-notes/${saved.id}`);
        } catch (error) {
          showError(error);
        }
      }}
      size="md"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="note-supplier"
          label={t("docs.fields.supplier")}
          required
        >
          <Combobox
            id="note-supplier"
            value={values.supplier_id}
            placeholder={t("docs.pickSupplier")}
            emptyLabel={t("docs.noSuppliers")}
            onValueChange={(supplier_id) => set({ supplier_id, invoice_id: "" })}
            options={(suppliers.data?.items ?? []).map((supplier) => ({ value: supplier.id, label: supplier.name }))}
          />
        </FormField>
        <FormField
          id="note-branch"
          label={t("debitNotes.branch")}
          required
        >
          <Select
            aria-label={t("debitNotes.branch")}
            dir={i18n.dir()}
            value={values.branch_id}
            onValueChange={(branch_id) => set({ branch_id, counter_account_id: "" })}
            options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
          />
        </FormField>
        <FormField
          id="note-date"
          label={t("debitNotes.date")}
          required
        >
          <Input
            id="note-date"
            type="date"
            value={values.note_date}
            onChange={(event) => set({ note_date: event.target.value })}
          />
        </FormField>
        <FormField
          id="note-invoice"
          label={t("debitNotes.invoice")}
          description={t("debitNotes.invoiceHint")}
        >
          <Select
            aria-label={t("debitNotes.invoice")}
            dir={i18n.dir()}
            value={values.invoice_id || "none"}
            disabled={!values.supplier_id}
            onValueChange={(value) => set({ invoice_id: value === "none" ? "" : value })}
            options={[{ value: "none", label: t("debitNotes.noInvoice") }, ...(invoices.data?.items ?? []).map((invoice) => ({ value: invoice.id, label: invoice.invoice_number }))]}
          />
        </FormField>
        <FormField
          id="note-subtotal"
          label={t("debitNotes.subtotal")}
          required
        >
          <Input
            id="note-subtotal"
            inputMode="decimal"
            dir="ltr"
            value={values.subtotal}
            onChange={(event) => set({ subtotal: event.target.value })}
          />
        </FormField>
        <FormField
          id="note-tax"
          label={t("docs.fields.taxGroup")}
          required
        >
          <Select
            aria-label={t("docs.fields.taxGroup")}
            dir={i18n.dir()}
            value={values.tax_group_code}
            placeholder={t("docs.pickTax")}
            onValueChange={(tax_group_code) => set({ tax_group_code })}
            options={(groups.data ?? []).filter((group) => group.isActive).map((group) => ({ value: group.code, label: group.name }))}
          />
        </FormField>
      </div>
      <FormField
        id="note-account"
        label={t("debitNotes.counter")}
        description={t("debitNotes.counterHint")}
        required
      >
        <AccountPicker
          id="note-account"
          accounts={accounts.data ?? []}
          value={values.counter_account_id}
          onChange={(counter_account_id) => set({ counter_account_id })}
        />
      </FormField>
      <FormField
        id="note-reason"
        label={t("docs.reason")}
        description={t("docs.reasonHint")}
        required
      >
        <Textarea
          id="note-reason"
          rows={2}
          maxLength={500}
          value={values.reason}
          onChange={(event) => set({ reason: event.target.value })}
        />
      </FormField>
    </FormSheet>
  );
}

export function DebitNoteDetailPage() {
  const {
    noteId = "",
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
    useDebitNote(noteId);

  const action =
    useDebitNoteAction();

  const showError =
    useErrorToast();

  const canPost =
    useCan(PUR.debitNotePost);

  const note =
    query.data;

  const [
    cancelling,
    setCancelling,
  ] =
    useState(false);

  const manual =
    note?.kind === "manual";

  const notFound =
    query.isError && toApiError(query.error).code === "DEBIT_NOTE_NOT_FOUND";

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : notFound ? "notFound" : query.isError || !note ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        back={{ to: "/purchasing/debit-notes", label: t("debitNotes.title") }}
        tabsLabel={t("docs.tabsLabel")}
        header={{
          title: <span dir="ltr">{note?.debit_note_number ?? ""}</span>,
          badges: note ? (
            <>
              <DocStatusBadge status={note.status} />
              <Badge variant="neutral">{t(`debitNotes.kinds.${note.kind}`)}</Badge>
            </>
          ) : undefined,
          actions: note && manual && canPost ? (
            <div className="flex flex-wrap gap-2">
              {note.status === "draft" && (
                <Button
                  isLoading={action.isPending}
                  loadingText={t("common.saving")}
                  onClick={() => {
                    action
                      .mutateAsync({ id: note.id, action: "post" })
                      .then(() => toast.success(t("debitNotes.posted", { number: note.debit_note_number })))
                      .catch(showError);
                  }}
                >
                  {t("debitNotes.post")}
                </Button>
              )}
              {note.status !== "cancelled" && (
                <Button
                  variant="destructive-outline"
                  onClick={() => setCancelling(true)}
                >
                  {t("docs.cancel")}
                </Button>
              )}
            </div>
          ) : undefined,
        }}
        notices={
          note?.cancel_reason ? (
            <InfoBanner
              tone="neutral"
              icon={<ScrollText />}
              title={t("docs.cancelledTitle")}
              description={note.cancel_reason}
            />
          ) : undefined
        }
        tabs={
          note
            ? [
                {
                  value: "details",
                  label: t("docs.tabs.details"),
                  content: (
                    <dl className="grid gap-3 sm:grid-cols-3">
                      <Fact label={t("debitNotes.date")} value={formatDate(note.note_date, locale)} />
                      <Fact label={t("docs.reason")} value={note.reason} />
                      <Fact label={t("debitNotes.subtotal")} value={String(Number(note.subtotal))} />
                      <Fact label={t("docs.fields.tax")} value={String(Number(note.tax_total))} />
                      <Fact label={t("docs.fields.total")} value={String(Number(note.total))} />
                    </dl>
                  ),
                },
                {
                  value: "history",
                  label: t("docs.tabs.history"),
                  content: <EventsList events={note.events} />,
                },
              ]
            : []
        }
      />

      {note && cancelling && (
        <ReasonDialog
          title={t("debitNotes.cancelTitle", { number: note.debit_note_number })}
          description={t(note.status === "posted" ? "debitNotes.cancelPosted" : "debitNotes.cancelDraft")}
          confirmLabel={t("docs.cancel")}
          successMessage={t("debitNotes.cancelled", { number: note.debit_note_number })}
          onOpenChange={() => setCancelling(false)}
          onConfirm={(reason) => action.mutateAsync({ id: note.id, action: "cancel", reason })}
        />
      )}
    </>
  );
}

/*
 * ==========================================
 * LANDED COSTS — /purchasing/landed-costs
 * ==========================================
 *
 * Freight, customs… spread over posted receipts
 * of one branch; raises the items' cost.
 */
export function LandedCostsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const canCreate =
    useCan(PUR.landedCostCreate);

  const list =
    useListUrlState(["status"]);

  const query =
    useLandedCosts({ status: list.filters.status ?? undefined, page: list.page, limit: PAGE_SIZE });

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
        title={t("landed.title")}
        description={t("landed.description")}
        primaryAction={
          canCreate ? (
            <Button onClick={() => setCreating(true)}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("landed.add")}
            </Button>
          ) : undefined
        }
        filters={
          <StatusFilter
            statuses={LANDED_STATUSES}
            value={list.filters.status}
            onChange={(value) => list.setFilter("status", value)}
          />
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(list.filters.status)}
        onClearFilters={list.clearAll}
        isEmpty={(query.data?.items.length ?? 0) === 0}
        empty={{
          icon: (
            <Ship
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("landed.empty"),
          description: t("landed.emptyHint"),
        }}
        pagination={{ page: Math.min(list.page, pageCount), pageCount, onPageChange: list.setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("docs.fields.number")}</TableHead>
                <TableHead>{t("landed.type")}</TableHead>
                <TableHead>{t("landed.descriptionField")}</TableHead>
                <TableHead>{t("landed.date")}</TableHead>
                <TableHead className="text-end">{t("landed.amount")}</TableHead>
                <TableHead>{t("docs.fields.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(query.data?.items ?? []).map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link
                      dir="ltr"
                      to={`/purchasing/landed-costs/${row.id}`}
                      className="font-semibold text-fg hover:text-brand-primary hover:underline"
                    >
                      {row.landed_cost_number}
                    </Link>
                  </TableCell>
                  <TableCell>{t(`landed.types.${row.cost_type}`)}</TableCell>
                  <TableCell><bdi>{row.description}</bdi></TableCell>
                  <TableCell>{formatDate(row.cost_date, locale)}</TableCell>
                  <TableCell className="text-end"><Amount value={row.amount} /></TableCell>
                  <TableCell><DocStatusBadge status={row.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && <LandedSheet onOpenChange={() => setCreating(false)} />}
    </>
  );
}

function LandedSheet({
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

  const create =
    useCreateLanded();

  const showError =
    usePurErrorToast();

  const receipts =
    useReceipts({ status: "posted", page: 1, limit: 100 });

  const [
    values,
    setValues,
  ] =
    useState<LandedValues>({ branch_id: "", receipt_ids: [], cost_type: "freight", description: "", cost_date: todayDay(), reference: "", counter_account_id: "", allocation_method: "value", amount: "" });

  const accounts =
    usePostableAccounts(Boolean(values.branch_id), values.branch_id);

  const body =
    landedBody(values);

  const set =
    (patch: Partial<LandedValues>) => setValues((current) => ({ ...current, ...patch }));

  /*
   * All receipts must be of one branch: the first
   * one chosen fixes it.
   */
  const rows =
    receipts.data?.items ?? [];

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("landed.add")}
      description={t("landed.formDescription")}
      submitLabel={t("requests.saveDraft")}
      submitDisabled={!body}
      isSubmitting={create.isPending}
      isDirty
      onSubmit={async () => {
        if (!body) return;

        try {
          const saved = await create.mutateAsync(body);

          toast.success(t("landed.saved", { number: saved.landed_cost_number }));
          onOpenChange();
          navigate(`/purchasing/landed-costs/${saved.id}`);
        } catch (error) {
          showError(error);
        }
      }}
      size="md"
    >
      <fieldset className="space-y-2">
        <legend className="type-body-sm font-semibold text-fg">{t("landed.receipts")}</legend>
        <div className="grid max-h-44 gap-2 overflow-y-auto rounded-card border border-border p-3">
          {rows.length === 0 && <p className="type-body-sm text-fg-secondary">{t("invoices.noReceipts")}</p>}
          {rows.map((receipt) => (
            <label
              key={receipt.id}
              className="flex items-center gap-2 type-body-sm text-fg"
            >
              <Checkbox
                checked={values.receipt_ids.includes(receipt.id)}
                disabled={Boolean(values.branch_id && receipt.branch_id !== values.branch_id)}
                onCheckedChange={(checked) => {
                  const receipt_ids = checked ? [...values.receipt_ids, receipt.id] : values.receipt_ids.filter((id) => id !== receipt.id);

                  set({ receipt_ids, branch_id: receipt_ids.length ? receipt.branch_id : "", counter_account_id: receipt_ids.length ? values.counter_account_id : "" });
                }}
              />
              <span dir="ltr">{receipt.grn_number}</span>
              <bdi className="text-fg-secondary">{receipt.supplier_name}</bdi>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="landed-type"
          label={t("landed.type")}
          required
        >
          <Select
            aria-label={t("landed.type")}
            dir={i18n.dir()}
            value={values.cost_type}
            onValueChange={(cost_type) => set({ cost_type })}
            options={COST_TYPES.map((type) => ({ value: type, label: t(`landed.types.${type}`) }))}
          />
        </FormField>
        <FormField
          id="landed-method"
          label={t("landed.method")}
          description={values.allocation_method === "weight" ? t("gaps.weights.methodHint") : undefined}
          required
        >
          <Select
            aria-label={t("landed.method")}
            dir={i18n.dir()}
            value={values.allocation_method}
            onValueChange={(allocation_method) => set({ allocation_method })}
            options={ALLOCATION_METHODS.map((method) => ({ value: method, label: t(`landed.methods.${method}`) }))}
          />
        </FormField>
        <FormField
          id="landed-amount"
          label={t("landed.amount")}
          description={t("landed.amountHint")}
          required
        >
          <Input
            id="landed-amount"
            inputMode="decimal"
            dir="ltr"
            value={values.amount}
            onChange={(event) => set({ amount: event.target.value })}
          />
        </FormField>
        <FormField
          id="landed-date"
          label={t("landed.date")}
          required
        >
          <Input
            id="landed-date"
            type="date"
            value={values.cost_date}
            onChange={(event) => set({ cost_date: event.target.value })}
          />
        </FormField>
      </div>
      <FormField
        id="landed-account"
        label={t("landed.counter")}
        description={t("landed.counterHint")}
        required
      >
        <AccountPicker
          id="landed-account"
          accounts={accounts.data ?? []}
          value={values.counter_account_id}
          disabled={!values.branch_id}
          onChange={(counter_account_id) => set({ counter_account_id })}
        />
      </FormField>
      <FormField
        id="landed-description"
        label={t("landed.descriptionField")}
        description={t("landed.descriptionHint")}
        required
      >
        <Input
          id="landed-description"
          maxLength={300}
          value={values.description}
          onChange={(event) => set({ description: event.target.value })}
        />
      </FormField>
      <FormField
        id="landed-reference"
        label={t("landed.reference")}
      >
        <Input
          id="landed-reference"
          dir="ltr"
          maxLength={100}
          value={values.reference}
          onChange={(event) => set({ reference: event.target.value })}
        />
      </FormField>
    </FormSheet>
  );
}

export function LandedCostDetailPage() {
  const {
    landedId = "",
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
    useLandedCost(landedId);

  const action =
    useLandedAction();

  const remove =
    useDeleteLanded();

  const showError =
    usePurErrorToast();

  const canPost =
    useCan(PUR.landedCostPost);

  const canCreate =
    useCan(PUR.landedCostCreate);

  const cost =
    query.data;

  const [
    dialog,
    setDialog,
  ] =
    useState<"reverse" | "delete" | null>(null);

  const notFound =
    query.isError && toApiError(query.error).code === "LANDED_COST_NOT_FOUND";

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : notFound ? "notFound" : query.isError || !cost ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        back={{ to: "/purchasing/landed-costs", label: t("landed.title") }}
        tabsLabel={t("docs.tabsLabel")}
        header={{
          title: <span dir="ltr">{cost?.landed_cost_number ?? ""}</span>,
          subtitle: cost ? <bdi>{cost.description}</bdi> : undefined,
          badges: cost ? <DocStatusBadge status={cost.status} /> : undefined,
          actions: cost ? (
            <div className="flex flex-wrap gap-2">
              {cost.status === "draft" && canPost && (
                <Button
                  isLoading={action.isPending}
                  loadingText={t("common.saving")}
                  onClick={() => {
                    action
                      .mutateAsync({ id: cost.id, action: "post" })
                      .then(() => toast.success(t("landed.posted", { number: cost.landed_cost_number })))
                      .catch(showError);
                  }}
                >
                  {t("landed.post")}
                </Button>
              )}
              {cost.status === "draft" && canCreate && (
                <Button
                  variant="destructive-outline"
                  onClick={() => setDialog("delete")}
                >
                  {t("landed.delete")}
                </Button>
              )}
              {cost.status === "posted" && canPost && (
                <Button
                  variant="destructive-outline"
                  onClick={() => setDialog("reverse")}
                >
                  {t("receipts.reverse")}
                </Button>
              )}
            </div>
          ) : undefined,
        }}
        tabs={
          cost
            ? [
                {
                  value: "details",
                  label: t("docs.tabs.details"),
                  content: (
                    <div className="space-y-4">
                      <dl className="grid gap-3 sm:grid-cols-3">
                        <Fact label={t("landed.type")} value={t(`landed.types.${cost.cost_type}`)} />
                        <Fact label={t("landed.date")} value={formatDate(cost.cost_date, locale)} />
                        <Fact label={t("landed.method")} value={t(`landed.methods.${cost.allocation_method}`)} />
                        <Fact label={t("landed.amount")} value={String(Number(cost.amount))} />
                        <Fact label={t("landed.reference")} value={cost.reference ?? "—"} />
                        <Fact label={t("landed.receipts")} value={(cost.receipts ?? []).map((receipt) => receipt.grn_number).join("، ") || "—"} />
                      </dl>
                      {(cost.allocations ?? []).length > 0 && (
                        <div className="overflow-x-auto rounded-card border border-border">
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>{t("docs.fields.item")}</TableHead>
                                <TableHead>{t("returns.receipt")}</TableHead>
                                <TableHead className="text-end">{t("landed.allocated")}</TableHead>
                                <TableHead className="text-end">{t("landed.toInventory")}</TableHead>
                                <TableHead className="text-end">{t("landed.toExpense")}</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {(cost.allocations ?? []).map((row) => (
                                <TableRow key={row.id}>
                                  <TableCell><bdi>{row.item_name ?? "—"}</bdi></TableCell>
                                  <TableCell dir="ltr">{row.grn_number}</TableCell>
                                  <TableCell className="text-end"><Amount value={row.allocated_amount} /></TableCell>
                                  <TableCell className="text-end"><Amount value={row.to_inventory} /></TableCell>
                                  <TableCell className="text-end"><Amount value={row.to_expense} /></TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      )}
                    </div>
                  ),
                },
              ]
            : []
        }
      />

      {cost && dialog === "reverse" && (
        <ReasonDialog
          title={t("landed.reverseTitle", { number: cost.landed_cost_number })}
          description={t("landed.reverseDescription")}
          confirmLabel={t("receipts.reverse")}
          successMessage={t("landed.reversed", { number: cost.landed_cost_number })}
          onOpenChange={() => setDialog(null)}
          onConfirm={(reason) => action.mutateAsync({ id: cost.id, action: "reverse", reason })}
        />
      )}
      {cost && dialog === "delete" && (
        <ConfirmDialog
          open
          onOpenChange={() => setDialog(null)}
          title={t("landed.deleteTitle", { number: cost.landed_cost_number })}
          description={t("landed.deleteDescription")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("landed.delete")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(cost.id);
            toast.success(t("landed.deleted"));
            navigate("/purchasing/landed-costs");
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
