import {
  useState,
} from "react";

import {
  Banknote,
  FileText,
  HandCoins,
  Plus,
  Receipt,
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
  ReceiptPrintActions,
} from "../../lib/ReceiptPrintActions";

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
  AllocateSheet,
  ChequeActionSheet,
  PaymentVoucherFormSheet,
  PostReceiptSheet,
  ReceiptFormSheet,
} from "./ReceiptSheets";

import {
  SAL,
  usePaymentVoucher,
  usePaymentVoucherAction,
  usePaymentVouchers,
  useReceipt,
  useReceiptAction,
  useReceipts,
  type Voucher,
} from "./sales-common";

import {
  useSalErrorToast,
} from "./sales-errors";

import {
  useBranchName,
  useDay,
} from "./sales-hooks";

import {
  CHEQUE_STATUSES,
  chequeActions,
  numberOf,
  PAYMENT_METHODS,
  PAYMENT_VOUCHER_STATUSES,
  paymentVoucherActions,
  RECEIPT_STATUSES,
  receiptActions,
  type ChequeAction,
} from "./sales-logic";

import {
  AllocationsTable,
  BranchSelect,
  CustomerName,
  DocNo,
  Money,
  SalStatusBadge,
  StatusSelect,
  VoidDialog,
} from "./sales-ui";

const LIMIT = 25;

function VouchersTable({
  rows,
  base,
  draftLabel,
}: {
  rows: readonly Voucher[];
  base: string;
  draftLabel: string;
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
            <TableHead>{t("fields.customer")}</TableHead>
            <TableHead>{t("fields.branch")}</TableHead>
            <TableHead>{t("fields.date")}</TableHead>
            <TableHead>{t("fields.method")}</TableHead>
            <TableHead>{t("fields.status")}</TableHead>
            <TableHead className="text-end">{t("fields.amount")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              <TableCell><DocNo to={`${base}/${row.id}`}>{numberOf(row) === "—" ? draftLabel : numberOf(row)}</DocNo></TableCell>
              <TableCell><CustomerName id={row.customer_id} name={row.customer_name} /></TableCell>
              <TableCell>{branchName(row.branch_id)}</TableCell>
              <TableCell>{day(row.voucher_date)}</TableCell>
              <TableCell>{t(`method.${row.payment_method}`, { defaultValue: "—" })}</TableCell>
              <TableCell>
                <span className="flex flex-wrap gap-1">
                  <SalStatusBadge status={row.status} />
                  {row.payment_method === "cheque" && <SalStatusBadge status={row.cheque_status} />}
                </span>
              </TableCell>
              <TableCell className="text-end"><Money value={row.amount} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function useVoucherFilters() {
  const list = useListUrlState(["status", "method", "cheque", "branch", "from", "to"]);

  return {
    list,
    params: { q: list.search.trim() || undefined, status: list.filters.status, payment_method: list.filters.method, cheque_status: list.filters.cheque, branch_id: list.filters.branch, from: list.filters.from, to: list.filters.to, page: list.page, limit: LIMIT },
  };
}

function VoucherFilters({
  list,
  statuses,
}: {
  list: ReturnType<typeof useVoucherFilters>["list"];
  statuses: readonly string[];
}) {
  const { t } = useTranslation("restaurant/sales");

  return (
    <>
      <StatusSelect label={t("fields.status")} statuses={statuses} value={list.filters.status} onChange={(value) => list.setFilter("status", value)} />
      <StatusSelect label={t("fields.method")} group="method" statuses={PAYMENT_METHODS} value={list.filters.method} onChange={(value) => list.setFilter("method", value)} />
      {list.filters.method === "cheque" && <StatusSelect label={t("fields.chequeStatus")} statuses={CHEQUE_STATUSES} value={list.filters.cheque} onChange={(value) => list.setFilter("cheque", value)} />}
      <div className="sm:w-48">
        <BranchSelect value={list.filters.branch ?? ""} allLabel={t("common.allBranches")} onChange={(value) => list.setFilter("branch", value || null)} />
      </div>
      <Input aria-label={t("fields.from")} type="date" dir="ltr" className="sm:w-40" value={list.filters.from ?? ""} onChange={(event) => list.setFilter("from", event.target.value || null)} />
      <Input aria-label={t("fields.to")} type="date" dir="ltr" className="sm:w-40" value={list.filters.to ?? ""} onChange={(event) => list.setFilter("to", event.target.value || null)} />
    </>
  );
}

/*
 * ==========================================
 * RECEIPT VOUCHERS — /sales/receipts (§3)
 * ==========================================
 */
export function ReceiptsPage() {
  const { t } = useTranslation("restaurant/sales");
  const canCreate = useCan(SAL.receiptCreate);
  const { list, params } = useVoucherFilters();
  const [creating, setCreating] = useState(false);
  const query = useReceipts(params);
  const rows = query.data?.items ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("receipts.title")}
        description={t("receipts.description")}
        total={query.data?.total}
        primaryAction={
          canCreate ? (
            <Button onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" className="size-4" />
              {t("receipts.add")}
            </Button>
          ) : undefined
        }
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("receipts.search") }}
        filters={<VoucherFilters list={list} statuses={RECEIPT_STATUSES} />}
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(list.search || Object.values(list.filters).some(Boolean))}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{ icon: <Receipt aria-hidden="true" className="size-6" />, title: t("receipts.empty"), description: t("receipts.emptyHint") }}
        pagination={{ page: list.page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: list.setPage }}
      >
        <VouchersTable rows={rows} base="/sales/receipts" draftLabel={t("receipts.draftNo")} />
      </ListPageTemplate>

      {creating && <ReceiptFormSheet onClose={() => setCreating(false)} />}
    </>
  );
}

function VoucherFacts({
  voucher,
}: {
  voucher: Voucher;
}) {
  const { t } = useTranslation("restaurant/sales");
  const day = useDay();
  const branchName = useBranchName();

  return (
    <dl className="grid gap-4 rounded-card border border-border bg-surface p-4 sm:grid-cols-3">
      <Fact label={t("fields.amount")} value={<Money value={voucher.amount} className="font-semibold" />} />
      <Fact label={t("fields.method")} value={t(`method.${voucher.payment_method}`, { defaultValue: "—" })} />
      <Fact label={t("fields.date")} value={day(voucher.voucher_date)} />
      <Fact label={t("fields.branch")} value={branchName(voucher.branch_id)} />
      <Fact label={t("fields.voucherType")} value={voucher.voucher_type_name ?? (voucher.voucher_type_code ? "—" : t("voucherTypes.default"))} />
      <Fact label={t("fields.reference")} value={voucher.reference || "—"} />
      {voucher.allocated_amount != null && <Fact label={t("fields.allocated")} value={<Money value={voucher.allocated_amount} />} />}
      {voucher.unallocated_amount != null && <Fact label={t("fields.unallocated")} value={<Money value={voucher.unallocated_amount} />} />}
      {voucher.reason && <Fact label={t("fields.reason")} value={voucher.reason} />}
      {voucher.notes && <Fact label={t("fields.notes")} value={voucher.notes} />}
      {voucher.journal_entry_id !== undefined && <Fact label={t("fields.entry")} value={<EntryLink id={voucher.journal_entry_id} />} />}
      {voucher.payment_method === "cheque" && (
        <>
          <Fact label={t("fields.chequeNo")} value={<bdi dir="ltr">{voucher.cheque_no ?? "—"}</bdi>} />
          <Fact label={t("fields.chequeBank")} value={voucher.cheque_bank ?? "—"} />
          <Fact label={t("fields.chequeDrawer")} value={voucher.cheque_drawer ?? "—"} />
          <Fact label={t("fields.chequeDue")} value={day(voucher.cheque_due_date)} />
          <Fact label={t("fields.chequeStatus")} value={<SalStatusBadge status={voucher.cheque_status} />} />
        </>
      )}
    </dl>
  );
}

/*
 * ==========================================
 * RECEIPT — /sales/receipts/:id (§3, §5)
 * ==========================================
 */
export function ReceiptDetailPage() {
  const { t } = useTranslation("restaurant/sales");
  const { id = "" } = useParams();
  const showError = useSalErrorToast();
  const query = useReceipt(id);
  const receipt = query.data && !query.isPlaceholderData ? query.data : undefined;
  const action = useReceiptAction();
  const canCreate = useCan(SAL.receiptCreate);
  const canPost = useCan(SAL.receiptPost);
  const canVoidReceipt = useCan(SAL.receiptVoid);
  const canVoidEntry = useCan(SAL.journalVoid);
  const canAllocate = useCan(SAL.allocationManage);
  const canCheque = useCan(SAL.chequeManage);
  const [dialog, setDialog] = useState<"edit" | "post" | "cancel" | "void" | "allocate" | null>(null);
  const [cheque, setCheque] = useState<ChequeAction | null>(null);
  const allowed = { edit: canCreate, post: canPost, cancel: canCreate, void: canVoidReceipt && canVoidEntry, allocate: canAllocate, approve: false };
  const actions = receipt ? receiptActions(receipt).filter((name) => allowed[name]) : [];
  const chequeSteps = receipt && receipt.payment_method === "cheque" && receipt.status === "posted" && canCheque ? chequeActions(receipt.cheque_status) : [];
  const notFound = query.isError && toApiError(query.error).status === 404;
  const number = receipt ? (numberOf(receipt) === "—" ? t("receipts.draftNo") : numberOf(receipt)) : "";
  const more = [
    ...chequeSteps.map((step) => ({ id: step, label: t(`chequeAction.${step}`), destructive: step === "bounce" || step === "write-off", onSelect: () => setCheque(step) })),
    ...(actions.includes("void") ? [{ id: "void", label: t("void.action"), destructive: true, separatorBefore: true, onSelect: () => setDialog("void") }] : []),
    ...(actions.includes("cancel") ? [{ id: "cancel", label: t("receipts.cancel"), destructive: true, separatorBefore: true, onSelect: () => setDialog("cancel") }] : []),
  ];

  return (
    <>
      <DetailPageTemplate
        status={notFound ? "notFound" : query.isError ? "error" : !receipt ? "loading" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        back={{ to: "/sales/receipts", label: t("receipts.title") }}
        tabsLabel={t("common.tabs")}
        header={{
          title: <span dir="ltr">{number}</span>,
          subtitle: receipt ? <CustomerName id={receipt.customer_id} name={receipt.customer_name} /> : undefined,
          status: receipt ? <SalStatusBadge status={receipt.status} /> : undefined,
          actions: receipt ? (
            <div className="flex flex-wrap items-center gap-2">
              {actions.includes("post") && <Button onClick={() => setDialog("post")}>{t("receipts.post")}</Button>}
              {actions.includes("allocate") && (
                <Button onClick={() => setDialog("allocate")}>
                  <HandCoins aria-hidden="true" className="size-4" />
                  {t("allocations.allocate")}
                </Button>
              )}
              {actions.includes("edit") && (
                <Button variant="outline" onClick={() => setDialog("edit")}>
                  {t("common.edit")}
                </Button>
              )}
              {receipt.status !== "draft" && receipt.status !== "cancelled" && <ReceiptPrintActions doc="sales/receipt-vouchers" id={receipt.id} fileName={number} />}
              {more.length > 0 && <RowActionsMenu items={more} label={t("common.more")} dir={i18n.dir()} />}
            </div>
          ) : undefined,
        }}
        notices={receipt?.status === "reversed" && receipt.cheque_status === "bounced" ? <InfoBanner tone="danger" title={t("cheque.bouncedNotice")} /> : undefined}
        tabs={
          receipt
            ? [
                { value: "details", label: t("tabs.details"), icon: <FileText />, content: <VoucherFacts voucher={receipt} /> },
                { value: "allocations", label: t("tabs.allocations"), icon: <HandCoins />, hidden: receipt.status === "draft" || receipt.status === "cancelled", content: <AllocationsTable receiptId={receipt.id} /> },
              ]
            : []
        }
      />

      {receipt && dialog === "edit" && <ReceiptFormSheet receipt={receipt} onClose={() => setDialog(null)} />}
      {receipt && dialog === "post" && <PostReceiptSheet receipt={receipt} onClose={() => setDialog(null)} />}
      {receipt && dialog === "allocate" && <AllocateSheet receipt={receipt} onClose={() => setDialog(null)} />}
      {receipt && cheque && <ChequeActionSheet receipt={receipt} action={cheque} onClose={() => setCheque(null)} />}
      {receipt && dialog === "void" && (
        <VoidDialog title={t("receipts.voidTitle", { number })} description={t("receipts.voidHint")} onConfirm={(body) => action.mutateAsync({ id: receipt.id, action: "void", body })} onClose={() => setDialog(null)} successMessage={t("receipts.voided")} />
      )}
      {receipt && dialog === "cancel" && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDialog(null)}
          title={t("receipts.cancelTitle", { number })}
          description={t("receipts.cancelHint")}
          cancelLabel={t("common.back")}
          confirmLabel={t("receipts.cancel")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await action.mutateAsync({ id: receipt.id, action: "cancel" });
            toast.success(t("receipts.cancelled"));
            setDialog(null);
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}

/*
 * ==========================================
 * PAYMENT VOUCHERS — /sales/payment-vouchers (§4)
 * ==========================================
 */
export function PaymentVouchersPage() {
  const { t } = useTranslation("restaurant/sales");
  const canCreate = useCan(SAL.paymentCreate);
  const { list, params } = useVoucherFilters();
  const [creating, setCreating] = useState(false);
  const query = usePaymentVouchers(params);
  const rows = query.data?.items ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("paymentVouchers.title")}
        description={t("paymentVouchers.description")}
        total={query.data?.total}
        primaryAction={
          canCreate ? (
            <Button onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" className="size-4" />
              {t("paymentVouchers.add")}
            </Button>
          ) : undefined
        }
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("paymentVouchers.search") }}
        filters={<VoucherFilters list={list} statuses={PAYMENT_VOUCHER_STATUSES} />}
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(list.search || Object.values(list.filters).some(Boolean))}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{ icon: <Banknote aria-hidden="true" className="size-6" />, title: t("paymentVouchers.empty"), description: t("paymentVouchers.emptyHint") }}
        pagination={{ page: list.page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: list.setPage }}
      >
        <VouchersTable rows={rows} base="/sales/payment-vouchers" draftLabel={t("paymentVouchers.draftNo")} />
      </ListPageTemplate>

      {creating && <PaymentVoucherFormSheet onClose={() => setCreating(false)} />}
    </>
  );
}

/*
 * ==========================================
 * PAYMENT VOUCHER — /sales/payment-vouchers/:id
 * ==========================================
 *
 * Above the type's auto-approve amount, post
 * answers 200 and parks the voucher in
 * "pending approval" (not an error): someone
 * else approves, then post again.
 */
export function PaymentVoucherDetailPage() {
  const { t } = useTranslation("restaurant/sales");
  const { id = "" } = useParams();
  const showError = useSalErrorToast();
  const query = usePaymentVoucher(id);
  const voucher = query.data && !query.isPlaceholderData ? query.data : undefined;
  const action = usePaymentVoucherAction();
  const postKey = useIdempotencyKey();
  const canCreate = useCan(SAL.paymentCreate);
  const canApprove = useCan(SAL.paymentApprove);
  const canPost = useCan(SAL.paymentPost);
  const canVoidVoucher = useCan(SAL.paymentVoid);
  const canVoidEntry = useCan(SAL.journalVoid);
  const [dialog, setDialog] = useState<"cancel" | "void" | null>(null);
  const allowed = { post: canPost, cancel: canCreate, approve: canApprove, void: canVoidVoucher && canVoidEntry, edit: false, allocate: false };
  const actions = voucher ? paymentVoucherActions(voucher).filter((name) => allowed[name]) : [];
  const notFound = query.isError && toApiError(query.error).status === 404;
  const number = voucher ? (numberOf(voucher) === "—" ? t("paymentVouchers.draftNo") : numberOf(voucher)) : "";

  const post = () => {
    if (!voucher) return;

    action
      .mutateAsync({ id: voucher.id, action: "post", key: postKey.key })
      .then((reply) => {
        postKey.renew();

        if (reply?.status === "pending_approval") toast.info(t("paymentVouchers.parked"));
        else toast.success(t("paymentVouchers.posted"));
      })
      .catch((error) => {
        if (!shouldKeepIdempotencyKey(error)) postKey.renew();
        showError(error);
      });
  };

  const approve = () => {
    if (!voucher) return;

    action
      .mutateAsync({ id: voucher.id, action: "approve" })
      .then(() => toast.success(t("paymentVouchers.approved")))
      .catch(showError);
  };

  return (
    <>
      <DetailPageTemplate
        status={notFound ? "notFound" : query.isError ? "error" : !voucher ? "loading" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        back={{ to: "/sales/payment-vouchers", label: t("paymentVouchers.title") }}
        tabsLabel={t("common.tabs")}
        header={{
          title: <span dir="ltr">{number}</span>,
          subtitle: voucher ? <CustomerName id={voucher.customer_id} name={voucher.customer_name} /> : undefined,
          status: voucher ? <SalStatusBadge status={voucher.status} /> : undefined,
          actions: voucher ? (
            <div className="flex flex-wrap items-center gap-2">
              {actions.includes("approve") && (
                <Button isLoading={action.isPending} onClick={approve}>
                  {t("paymentVouchers.approve")}
                </Button>
              )}
              {actions.includes("post") && (
                <Button isLoading={action.isPending} onClick={post}>
                  {t("paymentVouchers.post")}
                </Button>
              )}
              {actions.includes("void") && (
                <Button variant="destructive-outline" onClick={() => setDialog("void")}>
                  {t("void.action")}
                </Button>
              )}
              {actions.includes("cancel") && (
                <Button variant="destructive-outline" onClick={() => setDialog("cancel")}>
                  {t("paymentVouchers.cancel")}
                </Button>
              )}
            </div>
          ) : undefined,
        }}
        notices={voucher?.status === "pending_approval" ? <InfoBanner tone="warning" title={t("paymentVouchers.pendingNotice")} /> : undefined}
        tabs={voucher ? [{ value: "details", label: t("tabs.details"), icon: <FileText />, content: <VoucherFacts voucher={voucher} /> }] : []}
      />

      {voucher && dialog === "void" && (
        <VoidDialog title={t("paymentVouchers.voidTitle", { number })} description={t("paymentVouchers.voidHint")} onConfirm={(body) => action.mutateAsync({ id: voucher.id, action: "void", body })} onClose={() => setDialog(null)} successMessage={t("paymentVouchers.voided")} />
      )}
      {voucher && dialog === "cancel" && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDialog(null)}
          title={t("paymentVouchers.cancelTitle", { number })}
          description={t("paymentVouchers.cancelHint")}
          cancelLabel={t("common.back")}
          confirmLabel={t("paymentVouchers.cancel")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await action.mutateAsync({ id: voucher.id, action: "cancel" });
            toast.success(t("paymentVouchers.cancelled"));
            setDialog(null);
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
