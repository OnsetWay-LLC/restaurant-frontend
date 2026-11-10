import {
  useState,
} from "react";

import {
  FileSpreadsheet,
  Upload,
} from "lucide-react";

import {
  Link,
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
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FileDropzone,
  FormField,
  InfoBanner,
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
  useStatementImports,
  useUploadStatement,
} from "./banking-api";

import {
  bankingErrorCode,
  errorData,
  useBankingErrorToast,
} from "./banking-errors";

import {
  IMPORT_TONE,
  STATEMENT_FORMATS,
  pageCount,
  statementFileProblem,
} from "./banking.logic";

import {
  BankAccountSelect,
  FilterBox,
  TableLink,
  ToneBadge,
} from "./banking-ui";

const LIMIT = 50;

function UploadSheet({
  initialAccount,
  onClose,
}: {
  initialAccount: string;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/banking");
  const navigate = useNavigate();
  const showError = useBankingErrorToast();
  const upload = useUploadStatement();
  const [account, setAccount] = useState(initialAccount);
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<string>("auto");
  const [tried, setTried] = useState(false);
  const [previous, setPrevious] = useState<string | null>(null);
  const fileProblem = statementFileProblem(file);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("imports.add")}
      description={t("imports.addHint")}
      submitLabel={t("imports.upload")}
      isSubmitting={upload.isPending}
      isDirty={Boolean(file)}
      size="md"
      onSubmit={async () => {
        setTried(true);
        setPrevious(null);

        if (!account || fileProblem || !file) return;

        try {
          const made = await upload.mutateAsync({ file, bankAccountId: account, format: format === "auto" ? undefined : format });

          toast.success(t("imports.uploaded", { count: made?.line_count ?? 0 }));
          onClose();
          if (made?.id) navigate(`/banking/statements/${made.id}`);
        } catch (failure) {
          const previousId = errorData(failure).previous_import_id;

          if (bankingErrorCode(failure) === "BNK_STATEMENT_DUPLICATE" && typeof previousId === "string") setPrevious(previousId);
          showError(failure);
        }
      }}
    >
      <FormField id="imp-bank" label={t("common.bankAccount")} required error={tried && !account ? t("errors.bankAccount") : undefined}>
        <BankAccountSelect value={account} onChange={setAccount} activeOnly invalid={tried && !account} />
      </FormField>
      <FormField id="imp-file" label={t("imports.file")} required error={tried && fileProblem ? t(fileProblem) : undefined}>
        <FileDropzone
          id="imp-file"
          file={file}
          accept=".csv,.txt,.mt940,.sta,.940,text/csv,text/plain"
          title={t("imports.drop")}
          hint={t("imports.dropHint")}
          removeLabel={t("imports.remove")}
          locale={i18n.resolvedLanguage}
          onFileChange={setFile}
        />
      </FormField>
      <FormField id="imp-format" label={t("imports.format")} description={t("imports.formatHint")}>
        <Select aria-label={t("imports.format")} dir={i18n.dir()} value={format} onValueChange={setFormat} options={STATEMENT_FORMATS.map((value) => ({ value, label: t(`imports.formats.${value}`) }))} />
      </FormField>
      <InfoBanner tone="neutral" title={t("imports.csvTitle")} description={t("imports.csvHint")} />
      {previous && (
        <InfoBanner
          tone="warning"
          title={t("imports.duplicateTitle")}
          description={
            <Link to={`/banking/statements/${previous}`} className="font-medium text-primary underline-offset-4 hover:underline" onClick={onClose}>
              {t("imports.openPrevious")}
            </Link>
          }
        />
      )}
    </FormSheet>
  );
}

/*
 * ==========================================
 * BANK STATEMENTS — /banking/statements (W1 §4)
 * ==========================================
 *
 * Statement files (CSV or MT940) brought in
 * per bank account; each opens to its lines,
 * auto-matching and manual matching.
 */
export function StatementImportsPage() {
  const { t } = useTranslation("restaurant/banking");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const canCreate = useCan(BNK.importCreate);
  const banks = useBankAccountNames();
  const [params] = useSearchParams();
  const [account, setAccount] = useState(params.get("account") ?? "");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const query = useStatementImports({ bank_account_id: account || undefined, page, limit: LIMIT });
  const rows = query.data?.items ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("imports.title")}
        description={t("imports.description")}
        total={query.data?.total}
        primaryAction={
          canCreate ? (
            <Button onClick={() => setCreating(true)}>
              <Upload aria-hidden="true" className="size-4" />
              {t("imports.add")}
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
        empty={{ icon: <FileSpreadsheet aria-hidden="true" className="size-6" />, title: t("imports.empty"), description: t("imports.emptyHint") }}
        pagination={{ page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("imports.period")}</TableHead>
                <TableHead>{t("common.bankAccount")}</TableHead>
                <TableHead>{t("imports.lines")}</TableHead>
                <TableHead>{t("imports.closing")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <TableLink to={`/banking/statements/${row.id}`}>{t("common.range", { from: formatDay(row.period_start, language), to: formatDay(row.period_end, language) })}</TableLink>
                    <p className="type-caption text-fg-secondary">
                      {row.file_name ? <bdi dir="ltr">{row.file_name}</bdi> : null}
                      {row.file_name && row.created_at ? " · " : null}
                      {row.created_at ? formatDateTime(row.created_at, language) : null}
                    </p>
                  </TableCell>
                  <TableCell><bdi>{banks.nameOf(row.bank_account_id)}</bdi></TableCell>
                  <TableCell className="tabular-nums">{(row.line_count ?? 0).toLocaleString(language)}</TableCell>
                  <TableCell className="tabular-nums">{row.closing_balance ? format(row.closing_balance) : "—"}</TableCell>
                  <TableCell><ToneBadge tone={IMPORT_TONE[row.status]}>{t(`imports.statuses.${row.status}`, { defaultValue: "—" })}</ToneBadge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && <UploadSheet initialAccount={account} onClose={() => setCreating(false)} />}
    </>
  );
}
