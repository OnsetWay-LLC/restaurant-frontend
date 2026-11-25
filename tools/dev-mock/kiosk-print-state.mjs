/*
 * ==========================================
 * KIOSK RECEIPT PRINTER — DEVELOPMENT MOCK
 * ==========================================
 *
 * Pure rules (no I/O) for the proposed contract
 * docs/backend-requests/printer-setup-2026-11-23.md,
 * wired in table-pager-mock.mjs:
 *
 * - `kiosk_receipts` printers: the real server
 *   knows only `customer_receipts`, so the body
 *   goes on with that and the id is remembered
 *   here; every printer reply shows
 *   `kiosk_receipts` again for those ids, plus
 *   `layout_configured`.
 * - per printer: the layout JSON (stored as
 *   given) and the assignments (which kiosks /
 *   terminals use it).
 * - GET /public/kiosk/setup gets `receipt`
 *   (the kiosk printer that has a layout, the
 *   newest one saved).
 * - kiosk order replies get `receipt_print`
 *   (one print job per order + kind), and the
 *   card fields once the card reader simulator
 *   approved the card.
 * - a paid kiosk order reply gets `einvoice`
 *   (printer-setup §14) while e-invoicing is on
 *   (einvoice-state.mjs).
 * - /__mock/print: the jobs, a "printer offline
 *   / out of paper" switch and a retry.
 *
 * state.print = {
 *   fault: null | "offline" | "paper_out",
 *   printers: { [id]: { id, kiosk, name,
 *     connection_type, paper_width, branch_id,
 *     saved_at, layout, assignments } },
 *   jobs: { [jobId]: { id, key, order_id,
 *     order_no, kind, document, printer_id,
 *     printer_name, status, error, created_at,
 *     queued_at, updated_at, attempts } },
 *   seq: number
 * }
 */

import { kioskEinvoice } from "./einvoice-state.mjs";

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const text = (value) => (typeof value === "string" && value.trim() ? value.trim() : typeof value === "number" ? String(value) : null);
const unwrap = (data) => (isObject(data) && isObject(data.data) ? data.data : data);
const rewrap = (data, box) => (isObject(data) && isObject(data.data) ? { ...data, data: box } : box);

export const KIOSK_PURPOSE = "kiosk_receipts";
export const SERVER_PURPOSE = "customer_receipts";
export const PRINT_DELAY_MS = 2000;
export const PRINTER_FAULTS = ["offline", "paper_out"];
export const FAULT_CODES = { offline: "PRINTER_UNREACHABLE", paper_out: "PRINTER_PAPER_OUT" };

const KEEP_MS = 12 * 60 * 60 * 1000;
const MAX_JOBS = 200;

export function printOf(state) {
  if (!isObject(state.print)) state.print = {};

  const box = state.print;

  if (!isObject(box.printers)) box.printers = {};
  if (!isObject(box.jobs)) box.jobs = {};
  if (!PRINTER_FAULTS.includes(box.fault)) box.fault = null;
  if (!Number.isFinite(box.seq)) box.seq = 0;

  return box;
}

function printerEntry(state, id) {
  const printers = printOf(state).printers;

  if (!isObject(printers[id])) printers[id] = { id, kiosk: false, name: null, connection_type: null, paper_width: null, branch_id: null, saved_at: null, layout: null, assignments: null };

  return printers[id];
}

/*
 * ----------------------------------------
 * Printer bodies and replies
 * ----------------------------------------
 */

/*
 * POST / PATCH body → { body for the real
 * server, kiosk: true|false|null (null = the
 * purpose was not in the body) }.
 */
export function splitPrinterBody(body) {
  const { body: forward, link } = splitDeviceLink(isObject(body) ? body : {});

  if (forward.purpose === undefined) return { body: forward, kiosk: null, link };

  const kiosk = forward.purpose === KIOSK_PURPOSE;

  return { body: kiosk ? { ...forward, purpose: SERVER_PURPOSE } : forward, kiosk, link };
}

/*
 * USB / Bluetooth printers (contract §13): the
 * real server answers 500 for any registered
 * kiosk / cashier device id, so the link
 * { connection_type, device_id } is kept here
 * and the server gets the printer without it.
 * link: object = set, false = cleared (saved
 * as network), undefined = untouched.
 */
const DEVICE_CONNECTIONS = ["usb", "bluetooth"];

export function splitDeviceLink(body) {
  if (DEVICE_CONNECTIONS.includes(body.connection_type)) {
    const { connection_type: connection, device_id: deviceId, address: _address, ...rest } = body;

    return { body: rest, link: { connection_type: connection, device_id: text(deviceId) } };
  }

  return { body, link: body.connection_type === undefined ? undefined : false };
}

/*
 * Learn from a printer row the real server
 * returned (name, connection, paper).
 */
function learnRow(state, row, now, kiosk) {
  const id = text(row?.id);

  if (!id) return null;

  const entry = printerEntry(state, id);

  if (kiosk !== null && kiosk !== undefined) entry.kiosk = kiosk;
  entry.name = text(row.name) ?? entry.name;
  entry.connection_type = text(row.connection_type) ?? entry.connection_type;
  entry.paper_width = text(row.paper_width) ?? entry.paper_width;
  entry.branch_id = text(row.branch_id) ?? entry.branch_id;
  if (now) entry.saved_at = now;

  return entry;
}

/*
 * After a successful POST / PATCH: remember the
 * kiosk mark (kiosk null = unchanged).
 */
export function recordPrinterSave(state, data, kiosk, now, id = null, link = undefined) {
  const box = unwrap(data);
  const row = isObject(box) && (text(box.id) || !id) ? box : { ...(isObject(box) ? box : {}), id };
  const entry = learnRow(state, row, now, kiosk);

  if (entry && link !== undefined) entry.device_link = link || null;

  return entry;
}

function rewriteRow(state, row) {
  const id = text(row?.id);

  if (!id) return row;

  const entry = printOf(state).printers[id];

  if (isObject(entry)) learnRow(state, row, null, null);

  const link = isObject(entry?.device_link) ? { ...entry.device_link, address: null } : {};

  return { ...row, ...(entry?.kiosk ? { purpose: KIOSK_PURPOSE } : {}), ...link, layout_configured: Boolean(entry?.layout) };
}

/*
 * A printer reply (one row, a list, { items },
 * { data }) → with `kiosk_receipts` back and
 * `layout_configured`. null = not a printer
 * reply.
 */
export function rewritePrinterReply(state, data) {
  if (Array.isArray(data)) return data.map((row) => (isObject(row) ? rewriteRow(state, row) : row));
  if (!isObject(data)) return null;
  if (Array.isArray(data.items)) return { ...data, items: rewritePrinterReply(state, data.items) };
  if (Array.isArray(data.data)) return { ...data, data: rewritePrinterReply(state, data.data) };
  if (isObject(data.data)) return { ...data, data: rewriteRow(state, data.data) };
  if (text(data.id)) return rewriteRow(state, data);

  return null;
}

/*
 * ----------------------------------------
 * Layout and assignments
 * ----------------------------------------
 */
export function layoutReply(state, id) {
  const entry = printOf(state).printers[id];

  return { layout: isObject(entry?.layout) ? entry.layout : null };
}

/*
 * PUT body { layout } → { reply } or { error }.
 * Stored as given (the admin app normalises
 * it); null clears it.
 */
export function saveLayout(state, id, body, now) {
  if (!isObject(body) || !("layout" in body)) return { error: "layout is required" };

  const { layout } = body;

  if (layout !== null && !isObject(layout)) return { error: "layout must be an object or null" };
  if (layout && (!isObject(layout.elements) || typeof layout.document !== "string" || typeof layout.paper !== "string")) return { error: "layout needs document, paper and elements" };

  const entry = printerEntry(state, id);

  entry.layout = layout;
  entry.saved_at = now;

  return { reply: { layout } };
}

const DEFAULT_ASSIGNMENTS = { kiosk_scope: "all", kiosk_device_ids: [], terminal_ids: [] };

const ids = (value) => (Array.isArray(value) ? [...new Set(value.map(text).filter(Boolean))] : null);

export function assignmentsReply(state, id) {
  const saved = printOf(state).printers[id]?.assignments;

  return isObject(saved) ? { ...DEFAULT_ASSIGNMENTS, ...saved } : { ...DEFAULT_ASSIGNMENTS };
}

export function saveAssignments(state, id, body, now) {
  if (!isObject(body)) return { error: "body must be an object" };

  const scope = body.kiosk_scope ?? "all";
  const kiosks = body.kiosk_device_ids === undefined ? [] : ids(body.kiosk_device_ids);
  const terminals = body.terminal_ids === undefined ? [] : ids(body.terminal_ids);

  if (scope !== "all" && scope !== "selected") return { error: "kiosk_scope must be all or selected" };
  if (!kiosks || !terminals) return { error: "kiosk_device_ids and terminal_ids must be arrays of ids" };
  if (scope === "selected" && !kiosks.length) return { error: "pick at least one kiosk when kiosk_scope is selected" };

  const entry = printerEntry(state, id);

  entry.assignments = { kiosk_scope: scope, kiosk_device_ids: scope === "all" ? [] : kiosks, terminal_ids: terminals };
  entry.saved_at = now;

  return { reply: assignmentsReply(state, id) };
}

/*
 * ----------------------------------------
 * May the kitchen screen / the cashier add
 * printers (per branch, default both yes)
 * ----------------------------------------
 */
const DEFAULT_DEVICE_SETTINGS = { allow_add_from_kds: true, allow_add_from_pos: true };

export function deviceSettingsReply(state, branchId) {
  const box = printOf(state);
  const saved = isObject(box.device_settings) ? box.device_settings[text(branchId) ?? ""] : null;

  return { ...DEFAULT_DEVICE_SETTINGS, ...(isObject(saved) ? saved : {}) };
}

/*
 * PUT body { branch_id, allow_add_from_kds?,
 * allow_add_from_pos? } → { reply } or { error }
 * (a missing flag keeps its value).
 */
export function saveDeviceSettings(state, body) {
  if (!isObject(body)) return { error: "body must be an object" };

  const branchId = text(body.branch_id);

  if (!branchId) return { error: "branch_id is required" };

  for (const key of Object.keys(DEFAULT_DEVICE_SETTINGS)) {
    if (body[key] !== undefined && typeof body[key] !== "boolean") return { error: `${key} must be true or false` };
  }

  const box = printOf(state);
  const current = deviceSettingsReply(state, branchId);

  if (!isObject(box.device_settings)) box.device_settings = {};
  box.device_settings[branchId] = {
    allow_add_from_kds: typeof body.allow_add_from_kds === "boolean" ? body.allow_add_from_kds : current.allow_add_from_kds,
    allow_add_from_pos: typeof body.allow_add_from_pos === "boolean" ? body.allow_add_from_pos : current.allow_add_from_pos,
  };

  return { reply: deviceSettingsReply(state, branchId) };
}

/*
 * ----------------------------------------
 * The kiosk's receipt (setup)
 * ----------------------------------------
 */

/*
 * The kiosk printer the kiosk uses: dev
 * shortcut, the newest saved kiosk printer that
 * has a layout (the backend picks it per kiosk
 * device from the assignments).
 */
export function kioskPrinter(state) {
  return (
    Object.values(printOf(state).printers)
      .filter((entry) => entry.kiosk && isObject(entry.layout))
      .sort((a, b) => String(b.saved_at ?? "").localeCompare(String(a.saved_at ?? "")))[0] ?? null
  );
}

/*
 * network → the server prints (ESC/POS over
 * TCP); anything else → the kiosk's browser.
 * Missing = network (the admin app's default).
 */
export const receiptMode = (entry) => ((entry?.device_link?.connection_type ?? entry?.connection_type ?? "network") === "network" ? "server" : "device");

export function receiptSetup(state) {
  const entry = kioskPrinter(state);

  if (!entry) return null;

  return { mode: receiptMode(entry), printer_name: entry.name ?? null, paper: text(entry.layout.paper) ?? entry.paper_width ?? "80mm", layout: entry.layout };
}

/*
 * The setup reply with `receipt` (never
 * overrides one the server sends).
 */
export function enrichSetupReply(state, data) {
  const box = unwrap(data);

  if (!isObject(box) || box.receipt !== undefined) return null;

  return rewrap(data, { ...box, receipt: receiptSetup(state) });
}

/*
 * ----------------------------------------
 * Print jobs
 * ----------------------------------------
 */
function prune(box, now) {
  const at = Date.parse(now);
  const list = Object.values(box.jobs).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));

  list.forEach((job, index) => {
    const created = Date.parse(job.created_at ?? "");

    if (index >= MAX_JOBS || (Number.isFinite(at) && Number.isFinite(created) && at - created > KEEP_MS)) delete box.jobs[job.id];
  });
}

/*
 * queued → printed after PRINT_DELAY_MS, or
 * failed while the printer is faulty.
 */
export function advanceJobs(state, now) {
  const box = printOf(state);
  const at = Date.parse(now);
  let changed = false;

  for (const job of Object.values(box.jobs)) {
    if (job.status !== "queued") continue;

    const queued = Date.parse(job.queued_at ?? job.created_at ?? "");

    if (!Number.isFinite(at) || !Number.isFinite(queued) || at - queued < PRINT_DELAY_MS) continue;

    job.status = box.fault ? "failed" : "printed";
    job.error = box.fault ? FAULT_CODES[box.fault] : null;
    job.updated_at = now;
    changed = true;
  }

  return changed;
}

export function createJob(state, { key, orderId = null, orderNo = null, kind, document, printer, now }) {
  const box = printOf(state);
  const existing = key ? Object.values(box.jobs).find((job) => job.key === key) : null;

  if (existing) return existing;

  prune(box, now);
  box.seq += 1;

  const id = `pj-${box.seq}`;

  box.jobs[id] = { id, key: key ?? id, order_id: orderId, order_no: orderNo, kind, document, printer_id: printer?.id ?? null, printer_name: printer?.name ?? null, status: "queued", error: null, created_at: now, queued_at: now, updated_at: now, attempts: 1 };

  return box.jobs[id];
}

export function retryJob(state, id, now) {
  const job = printOf(state).jobs[id];

  if (!job || job.status !== "failed") return null;

  job.status = "queued";
  job.error = null;
  job.queued_at = now;
  job.updated_at = now;
  job.attempts = (job.attempts ?? 1) + 1;

  return job;
}

export function setFault(state, fault) {
  const box = printOf(state);

  box.fault = PRINTER_FAULTS.includes(fault) ? fault : null;

  return box.fault;
}

/*
 * POST /kds/printers/:id/test while the mock
 * printer is faulty → the error the real one
 * would answer (null = forward it).
 */
export function testFault(state) {
  const fault = printOf(state).fault;

  return fault ? { code: FAULT_CODES[fault], message: fault === "paper_out" ? "The printer is out of paper." : "The printer did not answer." } : null;
}

/*
 * POST /kds/printers/:id/test-receipt { layout }
 * → a sample receipt job, answered at once
 * (printed, or failed while faulty).
 */
export function testReceipt(state, id, body, now) {
  if (!isObject(body) || !isObject(body.layout)) return { error: "layout is required" };

  const box = printOf(state);
  const entry = printerEntry(state, id);
  const job = createJob(state, { key: null, kind: "test_receipt", document: text(body.layout.document) ?? "kiosk_receipt", printer: entry, now, orderNo: "TEST" });

  job.status = box.fault ? "failed" : "printed";
  job.error = box.fault ? FAULT_CODES[box.fault] : null;

  return { reply: { status: job.status, job_id: job.id, ...(job.error ? { code: job.error } : {}) } };
}

/*
 * ----------------------------------------
 * Kiosk order replies
 * ----------------------------------------
 */
function hash(value) {
  let out = 2166136261;

  for (const char of String(value)) {
    out ^= char.codePointAt(0);
    out = Math.imul(out, 16777619) >>> 0;
  }

  return out >>> 0;
}

/*
 * What the card terminal answered (simulated,
 * stable per order).
 */
export function cardResult(orderId) {
  const seed = hash(orderId);

  return {
    card_brand: "visa",
    card_last4: "4242",
    auth_code: String(seed % 1_000_000).padStart(6, "0"),
    txn_ref: `TXN-${hash(`${orderId}:ref`).toString(16).toUpperCase().padStart(8, "0")}`,
  };
}

/*
 * The kiosk order reply as the kiosk reads it
 * (AFTER the card reader hold) → with
 * `receipt_print` and the card fields, or null
 * (unchanged).
 * - counter order awaiting payment → the
 *   "ticket" job;
 * - card order confirmed → the "receipt" job
 *   (unless a ticket printed already: the
 *   cashier collected it later);
 * - only when the receipt mode is `server`.
 */
export function enrichKioskOrderReply(state, data, { now, cardApproved = false }) {
  const box = unwrap(data);

  if (!isObject(box)) return null;

  const id = text(box.id);

  if (!id) return null;

  const extra = {};

  if (cardApproved && box.status === "confirmed" && box.payment === "card") Object.assign(extra, cardResult(id));

  // a real QR from the server stays (einvoice-state.mjs)
  const einvoice = kioskEinvoice(state, box);

  if (einvoice) extra.einvoice = einvoice;

  const printer = kioskPrinter(state);

  if (printer && receiptMode(printer) === "server") {
    const jobs = printOf(state).jobs;
    const ticket = Object.values(jobs).find((job) => job.key === `${id}:ticket`);
    let job = null;

    if (box.status === "awaiting_payment" && box.payment === "counter") {
      job = createJob(state, { key: `${id}:ticket`, orderId: id, orderNo: text(box.order_no), kind: "ticket", document: "kiosk_receipt", printer, now });
    } else if (box.status === "confirmed") {
      job = ticket ?? (box.payment === "card" ? createJob(state, { key: `${id}:receipt`, orderId: id, orderNo: text(box.order_no), kind: "receipt", document: "kiosk_receipt", printer, now }) : null);
    }

    if (job) {
      advanceJobs(state, now);
      extra.receipt_print = { status: job.status, printer_name: job.printer_name, ...(job.error ? { error_code: job.error } : {}) };
    }
  }

  if (!Object.keys(extra).length) return null;

  return rewrap(data, { ...box, ...extra });
}

/*
 * /__mock/print/state: newest first.
 */
export function inspectPrint(state, now) {
  advanceJobs(state, now);

  const box = printOf(state);

  return {
    fault: box.fault,
    kiosk_printer: (() => {
      const entry = kioskPrinter(state);

      return entry ? { id: entry.id, name: entry.name, mode: receiptMode(entry), paper: text(entry.layout?.paper) ?? entry.paper_width } : null;
    })(),
    jobs: Object.values(box.jobs)
      .map(({ key: _key, queued_at: _queued, ...job }) => job)
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))),
  };
}

/*
 * GET /__mock/print — the receipt printer a
 * tester watches, refreshed every 1.5 s.
 * Dev-only page, Arabic with English.
 */
export const PRINTER_PAGE = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>محاكي الطابعة · Printer (dev)</title>
<style>
  :root { color-scheme: light dark; --bg:#f6f4ef; --card:#fff; --text:#1d1b16; --muted:#6b675e; --line:#e3ded3; --ok:#15803d; --bad:#b91c1c; --warn:#b45309; }
  @media (prefers-color-scheme: dark) { :root { --bg:#16150f; --card:#211f18; --text:#f3efe4; --muted:#a9a395; --line:#38342a; } }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:var(--text); font: 16px/1.5 system-ui, "Segoe UI", Tahoma, sans-serif; }
  main { max-width: 720px; margin: 0 auto; padding: 24px 16px 48px; }
  h1 { font-size: 1.5rem; margin: 0 0 4px; }
  p.hint { color: var(--muted); margin: 0 0 16px; }
  .panel { background:var(--card); border:1px solid var(--line); border-radius:16px; padding:16px; margin-bottom:16px; display:grid; gap:10px; }
  .faults { display:flex; gap:8px; flex-wrap:wrap; }
  ul { list-style:none; padding:0; margin:0; display:grid; gap:12px; }
  li { background:var(--card); border:1px solid var(--line); border-radius:16px; padding:16px; display:grid; gap:8px; }
  .top { display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; }
  .no { font-size:1.4rem; font-weight:800; font-variant-numeric: tabular-nums; }
  .meta { color:var(--muted); font-size:.9rem; overflow-wrap:anywhere; }
  .badge { border-radius:999px; padding:2px 12px; font-size:.85rem; font-weight:700; border:1px solid currentColor; }
  .queued { color:var(--warn); } .printed { color:var(--ok); } .failed { color:var(--bad); }
  button { font:inherit; font-weight:700; border-radius:999px; padding:10px 20px; border:1px solid var(--line); background:transparent; color:var(--text); cursor:pointer; }
  button[aria-pressed="true"] { background:var(--text); color:var(--bg); border-color:var(--text); }
  button.retry { border-color:var(--bad); color:var(--bad); justify-self:start; }
  .empty { color:var(--muted); text-align:center; padding:40px 0; }
  small { color:var(--muted); }
</style>
</head>
<body>
<main>
  <h1>محاكي طابعة الإيصالات <small>Receipt printer (dev)</small></h1>
  <p class="hint">كل إيصال بيطبعه السيرفر لطابعة الكشك بيظهر هون. بعد ثانيتين بيصير «انطبع»، إلا إذا الطابعة مطفية أو خلص الورق.<br><small>Every receipt the server prints for the kiosk printer shows here; it prints after ~2 s unless the printer is offline or out of paper.</small></p>
  <section class="panel" aria-labelledby="fault-title">
    <strong id="fault-title">حالة الطابعة · Printer state</strong>
    <div class="faults" id="faults"></div>
    <div class="meta" id="printer"></div>
  </section>
  <ul id="list"></ul>
</main>
<script>
  const FAULTS = [[null, "شغّالة · online"], ["offline", "مطفية · offline"], ["paper_out", "خلص الورق · out of paper"]];
  const LABELS = { queued: "بالطابور · queued", printed: "انطبع · printed", failed: "فشل · failed" };
  const KINDS = { receipt: "إيصال مدفوع · paid receipt", ticket: "تذكرة الكاشير · counter ticket", test_receipt: "إيصال تجريبي · test receipt" };
  const MODES = { server: "السيرفر بيطبع · server prints", device: "الكشك بيطبع من المتصفح · kiosk prints" };
  const list = document.getElementById("list");
  const faults = document.getElementById("faults");
  const printer = document.getElementById("printer");
  let busy = false;

  function time(value) {
    try { return new Date(value).toLocaleTimeString("ar-JO-u-nu-latn"); } catch { return value ?? ""; }
  }

  function render(data) {
    faults.replaceChildren();
    for (const [value, label] of FAULTS) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.setAttribute("aria-pressed", String((data.fault ?? null) === value));
      button.onclick = () => send("/__mock/print/fault", { fault: value });
      faults.append(button);
    }
    printer.textContent = data.kiosk_printer
      ? "طابعة الكشك · kiosk printer: " + (data.kiosk_printer.name ?? data.kiosk_printer.id) + " · " + (MODES[data.kiosk_printer.mode] ?? data.kiosk_printer.mode) + " · " + (data.kiosk_printer.paper ?? "")
      : "ما في طابعة كشك عليها تصميم لسا (اعملها من الإعدادات ← الطابعات). · No kiosk printer with a layout yet.";

    list.replaceChildren();
    if (!data.jobs.length) {
      const empty = document.createElement("li");
      empty.className = "empty";
      empty.textContent = "ما في مهام طباعة لسا. · No print jobs yet.";
      list.append(empty);
      return;
    }
    for (const job of data.jobs) {
      const li = document.createElement("li");
      const top = document.createElement("div");
      top.className = "top";
      const no = document.createElement("span");
      no.className = "no";
      no.textContent = "#" + (job.order_no ?? "—");
      const badge = document.createElement("span");
      badge.className = "badge " + job.status;
      badge.textContent = LABELS[job.status] ?? job.status;
      top.append(no, badge);
      const meta = document.createElement("div");
      meta.className = "meta";
      meta.textContent = [KINDS[job.kind] ?? job.kind, job.printer_name ?? job.printer_id ?? "", time(job.updated_at), job.attempts > 1 ? "×" + job.attempts : "", job.error ?? ""].filter(Boolean).join(" · ");
      li.append(top, meta);
      if (job.status === "failed" && job.kind !== "test_receipt") {
        const retry = document.createElement("button");
        retry.type = "button";
        retry.className = "retry";
        retry.textContent = "أعد المحاولة · retry";
        retry.onclick = () => send("/__mock/print/jobs/" + encodeURIComponent(job.id) + "/retry", {});
        li.append(retry);
      }
      list.append(li);
    }
  }

  async function load() {
    if (busy) return;
    try {
      const reply = await fetch("/__mock/print/state", { cache: "no-store" });
      render(await reply.json());
    } catch {}
  }

  async function send(path, body) {
    busy = true;
    try { await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); } finally { busy = false; }
    load();
  }

  load();
  setInterval(load, 1500);
</script>
</body>
</html>`;
