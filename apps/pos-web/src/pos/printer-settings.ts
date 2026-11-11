import {
  getDevicePrinter,
} from "@onsetway/ui";

/*
 * This POS device's printer and paper (kept on
 * the device — it is the one wired to the
 * printer). See Device → Printer and paper.
 */
export const POS_PRINTER_KEY = "onsetway:pos:printer";

export const posPrinter = () => getDevicePrinter(POS_PRINTER_KEY);
