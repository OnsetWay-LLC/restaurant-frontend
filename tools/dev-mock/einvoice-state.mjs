/*
 * ==========================================
 * E-INVOICE QR — DEVELOPMENT MOCK
 * ==========================================
 *
 * The real server has e-invoicing switched on
 * (EIN) but makes no e-invoice for any sale yet,
 * so no QR reaches a receipt. Until it does
 * (printer-setup-2026-11-23.md §14), the
 * gateway:
 *
 * - learns which countries are on from the
 *   replies the staff app reads anyway:
 *   GET /einvoicing/countries(/:code),
 *   GET/PUT /einvoicing/settings/:code (the
 *   switch «إرسال الفواتير إلى الجهة الضريبية»);
 * - puts `einvoice` on paid sales while one is
 *   on: the cashier's invoice (GET
 *   /pos/orders/:id/invoice, POST
 *   /pos/invoices/:id/reprints), GET
 *   /einvoicing/qr and paid kiosk orders;
 * - `{ enabled: false }` once it is off.
 *
 * Always a placeholder ("E-INVOICE PENDING"):
 * the mock never reaches the tax authority. A
 * real QR from the server (enabled + payload)
 * is never replaced.
 *
 * state.einvoice = { countries: { [code]:
 *   { on, enabled_at } }, learned_at }
 */
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const text = (value) => (typeof value === "string" && value.trim() ? value.trim() : typeof value === "number" ? String(value) : null);
const unwrap = (data) => (isObject(data) && isObject(data.data) ? data.data : data);
const rewrap = (data, box) => (isObject(data) && isObject(data.data) ? { ...data, data: box } : box);

function einvoiceOf(state) {
  if (!isObject(state.einvoice) || !isObject(state.einvoice.countries)) state.einvoice = { countries: {}, learned_at: null };

  return state.einvoice;
}

function hash(value) {
  let out = 2166136261;

  for (const char of String(value)) {
    out ^= char.codePointAt(0);
    out = Math.imul(out, 16777619) >>> 0;
  }

  return out >>> 0;
}

function learnCountry(state, row, now) {
  const code = text(row.country_code) ?? text(row.code);

  if (!code || typeof row.enabled !== "boolean") return;

  const box = einvoiceOf(state);
  const before = box.countries[code] ?? {};

  box.countries[code] = { on: row.enabled, enabled_at: row.enabled ? (text(row.enabled_at) ?? before.enabled_at ?? null) : null };
  box.learned_at = now;
}

// GET /einvoicing/countries → [{ country_code, enabled }]
export function recordEinvoiceCountries(state, data, now) {
  const box = unwrap(data);
  const rows = Array.isArray(box) ? box : isObject(box) ? ["items", "data", "rows", "countries"].map((key) => box[key]).find(Array.isArray) : null;

  if (rows) {
    for (const row of rows) if (isObject(row)) learnCountry(state, row, now);
  } else if (isObject(box)) {
    learnCountry(state, box, now);
  }
}

// GET/PUT /einvoicing/settings/:code (the reply, else the saved body)
export function recordEinvoiceSettings(state, code, data, body, now) {
  const box = unwrap(data);
  const reply = isObject(box) ? box : {};
  const enabled = typeof reply.enabled === "boolean" ? reply.enabled : isObject(body) && typeof body.enabled === "boolean" ? body.enabled : null;

  if (enabled === null || !text(code)) return;

  learnCountry(state, { country_code: text(code).toUpperCase(), enabled, enabled_at: reply.enabled_at }, now);
}

/*
 * on: a country is on; off: all known are off;
 * null: nothing learned yet (replies untouched).
 */
export function einvoiceSwitch(state) {
  const countries = Object.entries(einvoiceOf(state).countries);

  if (!countries.length) return null;

  const on = countries.find(([, entry]) => entry.on);

  return on ? { on: true, country: on[0], enabled_at: on[1].enabled_at } : { on: false };
}

// a real QR from the server stays
const realQr = (einvoice) => isObject(einvoice) && einvoice.enabled === true && Boolean(text(einvoice.qr_payload));

/*
 * The placeholder for one sale, the same on
 * every reply (key = the invoice / kiosk order
 * id). A sale from before the switch went on
 * gets none (EIN §3.2: never sent).
 */
export function mockEinvoice(state, { key, number = null, total = null, at = null }) {
  const known = einvoiceSwitch(state);

  if (!known) return null;
  if (!known.on) return { enabled: false };
  if (at && known.enabled_at && String(at) < String(known.enabled_at)) return { enabled: false };

  const payload = ["MOCK-EINVOICE", known.country, number ?? "", total ?? "", at ?? "", hash(`${key}:einvoice`).toString(16).toUpperCase()].join("|");

  return { enabled: true, qr_payload: Buffer.from(payload, "utf8").toString("base64"), is_placeholder: true, status: "pending" };
}

const invoiceEinvoice = (state, invoice) =>
  mockEinvoice(state, { key: text(invoice.id), number: text(invoice.invoice_no), total: text(invoice.grand_total), at: text(invoice.issued_at) });

function withInvoice(state, invoice) {
  if (!isObject(invoice) || !text(invoice.id) || realQr(invoice.einvoice)) return null;

  const einvoice = invoiceEinvoice(state, invoice);

  return einvoice ? { ...invoice, einvoice } : null;
}

// GET /pos/orders/:id/invoice
export function enrichInvoiceReply(state, data) {
  const next = withInvoice(state, unwrap(data));

  return next ? rewrap(data, next) : null;
}

// POST /pos/invoices/:id/reprints → { invoice, copy_no, stamp }
export function enrichReprintReply(state, data) {
  const box = unwrap(data);

  if (!isObject(box)) return null;

  const invoice = withInvoice(state, box.invoice);

  return invoice ? rewrap(data, { ...box, invoice }) : null;
}

/*
 * GET /einvoicing/qr?source_type=pos_invoice
 * &source_id=… (the POS asks it for a pending
 * QR): the same placeholder as the invoice
 * carried, learned when the invoice went by.
 */
export function rememberInvoice(state, data) {
  const box = unwrap(data);
  const invoice = isObject(box) && isObject(box.invoice) ? box.invoice : box;

  if (!isObject(invoice) || !text(invoice.id)) return;

  const book = einvoiceOf(state);

  book.invoices ??= {};
  book.invoices[text(invoice.id)] = { invoice_no: text(invoice.invoice_no), grand_total: text(invoice.grand_total), issued_at: text(invoice.issued_at) };

  const ids = Object.keys(book.invoices);

  for (const id of ids.slice(0, Math.max(0, ids.length - 300))) delete book.invoices[id];
}

export function enrichQrReply(state, sourceId, data) {
  const box = unwrap(data);

  if (!text(sourceId) || realQr(box)) return null;

  const seen = einvoiceOf(state).invoices?.[text(sourceId)];
  const einvoice = invoiceEinvoice(state, { id: text(sourceId), ...(seen ?? {}) });

  return einvoice ? rewrap(data, { ...(isObject(box) ? box : {}), ...einvoice }) : null;
}

// a paid kiosk order (key: the kiosk order id)
export function kioskEinvoice(state, order) {
  if (!isObject(order) || order.status !== "confirmed" || realQr(order.einvoice)) return null;

  return mockEinvoice(state, { key: text(order.id), number: text(order.order_no), total: text(order.total), at: text(order.updated_at) ?? text(order.created_at) });
}

export const inspectEinvoice = (state) => ({ ...einvoiceOf(state), invoices: undefined, switch: einvoiceSwitch(state) });
