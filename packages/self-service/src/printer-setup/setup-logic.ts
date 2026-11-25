import {
  allOnLayout,
  documentOfPurpose,
  MAX_TEXT_LENGTH,
  normalizeLayout,
  PRINT_DOCUMENT_DEFS,
  PRINTER_PURPOSES,
  type PrintAssignment,
  type PrintLayout,
  type PrinterPurpose,
} from "@onsetway/ui";

import {
  joinAddress,
  printerProblems,
  splitAddress,
  type KitchenPrinter,
  type PrinterConnection,
  type PrinterProblem,
} from "./printers";

import type {
  PrinterBody,
} from "./printers.api";

/*
 * ==========================================
 * PRINTER SETUP WIZARD — LOGIC
 * ==========================================
 *
 * One flow for every printer (proposed
 * contract docs/backend-requests/printer-setup-2026-11-23.md):
 *   1 what it prints → 2 the printer → 3 who
 *   uses it (skipped for reports / labels) →
 *   4 paper → 5 what appears → 6 language and
 *   texts → 7 review and test.
 * After setup the same sections open as tabs.
 *
 * Everything here is pure: the steps of a
 * purpose, whether a step is complete, the
 * request bodies, and the draft kept in the
 * browser while the owner is half-way.
 */
export const SETUP_STEPS = ["purpose", "printer", "users", "paper", "content", "texts", "review"] as const;
export type SetupStep = (typeof SETUP_STEPS)[number];

export const DEFAULT_PORT = "9100";

export type KioskScope = "all" | "selected";

export interface PrinterAssignments {
  kiosk_scope: KioskScope;
  kiosk_device_ids: string[];
  terminal_ids: string[];
}

export interface PrinterFields {
  name: string;
  branchId: string;
  connection: PrinterConnection;
  host: string;
  port: string;
  deviceId: string;
  isDefault: boolean;
  isActive: boolean;
}

export interface SetupDraft {
  version: 1;
  purpose: PrinterPurpose | null;
  printer: PrinterFields;

  /*
   * Set once step 2 saved the printer record
   * (the test page and the assignments need
   * its id); `savedPrinter` is what was sent,
   * so leaving step 2 again only patches when
   * something changed.
   */
  printerId: string | null;
  savedPrinter: string | null;
  assignments: PrinterAssignments;

  /*
   * Kitchen stations that print on this
   * printer (station settings printer_id).
   */
  stationIds: string[];
  layout: PrintLayout;
  step: SetupStep;
}

export const emptyAssignments = (): PrinterAssignments => ({ kiosk_scope: "all", kiosk_device_ids: [], terminal_ids: [] });

const isPurpose = (value: unknown): value is PrinterPurpose => (PRINTER_PURPOSES as readonly string[]).includes(String(value));

export const purposeOf = (value: string | null | undefined): PrinterPurpose | null => (isPurpose(value) ? value : null);

export const assignmentOf = (purpose: PrinterPurpose | null): PrintAssignment => (purpose ? PRINT_DOCUMENT_DEFS[documentOfPurpose(purpose)].assignment : null);

/*
 * Who is preselected when the wizard opens from
 * a device: the kitchen screen's station, the
 * cashier's POS terminal, a kiosk.
 */
export interface SetupPreset {
  kioskDeviceIds?: string[];
  terminalIds?: string[];
  stationIds?: string[];
}

export function emptyDraft(purpose: PrinterPurpose | null, branchId: string, preset: SetupPreset = {}): SetupDraft {
  return {
    version: 1,
    purpose,
    printer: { name: "", branchId, connection: "network", host: "", port: DEFAULT_PORT, deviceId: "", isDefault: false, isActive: true },
    printerId: null,
    savedPrinter: null,
    assignments: preset.kioskDeviceIds?.length
      ? { kiosk_scope: "selected", kiosk_device_ids: [...preset.kioskDeviceIds], terminal_ids: [...(preset.terminalIds ?? [])] }
      : { ...emptyAssignments(), terminal_ids: [...(preset.terminalIds ?? [])] },
    stationIds: [...(preset.stationIds ?? [])],
    layout: allOnLayout(documentOfPurpose(purpose ?? "customer_receipts")),
    step: purpose ? "printer" : "purpose",
  };
}

/*
 * The edit tabs start from what the server has.
 * paper / copies live on the printer too (K1):
 * the printer's own values win over a layout
 * that has none yet.
 */
export function draftFromPrinter(printer: KitchenPrinter, branchId: string, layout: PrintLayout | null, assignments: PrinterAssignments | null, stationIds: string[]): SetupDraft {
  const document = documentOfPurpose(printer.purpose);
  const { host, port } = splitAddress(printer.address);
  const base = layout ?? normalizeLayout(document, { paper: printer.paper_width, copies: printer.copies });
  const fields: PrinterFields = {
    name: printer.name,
    branchId,
    connection: printer.connection_type,
    host,
    port: port || (host ? "" : DEFAULT_PORT),
    deviceId: printer.device_id ?? "",
    isDefault: printer.is_default_for_purpose,
    isActive: printer.is_active,
  };

  return {
    version: 1,
    purpose: printer.purpose,
    printer: fields,
    printerId: printer.id,
    savedPrinter: null,
    assignments: assignments ?? emptyAssignments(),
    stationIds,
    layout: normalizeLayout(document, base),
    step: "purpose",
  };
}

/*
 * Another purpose = another paper: keep what
 * still fits (paper, copies, shared elements),
 * defaults for the rest.
 */
export function changePurpose(draft: SetupDraft, purpose: PrinterPurpose): SetupDraft {
  if (draft.purpose === purpose) return draft;

  const document = documentOfPurpose(purpose);

  return { ...draft, purpose, layout: normalizeLayout(document, { ...draft.layout, document: undefined, elements: { ...allOnLayout(document).elements, ...draft.layout.elements } }) };
}

export function stepsFor(purpose: PrinterPurpose | null): SetupStep[] {
  return SETUP_STEPS.filter((step) => step !== "users" || assignmentOf(purpose) !== null);
}

export function printerFieldProblems(fields: PrinterFields): Partial<Record<PrinterProblem | "branch", true>> {
  const problems: Partial<Record<PrinterProblem | "branch", true>> = printerProblems({
    name: fields.name,
    host: fields.host,
    port: fields.port,
    connection: fields.connection,
    deviceId: fields.deviceId,
  });

  if (fields.connection === "network" && fields.host.trim() && !fields.port.trim()) problems.port = true;
  if (!fields.branchId) problems.branch = true;

  return problems;
}

export const textsTooLong = (layout: PrintLayout) => Object.values(layout.texts).some((byLanguage) => Object.values(byLanguage ?? {}).some((value) => value.length > MAX_TEXT_LENGTH));

/*
 * Is the step filled in well enough to go on?
 * The printer step also needs the record saved
 * (`printerId`) — the steps after it work on it.
 */
export function stepComplete(draft: SetupDraft, step: SetupStep): boolean {
  switch (step) {
    case "purpose":
      return draft.purpose !== null;
    case "printer":
      return Object.keys(printerFieldProblems(draft.printer)).length === 0;
    case "users":
      return !(assignmentOf(draft.purpose) === "kiosks" && draft.assignments.kiosk_scope === "selected" && draft.assignments.kiosk_device_ids.length === 0);
    case "texts":
      return !textsTooLong(draft.layout);
    default:
      return true;
  }
}

/*
 * How far the owner may go: every step up to
 * the first one that isn't complete (and past
 * the printer step only once it is saved).
 */
export function reachableIndex(draft: SetupDraft, steps: readonly SetupStep[]): number {
  for (let index = 0; index < steps.length; index += 1) {
    const step = steps[index]!;

    if (!stepComplete(draft, step)) return index;
    if (step === "printer" && !draft.printerId) return index;
  }

  return steps.length - 1;
}

export type StepMark = "done" | "attention" | undefined;

export function stepMarks(draft: SetupDraft, steps: readonly SetupStep[], current: SetupStep): Record<string, StepMark> {
  const currentIndex = steps.indexOf(current);
  const reach = reachableIndex(draft, steps);

  return Object.fromEntries(
    steps.map((step, index) => {
      if (step === "review") return [step, undefined];
      if (index < currentIndex || index < reach) return [step, stepComplete(draft, step) ? "done" : "attention"];

      return [step, undefined];
    }),
  );
}

export function printerBody(draft: SetupDraft, options: { activate?: boolean; isDefault?: boolean } = {}): PrinterBody {
  const fields = draft.printer;
  const network = fields.connection === "network";

  return {
    name: fields.name.trim(),
    address: network ? joinAddress(fields.host, fields.port) : null,
    device_id: network ? null : fields.deviceId.trim() || null,
    purpose: draft.purpose ?? "customer_receipts",
    connection_type: fields.connection,
    paper_width: draft.layout.paper,
    copies: draft.layout.copies,
    is_default_for_purpose: options.isDefault ?? fields.isDefault,
    is_active: options.activate ? true : fields.isActive,
  };
}

/*
 * Step 2 saves the record without the "default
 * printer" mark (that would take it from the
 * printer in use before the owner finished);
 * the mark goes with "Save and activate".
 */
export const stepTwoBody = (draft: SetupDraft): PrinterBody => printerBody(draft, { isDefault: false, activate: true });

export const bodyKey = (body: PrinterBody) => JSON.stringify(body);

export function assignmentsBody(draft: SetupDraft): PrinterAssignments {
  const kind = assignmentOf(draft.purpose);
  const kiosks = kind === "kiosks";

  return {
    kiosk_scope: kiosks ? draft.assignments.kiosk_scope : "all",
    kiosk_device_ids: kiosks && draft.assignments.kiosk_scope === "selected" ? [...new Set(draft.assignments.kiosk_device_ids)] : [],
    terminal_ids: kind === "terminals" ? [...new Set(draft.assignments.terminal_ids)] : [],
  };
}

const list = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item !== "") : []);

export function assignmentsFrom(data: unknown): PrinterAssignments {
  const box = data && typeof data === "object" ? (data as Record<string, unknown>) : {};

  return {
    kiosk_scope: box.kiosk_scope === "selected" ? "selected" : "all",
    kiosk_device_ids: list(box.kiosk_device_ids),
    terminal_ids: list(box.terminal_ids),
  };
}

export const layoutFrom = (purpose: PrinterPurpose, data: unknown): PrintLayout | null => {
  const box = data && typeof data === "object" ? (data as Record<string, unknown>) : {};

  return box.layout && typeof box.layout === "object" ? normalizeLayout(documentOfPurpose(purpose), box.layout) : null;
};

/*
 * Kitchen stations: the station settings
 * (K1 GET /kds/station-settings) with each
 * station's own values, and the full PUT body
 * with only printer_id changed (null in a
 * field = "back to the branch default", so the
 * other values are sent as they are).
 */
export interface StationSetting {
  station_id: string;
  name: string;
  target_prep_seconds: number | null;
  warn_pct: number | null;
  critical_pct: number | null;
  rush_threshold: number | null;
  printer_id: string | null;
  fallback_printer_id: string | null;
}

const nullableNumber = (value: unknown): number | null => (value === null || value === undefined || value === "" ? null : Number.isFinite(Number(value)) ? Number(value) : null);

const textOf = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);

export function stationSettingsFrom(data: unknown): StationSetting[] {
  const box = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const rows = Array.isArray(data) ? data : Array.isArray(box.items) ? box.items : Array.isArray(box.data) ? box.data : Array.isArray(box.stations) ? box.stations : [];

  return (rows as Record<string, unknown>[]).flatMap((raw) => {
    const station = (raw?.station && typeof raw.station === "object" ? raw.station : {}) as Record<string, unknown>;
    const own = (raw?.settings && typeof raw.settings === "object" ? raw.settings : raw) as Record<string, unknown>;
    const id = textOf(raw?.station_id) ?? textOf(raw?.id) ?? textOf(station.id);

    return id
      ? [
          {
            station_id: id,
            name: textOf(raw.station_name) ?? textOf(raw.name) ?? textOf(station.name) ?? "",
            target_prep_seconds: nullableNumber(own.target_prep_seconds),
            warn_pct: nullableNumber(own.warn_pct),
            critical_pct: nullableNumber(own.critical_pct),
            rush_threshold: nullableNumber(own.rush_threshold),
            printer_id: textOf(own.printer_id),
            fallback_printer_id: textOf(own.fallback_printer_id),
          },
        ]
      : [];
  });
}

export interface StationChange {
  stationId: string;
  body: Omit<StationSetting, "station_id" | "name">;
}

export function stationChanges(stations: readonly StationSetting[], printerId: string, selected: readonly string[]): StationChange[] {
  return stations.flatMap((station) => {
    const want = selected.includes(station.station_id);
    const has = station.printer_id === printerId;

    if (want === has) return [];

    return [
      {
        stationId: station.station_id,
        body: {
          target_prep_seconds: station.target_prep_seconds,
          warn_pct: station.warn_pct,
          critical_pct: station.critical_pct,
          rush_threshold: station.rush_threshold,
          printer_id: want ? printerId : null,
          fallback_printer_id: station.fallback_printer_id,
        },
      },
    ];
  });
}

/*
 * A kiosk that another kiosk-receipt printer
 * already serves (its "all kiosks" or its own
 * list): kiosk id → that printer's name.
 */
export function kioskConflicts(others: readonly { name: string; assignments: PrinterAssignments }[], kioskIds: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};

  for (const other of others) {
    for (const id of kioskIds) {
      if (out[id]) continue;
      if (other.assignments.kiosk_scope === "all" || other.assignments.kiosk_device_ids.includes(id)) out[id] = other.name;
    }
  }

  return out;
}

/*
 * ---------- the draft in the browser ----------
 * Kept while the owner is half-way (one per
 * browser), restored on return, cleared on
 * save. Storage may be missing (private mode):
 * every access is guarded.
 */
export const DRAFT_KEY = "onsetway.printer-setup.draft.v1";

export function parseDraft(raw: string | null): SetupDraft | null {
  if (!raw) return null;

  try {
    const value = JSON.parse(raw) as Partial<SetupDraft> | null;

    if (!value || value.version !== 1 || typeof value.printer !== "object" || !value.printer) return null;

    const purpose = purposeOf(value.purpose ?? null);
    const base = emptyDraft(purpose, typeof value.printer.branchId === "string" ? value.printer.branchId : "");
    const fields = value.printer as Partial<PrinterFields>;
    const connection: PrinterConnection = fields.connection === "usb" || fields.connection === "bluetooth" ? fields.connection : "network";
    const step = (SETUP_STEPS as readonly string[]).includes(String(value.step)) ? (value.step as SetupStep) : base.step;

    return {
      ...base,
      printer: {
        ...base.printer,
        name: typeof fields.name === "string" ? fields.name : "",
        connection,
        host: typeof fields.host === "string" ? fields.host : "",
        port: typeof fields.port === "string" ? fields.port : DEFAULT_PORT,
        deviceId: typeof fields.deviceId === "string" ? fields.deviceId : "",
        isDefault: fields.isDefault === true,
      },
      printerId: typeof value.printerId === "string" && value.printerId ? value.printerId : null,
      savedPrinter: typeof value.savedPrinter === "string" ? value.savedPrinter : null,
      assignments: assignmentsFrom(value.assignments),
      stationIds: list(value.stationIds),
      layout: normalizeLayout(documentOfPurpose(purpose ?? "customer_receipts"), value.layout),
      step: stepsFor(purpose).includes(step) ? step : base.step,
    };
  } catch {
    return null;
  }
}

export function readDraft(key: string = DRAFT_KEY): SetupDraft | null {
  try {
    return parseDraft(window.localStorage.getItem(key));
  } catch {
    return null;
  }
}

export function writeDraft(draft: SetupDraft, key: string = DRAFT_KEY): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // storage full or blocked: the wizard still works, only without the draft
  }
}

export function clearDraft(key: string = DRAFT_KEY): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // nothing to clear
  }
}

/*
 * A draft is worth restoring when the owner
 * typed something or saved the printer.
 */
export const draftHasWork = (draft: SetupDraft) => Boolean(draft.printerId || draft.printer.name.trim() || draft.printer.host.trim());

/*
 * The draft to start from on /new: the saved
 * one unless ?purpose= asks for another paper
 * and that draft has no printer saved yet.
 */
export function startingDraft(saved: SetupDraft | null, requested: PrinterPurpose | null, branchId: string, preset: SetupPreset = {}): { draft: SetupDraft; restored: boolean } {
  if (saved && draftHasWork(saved) && (!requested || requested === saved.purpose || saved.printerId) && (!branchId || !saved.printer.branchId || saved.printer.branchId === branchId)) return { draft: saved, restored: true };

  return { draft: emptyDraft(requested, branchId, preset), restored: false };
}

/*
 * The id of a printer the server just created
 * (the row itself, or wrapped in data/printer).
 */
export function createdId(data: unknown): string | null {
  const box = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const inner = [box, box.data, box.printer].find((value) => value && typeof value === "object" && typeof (value as { id?: unknown }).id === "string") as { id: string } | undefined;

  return inner?.id || null;
}

/*
 * What the edit page compares to know there are
 * unsaved changes (the open tab doesn't count).
 */
export function draftKey(draft: SetupDraft): string {
  return JSON.stringify({
    purpose: draft.purpose,
    printer: draft.printer,
    printerId: draft.printerId,
    assignments: assignmentsBody(draft),
    stationIds: [...draft.stationIds].sort(),
    layout: draft.layout,
  });
}
