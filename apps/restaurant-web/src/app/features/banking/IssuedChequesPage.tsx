import {
  useState,
} from "react";

import {
  FileSignature,
  Plus,
} from "lucide-react";

import {
  useNavigate,
} from "react-router-dom";

import {
  formatDay,
  todayDay,
} from "@onsetway/app-kit";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Combobox,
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
  toast,
} from "@onsetway/ui";

import {
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../lib/idempotency";

import {
  useMoney,
} from "../../lib/money";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  usePayments,
} from "../purchasing/docs/invoices";

import {
  CHQ,
  useBankAccountNames,
  useChequeBooks,
  useIssueCheque,
  useIssuedCheques,
} from "./banking-api";

import {
  useBankingErrorToast,
} from "./banking-errors";

import {
  ISSUED_STATUSES,
  issuedStatusKey,
  issuedTone,
  chequePayments,
  isPostDated,
  issueBody,
  issueProblems,
  pageCount,
  type IssueField,
  type IssueValues,
} from "./banking.logic";

import {
  BankAccountSelect,
  DayFilter,
  FilterBox,
  TableLink,
  ToneBadge,
} from "./banking-ui";

const LIMIT = 50;

function IssueSheet({
  onClose,
}: {
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/banking");
  const language = i18n.resolvedLanguage ?? "en";
  const navigate = useNavigate();
  const { format } = useMoney();
  const showError = useBankingErrorToast();
  const issue = useIssueCheque();
  const idempotency = useIdempotencyKey();
  const banks = useBankAccountNames();
  const books = useChequeBooks({ status: "active" });
  const payments = usePayments({ page: 1, limit: 100 });
  const [values, setValues] = useState<IssueValues>(() => ({ cheque_book_id: "", payment_voucher_id: "", invoice_id: "", amount: "", issue_date: todayDay(), due_date: todayDay() }));
  const [tried, setTried] = useState(false);
  const paymentRows = chequePayments(payments.data?.items ?? []);
  const payment = paymentRows.find((row) => row.voucher_id === values.payment_voucher_id) ?? null;
  const book = (books.data?.items ?? []).find((row) => row.id === values.cheque_book_id) ?? null;
  const bank = book ? banks.byId.get(book.bank_account_id) : undefined;
  const problems = issueProblems(values, payment?.amount ?? null);
  const set = (patch: Partial<IssueValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: IssueField) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const postDated = isPostDated(values.issue_date, values.due_date);
  const invoices = (payment?.allocations ?? []).filter((row) => !row.voided);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("cheques.add")}
      description={t("cheques.addHint")}
      submitLabel={t("cheques.issue")}
      isSubmitting={issue.isPending}
      isDirty={Boolean(values.cheque_book_id || values.payment_voucher_id || values.amount)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          const made = await issue.mutateAsync({ body: issueBody(values), key: idempotency.key });

          toast.success(t("cheques.issued", { no: String(made?.cheque_no ?? "") }));
          onClose();
          if (made?.id) navigate(`/banking/cheques/${made.id}`);
        } catch (failure) {
          showError(failure);
          if (!shouldKeepIdempotencyKey(failure)) idempotency.renew();
        }
      }}
    >
      <FormField id="chq-book" label={t("cheques.book")} description={t("cheques.bookHint")} required error={error("cheque_book_id")}>
        <Select
          aria-label={t("cheques.book")}
          dir={i18n.dir()}
          value={values.cheque_book_id}
          isInvalid={Boolean(error("cheque_book_id"))}
          placeholder={books.data?.items.length === 0 ? t("cheques.noBooks") : t("cheques.chooseBook")}
          onValueChange={(id) => set({ cheque_book_id: id })}
          options={(books.data?.items ?? []).map((row) => ({ value: row.id, label: t("cheques.bookOption", { name: row.name || t("books.unnamed"), bank: banks.nameOf(row.bank_account_id), next: String(row.current_no) }) }))}
        />
      </FormField>
      <FormField id="chq-payment" label={t("cheques.payment")} description={t("cheques.paymentHint")} required error={error("payment_voucher_id")}>
        <Combobox
          id="chq-payment"
          aria-label={t("cheques.payment")}
          value={values.payment_voucher_id}
          isInvalid={Boolean(error("payment_voucher_id"))}
          isLoading={payments.isFetching}
          placeholder={t("cheques.choosePayment")}
          emptyLabel={payments.isError ? t("cheques.paymentsUnavailable") : t("cheques.noPayments")}
          onValueChange={(id) => {
            const picked = paymentRows.find((row) => row.voucher_id === id);

            set({ payment_voucher_id: id, invoice_id: "", amount: picked ? picked.amount : values.amount });
          }}
          options={paymentRows.map((row) => ({
            value: row.voucher_id,
            label: `${row.voucher_number} · ${row.supplier_name ?? "—"}`,
            description: `${formatDay(row.voucher_date, language)} · ${format(row.amount)}`,
            keywords: [row.voucher_number, row.supplier_name ?? "", row.reference ?? ""],
          }))}
        />
      </FormField>
      {invoices.length > 0 && (
        <FormField id="chq-invoice" label={t("cheques.invoice")} description={t("cheques.invoiceHint")}>
          <Select
            aria-label={t("cheques.invoice")}
            dir={i18n.dir()}
            value={values.invoice_id || "none"}
            onValueChange={(id) => set({ invoice_id: id === "none" ? "" : id })}
            options={[{ value: "none", label: t("cheques.wholePayment") }, ...invoices.map((row) => ({ value: row.invoice_id, label: `${row.supplier_invoice_no || row.invoice_number} · ${format(row.amount)}` }))]}
          />
        </FormField>
      )}
      <FormField id="chq-amount" label={t("common.amount")} description={payment ? t("cheques.amountMax", { amount: format(payment.amount) }) : undefined} required error={error("amount")}>
        <Input id="chq-amount" inputMode="decimal" dir="ltr" value={values.amount} onChange={(event) => set({ amount: event.target.value })} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="chq-issue" label={t("cheques.issueDate")} required error={error("issue_date")}>
          <Input id="chq-issue" type="date" dir="ltr" value={values.issue_date} onChange={(event) => set({ issue_date: event.target.value })} />
        </FormField>
        <FormField id="chq-due" label={t("cheques.dueDate")} required error={error("due_date")}>
          <Input id="chq-due" type="date" dir="ltr" value={values.due_date} onChange={(event) => set({ due_date: event.target.value })} />
        </FormField>
      </div>
      {postDated ? (
        <InfoBanner tone={bank && !bank.cheques_payable_account_id ? "warning" : "info"} title={t("cheques.postDatedTitle")} description={bank && !bank.cheques_payable_account_id ? t("cheques.postDatedNoAccount") : t("cheques.postDatedHint")} />
      ) : (
        <InfoBanner tone="neutral" title={t("cheques.immediateTitle")} description={t("cheques.immediateHint")} />
      )}
    </FormSheet>
  );
}

/*
 * ==========================================
 * ISSUED CHEQUES — /banking/cheques (W1 §9)
 * ==========================================
 *
 * Cheques written to suppliers against posted
 * cheque payments: pending → cleared or
 * cancelled (or stopped at the bank).
 */
export function IssuedChequesPage() {
  const { t } = useTranslation("restaurant/banking");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const canCreate = useCan(CHQ.create);
  const banks = useBankAccountNames();
  const [account, setAccount] = useState("");
  const [status, setStatus] = useState("all");
  const [dueFrom, setDueFrom] = useState("");
  const [dueTo, setDueTo] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const query = useIssuedCheques({ bank_account_id: account || undefined, status: status === "all" ? undefined : status, due_from: dueFrom || undefined, due_to: dueTo || undefined, page, limit: LIMIT });
  const rows = query.data?.items ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("cheques.title")}
        description={t("cheques.description")}
        total={query.data?.total}
        primaryAction={
          canCreate ? (
            <Button onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" className="size-4" />
              {t("cheques.add")}
            </Button>
          ) : undefined
        }
        filters={
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap">
            <FilterBox wide><BankAccountSelect value={account} onChange={(id) => { setAccount(id); setPage(1); }} withAll /></FilterBox>
            <FilterBox>
              <Select aria-label={t("common.status")} dir={i18n.dir()} value={status} onValueChange={(value) => { setStatus(value); setPage(1); }} options={[{ value: "all", label: t("common.all") }, ...ISSUED_STATUSES.map((value) => ({ value, label: t(`cheques.statuses.${value}`) }))]} />
            </FilterBox>
            <DayFilter id="chq-due-from" label={t("cheques.dueFrom")} value={dueFrom} onChange={(value) => { setDueFrom(value); setPage(1); }} />
            <DayFilter id="chq-due-to" label={t("cheques.dueTo")} value={dueTo} onChange={(value) => { setDueTo(value); setPage(1); }} />
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(account || dueFrom || dueTo) || status !== "all"}
        onClearFilters={() => { setAccount(""); setStatus("all"); setDueFrom(""); setDueTo(""); }}
        isEmpty={rows.length === 0}
        empty={{ icon: <FileSignature aria-hidden="true" className="size-6" />, title: t("cheques.empty"), description: t("cheques.emptyHint") }}
        pagination={{ page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("cheques.number")}</TableHead>
                <TableHead>{t("cheques.supplier")}</TableHead>
                <TableHead>{t("cheques.issueDate")}</TableHead>
                <TableHead>{t("cheques.dueDate")}</TableHead>
                <TableHead>{t("common.amount")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <TableLink to={`/banking/cheques/${row.id}`}><bdi dir="ltr">{String(row.cheque_no)}</bdi></TableLink>
                    {row.bank_account_id && <p className="type-caption text-fg-secondary"><bdi>{banks.nameOf(row.bank_account_id)}</bdi></p>}
                  </TableCell>
                  <TableCell><bdi>{row.supplier_name || "—"}</bdi></TableCell>
                  <TableCell>{formatDay(row.issue_date, language)}</TableCell>
                  <TableCell>
                    {formatDay(row.due_date, language)}
                    {(row.is_post_dated ?? isPostDated(row.issue_date, row.due_date)) && <p className="type-caption text-info">{t("cheques.postDated")}</p>}
                  </TableCell>
                  <TableCell className="tabular-nums">{format(row.amount)}</TableCell>
                  <TableCell><ToneBadge tone={issuedTone(row.status)}>{t(`cheques.statuses.${issuedStatusKey(row.status)}`)}</ToneBadge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && <IssueSheet onClose={() => setCreating(false)} />}
    </>
  );
}
