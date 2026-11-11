/*
 * ==========================================
 * RECEIPT PRINT SETTINGS — LOGIC (X5 §1)
 * ==========================================
 *
 * GET/PUT /receipts/settings: the paper a
 * receipt prints on by default, which lines it
 * shows, and the thank-you / footer texts.
 *
 * The permission codes are the contract's
 * literal ones. Note: `rcp.settings.view` is
 * also the recipes settings permission
 * (recipes-common.ts RCP.settingsView).
 */
export const RECEIPT_SETTINGS = {
  view: "rcp.settings.view",
  manage: "rcp.settings.manage",
} as const;

export const RECEIPT_PAPERS = ["72mm", "a4"] as const;

export type ReceiptPaper = (typeof RECEIPT_PAPERS)[number];

export const RECEIPT_TOGGLES = ["show_qr", "show_cashier", "show_printed_at", "show_tax_number", "show_branch_name"] as const;

export type ReceiptToggle = (typeof RECEIPT_TOGGLES)[number];

export const RECEIPT_TEXTS = ["thanks_text_ar", "thanks_text_en", "footer_note"] as const;

export type ReceiptText = (typeof RECEIPT_TEXTS)[number];

export type ReceiptSettings = { default_paper: ReceiptPaper } & Record<ReceiptToggle, boolean> & Record<ReceiptText, string>;

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);

/*
 * The reply may be the settings or wrap them
 * in `settings`. Missing values: 72 mm paper,
 * every line shown, no texts.
 */
export function receiptSettingsFrom(data: unknown): ReceiptSettings {
  const box = isRecord(data) && isRecord(data.settings) ? data.settings : isRecord(data) ? data : {};
  const paper = String(box.default_paper ?? "").toLowerCase();
  const out = { default_paper: (RECEIPT_PAPERS as readonly string[]).includes(paper) ? (paper as ReceiptPaper) : "72mm" } as ReceiptSettings;

  for (const key of RECEIPT_TOGGLES) out[key] = box[key] !== false;
  for (const key of RECEIPT_TEXTS) out[key] = typeof box[key] === "string" ? box[key] : "";

  return out;
}

/*
 * PUT body: only what changed (texts trimmed).
 * Sending nothing is what the server answers
 * RECEIPT_SETTINGS_EMPTY to, so an empty body
 * isn't sent.
 */
export function receiptSettingsBody(before: ReceiptSettings, draft: ReceiptSettings): Partial<ReceiptSettings> {
  const body: Partial<ReceiptSettings> = {};

  if (draft.default_paper !== before.default_paper) body.default_paper = draft.default_paper;

  for (const key of RECEIPT_TOGGLES) {
    if (draft[key] !== before[key]) body[key] = draft[key];
  }

  for (const key of RECEIPT_TEXTS) {
    const text = draft[key].trim();

    if (text !== before[key].trim()) body[key] = text;
  }

  return body;
}
