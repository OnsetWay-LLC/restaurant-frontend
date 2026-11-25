/*
 * ==========================================
 * PRINT LAYOUT — WHAT A PRINTED PAPER SHOWS
 * ==========================================
 *
 * Pure logic, no React (customer-web imports it
 * on its own path: "@onsetway/ui/print-layout").
 *
 * Every printer prints one kind of paper (its
 * "document"): the kiosk receipt, the cashier's
 * receipt, the kitchen ticket, a report, a
 * label. Each document has its own catalogue of
 * elements in groups; the owner turns each one
 * on or off for each printer, picks the paper,
 * the order-number size, the language and the
 * texts (the printer setup wizard, proposed
 * contract docs/backend-requests/printer-setup-2026-11-23.md).
 *
 * Some elements can't be turned off:
 * - `locked`: the paper is useless without it
 *   (order number, total, the items of a
 *   kitchen ticket…);
 * - `lockedWhenEinvoice`: the e-invoice QR, by
 *   law while the branch issues e-invoices.
 * `warnOff`: allowed, but the wizard says what
 * the guest loses (no tracking QR → no pager).
 */

export const PRINTER_PURPOSES = ["kiosk_receipts", "customer_receipts", "kitchen_tickets", "reports", "labels"] as const;
export type PrinterPurpose = (typeof PRINTER_PURPOSES)[number];

export const PRINT_DOCUMENTS = ["kiosk_receipt", "customer_receipt", "kitchen_ticket", "report", "label"] as const;
export type PrintDocument = (typeof PRINT_DOCUMENTS)[number];

export const PURPOSE_DOCUMENT: Record<PrinterPurpose, PrintDocument> = {
  kiosk_receipts: "kiosk_receipt",
  customer_receipts: "customer_receipt",
  kitchen_tickets: "kitchen_ticket",
  reports: "report",
  labels: "label",
};

export const PRINT_PAPERS = ["80mm", "58mm", "a4", "a5"] as const;
export type PrintPaper = (typeof PRINT_PAPERS)[number];

export const ORDER_NUMBER_SIZES = ["large", "normal"] as const;
export type OrderNumberSize = (typeof ORDER_NUMBER_SIZES)[number];

/*
 * Where the printer is assigned (the wizard's
 * "who uses it" step): kiosk devices, kitchen
 * stations, POS terminals — or nobody (reports
 * and labels print from any screen).
 */
export type PrintAssignment = "kiosks" | "stations" | "terminals" | null;

export type PrintText = "thanks" | "note";

export interface PrintElementDef {
  key: string;
  group: string;
  default: boolean;
  locked?: boolean;
  lockedWhenEinvoice?: boolean;
  warnOff?: boolean;
}

export interface PrintDocumentDef {
  document: PrintDocument;
  papers: readonly PrintPaper[];
  recommendedPaper: PrintPaper;
  groups: readonly string[];
  elements: readonly PrintElementDef[];
  orderNumberSize: boolean;
  autoCut: boolean;
  texts: readonly PrintText[];
  assignment: PrintAssignment;
}

const el = (key: string, group: string, value = true, extra: Partial<PrintElementDef> = {}): PrintElementDef => ({ key, group, default: value, ...extra });

const RECEIPT_HEADER = [el("logo", "header"), el("restaurant_name", "header"), el("branch_name", "header"), el("address_phone", "header", false), el("tax_number", "header", false)];
const RECEIPT_ITEMS = [el("items", "items"), el("modifiers", "items"), el("unit_prices", "items", false), el("item_notes", "items")];
const RECEIPT_FOOTER = [el("thanks_text", "footer"), el("footer_note", "footer", false)];

export const PRINT_DOCUMENT_DEFS: Record<PrintDocument, PrintDocumentDef> = {
  kiosk_receipt: {
    document: "kiosk_receipt",
    papers: ["80mm", "58mm"],
    recommendedPaper: "80mm",
    groups: ["header", "order", "items", "totals", "payment", "codes", "footer"],
    elements: [
      ...RECEIPT_HEADER,
      el("order_number", "order", true, { locked: true }),
      el("order_type", "order"),
      el("customer_name", "order"),
      el("date_time", "order"),
      ...RECEIPT_ITEMS,
      el("subtotal", "totals", false),
      el("tax", "totals"),
      el("total", "totals", true, { locked: true }),
      el("payment_method", "payment"),
      el("card_details", "payment"),
      el("auth_code", "payment"),
      el("txn_ref", "payment", false),
      el("tracking_qr", "codes", true, { warnOff: true }),
      el("einvoice_qr", "codes", true, { lockedWhenEinvoice: true }),
      ...RECEIPT_FOOTER,
    ],
    orderNumberSize: true,
    autoCut: true,
    texts: ["thanks", "note"],
    assignment: "kiosks",
  },
  customer_receipt: {
    document: "customer_receipt",
    papers: ["80mm", "58mm", "a4", "a5"],
    recommendedPaper: "80mm",
    groups: ["header", "order", "items", "totals", "payment", "codes", "footer"],
    elements: [
      ...RECEIPT_HEADER,
      el("invoice_number", "order", true, { locked: true }),
      el("order_number", "order"),
      el("order_type", "order"),
      el("table", "order"),
      el("customer_name", "order"),
      el("cashier", "order", false),
      el("date_time", "order"),
      ...RECEIPT_ITEMS,
      el("subtotal", "totals"),
      el("discount", "totals"),
      el("service_charge", "totals"),
      el("tax", "totals"),
      el("total", "totals", true, { locked: true }),
      el("payment_method", "payment"),
      el("card_details", "payment"),
      el("change_due", "payment"),
      el("tracking_qr", "codes", true, { warnOff: true }),
      el("rating_qr", "codes", false),
      el("einvoice_qr", "codes", true, { lockedWhenEinvoice: true }),
      ...RECEIPT_FOOTER,
    ],
    orderNumberSize: false,
    autoCut: true,
    texts: ["thanks", "note"],
    assignment: "terminals",
  },
  kitchen_ticket: {
    document: "kitchen_ticket",
    papers: ["80mm", "58mm"],
    recommendedPaper: "80mm",
    groups: ["header", "order", "items"],
    elements: [
      el("station_name", "header"),
      el("printed_at", "header"),
      el("order_number", "order", true, { locked: true }),
      el("order_type", "order"),
      el("table", "order"),
      el("guests", "order", false),
      el("server_name", "order"),
      el("customer_name", "order", false),
      el("order_note", "order"),
      el("items", "items", true, { locked: true }),
      el("modifiers", "items"),
      el("item_notes", "items"),
      el("course", "items"),
      el("seat", "items", false),
    ],
    orderNumberSize: true,
    autoCut: true,
    texts: [],
    assignment: "stations",
  },
  report: {
    document: "report",
    papers: ["a4", "a5", "80mm"],
    recommendedPaper: "a4",
    groups: ["header", "footer"],
    elements: [
      el("logo", "header"),
      el("restaurant_name", "header"),
      el("branch_name", "header"),
      el("printed_by", "header"),
      el("printed_at", "header"),
      el("page_numbers", "footer"),
      el("footer_note", "footer", false),
    ],
    orderNumberSize: false,
    autoCut: false,
    texts: ["note"],
    assignment: null,
  },
  label: {
    document: "label",
    papers: ["58mm", "80mm"],
    recommendedPaper: "58mm",
    groups: ["label"],
    elements: [el("item_name", "label", true, { locked: true }), el("modifiers", "label"), el("order_number", "label"), el("customer_name", "label"), el("date_time", "label", false)],
    orderNumberSize: false,
    autoCut: true,
    texts: [],
    assignment: null,
  },
};

export interface PrintLayout {
  version: 1;
  document: PrintDocument;
  paper: PrintPaper;
  auto_cut: boolean;
  copies: number;
  elements: Record<string, boolean>;
  order_number_size: OrderNumberSize;

  /*
   * "guest": the language the guest used on the
   * kiosk / the order's language; else a fixed
   * language code.
   */
  language: string;
  texts: Partial<Record<PrintText, Record<string, string>>>;
}

export const MAX_COPIES = 5;
export const MAX_TEXT_LENGTH = 120;

export function documentOfPurpose(purpose: string | null | undefined): PrintDocument {
  return (PRINTER_PURPOSES as readonly string[]).includes(String(purpose)) ? PURPOSE_DOCUMENT[purpose as PrinterPurpose] : "customer_receipt";
}

export function defaultLayout(document: PrintDocument): PrintLayout {
  const def = PRINT_DOCUMENT_DEFS[document];

  return {
    version: 1,
    document,
    paper: def.recommendedPaper,
    auto_cut: def.autoCut,
    copies: 1,
    elements: Object.fromEntries(def.elements.map((item) => [item.key, item.default])),
    order_number_size: "large",
    language: "guest",
    texts: {},
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);

function textsOf(def: PrintDocumentDef, raw: unknown): PrintLayout["texts"] {
  const box = isRecord(raw) ? raw : {};
  const out: PrintLayout["texts"] = {};

  for (const key of def.texts) {
    const byLanguage = isRecord(box[key]) ? box[key] : {};
    const clean = Object.fromEntries(
      Object.entries(byLanguage)
        .filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].trim() !== "")
        .map(([language, value]) => [language, value.trim().slice(0, MAX_TEXT_LENGTH)]),
    );

    if (Object.keys(clean).length) out[key] = clean;
  }

  return out;
}

/*
 * Any stored / server value → a full layout of
 * this document: unknown keys dropped, missing
 * ones from the defaults, locked ones on.
 */
export function normalizeLayout(document: PrintDocument, raw: unknown): PrintLayout {
  const def = PRINT_DOCUMENT_DEFS[document];
  const base = defaultLayout(document);
  const box = isRecord(raw) ? raw : {};
  const elements = isRecord(box.elements) ? box.elements : {};
  const paper = (def.papers as readonly string[]).includes(String(box.paper)) ? (box.paper as PrintPaper) : base.paper;
  const copies = Math.trunc(Number(box.copies));

  return {
    ...base,
    paper,
    auto_cut: def.autoCut ? box.auto_cut !== false : false,
    copies: copies >= 1 && copies <= MAX_COPIES ? copies : 1,
    elements: Object.fromEntries(def.elements.map((item) => [item.key, item.locked ? true : typeof elements[item.key] === "boolean" ? (elements[item.key] as boolean) : item.default])),
    order_number_size: def.orderNumberSize && box.order_number_size === "normal" ? "normal" : "large",
    language: typeof box.language === "string" && box.language.trim() ? box.language.trim() : "guest",
    texts: textsOf(def, box.texts),
  };
}

export interface PrintContext {
  einvoice?: boolean;
}

export function isLocked(item: PrintElementDef, context: PrintContext = {}): boolean {
  return Boolean(item.locked || (item.lockedWhenEinvoice && context.einvoice));
}

/*
 * Does the paper show this element? Locked ones
 * always; unknown keys never.
 */
export function isShown(layout: PrintLayout, key: string, context: PrintContext = {}): boolean {
  const item = PRINT_DOCUMENT_DEFS[layout.document].elements.find((entry) => entry.key === key);

  if (!item) return false;
  if (isLocked(item, context)) return true;

  return layout.elements[key] ?? item.default;
}

export function setElement(layout: PrintLayout, key: string, on: boolean, context: PrintContext = {}): PrintLayout {
  const item = PRINT_DOCUMENT_DEFS[layout.document].elements.find((entry) => entry.key === key);

  if (!item || isLocked(item, context)) return layout;

  return { ...layout, elements: { ...layout.elements, [key]: on } };
}

/*
 * What the owner should know before saving
 * (keys for the wizard's words).
 */
export function layoutWarnings(layout: PrintLayout, context: PrintContext = {}): string[] {
  const def = PRINT_DOCUMENT_DEFS[layout.document];
  const out: string[] = [];

  for (const item of def.elements) {
    if (item.warnOff && !isShown(layout, item.key, context)) out.push(`${item.key}_off`);
  }

  if (layout.paper === "58mm" && def.papers.includes("80mm") && (isShown(layout, "tracking_qr", context) || layout.order_number_size === "large")) out.push("narrow_paper");
  if (def.groups.includes("items") && isShown(layout, "items", context) === false) out.push("items_off");

  return out;
}

/*
 * The text for a language: that language, else
 * the first one filled.
 */
export function layoutText(layout: PrintLayout, key: PrintText, language: string): string {
  const byLanguage = layout.texts[key] ?? {};

  return byLanguage[language] ?? Object.values(byLanguage)[0] ?? "";
}

/*
 * The printable width of each paper (thermal
 * rolls print narrower than the roll).
 */
export const PAPER_PRINT_WIDTH_MM: Record<PrintPaper, number> = {
  "80mm": 72,
  "58mm": 48,
  a4: 190,
  a5: 128,
};

/*
 * The setup wizard's starting point (owner's
 * wish, 2026-11-23): every element on, so the
 * preview shows the whole paper and the owner
 * turns off what they don't want. Same paper /
 * cut / language as the defaults.
 */
export function allOnLayout(document: PrintDocument): PrintLayout {
  const base = defaultLayout(document);

  return { ...base, elements: Object.fromEntries(PRINT_DOCUMENT_DEFS[document].elements.map((item) => [item.key, true])) };
}
