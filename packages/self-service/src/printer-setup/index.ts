/*
 * Printer setup — shared by the restaurant
 * admin, the kitchen screen and the cashier.
 * Only the public pieces are exported (the
 * steps and their logic stay inside).
 */
export * from "./printers";
export * from "./printers.api";
export {
  PrinterEditor,
  PrinterSetupWizard,
  type PrinterEditorProps,
  type PrinterSetupWizardProps,
  type SavedPrinter,
} from "./PrinterSetupWizard";
export {
  DRAFT_KEY as PRINTER_SETUP_DRAFT_KEY,
  type SetupPreset as PrinterSetupPreset,
} from "./setup-logic";
export {
  useAssignments as usePrinterAssignments,
  useStationSettings as usePrinterStationSettings,
} from "./setup.api";
