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
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  EmptyState,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  SegmentedControl,
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  Spinner,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  errorMessage,
} from "./errors";

import {
  createPrinter,
  listPrintJobs,
  listPrinters,
  processPrintJobs,
  reprintJob,
  testPrinter,
  updatePrinter,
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
 */
export function KitchenPrinting({ branchId }: { branchId: string }) {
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
          {canManage && (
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

      <PrinterSheet
        branchId={branchId}
        printer={editing}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          void loadPrinters();
        }}
      />
    </div>
  );
}

function PrinterSheet({ branchId, printer, onClose, onSaved }: { branchId: string; printer: Printer | "new" | null; onClose: () => void; onSaved: () => void }) {
  const { t } = useTranslation("kds/kds");

  return (
    <Sheet open={printer !== null} onOpenChange={(open) => !open && onClose()}>
      {printer && (
        <SheetContent size="sm" title={printer === "new" ? t("kds.printing.add") : t("kds.printing.edit", { name: printer.name })} closeLabel={t("kds.close")}>
          <PrinterForm key={printer === "new" ? "new" : printer.id} branchId={branchId} printer={printer === "new" ? null : printer} onSaved={onSaved} />
        </SheetContent>
      )}
    </Sheet>
  );
}

function PrinterForm({ branchId, printer, onSaved }: { branchId: string; printer: Printer | null; onSaved: () => void }) {
  const { t } = useTranslation("kds/kds");
  const [name, setName] = useState(printer?.name ?? "");
  const [address, setAddress] = useState(printer?.address ?? "");
  const [active, setActive] = useState(printer?.is_active ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nameBad = name.trim().length < 2;

  const save = async () => {
    setBusy(true);
    setError(null);

    try {
      if (printer) await updatePrinter(printer.id, { name: name.trim(), address: address.trim() || null, is_active: active });
      else await createPrinter(branchId, { name: name.trim(), address: address.trim() || undefined });

      toast.success(t("kds.saved"));
      onSaved();
    } catch (failure) {
      setError(errorMessage(failure, "errors.action"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <SheetBody className="space-y-4">
        {error && (
          <div role="alert">
            <InfoBanner tone="danger" title={error} />
          </div>
        )}
        <FormField id="kds-printer-name" label={t("kds.printing.name")} required error={name && nameBad ? t("kds.printing.nameBad") : undefined}>
          <Input maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />
        </FormField>
        <FormField id="kds-printer-address" label={t("kds.printing.address")} description={t("kds.printing.addressHint")}>
          <Input dir="ltr" maxLength={200} value={address} onChange={(event) => setAddress(event.target.value)} />
        </FormField>
        {printer && (
          <label className="flex items-center justify-between gap-3 type-body text-fg">
            {t("kds.printing.active")}
            <Switch checked={active} onCheckedChange={setActive} aria-label={t("kds.printing.active")} />
          </label>
        )}
      </SheetBody>
      <SheetFooter>
        <Button size="lg" isLoading={busy} disabled={nameBad} onClick={() => void save()}>
          {t("kds.save")}
        </Button>
      </SheetFooter>
    </>
  );
}
