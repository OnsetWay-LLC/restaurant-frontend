import {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  Pencil,
  Play,
  Plus,
  Printer as PrinterIcon,
  RefreshCw,
  RotateCcw,
} from "lucide-react";

import {
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";

import {
  useCan,
} from "@onsetway/access-control";

import {
  PrinterEditor,
  PrinterSetupWizard,
  usePrinterDeviceSettings,
} from "@onsetway/self-service";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  EmptyState,
  IconButton,
  InfoBanner,
  SegmentedControl,
  Spinner,
  toast,
} from "@onsetway/ui";

import {
  errorMessage,
} from "./errors";

import {
  listPrintJobs,
  listPrinters,
  processPrintJobs,
  reprintJob,
  testPrinter,
  type PrintJob,
  type Printer,
} from "./kds-tickets";

const STATUSES = ["all", "queued", "failed", "rerouted", "printed"] as const;

const STATUS_TONE: Record<string, "neutral" | "success" | "danger" | "warning" | "info"> = {
  queued: "info",
  printed: "success",
  failed: "danger",
  rerouted: "warning",
};

/*
 * ==========================================
 * KITCHEN PRINTING (K1)
 * ==========================================
 *
 * Print jobs (a failed one is retried 3 times,
 * then sent to the back-up printer) and the
 * branch's kitchen printers. The real printer
 * driver is still to come: "mock" prints to a
 * log only.
 *
 * "Add printer" opens the same setup wizard as
 * the admin app (kitchen tickets, this screen's
 * station ticked), and shows only while the
 * owner allows kitchen screens to add printers
 * (Settings → Printers → adding from devices).
 * "Edit" opens the same sections as tabs.
 */
const printerSetupClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1 } } });

const DRAFT_KEY = "onsetway:kds:printer-setup";

export function KitchenPrinting(props: { branchId: string; stationId?: string }) {
  return (
    <QueryClientProvider client={printerSetupClient}>
      <KitchenPrintingView {...props} />
    </QueryClientProvider>
  );
}

function KitchenPrintingView({ branchId, stationId }: { branchId: string; stationId?: string }) {
  const { t } = useTranslation("kds/kds");
  const canView = useCan("kds.print.view");
  const canReprint = useCan("kds.print.reprint");
  const canManage = useCan("kds.printer.manage");
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("all");
  const [jobs, setJobs] = useState<{ key: string; rows: PrintJob[] } | null>(null);
  const [printers, setPrinters] = useState<{ branchId: string; rows: Printer[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState<Printer | "new" | null>(null);
  const key = `${branchId}|${status}`;
  const deviceSettings = usePrinterDeviceSettings(branchId);
  const canAdd = canManage && deviceSettings.data?.allow_add_from_kds !== false;

  const loadJobs = useCallback(
    () =>
      listPrintJobs(branchId, status)
        .then((rows) => setJobs({ key, rows }))
        .catch((failure: unknown) => setError(errorMessage(failure, "errors.load"))),
    [branchId, status, key],
  );

  const loadPrinters = useCallback(
    () =>
      listPrinters(branchId)
        .then((rows) => setPrinters({ branchId, rows }))
        .catch(() => setPrinters({ branchId, rows: [] })),
    [branchId],
  );

  useEffect(() => {
    if (canView) void loadJobs();
  }, [loadJobs, canView]);

  useEffect(() => {
    if (canView) void loadPrinters();
  }, [loadPrinters, canView]);

  const act = async (id: string, action: () => Promise<unknown>, done: string) => {
    setBusy(id);
    setError(null);

    try {
      await action();
      toast.success(done);
      await loadJobs();
    } catch (failure) {
      setError(errorMessage(failure, "errors.action"));
    } finally {
      setBusy(null);
    }
  };

  if (!canView) return <InfoBanner tone="info" title={t("kds.printing.noAccess")} />;

  const closeSetup = () => {
    setEditing(null);
    void loadPrinters();
  };

  if (editing === "new") {
    return (
      <div className="flex flex-1 flex-col">
        <PrinterSetupWizard compact branchId={branchId} purpose="kitchen_tickets" preset={stationId ? { stationIds: [stationId] } : undefined} draftKey={DRAFT_KEY} canManage={canManage} onDone={closeSetup} onCancel={() => setEditing(null)} />
      </div>
    );
  }

  if (editing) {
    return (
      <div className="flex flex-1 flex-col">
        <PrinterEditor compact printerId={editing.id} branchId={branchId} canManage={canManage} onDone={closeSetup} onCancel={() => setEditing(null)} />
      </div>
    );
  }

  const rows = jobs?.key === key ? jobs.rows : null;
  const printerRows = printers?.branchId === branchId ? printers.rows : null;
  const printerName = (id: string | null) => (id ? (printerRows?.find((row) => row.id === id)?.name ?? "—") : "—");

  return (
    <div className="flex flex-1 flex-col gap-6">
      {error && (
        <div role="alert">
          <InfoBanner tone="danger" title={error} action={<Button size="sm" variant="ghost" onClick={() => setError(null)}>{t("dismiss")}</Button>} />
        </div>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="me-auto type-section-title text-fg">{t("kds.printing.jobs")}</h2>
          <SegmentedControl aria-label={t("filter")} dir={i18n.dir()} value={status} onValueChange={(next) => setStatus(next as (typeof STATUSES)[number])} options={STATUSES.map((value) => ({ value, label: t(`kds.printing.status.${value}`) }))} />
          {canManage && (
            <Button size="sm" variant="outline" isLoading={busy === "process"} onClick={() => void act("process", processPrintJobs, t("kds.printing.processed"))}>
              <Play aria-hidden="true" className="size-4" />
              {t("kds.printing.process")}
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => void loadJobs()}>
            <RefreshCw aria-hidden="true" className="size-4" />
            {t("refresh")}
          </Button>
        </div>

        {rows === null ? (
          <Spinner label={t("loading")} />
        ) : rows.length === 0 ? (
          <div className="rounded-card border border-border bg-surface py-10">
            <EmptyState icon={<PrinterIcon aria-hidden="true" className="size-6" />} title={t("kds.printing.noJobs")} />
          </div>
        ) : (
          <ul className="divide-y divide-border rounded-card border border-border bg-surface">
            {rows.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center gap-3 p-3">
                <div className="min-w-0 flex-1">
                  <p className="type-body font-semibold text-fg">
                    {row.daily_no !== null ? t("ticketLabel", { number: row.daily_no }) : t("kds.printing.job")}
                    {row.station_name && <span className="ms-2 type-body-sm text-fg-secondary"><bdi>{row.station_name}</bdi></span>}
                  </p>
                  <p className="type-caption text-fg-secondary">
                    <bdi>{printerName(row.printer_id)}</bdi>
                    {row.created_at && <> · {formatDateTime(row.created_at, i18n.language)}</>}
                    {row.attempts > 0 && <> · {t("kds.printing.attempts", { count: row.attempts })}</>}
                  </p>
                </div>
                {row.is_reprint && <Badge variant="neutral">{t("kds.printing.reprint")}</Badge>}
                <Badge variant={STATUS_TONE[row.status] ?? "neutral"}>{t(`kds.printing.status.${row.status}`, { defaultValue: row.status })}</Badge>
                {canReprint && (
                  <Button size="sm" variant="outline" isLoading={busy === row.id} onClick={() => void act(row.id, () => reprintJob(row.id), t("kds.reprinted"))}>
                    <RotateCcw aria-hidden="true" className="size-4" />
                    {t("kds.actions.reprint")}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <h2 className="me-auto type-section-title text-fg">{t("kds.printing.printers")}</h2>
          {canAdd && (
            <Button size="sm" onClick={() => setEditing("new")}>
              <Plus aria-hidden="true" className="size-4" />
              {t("kds.printing.add")}
            </Button>
          )}
        </div>
        {printerRows === null ? (
          <Spinner label={t("loading")} />
        ) : printerRows.length === 0 ? (
          <div className="rounded-card border border-border bg-surface py-10">
            <EmptyState icon={<PrinterIcon aria-hidden="true" className="size-6" />} title={t("kds.printing.noPrinters")} description={t("kds.printing.noPrintersHint")} />
          </div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {printerRows.map((row) => (
              <li key={row.id} className="flex items-start gap-3 rounded-card border border-border bg-surface p-4">
                <PrinterIcon aria-hidden="true" className="mt-0.5 size-5 text-fg-secondary" />
                <div className="min-w-0 flex-1">
                  <p className="type-body font-semibold text-fg"><bdi>{row.name}</bdi></p>
                  <p className="type-caption text-fg-secondary">{row.provider_key === "mock" ? t("kds.printing.mock") : t("kds.printing.network")}</p>
                  {!row.is_active && <Badge variant="neutral">{t("kds.printing.inactive")}</Badge>}
                </div>
                {canManage && (
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" isLoading={busy === `test-${row.id}`} onClick={() => void act(`test-${row.id}`, () => testPrinter(row.id), t("kds.printing.tested"))}>
                      {t("kds.printing.test")}
                    </Button>
                    <IconButton size="sm" variant="ghost" aria-label={t("kds.printing.edit", { name: row.name })} icon={<Pencil />} onClick={() => setEditing(row)} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
