import {
  useState,
} from "react";

import {
  Plus,
  Scale,
} from "lucide-react";

import {
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import {
  formatDay,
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
  FormField,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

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
  BNK,
  useBankAccountNames,
  useCreateReport,
  useReports,
} from "./banking-api";

import {
  useBankingErrorToast,
} from "./banking-errors";

import {
  REPORT_TONE,
  isZero,
  pageCount,
  reportProblems,
} from "./banking.logic";

import {
  BankAccountSelect,
  FilterBox,
  TableLink,
  ToneBadge,
} from "./banking-ui";

const LIMIT = 50;

function ReportSheet({
  initialAccount,
  onClose,
}: {
  initialAccount: string;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/banking");
  const navigate = useNavigate();
  const showError = useBankingErrorToast();
  const create = useCreateReport();
  const [values, setValues] = useState({ bank_account_id: initialAccount, period_start: "", period_end: "" });
  const [tried, setTried] = useState(false);
  const problems = reportProblems(values);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("reports.add")}
      description={t("reports.addHint")}
      submitLabel={t("reports.create")}
      isSubmitting={create.isPending}
      isDirty={Boolean(values.period_start || values.period_end)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          const made = await create.mutateAsync(values);

          toast.success(t(made?.status === "approved" ? "reports.existing" : "reports.created"));
          onClose();
          if (made?.id) navigate(`/banking/reconciliation/${made.id}`);
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <FormField id="rep-bank" label={t("common.bankAccount")} required error={tried && problems.bank_account_id ? t(problems.bank_account_id) : undefined}>
        <BankAccountSelect value={values.bank_account_id} onChange={(id) => setValues({ ...values, bank_account_id: id })} invalid={Boolean(tried && problems.bank_account_id)} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="rep-start" label={t("common.from")} required error={tried && problems.period ? t(problems.period) : undefined}>
          <Input id="rep-start" type="date" dir="ltr" value={values.period_start} onChange={(event) => setValues({ ...values, period_start: event.target.value })} />
        </FormField>
        <FormField id="rep-end" label={t("common.to")} required>
          <Input id="rep-end" type="date" dir="ltr" value={values.period_end} onChange={(event) => setValues({ ...values, period_end: event.target.value })} />
        </FormField>
      </div>
    </FormSheet>
  );
}

/*
 * ==========================================
 * RECONCILIATION — /banking/reconciliation (W1 §7)
 * ==========================================
 *
 * Statement balance against book balance per
 * period. Approving one (difference zero, period
 * over) locks the bank account up to its end.
 */
export function ReconciliationReportsPage() {
  const { t } = useTranslation("restaurant/banking");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const canCreate = useCan(BNK.reconCreate);
  const banks = useBankAccountNames();
  const [params] = useSearchParams();
  const [account, setAccount] = useState(params.get("account") ?? "");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const query = useReports({ bank_account_id: account || undefined, page, limit: LIMIT });
  const rows = query.data?.items ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("reports.title")}
        description={t("reports.description")}
        total={query.data?.total}
        primaryAction={
          canCreate ? (
            <Button onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" className="size-4" />
              {t("reports.add")}
            </Button>
          ) : undefined
        }
        filters={<FilterBox wide><BankAccountSelect value={account} onChange={(id) => { setAccount(id); setPage(1); }} withAll /></FilterBox>}
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(account)}
        onClearFilters={() => setAccount("")}
        isEmpty={rows.length === 0}
        empty={{ icon: <Scale aria-hidden="true" className="size-6" />, title: t("reports.empty"), description: t("reports.emptyHint") }}
        pagination={{ page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("reports.period")}</TableHead>
                <TableHead>{t("common.bankAccount")}</TableHead>
                <TableHead>{t("reports.statementBalance")}</TableHead>
                <TableHead>{t("reports.bookBalance")}</TableHead>
                <TableHead>{t("reports.variance")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell><TableLink to={`/banking/reconciliation/${row.id}`}>{t("common.range", { from: formatDay(row.period_start, language), to: formatDay(row.period_end, language) })}</TableLink></TableCell>
                  <TableCell><bdi>{banks.nameOf(row.bank_account_id)}</bdi></TableCell>
                  <TableCell className="tabular-nums">{format(row.statement_ending_balance)}</TableCell>
                  <TableCell className="tabular-nums">{format(row.book_ending_balance)}</TableCell>
                  <TableCell className={`tabular-nums ${isZero(row.variance_amount) ? "text-success" : "text-danger"}`}>{format(row.variance_amount ?? "0", { signed: true })}</TableCell>
                  <TableCell><ToneBadge tone={REPORT_TONE[row.status]}>{t(`reports.statuses.${row.status}`, { defaultValue: "—" })}</ToneBadge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && <ReportSheet initialAccount={account} onClose={() => setCreating(false)} />}
    </>
  );
}
