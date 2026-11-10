import {
  useState,
} from "react";

import {
  FileSpreadsheet,
  Plus,
} from "lucide-react";

import {
  useNavigate,
} from "react-router-dom";

import {
  formatDay,
  todayDay,
  useErrorToast,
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
  Input,
  SegmentedControl,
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
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  PAY,
  useConfigNames,
  useCreateReconciliation,
  useImportReconciliation,
  useReconciliations,
} from "./payments-api";

import {
  isReconClosed,
  pageCount,
  periodProblem,
  reconCounts,
  reconPeriod,
} from "./payments.logic";

import {
  MAX_IMPORT_LINES,
  parseStatementCsv,
  type CsvResult,
} from "./recon-csv";

import {
  ConfigSelect,
  FilterBox,
  TableLink,
  ToneBadge,
} from "./payments-ui";

const LIMIT = 50;

const FILE_MAX_BYTES = 5 * 1024 * 1024;

function CreateSheet({
  onClose,
}: {
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/payments");
  const navigate = useNavigate();
  const showError = useErrorToast();
  const configs = useConfigNames();
  const pull = useCreateReconciliation();
  const upload = useImportReconciliation();
  const [mode, setMode] = useState<"pull" | "import">("pull");
  const [configId, setConfigId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState(todayDay());
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileProblem, setFileProblem] = useState<string | null>(null);
  const [parsed, setParsed] = useState<CsvResult | null>(null);
  const [tried, setTried] = useState(false);
  const config = configs.configs.find((row) => row.id === configId);
  const period = periodProblem(from, to);
  const importProblem = mode !== "import" ? null : !file ? "recons.fileRequired" : fileProblem ?? (parsed?.problems.length ? "recons.fixFile" : parsed?.lines.length ? null : "recons.fileEmpty");

  const readFile = async (next: File | null, currency: string) => {
    setFile(next);
    setParsed(null);
    setFileProblem(null);

    if (!next) return;
    if (next.size > FILE_MAX_BYTES) {
      setFileProblem("recons.fileTooBig");

      return;
    }

    try {
      setParsed(parseStatementCsv(await next.text(), { defaultCurrency: currency }));
    } catch {
      setFileProblem("recons.fileUnreadable");
    }
  };

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("recons.add")}
      description={t("recons.addHint")}
      submitLabel={t(mode === "pull" ? "recons.pull" : "recons.import")}
      isSubmitting={pull.isPending || upload.isPending}
      isDirty={Boolean(configId || from || note || file)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (!configId || period || importProblem) return;

        const base = { config_id: configId, from, to, ...(note.trim() ? { note: note.trim() } : {}) };

        try {
          const made = mode === "pull" ? await pull.mutateAsync(base) : await upload.mutateAsync({ ...base, lines: parsed?.lines ?? [] });

          toast.success(t("recons.created"));
          onClose();
          if (made?.id) navigate(`/payments/reconciliations/${made.id}`);
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <FormField id="rec-mode" label={t("recons.mode")}>
        <SegmentedControl aria-label={t("recons.mode")} dir={i18n.dir()} value={mode} onValueChange={(value) => setMode(value as "pull" | "import")} options={[{ value: "pull", label: t("recons.modes.pull"), description: t("recons.modes.pullHint") }, { value: "import", label: t("recons.modes.import"), description: t("recons.modes.importHint") }]} />
      </FormField>
      <FormField id="rec-config" label={t("common.provider")} required error={tried && !configId ? t("errors.providerRequired") : undefined}>
        <ConfigSelect
          value={configId}
          onChange={(id) => {
            setConfigId(id);
            if (file) void readFile(file, configs.configs.find((row) => row.id === id)?.default_currency ?? "");
          }}
          invalid={tried && !configId}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="rec-from" label={t("common.from")} required error={tried && period ? t(period) : undefined}>
          <Input id="rec-from" type="date" dir="ltr" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} />
        </FormField>
        <FormField id="rec-to" label={t("common.to")} required>
          <Input id="rec-to" type="date" dir="ltr" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} />
        </FormField>
      </div>
      {mode === "import" && (
        <>
          <FormField id="rec-file" label={t("recons.file")} required error={tried && importProblem ? t(importProblem, { max: MAX_IMPORT_LINES }) : undefined}>
            <FileDropzone id="rec-file" file={file} accept=".csv,text/csv,text/plain" title={t("recons.drop")} hint={t("recons.dropHint", { max: MAX_IMPORT_LINES })} removeLabel={t("recons.removeFile")} locale={i18n.resolvedLanguage} onFileChange={(next) => void readFile(next, config?.default_currency ?? "")} />
          </FormField>
          <InfoBanner tone="neutral" title={t("recons.csvTitle")} description={t("recons.csvHint")} />
          {parsed && (
            <InfoBanner
              tone={parsed.problems.length ? "warning" : "success"}
              title={parsed.problems.length ? t("recons.fileProblems", { count: parsed.problems.length }) : t("recons.fileReady", { count: parsed.lines.length })}
              description={
                parsed.problems.length ? (
                  <ul className="mt-1 list-inside list-disc space-y-0.5">
                    {parsed.problems.slice(0, 8).map((problem, index) => (
                      <li key={`${problem.row}-${problem.key}-${index}`}>
                        {problem.row ? `${t("recons.row", { row: problem.row })} · ` : ""}
                        {t(`recons.${problem.key}`, { column: problem.column ? t(`recons.columns.${problem.column}`) : "", max: MAX_IMPORT_LINES })}
                      </li>
                    ))}
                    {parsed.problems.length > 8 && <li>{t("recons.moreProblems", { count: parsed.problems.length - 8 })}</li>}
                  </ul>
                ) : undefined
              }
            />
          )}
        </>
      )}
      <FormField id="rec-note" label={t("common.note")}>
        <Textarea id="rec-note" rows={2} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

/*
 * ==========================================
 * PROVIDER RECONCILIATION — /payments/reconciliations (N1_PAY §5)
 * ==========================================
 *
 * The provider's statement (pulled, or a CSV
 * read here) against our payments, matched by
 * exact transaction only.
 */
export function ReconciliationsPage() {
  const { t } = useTranslation("restaurant/payments");
  const language = i18n.resolvedLanguage ?? "en";
  const canManage = useCan(PAY.reconcileManage);
  const configs = useConfigNames();
  const [configId, setConfigId] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  /*
   * The list takes no filters (§5): filtered
   * and paged here.
   */
  const query = useReconciliations({});
  const all = (query.data?.items ?? []).filter((row) => !configId || row.config_id === configId);
  const rows = all.slice((page - 1) * LIMIT, page * LIMIT);

  return (
    <>
      <ListPageTemplate
        title={t("recons.title")}
        description={t("recons.description")}
        total={all.length}
        primaryAction={
          canManage ? (
            <Button disabled={!configs.configs.length} onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" className="size-4" />
              {t("recons.add")}
            </Button>
          ) : undefined
        }
        filters={
          <FilterBox wide>
            <ConfigSelect
              value={configId}
              withAll
              onChange={(id) => {
                setConfigId(id);
                setPage(1);
              }}
            />
          </FilterBox>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(configId)}
        onClearFilters={() => setConfigId("")}
        isEmpty={rows.length === 0}
        empty={{ icon: <FileSpreadsheet aria-hidden="true" className="size-6" />, title: t("recons.empty"), description: t("recons.emptyHint") }}
        pagination={{ page, pageCount: pageCount(all.length, LIMIT), onPageChange: setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("recons.period")}</TableHead>
                <TableHead>{t("common.provider")}</TableHead>
                <TableHead>{t("recons.matched")}</TableHead>
                <TableHead>{t("recons.differences")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const period = reconPeriod(row);
                const counts = reconCounts(row);
                const open = counts.amount_mismatch + counts.missing_local;
                const closed = isReconClosed(row);

                return (
                  <TableRow key={row.id}>
                    <TableCell>
                      <TableLink to={`/payments/reconciliations/${row.id}`}>{t("common.range", { from: formatDay(period.from, language), to: formatDay(period.to, language) })}</TableLink>
                      {row.created_at && <p className="type-caption text-fg-secondary">{formatDateTime(row.created_at, language)}</p>}
                    </TableCell>
                    <TableCell><bdi>{configs.nameOf(row.config_id)}</bdi></TableCell>
                    <TableCell className="tabular-nums">{counts.matched.toLocaleString(language)}</TableCell>
                    <TableCell className={`tabular-nums ${open ? "font-semibold text-danger" : ""}`}>{open.toLocaleString(language)}</TableCell>
                    <TableCell><ToneBadge tone={closed ? "success" : open ? "warning" : "info"}>{t(closed ? "recons.closed" : "recons.open")}</ToneBadge></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && <CreateSheet onClose={() => setCreating(false)} />}
    </>
  );
}
