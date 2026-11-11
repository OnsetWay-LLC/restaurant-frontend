import {
  useEffect,
  useState,
} from "react";

import {
  Pencil,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  applyPaper,
  Badge,
  Button,
  DEVICE_PAPER_SIZES,
  DevicePrinterCard,
  EmptyState,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  Spinner,
  PRINTER_CONNECTIONS,
  printDocument,
  Switch,
  testPageHtml,
  toast,
  type DevicePaper,
  type DevicePrinterCardLabels,
  type DevicePrinterSettings,
} from "@onsetway/ui";

import {
  errorMessage,
} from "./errors";

import {
  getSettings,
  listStationSettings,
  saveSettings,
  saveStationSettings,
  settingsProblems,
  type KdsSettings,
  type StationSettings,
} from "./kds-tickets";

import {
  usePrinters,
} from "./use-printers";

type NumberKey = Exclude<keyof KdsSettings, "course_auto_hold">;

const NUMBER_FIELDS: NumberKey[] = ["default_target_prep_seconds", "warn_pct", "critical_pct", "rush_threshold", "rush_exit_pct", "recall_window_seconds", "auto_fire_delay_seconds"];

const MINUTE_FIELDS = new Set<NumberKey>(["default_target_prep_seconds"]);

/*
 * ==========================================
 * KITCHEN SETTINGS (K1 /kds/settings)
 * ==========================================
 *
 * Branch defaults (target time, when the
 * timer turns amber / red, rush, recall
 * window, courses) and each station's own
 * values (empty = use the branch default).
 */
export function KitchenSettings({ branchId }: { branchId: string }) {
  const { t } = useTranslation("kds/kds");
  const canConfigure = useCan("kds.station.configure");
  const [settings, setSettings] = useState<{ branchId: string; values: KdsSettings } | null>(null);
  const [stations, setStations] = useState<StationSettings[] | null>(null);
  const [draft, setDraft] = useState<Record<NumberKey, string> & { course_auto_hold: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<StationSettings | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let stop = false;

    getSettings(branchId)
      .then(async (values) => {
        if (stop) return;

        setSettings({ branchId, values });
        setDraft(toDraft(values));
        setStations(await listStationSettings(branchId, values).catch(() => []));
      })
      .catch((failure: unknown) => !stop && setError(errorMessage(failure, "errors.load")));

    return () => {
      stop = true;
    };
  }, [branchId, reload]);

  if (error && !settings) return <InfoBanner tone="danger" title={error} />;

  if (!settings || settings.branchId !== branchId || !draft) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <Spinner label={t("loading")} />
      </div>
    );
  }

  const values = fromDraft(draft);
  const problems = settingsProblems(values);
  const dirty = JSON.stringify(values) !== JSON.stringify(settings.values);

  const save = async () => {
    setSaving(true);
    setError(null);

    try {
      const next = await saveSettings(branchId, values);

      setSettings({ branchId, values: next });
      setDraft(toDraft(next));
      toast.success(t("kds.saved"));
      setReload((value) => value + 1);
    } catch (failure) {
      setError(errorMessage(failure, "errors.action"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-6">
      {error && (
        <div role="alert">
          <InfoBanner tone="danger" title={error} />
        </div>
      )}
      {!canConfigure && <InfoBanner tone="info" title={t("kds.settings.readOnly")} />}

      <section className="space-y-4 rounded-card border border-border bg-surface p-4">
        <h2 className="type-section-title text-fg">{t("kds.settings.branch")}</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {NUMBER_FIELDS.map((field) => (
            <FormField key={field} id={`kds-${field}`} label={t(`kds.settings.fields.${field}`)} description={t(`kds.settings.hints.${field}`)} error={problems[field] ? t(`kds.settings.problems.${problems[field]}`) : undefined}>
              <Input inputMode="numeric" dir="ltr" disabled={!canConfigure} value={draft[field]} onChange={(event) => setDraft({ ...draft, [field]: event.target.value })} />
            </FormField>
          ))}
        </div>
        <label className="flex items-center justify-between gap-3 rounded-control bg-surface-muted p-3">
          <span>
            <span className="block type-body font-semibold text-fg">{t("kds.settings.fields.course_auto_hold")}</span>
            <span className="block type-caption text-fg-secondary">{t("kds.settings.hints.course_auto_hold")}</span>
          </span>
          <Switch disabled={!canConfigure} checked={draft.course_auto_hold} onCheckedChange={(checked) => setDraft({ ...draft, course_auto_hold: checked })} aria-label={t("kds.settings.fields.course_auto_hold")} />
        </label>
        {canConfigure && (
          <div className="flex justify-end">
            <Button size="lg" isLoading={saving} disabled={!dirty || Object.keys(problems).length > 0} onClick={() => void save()}>
              {t("kds.save")}
            </Button>
          </div>
        )}
      </section>

      <KitchenPrinterCard />

      <section className="space-y-3">
        <h2 className="type-section-title text-fg">{t("kds.settings.stations")}</h2>
        {stations === null ? (
          <Spinner label={t("loading")} />
        ) : stations.length === 0 ? (
          <div className="rounded-card border border-border bg-surface py-10">
            <EmptyState title={t("kds.settings.noStations")} />
          </div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {stations.map((row) => (
              <li key={row.station_id} className="space-y-2 rounded-card border border-border bg-surface p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="type-body font-semibold text-fg"><bdi>{row.name}</bdi></p>
                  {canConfigure && <IconButton size="sm" variant="ghost" aria-label={t("kds.settings.editStation", { name: row.name })} icon={<Pencil />} onClick={() => setEditing(row)} />}
                </div>
                <dl className="grid grid-cols-2 gap-1 type-caption text-fg-secondary">
                  <dt>{t("kds.settings.fields.target")}</dt>
                  <dd className="text-fg">
                    {t("kds.settings.minutes", { count: Math.round(row.effective.target_prep_seconds / 60) })}
                    {row.target_prep_seconds === null && <Badge variant="neutral" className="ms-1">{t("kds.settings.default")}</Badge>}
                  </dd>
                  <dt>{t("kds.settings.fields.warn_pct")}</dt>
                  <dd className="text-fg tabular-nums"><bdi dir="ltr">{row.effective.warn_pct}%</bdi></dd>
                  <dt>{t("kds.settings.fields.critical_pct")}</dt>
                  <dd className="text-fg tabular-nums"><bdi dir="ltr">{row.effective.critical_pct}%</bdi></dd>
                  <dt>{t("kds.settings.fields.rush_threshold")}</dt>
                  <dd className="text-fg tabular-nums">{row.effective.rush_threshold}</dd>
                </dl>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Sheet open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        {editing && (
          <SheetContent size="sm" title={t("kds.settings.editStation", { name: editing.name })} closeLabel={t("kds.close")}>
            <StationForm
              key={editing.station_id}
              branchId={branchId}
              station={editing}
              onSaved={() => {
                setEditing(null);
                setReload((value) => value + 1);
              }}
            />
          </SheetContent>
        )}
      </Sheet>
    </div>
  );
}

/*
 * This screen's own printer and paper (kept on
 * the device). Station printers above go through
 * the server's print queue.
 */
const KDS_PRINTER_KEY = "onsetway:kds:printer";

function KitchenPrinterCard() {
  const { t } = useTranslation("kds/kds");
  const dir = i18n.dir(i18n.language) === "rtl" ? "rtl" : "ltr";
  const labels: DevicePrinterCardLabels = {
    title: t("kds.devicePrinter.title"),
    hint: t("kds.devicePrinter.hint"),
    connection: t("kds.devicePrinter.connection"),
    connections: Object.fromEntries(PRINTER_CONNECTIONS.map((value) => [value, { title: t(`kds.devicePrinter.connections.${value}`), description: t(`kds.devicePrinter.connections.${value}Hint`) }])) as DevicePrinterCardLabels["connections"],
    unsupported: t("kds.devicePrinter.unsupported"),
    unsupportedNotice: t("kds.devicePrinter.unsupportedNotice"),
    directNotice: t("kds.devicePrinter.directNotice"),
    networkNotice: t("kds.devicePrinter.networkNotice"),
    host: t("kds.devicePrinter.host"),
    hostHint: t("kds.devicePrinter.hostHint"),
    hostError: t("kds.devicePrinter.hostError"),
    port: t("kds.devicePrinter.port"),
    portError: t("kds.devicePrinter.portError"),
    paper: t("kds.devicePrinter.paper"),
    papers: Object.fromEntries(DEVICE_PAPER_SIZES.map((value) => [value, t(`kds.devicePrinter.papers.${value}`)])) as Record<DevicePaper, string>,
    paperHint: (paper) => t(`kds.devicePrinter.paperHints.${paper}`),
    copies: t("kds.devicePrinter.copies"),
    fewer: t("kds.devicePrinter.fewer"),
    more: t("kds.devicePrinter.more"),
    test: t("kds.devicePrinter.test"),
    storedHere: t("kds.devicePrinter.storedHere"),
  };
  const testPrint = (settings: DevicePrinterSettings) =>
    printDocument(
      applyPaper(
        testPageHtml({
          title: t("kds.devicePrinter.testTitle"),
          lines: [t("kds.devicePrinter.testPaper", { paper: t(`kds.devicePrinter.papers.${settings.paper}`) }), new Date().toLocaleString(i18n.language)],
          language: i18n.language,
          dir,
        }),
        settings,
      ),
    );

  return <DevicePrinterCard storageKey={KDS_PRINTER_KEY} labels={labels} dir={dir} onTestPrint={testPrint} />;
}

function toDraft(values: KdsSettings): Record<NumberKey, string> & { course_auto_hold: boolean } {
  const draft = { course_auto_hold: values.course_auto_hold } as Record<NumberKey, string> & { course_auto_hold: boolean };

  for (const field of NUMBER_FIELDS) draft[field] = String(MINUTE_FIELDS.has(field) ? values[field] / 60 : values[field]);

  return draft;
}

function fromDraft(draft: Record<NumberKey, string> & { course_auto_hold: boolean }): KdsSettings {
  const values = { course_auto_hold: draft.course_auto_hold } as KdsSettings;

  for (const field of NUMBER_FIELDS) {
    const number = draft[field].trim() === "" ? NaN : Number(draft[field]);

    values[field] = MINUTE_FIELDS.has(field) ? Math.round(number * 60) : number;
  }

  return values;
}

const NO_PRINTER = "__none__";

function StationForm({ branchId, station, onSaved }: { branchId: string; station: StationSettings; onSaved: () => void }) {
  const { t } = useTranslation("kds/kds");
  const printers = usePrinters(branchId);
  const [target, setTarget] = useState(station.target_prep_seconds === null ? "" : String(station.target_prep_seconds / 60));
  const [warn, setWarn] = useState(station.warn_pct === null ? "" : String(station.warn_pct));
  const [critical, setCritical] = useState(station.critical_pct === null ? "" : String(station.critical_pct));
  const [rush, setRush] = useState(station.rush_threshold === null ? "" : String(station.rush_threshold));
  const [printer, setPrinter] = useState(station.printer_id ?? NO_PRINTER);
  const [fallback, setFallback] = useState(station.fallback_printer_id ?? NO_PRINTER);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const optional = (value: string, scale = 1) => (value.trim() === "" ? null : Math.round(Number(value) * scale));
  const body = {
    target_prep_seconds: optional(target, 60),
    warn_pct: optional(warn),
    critical_pct: optional(critical),
    rush_threshold: optional(rush),
    printer_id: printer === NO_PRINTER ? null : printer,
    fallback_printer_id: fallback === NO_PRINTER ? null : fallback,
  };
  const bad = (value: number | null, min: number, max: number) => value !== null && (!Number.isInteger(value) || value < min || value > max);
  const targetBad = bad(body.target_prep_seconds, 30, 14_400);
  const warnBad = bad(body.warn_pct, 1, 500);
  const criticalBad = bad(body.critical_pct, 1, 1000) || (!warnBad && body.warn_pct !== null && body.critical_pct !== null && body.warn_pct >= body.critical_pct);
  const rushBad = bad(body.rush_threshold, 1, 500);
  const samePrinter = body.printer_id !== null && body.printer_id === body.fallback_printer_id;
  const options = [{ value: NO_PRINTER, label: t("kds.settings.noPrinter") }, ...(printers ?? []).map((row) => ({ value: row.id, label: row.name }))];

  const save = async () => {
    setBusy(true);
    setError(null);

    try {
      await saveStationSettings(station.station_id, body);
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
        <p className="type-body-sm text-fg-secondary">{t("kds.settings.stationHint")}</p>
        <FormField id="kds-st-target" label={t("kds.settings.fields.default_target_prep_seconds")} error={targetBad ? t("kds.settings.problems.range") : undefined}>
          <Input inputMode="numeric" dir="ltr" placeholder={String(station.effective.target_prep_seconds / 60)} value={target} onChange={(event) => setTarget(event.target.value)} />
        </FormField>
        <FormField id="kds-st-warn" label={t("kds.settings.fields.warn_pct")} error={warnBad ? t("kds.settings.problems.range") : undefined}>
          <Input inputMode="numeric" dir="ltr" placeholder={String(station.effective.warn_pct)} value={warn} onChange={(event) => setWarn(event.target.value)} />
        </FormField>
        <FormField id="kds-st-critical" label={t("kds.settings.fields.critical_pct")} error={criticalBad ? t("kds.settings.problems.order") : undefined}>
          <Input inputMode="numeric" dir="ltr" placeholder={String(station.effective.critical_pct)} value={critical} onChange={(event) => setCritical(event.target.value)} />
        </FormField>
        <FormField id="kds-st-rush" label={t("kds.settings.fields.rush_threshold")} error={rushBad ? t("kds.settings.problems.range") : undefined}>
          <Input inputMode="numeric" dir="ltr" placeholder={String(station.effective.rush_threshold)} value={rush} onChange={(event) => setRush(event.target.value)} />
        </FormField>
        <FormField id="kds-st-printer" label={t("kds.settings.printer")}>
          <Select aria-label={t("kds.settings.printer")} dir={i18n.dir()} value={printer} onValueChange={setPrinter} options={options} />
        </FormField>
        <FormField id="kds-st-fallback" label={t("kds.settings.fallbackPrinter")} description={t("kds.settings.fallbackHint")} error={samePrinter ? t("kds.settings.samePrinter") : undefined}>
          <Select aria-label={t("kds.settings.fallbackPrinter")} dir={i18n.dir()} value={fallback} onValueChange={setFallback} options={options} />
        </FormField>
      </SheetBody>
      <SheetFooter>
        <Button size="lg" isLoading={busy} disabled={targetBad || warnBad || criticalBad || rushBad || samePrinter} onClick={() => void save()}>
          {t("kds.save")}
        </Button>
      </SheetFooter>
    </>
  );
}
