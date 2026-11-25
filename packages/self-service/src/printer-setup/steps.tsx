import type {
  ReactNode,
} from "react";

import {
  Bluetooth,
  ChefHat,
  CircleCheck,
  CircleAlert,
  FileText,
  Lock,
  MonitorSmartphone,
  Pencil,
  ReceiptText,
  RotateCcw,
  TabletSmartphone,
  Tag,
  TriangleAlert,
  Usb,
  Wifi,
} from "lucide-react";

import {
  i18n,
  SUPPORTED_LANGUAGES,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Checkbox,
  FormField,
  InfoBanner,
  Input,
  SectionCard,
  Select,
  SelectableCardGroup,
  Skeleton,
  Stepper,
  Switch,
} from "@onsetway/ui";

import {
  allOnLayout,
  isLocked,
  isShown,
  layoutWarnings,
  MAX_COPIES,
  MAX_TEXT_LENGTH,
  ORDER_NUMBER_SIZES,
  PRINT_DOCUMENT_DEFS,
  PRINTER_PURPOSES,
  setElement,
  type PrintPaper,
  type PrinterPurpose,
} from "@onsetway/ui";

import {
  useKioskList,
  useOtherAssignments,
  useStationSettings,
  useTerminalList,
  type TestOutcome,
} from "./setup.api";

import {
  assignmentOf,
  changePurpose,
  kioskConflicts,
  printerFieldProblems,
  stepsFor,
  type SetupDraft,
  type SetupStep,
} from "./setup-logic";

import {
  PRINTER_CONNECTIONS,
  type KitchenPrinter,
  type PrinterConnection,
} from "./printers";

/*
 * ==========================================
 * PRINTER SETUP — THE STEPS
 * ==========================================
 *
 * Each step is a plain view of the draft; the
 * wizard shows them one at a time, the edit
 * page as tabs. Words: the "printer-setup"
 * namespace (loaded by every app).
 */
type Update = (change: (draft: SetupDraft) => SetupDraft) => void;

const PURPOSE_ICONS: Record<PrinterPurpose, ReactNode> = {
  kiosk_receipts: <TabletSmartphone />,
  customer_receipts: <ReceiptText />,
  kitchen_tickets: <ChefHat />,
  reports: <FileText />,
  labels: <Tag />,
};

const CONNECTION_ICONS: Record<PrinterConnection, ReactNode> = {
  network: <Wifi />,
  usb: <Usb />,
  bluetooth: <Bluetooth />,
};

function IconTitle({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="flex items-center gap-3">
      <span aria-hidden="true" className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary [&>svg]:size-5">
        {icon}
      </span>
      <span className="min-w-0">{children}</span>
    </span>
  );
}

export function StepHeading({ step }: { step: SetupStep }) {
  const { t } = useTranslation("printer-setup");

  return (
    <header className="space-y-1">
      <h2 className="type-title font-bold text-fg">{t(`steps.${step}.title`)}</h2>
      <p className="type-body-sm text-fg-secondary">{t(`steps.${step}.hint`)}</p>
    </header>
  );
}

// ---------- 1. what it prints ----------
export function PurposeStep({ draft, update, mode }: { draft: SetupDraft; update: Update; mode: "wizard" | "edit" }) {
  const { t } = useTranslation("printer-setup");

  return (
    <div className="space-y-4">
      <SelectableCardGroup
        aria-label={t("steps.purpose.title")}
        dir={i18n.dir()}
        className="sm:grid-cols-2"
        value={draft.purpose ?? undefined}
        onValueChange={(value) => update((current) => changePurpose(current, value as PrinterPurpose))}
        options={PRINTER_PURPOSES.map((purpose) => ({
          value: purpose,
          title: (
            <IconTitle icon={PURPOSE_ICONS[purpose]}>
              <span className="block">{t(`purposes.${purpose}.title`)}</span>
              <span className="block type-body-sm font-normal text-fg-secondary">{t(`purposes.${purpose}.description`)}</span>
            </IconTitle>
          ),
        }))}
      />
      {mode === "edit" && <InfoBanner tone="neutral" title={t("purposeChange")} />}
    </div>
  );
}

// ---------- 2. the printer ----------
export function PrinterStep({
  draft,
  update,
  tried,
  branches,
  mode,
  test,
}: {
  draft: SetupDraft;
  update: Update;
  tried: boolean;
  branches: { id: string; name: string }[];
  mode: "wizard" | "edit";
  test: ReactNode;
}) {
  const { t } = useTranslation("printer-setup");
  const fields = draft.printer;
  const problems = printerFieldProblems(fields);
  const set = (patch: Partial<SetupDraft["printer"]>) => update((current) => ({ ...current, printer: { ...current.printer, ...patch } }));
  const purposeLabel = draft.purpose ? t(`purposes.${draft.purpose}.title`) : "";
  const network = fields.connection === "network";

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="setup-name" label={t("printer.name")} description={t("printer.nameHint")} required error={(tried || fields.name) && problems.name ? t("printer.nameError") : undefined}>
          <Input id="setup-name" maxLength={100} autoComplete="off" value={fields.name} onChange={(event) => set({ name: event.target.value })} />
        </FormField>
        {mode === "wizard" && branches.length > 1 && !draft.printerId && (
          <FormField id="setup-branch" label={t("printer.branch")} required error={tried && problems.branch ? t("printer.branchError") : undefined}>
            <Select aria-label={t("printer.branch")} dir={i18n.dir()} value={fields.branchId} onValueChange={(value) => set({ branchId: value })} options={branches.map((row) => ({ value: row.id, label: row.name }))} />
          </FormField>
        )}
      </div>

      <div className="space-y-2">
        <p id="setup-connection-label" className="type-label font-semibold text-fg">
          {t("printer.connection")}
        </p>
        <SelectableCardGroup
          aria-label={t("printer.connection")}
          dir={i18n.dir()}
          className="md:grid-cols-3"
          value={fields.connection}
          onValueChange={(value) => set({ connection: value as PrinterConnection })}
          options={PRINTER_CONNECTIONS.map((connection) => ({
            value: connection,
            title: (
              <IconTitle icon={CONNECTION_ICONS[connection]}>
                <span className="block">{t(`printer.connections.${connection}.title`)}</span>
                <span className="block type-caption font-normal text-fg-secondary">{t(`printer.connections.${connection}.description`)}</span>
              </IconTitle>
            ),
            meta: connection === "network" ? <Badge variant="success">{t("recommended")}</Badge> : undefined,
          }))}
        />
      </div>

      {network ? (
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
          <FormField
            id="setup-host"
            label={t("printer.host")}
            description={t("printer.hostHint")}
            required
            error={problems.host ? t("printer.hostError") : tried && problems.hostRequired ? t("printer.hostRequired") : undefined}
          >
            <Input id="setup-host" dir="ltr" inputMode="decimal" autoComplete="off" maxLength={120} placeholder="192.168.1.50" value={fields.host} onChange={(event) => set({ host: event.target.value.trim() })} />
          </FormField>
          <FormField id="setup-port" label={t("printer.port")} description={t("printer.portHint")} required error={problems.port && (tried || fields.port) ? t("printer.portError") : undefined}>
            <Input id="setup-port" dir="ltr" inputMode="numeric" maxLength={5} value={fields.port} onChange={(event) => set({ port: event.target.value.replace(/\D/g, "") })} />
          </FormField>
        </div>
      ) : (
        <DeviceField branchId={fields.branchId} connection={fields.connection} value={fields.deviceId} error={tried && problems.device} onChange={(deviceId) => set({ deviceId })} />
      )}

      <PrintModeNote connection={fields.connection} purpose={draft.purpose} />

      <label className="flex items-start justify-between gap-3 rounded-control bg-surface-muted p-3">
        <span className="min-w-0 space-y-0.5">
          <span className="block type-body-sm font-semibold text-fg">{t("printer.isDefault")}</span>
          <span className="block type-caption text-fg-secondary">{t(mode === "wizard" ? "printer.isDefaultHintWizard" : "printer.isDefaultHint", { purpose: purposeLabel })}</span>
        </span>
        <Switch checked={fields.isDefault} onCheckedChange={(value) => set({ isDefault: value })} aria-label={t("printer.isDefault")} />
      </label>

      {mode === "edit" && (
        <label className="flex items-start justify-between gap-3 rounded-control bg-surface-muted p-3">
          <span className="min-w-0 space-y-0.5">
            <span className="block type-body-sm font-semibold text-fg">{t("printer.active")}</span>
            <span className="block type-caption text-fg-secondary">{t("printer.activeHint")}</span>
          </span>
          <Switch checked={fields.isActive} onCheckedChange={(value) => set({ isActive: value })} aria-label={t("printer.active")} />
        </label>
      )}

      {test}
    </div>
  );
}

/*
 * USB / Bluetooth: the registered device the
 * printer hangs on — the branch's kiosks and
 * cashier devices, by name. Its browser prints
 * to the printer (its Windows default).
 */
function DeviceField({ branchId, connection, value, error, onChange }: { branchId: string; connection: PrinterConnection; value: string; error: boolean | undefined; onChange: (deviceId: string) => void }) {
  const { t } = useTranslation("printer-setup");
  const kiosks = useKioskList(branchId);
  const terminals = useTerminalList(branchId);
  const loading = kiosks.isLoading || terminals.isLoading;
  const options = [
    ...(kiosks.data ?? []).map((row) => ({ value: row.id, label: t("printer.deviceKinds.kiosk", { name: row.name || "—" }) })),
    ...(terminals.data ?? []).map((row) => ({ value: row.id, label: t("printer.deviceKinds.terminal", { name: row.name || "—" }) })),
  ];
  const known = options.some((option) => option.value === value);

  if (loading) return <Skeleton className="h-16 w-full" />;

  if (!options.length) return <InfoBanner tone="warning" icon={<TriangleAlert />} title={t("printer.deviceNone")} />;

  return (
    <FormField id="setup-device" label={t("printer.device")} description={t(`printer.deviceHint.${connection}`)} required error={error ? t("printer.deviceError") : undefined}>
      <Select aria-label={t("printer.device")} dir={i18n.dir()} placeholder={t("printer.devicePlaceholder")} value={known ? value : ""} onValueChange={onChange} options={options} />
    </FormField>
  );
}

/*
 * Who prints: the server (network) or the
 * device's browser (USB / Bluetooth).
 */
export function PrintModeNote({ connection, purpose }: { connection: PrinterConnection; purpose: PrinterPurpose | null }) {
  const { t } = useTranslation("printer-setup");

  return connection === "network" ? (
    <InfoBanner tone="info" icon={<Wifi />} title={t("printer.mode.network.title")} description={t("printer.mode.network.body")} />
  ) : (
    <InfoBanner
      tone="neutral"
      icon={<MonitorSmartphone />}
      title={t("printer.mode.device.title")}
      description={
        <>
          {t("printer.mode.device.body")}
          {purpose === "kiosk_receipts" && (
            <span className="mt-1 block">
              {t("printer.mode.kioskTip")} <bdi dir="ltr" className="rounded bg-surface px-1 font-mono">--kiosk-printing</bdi>
            </span>
          )}
        </>
      }
    />
  );
}

/*
 * A test result: printed, or what to check.
 */
export function TestResult({ outcome, name, connection, kind }: { outcome: TestOutcome; name: string; connection: PrinterConnection; kind: "page" | "receipt" }) {
  const { t } = useTranslation("printer-setup");
  const checks = connection === "network" ? "network" : "device";

  if (outcome === "printed" && checks === "device") {
    return (
      <InfoBanner
        tone="info"
        icon={<MonitorSmartphone />}
        title={t("test.devicePrinted", { name })}
        description={
          <>
            {t("test.devicePrintedBody", { name })}
            <ul className="mt-1 list-disc space-y-0.5 ps-5">
              <li>{t("test.checks.device.1")}</li>
              <li>{t("test.checks.device.2")}</li>
              <li>{t("test.checks.device.3")}</li>
            </ul>
          </>
        }
      />
    );
  }

  if (outcome === "printed") {
    return <InfoBanner tone="success" icon={<CircleCheck />} title={t(kind === "page" ? "test.printedPage" : "test.printedReceipt", { name })} description={t("test.printedBody")} />;
  }

  return (
    <InfoBanner
      tone="danger"
      icon={<CircleAlert />}
      title={t("test.failed", { name })}
      description={
        <>
          {t("test.failedBody")}
          <ul className="mt-1 list-disc space-y-0.5 ps-5">
            <li>{t(`test.checks.${checks}.1`)}</li>
            <li>{t(`test.checks.${checks}.2`)}</li>
            <li>{t(`test.checks.${checks}.3`)}</li>
          </ul>
        </>
      }
    />
  );
}

// ---------- 3. who uses it ----------
function CheckCard({ checked, onChange, title, meta, warning }: { checked: boolean; onChange: (value: boolean) => void; title: string; meta?: ReactNode; warning?: string }) {
  return (
    <label
      className={
        "flex cursor-pointer items-start gap-3 rounded-card border bg-surface px-4 py-3 transition-colors hover:border-brand-primary/50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-focus-ring " +
        (checked ? "border-brand-primary bg-brand-soft/50" : "border-border")
      }
    >
      <Checkbox checked={checked} onCheckedChange={(value) => onChange(value === true)} className="mt-0.5" />
      <span className="min-w-0 flex-1 space-y-0.5">
        <span className="block type-body font-semibold text-fg">
          <bdi>{title}</bdi>
        </span>
        {meta && <span className="block type-caption text-fg-secondary">{meta}</span>}
        {warning && (
          <span className="flex items-start gap-1 type-caption text-warning">
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            {warning}
          </span>
        )}
      </span>
    </label>
  );
}

const toggle = (list: readonly string[], id: string, on: boolean) => (on ? [...new Set([...list, id])] : list.filter((item) => item !== id));

export function UsersStep({ draft, update, tried, printers }: { draft: SetupDraft; update: Update; tried: boolean; printers: KitchenPrinter[] }) {
  const kind = assignmentOf(draft.purpose);

  if (kind === "kiosks") return <KiosksPicker draft={draft} update={update} tried={tried} printers={printers} />;
  if (kind === "stations") return <StationsPicker draft={draft} update={update} printers={printers} />;
  if (kind === "terminals") return <TerminalsPicker draft={draft} update={update} />;

  return null;
}

function KiosksPicker({ draft, update, tried, printers }: { draft: SetupDraft; update: Update; tried: boolean; printers: KitchenPrinter[] }) {
  const { t } = useTranslation("printer-setup");
  const kiosks = useKioskList(draft.printer.branchId);
  const others = useOtherAssignments(printers.filter((row) => row.purpose === "kiosk_receipts" && row.id !== draft.printerId && row.is_active));
  const list = kiosks.data ?? [];
  const scope = draft.assignments.kiosk_scope;
  const conflicts = kioskConflicts(others, list.map((row) => row.id));
  const picked = scope === "all" ? list.map((row) => row.id) : draft.assignments.kiosk_device_ids;
  const clashing = [...new Set(picked.flatMap((id) => (conflicts[id] ? [conflicts[id]] : [])))];

  return (
    <div className="space-y-4">
      <SelectableCardGroup
        aria-label={t("users.kiosks.title")}
        dir={i18n.dir()}
        className="sm:grid-cols-2"
        value={scope}
        onValueChange={(value) => update((current) => ({ ...current, assignments: { ...current.assignments, kiosk_scope: value === "selected" ? "selected" : "all" } }))}
        options={(["all", "selected"] as const).map((value) => ({ value, title: t(`users.kiosks.${value}.title`), description: t(`users.kiosks.${value}.description`) }))}
      />
      {kiosks.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : kiosks.isError ? (
        <InfoBanner tone="danger" title={t("users.loadError")} />
      ) : list.length === 0 ? (
        <InfoBanner tone="neutral" title={t("users.kiosks.none")} />
      ) : (
        scope === "selected" && (
          <fieldset className="space-y-2">
            <legend className="type-label font-semibold text-fg">{t("users.kiosks.pick")}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {list.map((kiosk) => (
                <CheckCard
                  key={kiosk.id}
                  title={kiosk.name}
                  checked={draft.assignments.kiosk_device_ids.includes(kiosk.id)}
                  warning={conflicts[kiosk.id] ? t("users.kiosks.conflict", { name: conflicts[kiosk.id] }) : undefined}
                  onChange={(on) => update((current) => ({ ...current, assignments: { ...current.assignments, kiosk_device_ids: toggle(current.assignments.kiosk_device_ids, kiosk.id, on) } }))}
                />
              ))}
            </div>
            {tried && draft.assignments.kiosk_device_ids.length === 0 && <p className="type-caption text-danger">{t("users.kiosks.pickError")}</p>}
          </fieldset>
        )
      )}
      {clashing.length > 0 && <InfoBanner tone="warning" icon={<TriangleAlert />} title={t("users.kiosks.conflictAll", { names: new Intl.ListFormat(i18n.language).format(clashing) })} />}
    </div>
  );
}

function StationsPicker({ draft, update, printers }: { draft: SetupDraft; update: Update; printers: KitchenPrinter[] }) {
  const { t } = useTranslation("printer-setup");
  const stations = useStationSettings(draft.printer.branchId);
  const nameOf = (id: string) => printers.find((row) => row.id === id)?.name ?? t("users.stations.otherPrinter");

  return (
    <div className="space-y-3">
      <p className="type-body-sm text-fg-secondary">{t("users.stations.hint")}</p>
      {stations.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : stations.isError ? (
        <InfoBanner tone="danger" title={t("users.loadError")} />
      ) : stations.data.length === 0 ? (
        <InfoBanner tone="neutral" title={t("users.stations.none")} />
      ) : (
        <fieldset className="grid gap-2 sm:grid-cols-2">
          <legend className="sr-only">{t("steps.users.title")}</legend>
          {stations.data.map((station) => {
            const other = station.printer_id && station.printer_id !== draft.printerId ? station.printer_id : null;

            return (
              <CheckCard
                key={station.station_id}
                title={station.name}
                checked={draft.stationIds.includes(station.station_id)}
                meta={other ? t("users.stations.current", { name: nameOf(other) }) : undefined}
                onChange={(on) => update((current) => ({ ...current, stationIds: toggle(current.stationIds, station.station_id, on) }))}
              />
            );
          })}
        </fieldset>
      )}
      {stations.isSuccess && stations.data.length > 0 && draft.stationIds.length === 0 && <InfoBanner tone="neutral" title={t("users.stations.noneChosen")} />}
    </div>
  );
}

function TerminalsPicker({ draft, update }: { draft: SetupDraft; update: Update }) {
  const { t } = useTranslation("printer-setup");
  const terminals = useTerminalList(draft.printer.branchId);
  const list = terminals.data ?? [];

  return (
    <div className="space-y-3">
      <p className="type-body-sm text-fg-secondary">{t("users.terminals.hint")}</p>
      {terminals.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : terminals.isError ? (
        <InfoBanner tone="danger" title={t("users.loadError")} />
      ) : list.length === 0 ? (
        <InfoBanner tone="neutral" title={t("users.terminals.none")} />
      ) : (
        <fieldset className="grid gap-2 sm:grid-cols-2">
          <legend className="sr-only">{t("steps.users.title")}</legend>
          {list.map((terminal) => (
            <CheckCard
              key={terminal.id}
              title={terminal.name}
              checked={draft.assignments.terminal_ids.includes(terminal.id)}
              onChange={(on) => update((current) => ({ ...current, assignments: { ...current.assignments, terminal_ids: toggle(current.assignments.terminal_ids, terminal.id, on) } }))}
            />
          ))}
        </fieldset>
      )}
      {list.length > 0 && draft.assignments.terminal_ids.length === 0 && <InfoBanner tone="neutral" title={t("users.terminals.noneChosen")} />}
    </div>
  );
}

// ---------- 4. paper ----------
function PaperDrawing({ paper }: { paper: PrintPaper }) {
  const roll = paper === "80mm" || paper === "58mm";
  const width = paper === "80mm" ? 40 : paper === "58mm" ? 29 : paper === "a4" ? 34 : 26;

  return (
    <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-end justify-center">
      <span className={"block border border-fg-muted bg-surface " + (roll ? "rounded-t-sm border-b-0 border-dashed" : "rounded-[2px]")} style={{ width: `${width * 0.9}px`, height: roll ? "44px" : `${width * 1.41 * 0.9}px` }} />
    </span>
  );
}

export function PaperStep({ draft, update }: { draft: SetupDraft; update: Update }) {
  const { t } = useTranslation("printer-setup");
  const def = PRINT_DOCUMENT_DEFS[draft.layout.document];
  const layout = draft.layout;
  const set = (patch: Partial<typeof layout>) => update((current) => ({ ...current, layout: { ...current.layout, ...patch } }));

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="type-label font-semibold text-fg">{t("paper.size")}</p>
        <SelectableCardGroup
          aria-label={t("paper.size")}
          dir={i18n.dir()}
          className="sm:grid-cols-2"
          value={layout.paper}
          onValueChange={(value) => set({ paper: value as PrintPaper })}
          options={def.papers.map((paper) => ({
            value: paper,
            title: (
              <span className="flex items-center gap-3">
                <PaperDrawing paper={paper} />
                <span className="min-w-0">
                  <span className="block">{t(`paper.sizes.${paper}.title`)}</span>
                  <span className="block type-caption font-normal text-fg-secondary">{t(`paper.sizes.${paper}.description`)}</span>
                </span>
              </span>
            ),
            meta: paper === def.recommendedPaper ? <Badge variant="success">{t("recommended")}</Badge> : undefined,
          }))}
        />
      </div>

      {layout.paper === "58mm" && def.papers.includes("80mm") && <InfoBanner tone="warning" icon={<TriangleAlert />} title={t("content.warnings.narrow_paper")} />}

      {def.autoCut && (
        <label className="flex items-start justify-between gap-3 rounded-control bg-surface-muted p-3">
          <span className="min-w-0 space-y-0.5">
            <span className="block type-body-sm font-semibold text-fg">{t("paper.autoCut")}</span>
            <span className="block type-caption text-fg-secondary">{t("paper.autoCutHint")}</span>
          </span>
          <Switch checked={layout.auto_cut} onCheckedChange={(value) => set({ auto_cut: value })} aria-label={t("paper.autoCut")} />
        </label>
      )}

      <div className="flex items-center justify-between gap-3 rounded-control bg-surface-muted p-3">
        <span className="min-w-0 space-y-0.5">
          <span className="block type-body-sm font-semibold text-fg">{t("paper.copies")}</span>
          <span className="block type-caption text-fg-secondary">{t("paper.copiesHint")}</span>
        </span>
        <Stepper aria-label={t("paper.copies")} min={1} max={MAX_COPIES} value={layout.copies} onValueChange={(value) => set({ copies: value })} decreaseLabel={t("paper.less")} increaseLabel={t("paper.more")} />
      </div>
    </div>
  );
}

// ---------- 5. what appears ----------
export function ContentStep({ draft, update, einvoice }: { draft: SetupDraft; update: Update; einvoice: boolean }) {
  const { t } = useTranslation("printer-setup");
  const layout = draft.layout;
  const def = PRINT_DOCUMENT_DEFS[layout.document];
  const context = { einvoice };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="type-body-sm text-fg-secondary">{t("content.intro")}</p>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => update((current) => ({ ...current, layout: { ...allOnLayout(current.layout.document), paper: current.layout.paper, copies: current.layout.copies, auto_cut: current.layout.auto_cut, language: current.layout.language, texts: current.layout.texts } }))}
        >
          <RotateCcw aria-hidden="true" className="size-4" />
          {t("content.reset")}
        </Button>
      </div>

      {def.orderNumberSize && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-surface-muted p-3">
          <span className="type-body-sm font-semibold text-fg">{t("content.orderNumberSize")}</span>
          <div role="radiogroup" aria-label={t("content.orderNumberSize")} className="flex gap-1.5">
            {ORDER_NUMBER_SIZES.map((size) => (
              <button
                key={size}
                type="button"
                role="radio"
                aria-checked={layout.order_number_size === size}
                onClick={() => update((current) => ({ ...current, layout: { ...current.layout, order_number_size: size } }))}
                className={
                  "rounded-chip border px-3 py-1 type-label font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring " +
                  (layout.order_number_size === size ? "border-brand-primary bg-brand-soft text-brand-primary" : "border-border bg-surface text-fg-secondary hover:text-fg")
                }
              >
                {t(`content.sizes.${size}`)}
              </button>
            ))}
          </div>
        </div>
      )}

      {def.groups.map((group) => (
        <SectionCard key={group} title={t(`content.groups.${group}`)} bodyClassName="px-2 pb-2 pt-1">
          <ul className="divide-y divide-border">
            {def.elements
              .filter((item) => item.group === group)
              .map((item) => {
                const locked = isLocked(item, context);
                const shown = isShown(layout, item.key, context);
                const id = `element-${item.key}`;

                return (
                  <li key={item.key} className="px-3 py-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <label htmlFor={id} className="flex items-center gap-1.5 type-body-sm font-semibold text-fg">
                          {t(`content.elements.${item.key}.label`)}
                          {locked && <Lock aria-hidden="true" className="size-3.5 text-fg-muted" />}
                        </label>
                        <p id={`${id}-hint`} className="type-caption text-fg-secondary">
                          {locked ? (item.locked ? t("content.lockedHint") : t("content.lockedEinvoice")) : t(`content.elements.${item.key}.hint`)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {locked && <span className="type-caption text-fg-muted">{t("content.locked")}</span>}
                        <Switch
                          id={id}
                          checked={shown}
                          disabled={locked}
                          aria-describedby={`${id}-hint`}
                          onCheckedChange={(value) => update((current) => ({ ...current, layout: setElement(current.layout, item.key, value, context) }))}
                        />
                      </div>
                    </div>
                    {item.warnOff && !shown && <p className="mt-1.5 flex items-start gap-1 type-caption text-warning"><TriangleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />{t(`content.warnings.${item.key}_off`)}</p>}
                  </li>
                );
              })}
          </ul>
        </SectionCard>
      ))}
    </div>
  );
}

// ---------- 6. language and texts ----------
const RECOMMEND_GUEST = new Set(["kiosk_receipt", "customer_receipt", "label"]);

export function TextsStep({ draft, update, languages }: { draft: SetupDraft; update: Update; languages: string[] }) {
  const { t } = useTranslation("printer-setup");
  const layout = draft.layout;
  const def = PRINT_DOCUMENT_DEFS[layout.document];
  const fixed = layout.language !== "guest";
  const guestRecommended = RECOMMEND_GUEST.has(layout.document);
  const setText = (key: "thanks" | "note", value: Record<string, string>) => update((current) => ({ ...current, layout: { ...current.layout, texts: { ...current.layout.texts, [key]: value } } }));
  const tooLong = (value: Record<string, string> | undefined) => Object.values(value ?? {}).some((text) => text.length > MAX_TEXT_LENGTH);

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="type-label font-semibold text-fg">{t("texts.language")}</p>
        <SelectableCardGroup
          aria-label={t("texts.language")}
          dir={i18n.dir()}
          className="sm:grid-cols-2"
          value={fixed ? "fixed" : "guest"}
          onValueChange={(value) => update((current) => ({ ...current, layout: { ...current.layout, language: value === "guest" ? "guest" : (i18n.language || "en") } }))}
          options={[
            { value: "guest", title: t(`texts.guest.${layout.document === "kitchen_ticket" || layout.document === "report" ? "order" : "guest"}`), description: t("texts.guest.description"), meta: guestRecommended ? <Badge variant="success">{t("recommended")}</Badge> : undefined },
            { value: "fixed", title: t("texts.fixed.title"), description: t("texts.fixed.description"), meta: !guestRecommended ? <Badge variant="success">{t("recommended")}</Badge> : undefined },
          ]}
        />
      </div>
      {fixed && (
        <FormField id="setup-language" label={t("texts.fixedLanguage")}>
          <Select
            aria-label={t("texts.fixedLanguage")}
            dir={i18n.dir()}
            value={layout.language}
            onValueChange={(value) => update((current) => ({ ...current, layout: { ...current.layout, language: value } }))}
            options={SUPPORTED_LANGUAGES.map((language) => ({ value: language.code, label: language.nativeName }))}
          />
        </FormField>
      )}

      {def.texts.length === 0 ? (
        <p className="type-body-sm text-fg-secondary">{t("texts.noTexts")}</p>
      ) : (
        <div className="space-y-4">
          <p className="type-body-sm text-fg-secondary">{t("texts.hint", { max: MAX_TEXT_LENGTH })}</p>
          {def.texts.includes("thanks") && (
            <LocalTexts id="setup-thanks" label={t("texts.thanks")} optional languages={languages} max={MAX_TEXT_LENGTH} error={tooLong(layout.texts.thanks) ? t("texts.tooLong", { max: MAX_TEXT_LENGTH }) : undefined} value={layout.texts.thanks ?? {}} onChange={(value) => setText("thanks", value)} />
          )}
          {def.texts.includes("note") && (
            <LocalTexts id="setup-note" label={t("texts.note")} optional languages={languages} max={MAX_TEXT_LENGTH} error={tooLong(layout.texts.note) ? t("texts.tooLong", { max: MAX_TEXT_LENGTH }) : undefined} value={layout.texts.note ?? {}} onChange={(value) => setText("note", value)} />
          )}
          {(!isShown(layout, "thanks_text") && def.texts.includes("thanks")) || (!isShown(layout, "footer_note") && def.elements.some((item) => item.key === "footer_note")) ? <InfoBanner tone="neutral" title={t("texts.hiddenNote")} /> : null}
        </div>
      )}
    </div>
  );
}

/*
 * One text field per menu language (max 120).
 */
function LocalTexts({ id, label, languages, max, error, value, onChange }: { id: string; label: string; optional?: boolean; languages: readonly string[]; max: number; error?: string; value: Record<string, string>; onChange: (next: Record<string, string>) => void }) {
  return (
    <fieldset className="space-y-2">
      <legend className="type-label font-semibold text-fg">{label}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {languages.map((code) => {
          const language = SUPPORTED_LANGUAGES.find((entry) => entry.code === code);
          const fieldId = `${id}-${code}`;
          const text = value[code] ?? "";

          return (
            <FormField key={code} id={fieldId} label={language?.nativeName ?? code} description={`${text.length}/${max}`} error={text.length > max ? error : undefined}>
              <Input id={fieldId} dir={language?.direction ?? "auto"} maxLength={max} value={text} onChange={(event) => onChange({ ...value, [code]: event.target.value })} />
            </FormField>
          );
        })}
      </div>
    </fieldset>
  );
}

// ---------- 7. review ----------
function ReviewRow({ label, value, onEdit }: { label: string; value: ReactNode; onEdit?: () => void }) {
  const { t } = useTranslation("printer-setup");

  return (
    <div className="flex items-start justify-between gap-3 py-3">
      <div className="min-w-0 space-y-0.5">
        <p className="type-caption text-fg-secondary">{label}</p>
        <div className="type-body-sm text-fg">{value}</div>
      </div>
      {onEdit && (
        <Button size="sm" variant="ghost" onClick={onEdit} aria-label={`${t("nav.edit")} — ${label}`}>
          <Pencil aria-hidden="true" className="size-4" />
          {t("nav.edit")}
        </Button>
      )}
    </div>
  );
}

export function ReviewStep({
  draft,
  einvoice,
  goTo,
  branchName,
  usersSummary,
  test,
}: {
  draft: SetupDraft;
  einvoice: boolean;
  goTo: (step: SetupStep) => void;
  branchName: string;
  usersSummary: string;
  test: ReactNode;
}) {
  const { t } = useTranslation("printer-setup");
  const layout = draft.layout;
  const def = PRINT_DOCUMENT_DEFS[layout.document];
  const context = { einvoice };
  const shown = def.elements.filter((item) => isShown(layout, item.key, context)).length;
  const warnings = layoutWarnings(layout, context);
  const steps = stepsFor(draft.purpose);
  const fields = draft.printer;
  const language = layout.language === "guest" ? t(`texts.guest.${layout.document === "kitchen_ticket" || layout.document === "report" ? "order" : "guest"}`) : (SUPPORTED_LANGUAGES.find((entry) => entry.code === layout.language)?.nativeName ?? layout.language);
  const filledTexts = Object.values(layout.texts).filter((value) => value && Object.keys(value).length > 0).length;

  return (
    <div className="space-y-4">
      {warnings.length > 0 && (
        <InfoBanner
          tone="warning"
          icon={<TriangleAlert />}
          title={t("review.warnings")}
          description={
            <ul className="list-disc space-y-0.5 ps-5">
              {warnings.map((key) => (
                <li key={key}>{t(`content.warnings.${key}`)}</li>
              ))}
            </ul>
          }
        />
      )}
      <div className="divide-y divide-border rounded-card border border-border bg-surface px-4">
        <ReviewRow label={t("steps.purpose.short")} value={draft.purpose ? t(`purposes.${draft.purpose}.title`) : "—"} onEdit={() => goTo("purpose")} />
        <ReviewRow
          label={t("steps.printer.short")}
          value={
            <>
              <bdi className="font-semibold">{fields.name}</bdi>
              {branchName && <span className="text-fg-secondary"> · {branchName}</span>}
              <span className="block text-fg-secondary">
                {t(`printer.connections.${fields.connection}.title`)}
                {fields.connection === "network" && fields.host ? (
                  <>
                    {" · "}
                    <bdi dir="ltr" className="tabular-nums">{`${fields.host}:${fields.port}`}</bdi>
                  </>
                ) : null}
              </span>
              {fields.isDefault && <Badge variant="success" className="mt-1">{t("printer.defaultBadge")}</Badge>}
            </>
          }
          onEdit={() => goTo("printer")}
        />
        {steps.includes("users") && <ReviewRow label={t("steps.users.short")} value={usersSummary} onEdit={() => goTo("users")} />}
        <ReviewRow
          label={t("steps.paper.short")}
          value={[t(`paper.sizes.${layout.paper}.title`), t("paper.copiesCount", { count: layout.copies }), def.autoCut ? t(layout.auto_cut ? "review.autoCutOn" : "review.autoCutOff") : null].filter(Boolean).join(" · ")}
          onEdit={() => goTo("paper")}
        />
        <ReviewRow label={t("steps.content.short")} value={t("review.shownCount", { count: shown, total: def.elements.length })} onEdit={() => goTo("content")} />
        <ReviewRow label={t("steps.texts.short")} value={[language, def.texts.length ? t("review.textsCount", { count: filledTexts }) : null].filter(Boolean).join(" · ")} onEdit={() => goTo("texts")} />
      </div>
      <PrintModeNote connection={fields.connection} purpose={draft.purpose} />
      {test}
    </div>
  );
}
