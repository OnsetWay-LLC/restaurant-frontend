import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  FileBarChart,
  Play,
} from "lucide-react";

import {
  QueryErrorState,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  Input,
  PageHeader,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  Skeleton,
  Spinner,
} from "@onsetway/ui";

import {
  buildParams,
  filterCatalog,
  hasProblems,
  isPickable,
  localText,
  normalizeTable,
  offeredFormats,
  paramProblems,
  runIsDone,
  type CatalogItem,
  type ReportTable,
} from "./centre-logic";

import {
  cancelRun,
  downloadReport,
  getRun,
  getRunResult,
  printReport,
  printRun,
  startRun,
  useOutputSettings,
  useReportCatalog,
} from "./centre.api";

import {
  DownloadBar,
  OrientationSelect,
  ParamField,
  PrintButton,
  ReportTableView,
} from "./centre-ui";

import {
  type PrintOrientation,
} from "./print-logic";

/*
 * ==========================================
 * REPORTS CENTRE — /reports
 * (R1 §2–4, T1 §2, N3 §1)
 * ==========================================
 *
 * Every report the user may run, grouped. A
 * report opens a panel: its filters, "Show"
 * (sync or queued run, polled every 4 s), a
 * download in the enabled formats and a direct
 * print (the shown run as is, else the report
 * with the current filters — R1 §4).
 */
const POLL_MS = 4_000;

function RunSheet({ item, enabledFormats, onClose }: { item: CatalogItem; enabledFormats: string[] | undefined; onClose: () => void }) {
  const { t } = useTranslation("restaurant/reports");
  const language = i18n.resolvedLanguage ?? "en";
  const lang = language.startsWith("ar") ? "ar" : "en";
  const showError = useErrorToast();
  const params = useMemo(() => (item.params ?? []).filter((param) => param.required || isPickable(param)), [item.params]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [tried, setTried] = useState(false);
  const [orientation, setOrientation] = useState<PrintOrientation>("portrait");
  const [running, setRunning] = useState<{ id?: string; status: string; progress?: number | null } | null>(null);
  const [table, setTable] = useState<ReportTable | null>(null);
  // the run shown + the filters it ran with: printed as is while they still match
  const [shownRun, setShownRun] = useState<{ id: string; key: string } | null>(null);
  const alive = useRef(true);
  const problems = paramProblems(params, values);
  const formats = offeredFormats(item.formats, enabledFormats);
  const runnable = item.runnable !== false;
  const printable = runnable && item.printable !== false;
  const paramsKey = JSON.stringify(buildParams(params, values));

  useEffect(() => {
    alive.current = true;

    return () => {
      alive.current = false;
    };
  }, []);

  const poll = async (id: string, key: string) => {
    while (alive.current) {
      await new Promise((resolve) => setTimeout(resolve, POLL_MS));

      if (!alive.current) return;

      const state = await getRun(id);

      setRunning({ id, status: state.status ?? "running", progress: state.progress_pct });

      if (runIsDone(state.status)) {
        if (state.status === "completed") {
          setTable(normalizeTable(await getRunResult(id), language));
          setShownRun({ id, key });
        }
        else showError(Object.assign(new Error(state.error_code ?? "RUN_FAILED"), { response: { data: { code: state.error_code } } }));

        setRunning(null);

        return;
      }
    }
  };

  const show = async () => {
    setTried(true);

    if (hasProblems(problems)) return;

    setTable(null);
    setShownRun(null);
    setRunning({ status: "queued" });

    const key = paramsKey;

    try {
      const result = await startRun(item.code, buildParams(params, values), lang);

      if (result.status === "completed") {
        setTable(normalizeTable(result, language));
        setShownRun(result.run_id ? { id: result.run_id, key } : null);
        setRunning(null);
      } else if (result.run_id) {
        setRunning({ id: result.run_id, status: result.status ?? "queued" });
        await poll(result.run_id, key);
      }
    } catch (error) {
      setRunning(null);
      showError(error);
    }
  };

  const print = () => {
    if (shownRun && shownRun.key === paramsKey) return printRun(shownRun.id, orientation);

    setTried(true);

    if (hasProblems(problems)) return Promise.reject(Object.assign(new Error("INVALID_FILTER"), { response: { data: { code: "INVALID_FILTER" } } }));

    return printReport(item.code, buildParams(params, values), lang, orientation);
  };

  const errorOf = (name: string) => (tried && problems.missing.includes(name) ? t("centre.params.required") : undefined);

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent title={localText(item.title, item.title_ar, language)} description={localText(item.description, item.description_ar, language) || undefined} closeLabel={t("centre.close")} size="lg">
        <SheetBody className="space-y-5">
          {params.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {params.map((param) => (
                <ParamField key={param.name} param={param} value={values[param.name] ?? ""} error={errorOf(param.name)} onChange={(value) => setValues((current) => ({ ...current, [param.name]: value }))} />
              ))}
            </div>
          )}
          {tried && problems.range && <p className="type-caption text-danger">{t(`centre.params.range.${problems.range}`)}</p>}
          <div className="flex flex-wrap items-end justify-between gap-3">
            {runnable ? (
              <div className="flex items-center gap-2">
                <Button disabled={Boolean(running)} onClick={() => void show()}>
                  <Play aria-hidden="true" className="size-4" />
                  {t("centre.run.show")}
                </Button>
                {running?.id && (
                  <Button
                    variant="ghost"
                    onClick={() => {
                      const id = running.id;

                      alive.current = false;
                      setRunning(null);

                      if (id) void cancelRun(id).catch(() => undefined);
                      alive.current = true;
                    }}
                  >
                    {t("centre.run.cancel")}
                  </Button>
                )}
              </div>
            ) : (
              <p className="type-caption text-fg-secondary">{t("centre.run.fileOnly")}</p>
            )}
            <div className="flex flex-wrap items-end gap-2">
              <OrientationSelect value={orientation} onChange={setOrientation} />
              {printable && <PrintButton disabled={Boolean(running)} onPrint={print} />}
              <DownloadBar
                formats={formats}
                onDownload={async (format) => {
                  setTried(true);

                  if (hasProblems(problems)) throw Object.assign(new Error("INVALID_FILTER"), { response: { data: { code: "INVALID_FILTER" } } });

                  return downloadReport(item.code, format, buildParams(params, values), lang, orientation);
                }}
              />
            </div>
          </div>
          {running && (
            <p className="inline-flex items-center gap-2 type-body-sm text-fg-secondary">
              <Spinner size="sm" label={t("centre.run.statuses.running")} />
              {t(`centre.run.statuses.${running.status}`, { defaultValue: t("centre.run.statuses.running") })}
              {typeof running.progress === "number" ? <bdi className="tabular-nums">{` ${running.progress}%`}</bdi> : null}
            </p>
          )}
          {table && <ReportTableView table={table} />}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

export function ReportCatalogPage() {
  const { t } = useTranslation("restaurant/reports");
  const language = i18n.resolvedLanguage ?? "en";
  const catalog = useReportCatalog();
  const settings = useOutputSettings();
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("");
  const [open, setOpen] = useState<CatalogItem | null>(null);
  const all = useMemo(() => filterCatalog(catalog.data, "", "", language), [catalog.data, language]);
  const groups = useMemo(() => filterCatalog(catalog.data, search, group, language), [catalog.data, search, group, language]);

  return (
    <section className="space-y-5">
      <PageHeader title={t("centre.title")} description={t("centre.description")} />
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input type="search" aria-label={t("centre.search")} placeholder={t("centre.search")} value={search} onChange={(event) => setSearch(event.target.value)} className="sm:max-w-sm" />
        <div className="w-full sm:max-w-xs">
          <Select
            aria-label={t("centre.group")}
            dir={i18n.dir()}
            value={group || "all"}
            onValueChange={(value) => setGroup(value === "all" ? "" : value)}
            options={[{ value: "all", label: t("centre.allGroups") }, ...all.map((entry) => ({ value: entry.group, label: t(`centre.groups.${entry.group}`, { defaultValue: entry.group }) }))]}
          />
        </div>
      </div>
      {catalog.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : catalog.isError ? (
        <QueryErrorState error={catalog.error} onRetry={() => void catalog.refetch()} />
      ) : groups.length === 0 ? (
        <EmptyState icon={<FileBarChart aria-hidden="true" className="size-6" />} title={t("centre.empty")} />
      ) : (
        groups.map((entry) => (
          <section key={entry.group} className="space-y-3">
            <h2 className="type-body font-semibold text-fg">{t(`centre.groups.${entry.group}`, { defaultValue: entry.group })}</h2>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {entry.reports.map((item) => (
                <li key={item.code}>
                  <button type="button" onClick={() => setOpen(item)} className="flex h-full w-full flex-col items-start gap-1 rounded-card border border-border bg-surface p-4 text-start transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                    <span className="type-body-sm font-semibold text-fg">{localText(item.title, item.title_ar, language)}</span>
                    {localText(item.description, item.description_ar, language) && <span className="line-clamp-2 type-caption text-fg-secondary">{localText(item.description, item.description_ar, language)}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
      {open && <RunSheet item={open} enabledFormats={settings.data?.enabled_formats} onClose={() => setOpen(null)} />}
    </section>
  );
}
