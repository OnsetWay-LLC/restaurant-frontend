import {
  useState,
} from "react";

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Ban,
  ReceiptText,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ChoiceChip,
  ConfirmDialog,
  DescriptionItem,
  DescriptionList,
  FormField,
  InfoBanner,
  Input,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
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
  formatDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  ACC,
} from "../accounting-permissions";

import {
  Amount,
} from "../components/accounting-ui";

import {
  BookPicker,
} from "../components/book-picker";

import {
  useAccountingErrorToast,
} from "../components/use-accounting-error-toast";

import {
  useBookParam,
} from "../components/use-book-param";

import {
  VoucherFormSheet,
} from "./VoucherFormSheet";

import {
  canVoidVoucher,
} from "./vouchers-logic";

import {
  useVoidVoucher,
  useVouchers,
} from "./vouchers.api";

import {
  PARTY_TYPES,
  type CashVoucher,
  type VoucherKind,
  type VoucherPartyType,
} from "./vouchers.types";

const PAGE_SIZE = 20;

/*
 * ==========================================
 * RECEIPTS & PAYMENTS — /accounting/cash-vouchers
 * ==========================================
 *
 * GET /accounting/cash-vouchers
 * (acc.cash-voucher.view, §8) on the book on
 * screen: kind, party type, posted / voided,
 * dates and search (number, party,
 * reference) in the address.
 *
 *  [+ Receipt] [+ Payment]
 *  RV-000004  29/10  Receipt  Talabat   410.000  Posted
 *
 * A row opens its details (entry link); Void
 * asks a reason (3–500, acc.cash-voucher
 * .void). A supplier payment set against
 * invoices is voided from the supplier's
 * payments (VOUCHER_HAS_INVOICE_ALLOCATIONS).
 */
export function CashVouchersPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const canCreate =
    useCan(ACC.voucherCreate);

  const list =
    useListUrlState(["kind", "party", "status", "from", "to"]);

  const {
    books,
    book,
    bookId,
    openBooks,
    setBook,
  } =
    useBookParam();

  const kind =
    list.filters.kind === "receipt" || list.filters.kind === "payment" ? (list.filters.kind as VoucherKind) : undefined;

  const query =
    useVouchers(
      {
        bookId: bookId ?? undefined,
        kind,
        partyType: (list.filters.party as VoucherPartyType) || undefined,
        status: list.filters.status === "posted" || list.filters.status === "voided" ? list.filters.status : undefined,
        from: list.filters.from,
        to: list.filters.to,
        search: list.search,
        page: list.page,
        limit: PAGE_SIZE,
      },
      !books.isPending,
    );

  const [
    creating,
    setCreating,
  ] =
    useState<VoucherKind | null>(null);

  const [
    open,
    setOpen,
  ] =
    useState<CashVoucher | null>(null);

  const rows =
    query.data?.items ?? [];

  const pageCount =
    Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));

  const actions =
    canCreate && book ? (
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setCreating("receipt")}>
          <ArrowDownToLine
            aria-hidden="true"
            className="size-4"
          />
          {t("vouchers.addReceipt")}
        </Button>
        <Button
          variant="outline"
          onClick={() => setCreating("payment")}
        >
          <ArrowUpFromLine
            aria-hidden="true"
            className="size-4"
          />
          {t("vouchers.addPayment")}
        </Button>
      </div>
    ) : undefined;

  return (
    <>
      <ListPageTemplate
        title={t("vouchers.title")}
        description={t("vouchers.description")}
        total={query.data?.total}
        primaryAction={actions}
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("vouchers.search") }}
        filters={
          <div className="flex flex-col gap-3">
            <BookPicker
              id="vouchers-book"
              books={openBooks}
              value={book}
              onChange={setBook}
            />
            <div
              role="group"
              aria-label={t("vouchers.kind")}
              className="flex flex-wrap gap-2"
            >
              {(["", "receipt", "payment"] as const).map((value) => (
                <ChoiceChip
                  key={value || "all"}
                  selected={(kind ?? "") === value}
                  onClick={() => list.setFilter("kind", value || null)}
                >
                  {value ? t(`vouchers.kinds.${value}`) : t("vouchers.all")}
                </ChoiceChip>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <FormField
                id="vouchers-party"
                label={t("vouchers.fields.partyType")}
                className="gap-1"
              >
                <Select
                  aria-label={t("vouchers.fields.partyType")}
                  dir={i18n.dir()}
                  value={list.filters.party ?? "all"}
                  onValueChange={(value) => list.setFilter("party", value === "all" ? null : value)}
                  options={[{ value: "all", label: t("vouchers.all") }, ...PARTY_TYPES.map((value) => ({ value, label: t(`vouchers.partyTypes.${value}`) }))]}
                />
              </FormField>
              <FormField
                id="vouchers-status"
                label={t("vouchers.fields.status")}
                className="gap-1"
              >
                <Select
                  aria-label={t("vouchers.fields.status")}
                  dir={i18n.dir()}
                  value={list.filters.status ?? "all"}
                  onValueChange={(value) => list.setFilter("status", value === "all" ? null : value)}
                  options={[
                    { value: "all", label: t("vouchers.all") },
                    { value: "posted", label: t("vouchers.status.posted") },
                    { value: "voided", label: t("vouchers.status.voided") },
                  ]}
                />
              </FormField>
              <DateFilter
                id="vouchers-from"
                label={t("reports.from")}
                value={list.filters.from ?? ""}
                onChange={(value) => list.setFilter("from", value || null)}
              />
              <DateFilter
                id="vouchers-to"
                label={t("reports.to")}
                value={list.filters.to ?? ""}
                onChange={(value) => list.setFilter("to", value || null)}
              />
            </div>
          </div>
        }
        status={books.isPending || query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(list.search || Object.keys(list.filters).length)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{
          icon: (
            <ReceiptText
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("vouchers.empty"),
          description: t("vouchers.emptyHint"),
          action: actions,
        }}
        pagination={{ page: Math.min(list.page, pageCount), pageCount, onPageChange: list.setPage }}
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("vouchers.fields.number")}</TableHead>
              <TableHead>{t("vouchers.fields.date")}</TableHead>
              <TableHead>{t("vouchers.kind")}</TableHead>
              <TableHead>{t("vouchers.fields.party")}</TableHead>
              <TableHead className="text-end">{t("vouchers.fields.amount")}</TableHead>
              <TableHead>{t("vouchers.fields.status")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((voucher) => (
              <TableRow
                key={voucher.id}
                className="cursor-pointer"
                onClick={() => setOpen(voucher)}
              >
                <TableCell>
                  <button
                    type="button"
                    className="font-mono font-medium text-brand-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                    dir="ltr"
                    onClick={(event) => {
                      event.stopPropagation();
                      setOpen(voucher);
                    }}
                  >
                    {voucher.number}
                  </button>
                </TableCell>
                <TableCell>{formatDay(voucher.date, i18n.resolvedLanguage ?? "en")}</TableCell>
                <TableCell>
                  <Badge variant={voucher.kind === "receipt" ? "success" : "warning"}>{t(`vouchers.kinds.${voucher.kind}`)}</Badge>
                </TableCell>
                <TableCell>{voucher.partyName ?? voucher.counterAccount?.name ?? "—"}</TableCell>
                <TableCell className="text-end">
                  <Amount value={voucher.amount} />
                </TableCell>
                <TableCell>
                  <Badge variant={voucher.status === "posted" ? "success" : "neutral"}>{t(`vouchers.status.${voucher.status}`)}</Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </ListPageTemplate>

      {creating && book && (
        <VoucherFormSheet
          kind={creating}
          book={book}
          onOpenChange={(value) => !value && setCreating(null)}
          onSaved={setOpen}
        />
      )}

      {open && (
        <VoucherDetailSheet
          voucher={rows.find((row) => row.id === open.id) ?? open}
          onOpenChange={(value) => !value && setOpen(null)}
        />
      )}
    </>
  );
}

function DateFilter({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <FormField
      id={id}
      label={label}
      className="gap-1"
    >
      <Input
        id={id}
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </FormField>
  );
}

function VoucherDetailSheet({
  voucher,
  onOpenChange,
}: {
  voucher: CashVoucher;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const canVoid =
    canVoidVoucher(voucher, useCan(ACC.voucherVoid));

  const canSeeEntry =
    useCan(ACC.entryView);

  const voidIt =
    useVoidVoucher();

  const showError =
    useAccountingErrorToast();

  const [
    voiding,
    setVoiding,
  ] =
    useState(false);

  const [
    reason,
    setReason,
  ] =
    useState("");

  const trimmed =
    reason.trim();

  const locale =
    i18n.resolvedLanguage ?? "en";

  return (
    <Sheet
      open
      onOpenChange={onOpenChange}
    >
      <SheetContent
        title={t("vouchers.detailTitle", { number: voucher.number })}
        description={t(`vouchers.kinds.${voucher.kind}`)}
        closeLabel={t("common.close")}
        size="md"
      >
        <SheetBody className="space-y-4">
          {voucher.status === "voided" && (
            <InfoBanner
              tone="danger"
              icon={<Ban />}
              title={t("vouchers.voidedTitle")}
              description={voucher.voidReason ?? undefined}
            />
          )}
          <DescriptionList>
            <DescriptionItem
              label={t("vouchers.fields.date")}
              value={formatDay(voucher.date, locale)}
            />
            <DescriptionItem
              label={t("books.picker")}
              value={voucher.bookName}
            />
            <DescriptionItem
              label={t("vouchers.fields.amount")}
              value={<Amount value={voucher.amount} strong />}
            />
            <DescriptionItem
              label={t("vouchers.fields.cash")}
              value={voucher.cashAccount ? `${voucher.cashAccount.code} · ${voucher.cashAccount.name}` : null}
            />
            <DescriptionItem
              label={voucher.kind === "receipt" ? t("vouchers.fields.from") : t("vouchers.fields.to")}
              value={
                voucher.partyName
                  ? `${t(`vouchers.partyTypes.${voucher.partyType}`)}: ${voucher.partyName}${voucher.employeePurpose ? ` (${t(`vouchers.purposes.${voucher.employeePurpose}`)})` : ""}`
                  : voucher.counterAccount
                    ? `${voucher.counterAccount.code} · ${voucher.counterAccount.name}`
                    : null
              }
            />
            <DescriptionItem
              label={t("vouchers.fields.method")}
              value={t(`vouchers.methods.${voucher.method}`)}
            />
            <DescriptionItem
              label={t("vouchers.fields.reference")}
              value={voucher.reference}
            />
            {(voucher.sourceReturnId || voucher.debitNoteId) && (
              <DescriptionItem
                label={t("vouchers.fields.refundOf")}
                value={
                  voucher.sourceReturnId ? (
                    <Link
                      to={`/purchasing/returns/${voucher.sourceReturnId}`}
                      className="text-brand-primary underline-offset-4 hover:underline"
                    >
                      {t("vouchers.fields.openReturn")}
                    </Link>
                  ) : (
                    t("vouchers.fields.debitNoteRefund")
                  )
                }
              />
            )}
            <DescriptionItem
              label={t("vouchers.fields.description")}
              value={voucher.description}
            />
            <DescriptionItem
              label={t("vouchers.fields.entry")}
              value={
                voucher.entryId && canSeeEntry ? (
                  <Link
                    to={`/accounting/journal-entries/${voucher.entryId}`}
                    className="font-mono text-brand-primary underline-offset-4 hover:underline"
                    dir="ltr"
                  >
                    {voucher.entryNumber}
                  </Link>
                ) : (
                  voucher.entryNumber
                )
              }
            />
          </DescriptionList>
        </SheetBody>
        {canVoid && (
          <SheetFooter>
            <Button
              variant="destructive-outline"
              onClick={() => setVoiding(true)}
            >
              <Ban
                aria-hidden="true"
                className="size-4"
              />
              {t("vouchers.void")}
            </Button>
          </SheetFooter>
        )}
      </SheetContent>

      {voiding && (
        <ConfirmDialog
          open
          onOpenChange={setVoiding}
          title={t("vouchers.voidTitle", { number: voucher.number })}
          description={t("vouchers.voidDescription")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("vouchers.void")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          confirmDisabled={trimmed.length < 3 || trimmed.length > 500}
          onConfirm={async () => {
            await voidIt.mutateAsync({ id: voucher.id, reason: trimmed });
            toast.success(t("vouchers.voided", { number: voucher.number }));
          }}
          onConfirmError={showError}
        >
          <FormField
            id="voucher-void-reason"
            label={t("vouchers.voidReason")}
            description={t("vouchers.voidReasonHint")}
            required
          >
            <Textarea
              id="voucher-void-reason"
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </FormField>
        </ConfirmDialog>
      )}
    </Sheet>
  );
}
