import {
  useState,
} from "react";

import {
  Banknote,
  Plus,
  Trash2,
} from "lucide-react";

import {
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import {
  formatDay,
  todayDay,
} from "@onsetway/app-kit";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Combobox,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  SegmentedControl,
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
  usePostableAccounts,
} from "../accounting/accounting.queries";

import {
  AccountPicker,
} from "../accounting/components/accounting-ui";

import {
  useCashSessions,
  useStaff,
  useTerminalNames,
} from "../pos/pos-common";

import {
  BNK,
  useBankAccountNames,
  useCreateDeposit,
  useDeposits,
} from "./banking-api";

import {
  useBankingErrorToast,
} from "./banking-errors";

import {
  DEPOSIT_TONE,
  depositAmount,
  depositBody,
  depositProblems,
  depositState,
  depositTotal,
  depositableSession,
  pageCount,
  type DepositField,
  type DepositValues,
} from "./banking.logic";

import type {
  DepositSource,
} from "./banking-types";

import {
  BankAccountSelect,
  DayFilter,
  FilterBox,
  TableLink,
  ToneBadge,
} from "./banking-ui";

const LIMIT = 50;
const STATES = ["draft", "posted", "voided"] as const;

let rowSeq = 0;

const newRow = () => {
  rowSeq += 1;

  return { key: `session-${rowSeq}`, cash_session_id: "", amount: "" };
};

function SessionPicker({
  value,
  onChange,
  invalid,
  taken,
}: {
  value: string;
  onChange: (id: string) => void;
  invalid?: boolean;
  taken: string[];
}) {
  const { t } = useTranslation("restaurant/banking");
  const language = i18n.resolvedLanguage ?? "en";
  const sessions = useCashSessions({});
  const staff = useStaff();
  const terminalOf = useTerminalNames();
  const rows = (sessions.data ?? []).filter((row) => depositableSession(row.status) && (row.id === value || !taken.includes(row.id)));
  const label = (row: (typeof rows)[number]) => t("deposits.sessionLabel", { cashier: staff.nameOf(row.cashier_user_id), terminal: terminalOf(row.terminal_id) });

  return (
    <Combobox
      aria-label={t("deposits.session")}
      value={value}
      isInvalid={invalid}
      isLoading={sessions.isFetching}
      placeholder={t("deposits.chooseSession")}
      emptyLabel={t("deposits.noSessions")}
      onValueChange={onChange}
      options={rows.map((row) => ({
        value: row.id,
        label: label(row),
        description: row.closed_at ? t("deposits.closedAt", { at: formatDateTime(row.closed_at, language) }) : undefined,
        keywords: [staff.nameOf(row.cashier_user_id), terminalOf(row.terminal_id)],
      }))}
    />
  );
}

function DepositSheet({
  initialAccount,
  onClose,
}: {
  initialAccount: string;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/banking");
  const navigate = useNavigate();
  const { format } = useMoney();
  const showError = useBankingErrorToast();
  const create = useCreateDeposit();
  const idempotency = useIdempotencyKey();
  const banks = useBankAccountNames();
  const ledger = usePostableAccounts();
  const [values, setValues] = useState<DepositValues>(() => ({ bank_account_id: initialAccount, deposit_date: todayDay(), receipt_no: "", source_type: "cash_session", sessions: [newRow()], source_account_id: "", amount: "" }));
  const [tried, setTried] = useState(false);
  const problems = depositProblems(values);
  const set = (patch: Partial<DepositValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: DepositField) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const bankGl = banks.byId.get(values.bank_account_id)?.gl_account_id;
  const cashAccounts = (ledger.data ?? []).filter((row) => row.type === "asset" && row.id !== bankGl);
  const taken = values.sessions.map((row) => row.cash_session_id).filter(Boolean);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("deposits.add")}
      description={t("deposits.addHint")}
      submitLabel={t("deposits.create")}
      isSubmitting={create.isPending}
      isDirty={Boolean(values.receipt_no || values.amount || values.sessions.some((row) => row.cash_session_id || row.amount))}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          const made = await create.mutateAsync({ body: depositBody(values), key: idempotency.key });

          toast.success(t("deposits.created"));
          onClose();
          if (made?.id) navigate(`/banking/deposits/${made.id}`);
        } catch (failure) {
          showError(failure);
          if (!shouldKeepIdempotencyKey(failure)) idempotency.renew();
        }
      }}
    >
      <FormField id="dep-bank" label={t("common.bankAccount")} required error={error("bank_account_id")}>
        <BankAccountSelect value={values.bank_account_id} onChange={(id) => set({ bank_account_id: id })} activeOnly invalid={Boolean(error("bank_account_id"))} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="dep-date" label={t("deposits.date")} required error={error("deposit_date")}>
          <Input id="dep-date" type="date" dir="ltr" value={values.deposit_date} onChange={(event) => set({ deposit_date: event.target.value })} />
        </FormField>
        <FormField id="dep-receipt" label={t("deposits.receipt")} description={t("deposits.receiptHint")} required error={error("receipt_no")}>
          <Input id="dep-receipt" dir="ltr" maxLength={50} autoComplete="off" value={values.receipt_no} onChange={(event) => set({ receipt_no: event.target.value })} />
        </FormField>
      </div>
      <FormField id="dep-source" label={t("deposits.source")}>
        <SegmentedControl
          aria-label={t("deposits.source")}
          dir={i18n.dir()}
          value={values.source_type}
          onValueChange={(value: string) => set({ source_type: value as DepositSource })}
          options={(["cash_session", "treasury"] as const).map((value) => ({ value, label: t(`deposits.sources.${value}`) }))}
        />
      </FormField>
      {values.source_type === "cash_session" ? (
        <FormField id="dep-sessions" label={t("deposits.sessions")} description={t("deposits.sessionsHint")} error={error("sessions")}>
          <div className="space-y-2">
            {values.sessions.map((row, index) => (
              <div key={row.key} className="flex flex-col gap-2 rounded-control border border-border p-2 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <SessionPicker
                    value={row.cash_session_id}
                    taken={taken}
                    invalid={tried && !row.cash_session_id}
                    onChange={(id) => set({ sessions: values.sessions.map((item, at) => (at === index ? { ...item, cash_session_id: id } : item)) })}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    className="sm:w-36"
                    inputMode="decimal"
                    dir="ltr"
                    aria-label={t("common.amount")}
                    placeholder={t("common.amount")}
                    value={row.amount}
                    onChange={(event) => set({ sessions: values.sessions.map((item, at) => (at === index ? { ...item, amount: event.target.value } : item)) })}
                  />
                  <IconButton variant="ghost" aria-label={t("deposits.removeSession")} icon={<Trash2 />} disabled={values.sessions.length === 1} onClick={() => set({ sessions: values.sessions.filter((_, at) => at !== index) })} />
                </div>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => set({ sessions: [...values.sessions, newRow()] })}>
              <Plus aria-hidden="true" className="size-4" />
              {t("deposits.addSession")}
            </Button>
          </div>
        </FormField>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="dep-treasury" label={t("deposits.treasury")} description={t("deposits.treasuryHint")} required error={error("source_account_id")}>
            <AccountPicker id="dep-treasury" accounts={cashAccounts} value={values.source_account_id} onChange={(id) => set({ source_account_id: id })} isInvalid={Boolean(error("source_account_id"))} />
          </FormField>
          <FormField id="dep-amount" label={t("common.amount")} description={t("deposits.treasuryLimit")} required error={error("amount")}>
            <Input id="dep-amount" inputMode="decimal" dir="ltr" value={values.amount} onChange={(event) => set({ amount: event.target.value })} />
          </FormField>
        </div>
      )}
      <InfoBanner tone="neutral" title={t("deposits.total", { amount: format(depositTotal(values)) })} description={t("deposits.draftHint")} />
    </FormSheet>
  );
}

/*
 * ==========================================
 * CASH DEPOSITS — /banking/deposits (W1 §3)
 * ==========================================
 *
 * Cash from closed drawers or a cash box taken
 * to the bank: saved as a draft, posted when
 * approved, voided by a second person.
 */
export function CashDepositsPage() {
  const { t } = useTranslation("restaurant/banking");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const canCreate = useCan(BNK.depositCreate);
  const banks = useBankAccountNames();
  const [params] = useSearchParams();
  const [account, setAccount] = useState(params.get("account") ?? "");
  const [status, setStatus] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const query = useDeposits({ bank_account_id: account || undefined, status: status === "all" ? undefined : status, from: from || undefined, to: to || undefined, page, limit: LIMIT });
  const rows = query.data?.items ?? [];
  const filtered = Boolean(account || status !== "all" || from || to);

  return (
    <>
      <ListPageTemplate
        title={t("deposits.title")}
        description={t("deposits.description")}
        total={query.data?.total}
        primaryAction={
          canCreate ? (
            <Button onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" className="size-4" />
              {t("deposits.add")}
            </Button>
          ) : undefined
        }
        filters={
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap">
            <FilterBox wide><BankAccountSelect value={account} onChange={(id) => { setAccount(id); setPage(1); }} withAll /></FilterBox>
            <FilterBox>
              <Select aria-label={t("common.status")} dir={i18n.dir()} value={status} onValueChange={(value) => { setStatus(value); setPage(1); }} options={[{ value: "all", label: t("common.all") }, ...STATES.map((value) => ({ value, label: t(`deposits.states.${value}`) }))]} />
            </FilterBox>
            <DayFilter id="dep-from" label={t("common.from")} value={from} onChange={(value) => { setFrom(value); setPage(1); }} />
            <DayFilter id="dep-to" label={t("common.to")} value={to} onChange={(value) => { setTo(value); setPage(1); }} />
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={filtered}
        onClearFilters={() => { setAccount(""); setStatus("all"); setFrom(""); setTo(""); }}
        isEmpty={rows.length === 0}
        empty={{ icon: <Banknote aria-hidden="true" className="size-6" />, title: t("deposits.empty"), description: t("deposits.emptyHint") }}
        pagination={{ page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("deposits.receipt")}</TableHead>
                <TableHead>{t("deposits.date")}</TableHead>
                <TableHead>{t("common.bankAccount")}</TableHead>
                <TableHead>{t("deposits.source")}</TableHead>
                <TableHead>{t("common.amount")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const state = depositState(row);

                return (
                  <TableRow key={row.id}>
                    <TableCell><TableLink to={`/banking/deposits/${row.id}`}><bdi dir="ltr">{row.receipt_no}</bdi></TableLink></TableCell>
                    <TableCell>{formatDay(row.deposit_date, language)}</TableCell>
                    <TableCell><bdi>{row.bank_account_name || banks.nameOf(row.bank_account_id)}</bdi></TableCell>
                    <TableCell>{t(`deposits.sources.${row.source_type}`, { defaultValue: "—" })}</TableCell>
                    <TableCell className="tabular-nums">{format(depositAmount(row))}</TableCell>
                    <TableCell><ToneBadge tone={DEPOSIT_TONE[state]}>{t(`deposits.states.${state}`)}</ToneBadge></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && <DepositSheet initialAccount={account} onClose={() => setCreating(false)} />}
    </>
  );
}
