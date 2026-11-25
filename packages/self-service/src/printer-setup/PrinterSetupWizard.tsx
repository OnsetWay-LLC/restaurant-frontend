import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ClipboardCheck,
  Eye,
  Languages,
  ListChecks,
  Printer as PrinterIcon,
  ReceiptText,
  Ruler,
  Users,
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
  Badge,
  Button,
  EmptyState,
  InfoBanner,
  PageHeader,
  Skeleton,
  StepNav,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  toast,
} from "@onsetway/ui";

import {
  PRINT_DOCUMENT_DEFS,
  type PrinterPurpose,
} from "@onsetway/ui";

import {
  useAssignments,
  useEinvoiceOn,
  useKioskList,
  useLayout,
  useRestaurantInfo,
  useSaveSetup,
  useStationSettings,
  useTerminalList,
  useTestPage,
  useTestReceipt,
  type TestOutcome,
} from "./setup.api";

import {
  assignmentOf,
  assignmentsBody,
  bodyKey,
  clearDraft,
  createdId,
  DRAFT_KEY,
  draftFromPrinter,
  draftHasWork,
  draftKey as draftCompareKey,
  emptyDraft,
  printerBody,
  reachableIndex,
  readDraft,
  startingDraft,
  stationChanges,
  stepComplete,
  stepMarks,
  stepsFor,
  stepTwoBody,
  writeDraft,
  type SetupDraft,
  type SetupPreset,
  type SetupStep,
} from "./setup-logic";

import {
  ContentStep,
  PaperStep,
  PrinterStep,
  PurposeStep,
  ReviewStep,
  StepHeading,
  TestResult,
  TextsStep,
  UsersStep,
} from "./steps";

import {
  usePrinters,
  useSavePrinter,
} from "./printers.api";

import type {
  KitchenPrinter,
} from "./printers";

import {
  SetupPreview,
} from "./SetupPreview";

import {
  printOnDevice,
  sampleReceiptHtml,
  testSheetHtml,
} from "./device-print";

/*
 * ==========================================
 * PRINTER SETUP WIZARD (shared)
 * ==========================================
 *
 * The same flow wherever a printer is added:
 * the restaurant admin (/settings/printers/new),
 * the kitchen screen and the cashier.
 *
 * <PrinterSetupWizard> — a new printer, seven
 * steps (StepNav, Back / Next, a draft kept in
 * the browser, restored on return).
 * <PrinterEditor> — an existing printer: the
 * same sections as tabs, one "Save changes".
 *
 * The live paper sits on the side on wide
 * screens; on phones it is a sticky panel at
 * the top that opens over the list, so the
 * owner sees each switch take effect.
 *
 * Words: the "printer-setup" namespace.
 */
const STEP_ICONS: Record<SetupStep, ReactNode> = {
  purpose: <ReceiptText />,
  printer: <PrinterIcon />,
  users: <Users />,
  paper: <Ruler />,
  content: <ListChecks />,
  texts: <Languages />,
  review: <ClipboardCheck />,
};

type Update = (change: (draft: SetupDraft) => SetupDraft) => void;

interface TestState {
  kind: "page" | "receipt";
  outcome: TestOutcome;
}

export interface SavedPrinter {
  id: string;
  name: string;
}

export interface PrinterSetupWizardProps {
  /*
   * The branch the printer belongs to (the
   * device's branch in KDS / POS).
   */
  branchId: string;

  /*
   * Branches to choose from (admin): a picker
   * shows when there are several. Left out:
   * the branch is fixed.
   */
  branches?: { id: string; name: string }[];

  /*
   * What it prints, preselected (step 1 stays
   * open to change it): kitchen_tickets from
   * the kitchen screen, customer_receipts from
   * the cashier, kiosk_receipts from the kiosk
   * settings.
   */
  purpose?: PrinterPurpose | null;

  /*
   * Who uses it, preselected: the kitchen
   * screen's station, the cashier's terminal.
   */
  preset?: SetupPreset;

  /*
   * Inside a full-height sheet / page of a
   * device: no page header, tighter spacing.
   */
  compact?: boolean;

  /*
   * May save (kds.printer.manage). Default true.
   */
  canManage?: boolean;

  /*
   * Where the half-done draft is kept
   * (localStorage); null = no draft. Default:
   * one key per browser.
   */
  draftKey?: string | null;
  onDone: (printer: SavedPrinter) => void;
  onCancel?: () => void;
}

export interface PrinterEditorProps {
  printerId: string;
  branchId: string;
  branches?: { id: string; name: string }[];
  compact?: boolean;
  canManage?: boolean;
  onDone: (printer: SavedPrinter) => void;
  onCancel?: () => void;

  /*
   * Unsaved changes (the host may guard leaving).
   */
  onDirtyChange?: (dirty: boolean) => void;
}

/*
 * What both modes share: lists, e-invoicing
 * and the "who uses it" words.
 */
function useSetupData(draft: SetupDraft) {
  const { t } = useTranslation("printer-setup");
  const branchId = draft.printer.branchId;
  const kind = assignmentOf(draft.purpose);
  const printers = usePrinters(branchId);
  const kiosks = useKioskList(branchId, kind === "kiosks");
  const terminals = useTerminalList(branchId, kind === "terminals");
  const stations = useStationSettings(branchId);
  const restaurant = useRestaurantInfo();
  const einvoice = useEinvoiceOn(PRINT_DOCUMENT_DEFS[draft.layout.document].elements.some((item) => item.lockedWhenEinvoice));
  const list = new Intl.ListFormat(i18n.language);
  const names = (ids: readonly string[], rows: readonly { id: string; name: string }[]) => list.format(ids.flatMap((id) => rows.find((row) => row.id === id)?.name ?? []));

  const usersSummary =
    kind === "kiosks"
      ? draft.assignments.kiosk_scope === "all"
        ? t("review.allKiosks")
        : names(draft.assignments.kiosk_device_ids, kiosks.data ?? []) || t("review.nobody")
      : kind === "terminals"
        ? names(draft.assignments.terminal_ids, terminals.data ?? []) || t("review.anyTerminal")
        : kind === "stations"
          ? names(
              draft.stationIds,
              (stations.data ?? []).map((row) => ({ id: row.station_id, name: row.name })),
            ) || t("review.noStations")
          : "";

  return {
    printers: printers.data ?? [],
    stations: stations.data ?? null,
    restaurantName: restaurant.name,
    languages: restaurant.languages,
    einvoice,
    usersSummary,
  };
}

/*
 * The paper: a sticky side panel (xl), and on
 * smaller screens a sticky bar at the top that
 * opens the paper over the content while the
 * owner keeps toggling below it.
 */
function WithPreview({ children, preview }: { children: ReactNode; preview: ReactNode }) {
  const { t } = useTranslation("printer-setup");
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-3">
      <div className="sticky top-0 z-20 xl:hidden">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="printer-setup-mobile-preview"
          onClick={() => setOpen((value) => !value)}
          className="flex w-full items-center justify-between gap-2 rounded-card border border-border bg-surface px-4 py-2.5 text-start shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          <span className="flex items-center gap-2 type-label font-semibold text-fg">
            <Eye aria-hidden="true" className="size-4 text-brand-primary" />
            {open ? t("preview.hide") : t("preview.show")}
          </span>
          <ChevronDown aria-hidden="true" className={"size-4 text-fg-secondary transition-transform " + (open ? "rotate-180" : "")} />
        </button>
        {open && (
          <div id="printer-setup-mobile-preview" className="mt-2 max-h-[55vh] overflow-y-auto rounded-card border border-border bg-surface p-3 shadow-lg">
            {preview}
          </div>
        )}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">{children}</div>
        <aside aria-label={t("preview.title")} className="sticky top-4 hidden max-h-[calc(100vh-2rem)] space-y-2 overflow-y-auto xl:block">
          <p className="type-label font-semibold text-fg">{t("preview.title")}</p>
          {preview}
        </aside>
      </div>
    </div>
  );
}

/*
 * USB / Bluetooth: the tests print from this
 * device's browser (the server can't reach the
 * printer). We can't know it came out, so the
 * result asks the person to look.
 */
function usePrintHere() {
  const { t } = useTranslation("printer-setup");

  return async (kind: "page" | "receipt", name: string, paper: string): Promise<TestOutcome> => {
    const sheet = testSheetHtml({ title: t("test.sheet.title"), body: t("test.sheet.body"), name, paper: t(`paper.sizes.${paper}.title`), time: new Date().toLocaleString(i18n.language) });
    const html = kind === "receipt" ? (sampleReceiptHtml() ?? sheet) : sheet;

    await printOnDevice({ html, paper, dir: i18n.dir() === "rtl" ? "rtl" : "ltr" });

    return "printed";
  };
}

function Header({ compact, title, description, meta, onCancel }: { compact: boolean; title: string; description: string; meta?: ReactNode; onCancel?: () => void }) {
  const { t } = useTranslation("printer-setup");
  const back = onCancel ? (
    <Button variant="ghost" onClick={onCancel}>
      <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
      {t(compact ? "nav.cancel" : "nav.toList")}
    </Button>
  ) : undefined;

  if (!compact) return <PageHeader title={title} description={description} meta={meta} actions={back} />;

  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0 space-y-1">
        <h1 className="type-title font-bold text-fg">{title}</h1>
        {meta}
      </div>
      {back}
    </div>
  );
}

// ---------- the wizard ----------
export function PrinterSetupWizard({ branchId, branches = [], purpose = null, preset, compact = false, canManage = true, draftKey = DRAFT_KEY, onDone, onCancel }: PrinterSetupWizardProps) {
  const [start] = useState(() => startingDraft(draftKey ? readDraft(draftKey) : null, purpose, branchId, preset));

  return <SetupWizard initial={start.draft} restored={start.restored} branchId={branchId} branches={branches} preset={preset} compact={compact} canManage={canManage} draftKey={draftKey} onDone={onDone} onCancel={onCancel} />;
}

function SetupWizard({
  initial,
  restored,
  branchId,
  branches,
  preset,
  compact,
  canManage,
  draftKey,
  onDone,
  onCancel,
}: {
  initial: SetupDraft;
  restored: boolean;
  branchId: string;
  branches: { id: string; name: string }[];
  preset?: SetupPreset;
  compact: boolean;
  canManage: boolean;
  draftKey: string | null;
  onDone: (printer: SavedPrinter) => void;
  onCancel?: () => void;
}) {
  const { t } = useTranslation("printer-setup");
  const showError = useErrorToast();
  const [draft, setDraft] = useState(initial);
  const [showRestored, setShowRestored] = useState(restored);
  const [tried, setTried] = useState(false);
  const [test, setTest] = useState<TestState | null>(null);
  const [busy, setBusy] = useState(false);
  const data = useSetupData(draft);
  const savePrinter = useSavePrinter();
  const saveSetup = useSaveSetup();
  const testPage = useTestPage();
  const testReceipt = useTestReceipt();
  const printHere = usePrintHere();
  const headingRef = useRef<HTMLDivElement>(null);
  const steps = stepsFor(draft.purpose);
  const step = steps.includes(draft.step) ? draft.step : steps[0]!;
  const index = steps.indexOf(step);
  const reach = reachableIndex(draft, steps);
  const update: Update = (change) => setDraft((current) => change(current));
  const branchName = branches.find((row) => row.id === draft.printer.branchId)?.name ?? "";

  // The host's branch may arrive after the first render (adjusted while rendering, React's pattern for derived state).
  if (!draft.printer.branchId && branchId) setDraft({ ...draft, printer: { ...draft.printer, branchId } });

  useEffect(() => {
    if (draftKey && draftHasWork(draft)) writeDraft(draft, draftKey);
  }, [draft, draftKey]);

  const moveTo = (next: SetupStep) => {
    setTried(false);
    setTest(null);
    setDraft((current) => ({ ...current, step: next }));
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };

  const goTo = (next: SetupStep) => {
    const target = steps.indexOf(next);

    if (target >= 0 && target <= Math.max(reach, index)) moveTo(next);
  };

  /*
   * Step 2 saves the printer record: the test
   * page, the "who uses it" lists and the
   * layout all need its id, and a half-done
   * setup then shows in the printer list as
   * "not set up — finish setup" instead of being
   * lost. It is saved active (so the test page
   * prints) but without the "default" mark,
   * which only comes with "Save and activate".
   * Patched again only when the fields changed.
   */
  const ensurePrinter = async (): Promise<string> => {
    const body = stepTwoBody(draft);
    const key = bodyKey(body);

    if (draft.printerId && draft.savedPrinter === key) return draft.printerId;

    const result = await savePrinter.mutateAsync({ id: draft.printerId ?? undefined, branchId: draft.printer.branchId, body });
    const id = draft.printerId ?? createdId(result);

    if (!id) throw new Error("PRINTER_ID_MISSING");

    setDraft((current) => ({ ...current, printerId: id, savedPrinter: key }));

    return id;
  };

  const next = async () => {
    setTried(true);

    if (!stepComplete(draft, step)) return;

    if (step === "printer") {
      setBusy(true);

      try {
        await ensurePrinter();
      } catch (error) {
        showError(error);

        return;
      } finally {
        setBusy(false);
      }
    }

    const following = steps[index + 1];

    if (following) moveTo(following);
  };

  const runTestPage = async () => {
    setTried(true);

    if (!stepComplete(draft, "printer")) return;

    setBusy(true);
    setTest(null);

    try {
      const id = await ensurePrinter();

      setTest({ kind: "page", outcome: draft.printer.connection === "network" ? await testPage.mutateAsync(id) : await printHere("page", draft.printer.name.trim(), draft.layout.paper) });
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  };

  const runTestReceipt = async () => {
    if (!draft.printerId) return;

    setBusy(true);
    setTest(null);

    try {
      setTest({ kind: "receipt", outcome: draft.printer.connection === "network" ? await testReceipt.mutateAsync({ printerId: draft.printerId, layout: draft.layout }) : await printHere("receipt", draft.printer.name.trim(), draft.layout.paper) });
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    const firstBad = steps.find((entry) => !stepComplete(draft, entry));

    if (firstBad) {
      setDraft((current) => ({ ...current, step: firstBad }));
      setTried(true);

      return;
    }

    setBusy(true);

    try {
      const id = await ensurePrinter();
      const kind = assignmentOf(draft.purpose);
      const name = draft.printer.name.trim();

      await savePrinter.mutateAsync({ id, branchId: draft.printer.branchId, body: printerBody(draft, { activate: true }) });
      await saveSetup.mutateAsync({
        printerId: id,
        purpose: draft.purpose!,
        layout: draft.layout,
        assignments: kind === "kiosks" || kind === "terminals" ? assignmentsBody(draft) : null,
        stations: data.stations ? stationChanges(data.stations, id, kind === "stations" ? draft.stationIds : []) : [],
      });
      if (draftKey) clearDraft(draftKey);
      toast.success(t("saved", { name }));
      onDone({ id, name });
    } catch (error) {
      showError(error);
      setBusy(false);
    }
  };

  const startOver = () => {
    if (draftKey) clearDraft(draftKey);
    setShowRestored(false);
    setTried(false);
    setTest(null);
    setDraft(emptyDraft(null, branchId, preset));
  };

  const testBlock = (kind: "page" | "receipt") => (
    <div className="space-y-3 rounded-card border border-dashed border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 type-body-sm text-fg-secondary">{t(kind === "page" ? (draft.printerId ? "test.pageHint" : "test.pageHintFirst") : "test.receiptHint")}</p>
        <Button variant="outline" isLoading={busy && (kind === "page" ? testPage.isPending || savePrinter.isPending : testReceipt.isPending)} disabled={busy || !canManage} onClick={() => void (kind === "page" ? runTestPage() : runTestReceipt())}>
          <PrinterIcon aria-hidden="true" className="size-4" />
          {t(kind === "page" ? "test.page" : "test.receipt")}
        </Button>
      </div>
      {test?.kind === kind && <TestResult kind={kind} outcome={test.outcome} name={draft.printer.name.trim()} connection={draft.printer.connection} />}
    </div>
  );

  const view: Record<SetupStep, ReactNode> = {
    purpose: <PurposeStep draft={draft} update={update} mode="wizard" />,
    printer: <PrinterStep draft={draft} update={update} tried={tried} branches={branches} mode="wizard" test={testBlock("page")} />,
    users: <UsersStep draft={draft} update={update} tried={tried} printers={data.printers} />,
    paper: <PaperStep draft={draft} update={update} />,
    content: <ContentStep draft={draft} update={update} einvoice={data.einvoice} />,
    texts: <TextsStep draft={draft} update={update} languages={data.languages} />,
    review: <ReviewStep draft={draft} einvoice={data.einvoice} goTo={goTo} branchName={branchName} usersSummary={data.usersSummary} test={testBlock("receipt")} />,
  };
  const marks = stepMarks(draft, steps, step);

  return (
    <section className={compact ? "space-y-4" : "space-y-5"}>
      <Header compact={compact} title={draft.printerId && draft.printer.name.trim() ? t("titleResume", { name: draft.printer.name.trim() }) : t("title")} description={t("description")} onCancel={onCancel} />

      {!canManage && <InfoBanner tone="neutral" title={t("readOnly")} />}
      {showRestored && (
        <InfoBanner
          tone="info"
          title={t("restored.title")}
          description={t("restored.body")}
          action={
            <Button size="sm" variant="ghost" onClick={startOver}>
              {t("restored.startOver")}
            </Button>
          }
        />
      )}

      <StepNav
        orientation="row"
        label={t("nav.label")}
        value={step}
        onValueChange={(id) => goTo(id as SetupStep)}
        steps={steps.map((id, position) => ({
          id,
          label: t(`steps.${id}.short`),
          icon: STEP_ICONS[id],
          state: position > Math.max(reach, index) ? undefined : marks[id],
        }))}
      />

      <WithPreview preview={<SetupPreview layout={draft.layout} einvoice={data.einvoice} restaurantName={data.restaurantName} branchName={branchName} />}>
        <div className={"space-y-5 rounded-card border border-border bg-surface " + (compact ? "p-4" : "p-4 sm:p-6")}>
          <div ref={headingRef} tabIndex={-1} className="scroll-mt-16 focus-visible:outline-none">
            <StepHeading step={step} />
          </div>
          <div key={step} className="motion-safe:animate-[mr-rise_320ms_cubic-bezier(0.2,0.7,0.2,1)_both]">
            {view[step]}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
            <Button variant="ghost" disabled={index === 0 || busy} onClick={() => goTo(steps[index - 1]!)}>
              <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
              {t("nav.back")}
            </Button>
            <span className="type-caption text-fg-muted">{t("nav.progress", { step: index + 1, total: steps.length })}</span>
            {step === "review" ? (
              <Button size="lg" isLoading={busy && saveSetup.isPending} disabled={busy || !canManage} onClick={() => void finish()}>
                {t("nav.finish")}
              </Button>
            ) : (
              <Button isLoading={busy && step === "printer" && savePrinter.isPending} disabled={busy || (step === "printer" && !canManage)} onClick={() => void next()}>
                {t(step === "printer" ? "nav.saveNext" : "nav.next")}
                <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
              </Button>
            )}
          </div>
        </div>
      </WithPreview>
    </section>
  );
}

// ---------- edit as tabs ----------
export function PrinterEditor({ printerId, branchId, branches = [], compact = false, canManage = true, onDone, onCancel, onDirtyChange }: PrinterEditorProps) {
  const { t } = useTranslation("printer-setup");
  const printers = usePrinters(branchId);
  const printer = printers.data?.find((row) => row.id === printerId) ?? null;
  const kind = printer ? assignmentOf(printer.purpose) : null;
  const usesAssignments = kind === "kiosks" || kind === "terminals";
  const layout = useLayout(printer?.id ?? null, printer?.purpose ?? null);
  const assignments = useAssignments(printer?.id ?? null, usesAssignments);
  const stations = useStationSettings(branchId, kind === "stations");
  const failed = [printers, layout, ...(usesAssignments ? [assignments] : []), ...(kind === "stations" ? [stations] : [])].find((query) => query.isError);
  const loading = printers.isPending || (printer && (layout.isPending || (usesAssignments && assignments.isPending) || (kind === "stations" && stations.isPending)));

  if (failed) return <QueryErrorState error={failed.error} onRetry={() => void failed.refetch()} />;

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-[28rem] w-full" />
      </div>
    );
  }

  if (!printer) {
    return (
      <div className="rounded-card border border-border bg-surface py-10">
        <EmptyState
          icon={<PrinterIcon aria-hidden="true" className="size-6" />}
          title={t("notFound")}
          action={
            onCancel ? (
              <Button variant="outline" onClick={onCancel}>
                {t("nav.toList")}
              </Button>
            ) : undefined
          }
        />
      </div>
    );
  }

  const stationIds = kind === "stations" ? (stations.data ?? []).filter((row) => row.printer_id === printer.id).map((row) => row.station_id) : [];

  return (
    <EditForm
      key={printer.id}
      printer={printer}
      initial={draftFromPrinter(printer, branchId, layout.data ?? null, assignments.data ?? null, stationIds)}
      branches={branches}
      compact={compact}
      canManage={canManage}
      onDone={onDone}
      onCancel={onCancel}
      onDirtyChange={onDirtyChange}
    />
  );
}

function EditForm({
  printer,
  initial,
  branches,
  compact,
  canManage,
  onDone,
  onCancel,
  onDirtyChange,
}: {
  printer: KitchenPrinter;
  initial: SetupDraft;
  branches: { id: string; name: string }[];
  compact: boolean;
  canManage: boolean;
  onDone: (printer: SavedPrinter) => void;
  onCancel?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const { t } = useTranslation("printer-setup");
  const showError = useErrorToast();
  const [draft, setDraft] = useState(initial);
  const [tab, setTab] = useState<SetupStep>("printer");
  const [tried, setTried] = useState(false);
  const [test, setTest] = useState<TestState | null>(null);
  const [busy, setBusy] = useState(false);
  const data = useSetupData(draft);
  const savePrinter = useSavePrinter();
  const saveSetup = useSaveSetup();
  const testPage = useTestPage();
  const testReceipt = useTestReceipt();
  const printHere = usePrintHere();
  const initialKey = useMemo(() => draftCompareKey(initial), [initial]);
  const dirty = draftCompareKey(draft) !== initialKey;
  const steps: SetupStep[] = stepsFor(draft.purpose).filter((step) => step !== "review");
  const current = steps.includes(tab) ? tab : "printer";
  const invalid = steps.filter((step) => !stepComplete(draft, step));
  const update: Update = (change) => setDraft((value) => change(value));
  const branchName = branches.find((row) => row.id === draft.printer.branchId)?.name ?? "";
  const notSetUp = printer.layout_configured === false;

  useEffect(() => {
    onDirtyChange?.(dirty && !busy);
  }, [dirty, busy, onDirtyChange]);

  const save = async () => {
    setTried(true);

    if (invalid.length > 0) {
      setTab(invalid[0]!);

      return;
    }

    setBusy(true);

    try {
      const kind = assignmentOf(draft.purpose);
      const name = draft.printer.name.trim();

      await savePrinter.mutateAsync({ id: printer.id, branchId: draft.printer.branchId, body: printerBody(draft) });
      await saveSetup.mutateAsync({
        printerId: printer.id,
        purpose: draft.purpose!,
        layout: draft.layout,
        assignments: kind === "kiosks" || kind === "terminals" ? assignmentsBody(draft) : null,
        stations: data.stations ? stationChanges(data.stations, printer.id, kind === "stations" ? draft.stationIds : []) : [],
      });
      onDirtyChange?.(false);
      toast.success(t("savedEdit", { name }));
      onDone({ id: printer.id, name });
    } catch (error) {
      showError(error);
      setBusy(false);
    }
  };

  /*
   * The test page goes to the saved address;
   * the sample receipt carries the layout on
   * screen (saved or not).
   */
  const runTest = async (kind: "page" | "receipt") => {
    setBusy(true);
    setTest(null);

    try {
      const outcome =
        draft.printer.connection !== "network"
          ? await printHere(kind, draft.printer.name.trim() || printer.name, draft.layout.paper)
          : kind === "page"
            ? await testPage.mutateAsync(printer.id)
            : await testReceipt.mutateAsync({ printerId: printer.id, layout: draft.layout });

      setTest({ kind, outcome });
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  };

  const view: Record<SetupStep, ReactNode> = {
    purpose: <PurposeStep draft={draft} update={update} mode="edit" />,
    printer: <PrinterStep draft={draft} update={update} tried={tried} branches={branches} mode="edit" test={null} />,
    users: <UsersStep draft={draft} update={update} tried={tried} printers={data.printers} />,
    paper: <PaperStep draft={draft} update={update} />,
    content: <ContentStep draft={draft} update={update} einvoice={data.einvoice} />,
    texts: <TextsStep draft={draft} update={update} languages={data.languages} />,
    review: null,
  };

  return (
    <section className={compact ? "space-y-4" : "space-y-5"}>
      <Header
        compact={compact}
        title={t("editTitle", { name: printer.name })}
        description={t("editDescription")}
        onCancel={onCancel}
        meta={
          <span className="flex flex-wrap gap-1.5">
            {draft.purpose && <Badge variant="primary">{t(`purposes.${draft.purpose}.title`)}</Badge>}
            {notSetUp && <Badge variant="warning">{t("list.notSetUp")}</Badge>}
            {!printer.is_active && <Badge variant="neutral">{t("list.off")}</Badge>}
          </span>
        }
      />
      {!canManage && <InfoBanner tone="neutral" title={t("readOnly")} />}
      {notSetUp && <InfoBanner tone="warning" title={t("finishHint")} />}

      <WithPreview preview={<SetupPreview layout={draft.layout} einvoice={data.einvoice} restaurantName={data.restaurantName} branchName={branchName} />}>
        <div className={"space-y-5 rounded-card border border-border bg-surface " + (compact ? "p-4" : "p-4 sm:p-6")}>
          <Tabs value={current} onValueChange={(value) => setTab(value as SetupStep)} dir={i18n.dir()}>
            <TabsList aria-label={t("nav.tabs")}>
              {steps.map((step) => (
                <TabsTrigger key={step} value={step} icon={STEP_ICONS[step]}>
                  {t(`steps.${step}.short`)}
                  {tried && invalid.includes(step) && <span className="sr-only"> — {t("nav.needsLook")}</span>}
                </TabsTrigger>
              ))}
            </TabsList>
            {steps.map((step) => (
              <TabsContent key={step} value={step} className="space-y-5">
                <StepHeading step={step} />
                {view[step]}
              </TabsContent>
            ))}
          </Tabs>

          {test && <TestResult kind={test.kind} outcome={test.outcome} name={printer.name} connection={draft.printer.connection} />}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
            <Button variant="outline" disabled={busy || !printer.is_active} isLoading={busy && testPage.isPending} onClick={() => void runTest("page")}>
              {t("test.page")}
            </Button>
            <Button variant="outline" disabled={busy || !printer.is_active} isLoading={busy && testReceipt.isPending} onClick={() => void runTest("receipt")}>
              {t("test.receipt")}
            </Button>
            <Button size="lg" disabled={busy || !canManage || (!dirty && !notSetUp)} isLoading={busy && (savePrinter.isPending || saveSetup.isPending)} onClick={() => void save()}>
              {t(notSetUp ? "nav.finish" : "nav.save")}
            </Button>
          </div>
        </div>
      </WithPreview>
    </section>
  );
}
