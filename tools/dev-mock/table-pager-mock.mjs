import fs from "node:fs";

import { StringDecoder } from "node:string_decoder";

import zlib from "node:zlib";

import { randomUUID } from "node:crypto";

import {
  addMockLine,
  createState,
  enrichSessionReply,
  errorCodeOf,
  findTable,
  guestMode,
  guestView,
  hasMockPending,
  inspect,
  listOf,
  markMockConverted,
  markMockRejected,
  MOCK_ID_PREFIX,
  mockHandlesOrdering,
  mockSentRows,
  mockWaiterRows,
  openOrderOf,
  orderLineBodies,
  pickTerminal,
  saveSettings,
  settingsFor,
  splitSettingsBody,
  submitMockDraft,
  submitReply,
  text,
  upgradeState,
  withMockSentRows,
  withSettings,
  withWaiterRows,
  freezeBatch,
  bindBatches,
  needsMenu,
  recordConvert,
  recordDraftItem,
  recordDraftLines,
  recordItemAction,
  recordOrderSent,
  recordReject,
  recordSession,
  recordTickets,
  recordWaiterDrafts,
  setMenu,
} from "./table-pager-state.mjs";

import { mapLinkReply } from "./map-link.mjs";

import { CARD_READER_PAGE, cancelHeldCard, cardOf, decideCard, holdCardReply, inspectCard, isHeld, isHeldDecline, retryHeldCard } from "./kiosk-card-reader.mjs";

import {
  assignmentsReply,
  deviceSettingsReply,
  enrichKioskOrderReply,
  enrichSetupReply,
  inspectPrint,
  layoutReply,
  PRINTER_PAGE,
  recordPrinterSave,
  retryJob,
  rewritePrinterReply,
  saveAssignments,
  saveDeviceSettings,
  saveLayout,
  setFault,
  splitPrinterBody,
  testFault,
  testReceipt,
} from "./kiosk-print-state.mjs";

import {
  enrichInvoiceReply,
  enrichQrReply,
  enrichReprintReply,
  inspectEinvoice,
  recordEinvoiceCountries,
  recordEinvoiceSettings,
  rememberInvoice,
} from "./einvoice-state.mjs";

import { geocodeReply } from "./geocode.mjs";

import { enrichAvailability, messageReply, recordBookingSettings, recordBranchCode, saveMessage } from "./booking-rules.mjs";

import { acceptOnline, checkoutPlan, enrichDirectOrders, enrichTrack, recordPaid } from "./online-orders-state.mjs";

import { enrichBoardReply, enrichTrackerReply, inspectKiosk, learnKitchenOrders, recordKioskOrder, recordKioskSetup, recordPosTracker, recordStaffKioskOrders } from "./kiosk-tracker-state.mjs";

/*
 * ==========================================
 * TABLE PAGER — DEVELOPMENT "SMART MOCK"
 * ==========================================
 *
 * Opt-in: ONSETWAY_DEV_MOCK_PAGER=1 in the root
 * .env.local (tools/dev-gateway.mjs loads it).
 *
 * Every call still goes to the real backend
 * unchanged. The mock only WATCHES the guest
 * draft, the waiter's convert and the kitchen
 * screen, and ENRICHES one reply:
 * GET /api/v1/public/qr/s/:session → sent_drafts[]
 * gets order_no / order_status / items / ready_at
 * / served_at / vibrate (proposed contract
 * docs/backend-requests/pager-order-ready-2026-11-19.md),
 * so the guest page can run the whole flow
 * before the backend tracks the kitchen.
 *
 * Only works for calls that go through the
 * Gateway (:8080), not straight to a Vite port.
 *
 * Table QR mode (proposed contract
 * docs/backend-requests/table-qr-mode-2026-11-19.md):
 * - PUT /pos/qr/settings: `table_qr_mode` /
 *   `order_start` are kept here per branch and
 *   taken out of the body (the real server
 *   refuses unknown fields); GET adds them back.
 * - The guest's session replies carry them, and
 *   `can_order` follows them.
 * - menu_and_call: draft/items + submit → 403
 *   QR_ORDERING_DISABLED (not forwarded).
 * - anytime on an EMPTY table: the real server
 *   answers QR_TABLE_NOT_OCCUPIED; the mock keeps
 *   the draft ("mock-…"), shows it to the guest
 *   and in the waiter's drafts list, and on
 *   convert opens the real dine-in order with the
 *   waiter's own sign-in (order → lines → send).
 *
 * Kiosk / takeaway tracking (proposed contract
 * docs/backend-requests/kiosk-tracking-2026-11-19.md,
 * rules in kiosk-tracker-state.mjs):
 * - watches the kiosk order replies, the staff
 *   kiosk list and the cashier's receipt
 *   trackers (tracker token -> order);
 * - GET /public/qr/o/:token gets status /
 *   ready_at / vibrate from the kitchen items of
 *   the matching no-table POS order;
 * - GET /public/qr/board?branch= gets the
 *   preparing / ready numbers added.
 *
 * Kiosk receipt printer (proposed contract
 * docs/backend-requests/printer-setup-2026-11-23.md,
 * rules in kiosk-print-state.mjs):
 * - `kiosk_receipts` printers (forwarded as
 *   customer_receipts, shown back as kiosk);
 *   layout / assignments / test-receipt answered
 *   here; `test` too while the mock printer is
 *   offline;
 * - kiosk setup gets `receipt`, kiosk order
 *   replies `receipt_print` + the card fields;
 * - /__mock/print: the print jobs, offline /
 *   out-of-paper switch, retry.
 *
 * Inspector: GET /__mock/pager (state as JSON),
 * GET /__mock/pager?reset=1 (start over).
 */

const STATE_FILE = new URL("./.pager-state.json", import.meta.url);

const API = String.raw`^/api/(?:v\d+/)?`;

const ROUTES = [
  { kind: "tableSession", method: "GET", pattern: new RegExp(`${API}public/qr/t/[^/?]+/session(?:\\?|$)`), enrich: true },
  { kind: "qrSettings", method: "GET", pattern: new RegExp(`${API}pos/qr/settings/?(?:\\?|$)`), enrich: true },
  { kind: "sessionState", method: "GET", pattern: new RegExp(`${API}public/qr/s/([^/?]+)/?(?:\\?|$)`), enrich: true },
  { kind: "draftItem", method: "POST", pattern: new RegExp(`${API}public/qr/s/([^/?]+)/draft/items/?(?:\\?|$)`), body: true },
  { kind: "draftLine", method: "PATCH", pattern: new RegExp(`${API}public/qr/s/([^/?]+)/draft/items/[^/?]+`) },
  { kind: "draftLine", method: "DELETE", pattern: new RegExp(`${API}public/qr/s/([^/?]+)/draft/items/[^/?]+`) },
  { kind: "draftSubmit", method: "POST", pattern: new RegExp(`${API}public/qr/s/([^/?]+)/draft/submit/?(?:\\?|$)`) },
  { kind: "waiterDrafts", method: "GET", pattern: new RegExp(`${API}pos/qr/drafts/?(?:\\?|$)`), enrich: true },
  { kind: "convert", method: "POST", pattern: new RegExp(`${API}pos/qr/drafts/([^/?]+)/convert/?(?:\\?|$)`), body: true },
  { kind: "reject", method: "POST", pattern: new RegExp(`${API}pos/qr/drafts/([^/?]+)/reject/?(?:\\?|$)`) },
  { kind: "orderSend", method: "POST", pattern: new RegExp(`${API}pos/orders/([^/?]+)/actions/send/?(?:\\?|$)`) },
  { kind: "kdsTickets", method: "GET", pattern: new RegExp(`${API}kds/tickets/?(?:\\?|$)`) },
  { kind: "kdsStream", method: "GET", pattern: new RegExp(`${API}kds/stream/?(?:\\?|$)`), stream: true },
  { kind: "kdsAction", method: "POST", pattern: new RegExp(`${API}kds/items/([^/?]+)/[a-z-]+/?(?:\\?|$)`) },
  { kind: "kioskSetup", method: "GET", pattern: new RegExp(`${API}public/kiosk/setup/?(?:\\?|$)`), enrich: true },
  { kind: "kioskOrder", method: "POST", pattern: new RegExp(`${API}public/kiosk/orders(?:/[^/?]+/(?:cancel|retry-payment))?/?(?:\\?|$)`), body: true, enrich: true },
  { kind: "kioskOrder", method: "GET", pattern: new RegExp(`${API}public/kiosk/orders/[^/?]+/?(?:\\?|$)`), enrich: true },
  { kind: "staffKioskOrders", method: "GET", pattern: new RegExp(`${API}pos/kiosk/orders/?(?:\\?|$)`) },
  { kind: "posTracker", method: "POST", pattern: new RegExp(`${API}pos/qr/trackers/?(?:\\?|$)`), body: true },
  { kind: "posTrackerByOrder", method: "GET", pattern: new RegExp(`${API}pos/qr/trackers/by-order/([^/?]+)/?(?:\\?|$)`) },
  { kind: "tracker", method: "GET", pattern: new RegExp(`${API}public/qr/o/([^/?]+)/?(?:\\?|$)`), enrich: true },
  { kind: "board", method: "GET", pattern: new RegExp(`${API}public/qr/board/?(?:\\?|$)`), enrich: true },
  // online orders accepted at the POS (link + status from the kitchen board)
  { kind: "directOrders", method: "GET", pattern: new RegExp(`${API}direct/orders(?:/[^/?]+)?/?(?:\\?|$)`), enrich: true },
  { kind: "directTrack", method: "GET", pattern: new RegExp(`${API}public/direct/orders/track/([^/?]+)/?(?:\\?|$)`), enrich: true },
  { kind: "directOrders", method: "GET", pattern: new RegExp(`${API}public/direct/orders/[^/?]+/?(?:\\?|$)`), enrich: true },
  // table booking rules for the booking link (the public availability reply lacks them)
  { kind: "bookingSettings", method: "GET", pattern: new RegExp(`${API}direct/reservation-settings/?(?:\\?|$)`) },
  { kind: "bookingSettings", method: "PUT", pattern: new RegExp(`${API}direct/reservation-settings/?(?:\\?|$)`), body: true },
  { kind: "publicMenu", method: "GET", pattern: new RegExp(`${API}public/menu/[^/?]+/?(?:\\?|$)`) },
  { kind: "availability", method: "GET", pattern: new RegExp(`${API}public/direct/reservations/availability/?(?:\\?|$)`), enrich: true },
  { kind: "printers", method: "GET", pattern: new RegExp(`${API}kds/printers(?:/[^/?]+)?/?(?:\\?|$)`), enrich: true },
  // e-invoicing on / off, for the kiosk's e-invoice QR (printer-setup §14)
  { kind: "einvoiceCountries", method: "GET", pattern: new RegExp(`${API}einvoicing/countries(?:/[^/?]+)?/?(?:\\?|$)`) },
  { kind: "einvoiceSettings", method: "GET", pattern: new RegExp(`${API}einvoicing/settings/([^/?]+)/?(?:\\?|$)`) },
  { kind: "einvoiceSettings", method: "PUT", pattern: new RegExp(`${API}einvoicing/settings/([^/?]+)/?(?:\\?|$)`), body: true },
  // the cashier's invoice and its e-invoice (?:\\?|$)R (mock until the server makes e-invoices)
  { kind: "posInvoice", method: "GET", pattern: new RegExp(`${API}pos/orders/[^/?]+/invoice/?(?:\\?|$)`), enrich: true },
  { kind: "posReprint", method: "POST", pattern: new RegExp(`${API}pos/invoices/[^/?]+/reprints/?(?:\\?|$)`), body: true, enrich: true },
  { kind: "einvoiceQr", method: "GET", pattern: new RegExp(`${API}einvoicing/qr/?(?:\\?|$)`), enrich: true },
];

/*
 * Calls the mock answers itself (it may still
 * ask the real server on the way): the settings
 * save, the guest's ordering while the branch is
 * menu_and_call / anytime, and the waiter's
 * convert / reject of a "mock-…" draft.
 */
const LOCAL_ROUTES = [
  // a neighbourhood name → a point (zones tester); the backend has no geocoder yet
  { kind: "geocode", method: "GET", pattern: new RegExp(`${API}geo/geocode/?(?:\\?|$)`) },
  // online card payment: the bank simulator's answer (the server's gateway fails every token)
  { kind: "checkout", method: "POST", pattern: new RegExp(`${API}public/direct/checkout/?(?:\\?|$)`) },
  // the branch's WhatsApp booking-confirmation message (the server has no field for it)
  { kind: "bookingMessageGet", method: "GET", pattern: new RegExp(`${API}direct/reservation-message/?(?:\\?|$)`) },
  { kind: "bookingMessagePut", method: "PUT", pattern: new RegExp(`${API}direct/reservation-message/?(?:\\?|$)`) },
  // the POS accepted an online order (its own POS order); the backend has no such route yet
  { kind: "onlineAccept", method: "POST", pattern: new RegExp(`${API}direct/orders/([^/?]+)/accept/?(?:\\?|$)`) },
  // Google Maps link → coordinates (branch form); the backend has no such route yet
  { kind: "mapLink", method: "POST", pattern: new RegExp(`${API}geo/resolve-map-link/?(?:\\?|$)`) },
  { kind: "settingsPut", method: "PUT", pattern: new RegExp(`${API}pos/qr/settings/?(?:\\?|$)`) },
  { kind: "draftItem", method: "POST", pattern: new RegExp(`${API}public/qr/s/([^/?]+)/draft/items/?(?:\\?|$)`), session: true },
  { kind: "draftSubmit", method: "POST", pattern: new RegExp(`${API}public/qr/s/([^/?]+)/draft/submit/?(?:\\?|$)`), session: true },
  { kind: "mockConvert", method: "POST", pattern: new RegExp(`${API}pos/qr/drafts/(${MOCK_ID_PREFIX}[^/?]+)/convert/?(?:\\?|$)`) },
  { kind: "mockReject", method: "POST", pattern: new RegExp(`${API}pos/qr/drafts/(${MOCK_ID_PREFIX}[^/?]+)/reject/?(?:\\?|$)`) },
  { kind: "cardRetry", method: "POST", pattern: new RegExp(`${API}public/kiosk/orders/([^/?]+)/retry-payment/?(?:\\?|$)`), card: "declined" },
  { kind: "cardCancel", method: "POST", pattern: new RegExp(`${API}public/kiosk/orders/([^/?]+)/cancel/?(?:\\?|$)`), card: "held" },
  // before every /kds/printers/:id pattern ("device-settings" is not an id); never forwarded
  { kind: "deviceSettingsGet", method: "GET", pattern: new RegExp(`${API}kds/printers/device-settings/?(?:\\?|$)`) },
  { kind: "deviceSettingsPut", method: "PUT", pattern: new RegExp(`${API}kds/printers/device-settings/?(?:\\?|$)`) },
  { kind: "printerCreate", method: "POST", pattern: new RegExp(`${API}kds/printers/?(?:\\?|$)`) },
  { kind: "printerPatch", method: "PATCH", pattern: new RegExp(`${API}kds/printers/([^/?]+)/?(?:\\?|$)`) },
  { kind: "layoutGet", method: "GET", pattern: new RegExp(`${API}kds/printers/([^/?]+)/layout/?(?:\\?|$)`) },
  { kind: "layoutPut", method: "PUT", pattern: new RegExp(`${API}kds/printers/([^/?]+)/layout/?(?:\\?|$)`) },
  { kind: "assignmentsGet", method: "GET", pattern: new RegExp(`${API}kds/printers/([^/?]+)/assignments/?(?:\\?|$)`) },
  { kind: "assignmentsPut", method: "PUT", pattern: new RegExp(`${API}kds/printers/([^/?]+)/assignments/?(?:\\?|$)`) },
  { kind: "testReceipt", method: "POST", pattern: new RegExp(`${API}kds/printers/([^/?]+)/test-receipt/?(?:\\?|$)`) },
  { kind: "printerTest", method: "POST", pattern: new RegExp(`${API}kds/printers/([^/?]+)/test/?(?:\\?|$)`), when: (state) => testFault(state) !== null },
];

/*
 * Headers that belong to one hop, not to the
 * call the mock repeats for the real server.
 */
const HOP_HEADERS = new Set(["host", "connection", "content-length", "transfer-encoding", "accept-encoding", "keep-alive", "upgrade", "expect", "if-none-match", "if-modified-since", "idempotency-key"]);

class StepError extends Error {
  constructor(step, message, cause = null) {
    super(message);
    this.step = step;
    this.cause = cause;
  }
}

const MARK = Symbol("tablePagerMock");

function loadState() {
  try {
    const saved = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));

    if (saved && typeof saved === "object" && saved.sessions && saved.drafts && saved.kitchen) return upgradeState(saved);
  } catch {
    // no saved state yet
  }

  return createState();
}

function decode(buffer, encoding) {
  switch ((encoding ?? "").toLowerCase()) {
    case "gzip":
      return zlib.gunzipSync(buffer);
    case "deflate":
      return zlib.inflateSync(buffer);
    case "br":
      return zlib.brotliDecompressSync(buffer);
    default:
      return buffer;
  }
}

function parseJson(buffer, encoding) {
  try {
    return JSON.parse(decode(buffer, encoding).toString("utf8"));
  } catch {
    return undefined;
  }
}

const ok = (status) => status >= 200 && status < 300;

const sessionToken = (match) => decodeURIComponent(match[1]);

export function createTablePagerMock({ backend, log = console.log }) {
  let state = loadState();
  let saveTimer = null;
  const menuLoads = new Map();

  const now = () => new Date().toISOString();

  const save = () => {
    if (saveTimer) return;

    saveTimer = setTimeout(() => {
      saveTimer = null;

      try {
        fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
      } catch (error) {
        log(`[mock] table pager: state not saved (${error.message})`);
      }
    }, 400);
  };

  const guard = (label, work) => {
    try {
      work();
      save();
    } catch (error) {
      log(`[mock] table pager: ${label} skipped (${error.message})`);
    }
  };

  const fetchJson = async (path) => {
    const response = await fetch(new URL(path, backend), { headers: { Accept: "application/json" } });

    if (!response.ok) throw new Error(`${path} → ${response.status}`);

    return response.json();
  };

  /*
   * The session's menu, once (names for the
   * lines the guest adds).
   */
  const ensureMenu = (apiBase, token) => {
    if (!needsMenu(state, token) || menuLoads.has(token)) return menuLoads.get(token) ?? Promise.resolve();

    const load = fetchJson(`${apiBase}public/qr/s/${encodeURIComponent(token)}/menu`)
      .then((data) => guard("menu", () => setMenu(state, token, data)))
      .catch((error) => log(`[mock] table pager: menu not loaded (${error.message})`))
      .finally(() => menuLoads.delete(token));

    menuLoads.set(token, load);

    return load;
  };

  const apiBaseOf = (url) => url.match(new RegExp(API))[0];

  const branchOf = (url) => new URL(url, "http://local").searchParams.get("branch_id");

  /*
   * ----------------------------------------
   * Calls the mock answers itself
   * ----------------------------------------
   */
  const readBody = (request) =>
    new Promise((resolve) => {
      const chunks = [];

      request.on("data", (chunk) => chunks.push(chunk));
      request.on("end", () => {
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
        } catch {
          resolve({});
        }
      });
      request.on("error", () => resolve({}));
    });

  const sendJson = (response, status, data) => {
    if (response.headersSent) return;

    const json = JSON.stringify(data);

    response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Content-Length": Buffer.byteLength(json), "Cache-Control": "no-store" });
    response.end(json);
  };

  const sendReply = (response, reply) => {
    if (response.headersSent) return;

    response.writeHead(reply.status, { "Content-Type": reply.contentType || "application/json; charset=utf-8", "Content-Length": Buffer.byteLength(reply.text), "Cache-Control": "no-store" });
    response.end(reply.text);
  };

  /*
   * The same call to the real server, with the
   * caller's own headers (sign-in, device,
   * language…).
   */
  const callBackend = async (request, method, path, body, extra = {}) => {
    const headers = {};

    for (const [name, value] of Object.entries(request.headers)) {
      if (value === undefined || HOP_HEADERS.has(name.toLowerCase())) continue;

      headers[name] = Array.isArray(value) ? value.join(", ") : value;
    }

    if (request.socket?.remoteAddress) headers["x-forwarded-for"] = request.socket.remoteAddress;
    if (body !== undefined) headers["content-type"] = "application/json";

    const reply = await fetch(new URL(path, backend), { method, headers: { ...headers, ...extra }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
    const raw = await reply.text();
    let data;

    try {
      data = raw ? JSON.parse(raw) : undefined;
    } catch {
      data = undefined;
    }

    return { status: reply.status, text: raw, data, contentType: reply.headers.get("content-type") };
  };

  /*
   * A step of opening the table: a failed real
   * call stops with its step name.
   */
  const need = async (step, pending) => {
    const reply = await pending;

    if (!ok(reply.status)) {
      const message = text(reply.data?.message) ?? (Array.isArray(reply.data?.message) ? reply.data.message.join(" ") : null) ?? `HTTP ${reply.status}`;

      throw new StepError(step, message, { status: reply.status, code: errorCodeOf(reply.data) });
    }

    return reply;
  };

  const idempotent = () => ({ "Idempotency-Key": randomUUID() });

  /*
   * Convert of a mock draft: open the dine-in
   * order on the table (or use the one the
   * waiter opened meanwhile), add the lines, send
   * them when asked. Progress is kept, so a retry
   * goes on where it stopped.
   */
  async function openTableFor(request, draft, sendToKitchen) {
    const apiBase = apiBaseOf(request.url);
    const branch = encodeURIComponent(draft.branch_id ?? "");
    let orderId = draft.mock_order_id;
    let orderNo = draft.order_no;

    if (!orderId) {
      const floor = await need("table", callBackend(request, "GET", `${apiBase}pos/tables/floor?branch_id=${branch}`));
      const table = findTable(floor.data, { tableId: draft.table_id, code: draft.table_code });

      if (!table) throw new StepError("table", `Table ${draft.table_code ?? draft.table_id ?? "?"} was not found on the branch floor.`);

      const open = openOrderOf(table);

      if (open) {
        ({ orderId, orderNo } = open);
      } else {
        const shifts = await callBackend(request, "GET", `${apiBase}work-periods?branch_id=${branch}&status=open&limit=100`);
        let terminalId = pickTerminal(ok(shifts.status) ? listOf(shifts.data) : [], []);

        if (!terminalId) {
          const terminals = await callBackend(request, "GET", `${apiBase}pos/terminals?branch_id=${branch}&status=active&limit=100`);

          terminalId = pickTerminal([], ok(terminals.status) ? listOf(terminals.data) : []);
        }

        if (!terminalId) throw new StepError("terminal", "No POS terminal with an open shift in this branch.");

        const key = randomUUID();
        const created = await need("order", callBackend(request, "POST", `${apiBase}pos/orders`, { terminal_id: terminalId, order_type: "dine_in", table_id: text(table.id), client_generated_id: key }, { "Idempotency-Key": key }));
        const box = created.data?.data && typeof created.data.data === "object" ? created.data.data : created.data;

        orderId = text(box?.id) ?? text(box?.order?.id) ?? text(box?.order_id);
        orderNo = text(box?.daily_no) ?? text(box?.order_no) ?? text(box?.order?.daily_no);

        if (!orderId) throw new StepError("order", "The order was created but its id was not in the reply.");
      }

      draft.mock_order_id = orderId;
      draft.order_no = orderNo ?? draft.order_no;
      draft.lines_done = 0;
      save();
    }

    const bodies = orderLineBodies(draft);

    for (let index = draft.lines_done ?? 0; index < bodies.length; index += 1) {
      await need("lines", callBackend(request, "POST", `${apiBase}pos/orders/${encodeURIComponent(orderId)}/lines`, bodies[index], idempotent()));
      draft.lines_done = index + 1;
      save();
    }

    if (sendToKitchen) await need("send", callBackend(request, "POST", `${apiBase}pos/orders/${encodeURIComponent(orderId)}/actions/send`, {}, idempotent()));

    markMockConverted(state, draft.id, { orderId, orderNo, sendToKitchen }, now());
    save();

    return { id: draft.id, status: "converted", order_id: orderId, order_no: orderNo ?? null, order: { id: orderId, daily_no: orderNo ?? null } };
  }

  const ORDERING_DISABLED = { code: "QR_ORDERING_DISABLED", message: "Ordering from the table QR is turned off in this branch. Call the waiter." };

  const notOccupied = (reply) => reply.status === 409 && errorCodeOf(reply.data) === "QR_TABLE_NOT_OCCUPIED";

  /*
   * /__mock/card — the card reader simulator
   * (kiosk-card-reader.mjs).
   */
  function handleCardReader(request, response) {
    const path = new URL(request.url ?? "", "http://local").pathname.replace(/\/+$/, "");

    if (request.method === "GET" && path === "/__mock/card") {
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Content-Length": Buffer.byteLength(CARD_READER_PAGE), "Cache-Control": "no-store" });
      response.end(CARD_READER_PAGE);

      return;
    }

    if (request.method === "GET" && path === "/__mock/card/state") return sendJson(response, 200, inspectCard(state));

    const action = path.match(/^\/__mock\/card\/([^/]+)\/(approve|decline)$/);

    if (request.method === "POST" && action) {
      const entry = decideCard(state, decodeURIComponent(action[1]), action[2]);

      if (!entry) return sendJson(response, 409, { code: "CARD_NOT_WAITING" });

      save();
      log(`[mock] card reader: #${entry.order_no ?? entry.id} ${entry.decision}`);

      return sendJson(response, 200, { id: entry.id, decision: entry.decision });
    }

    return sendJson(response, 404, { code: "NOT_FOUND" });
  }

  /*
   * /__mock/print — the receipt printer
   * simulator (kiosk-print-state.mjs).
   */
  async function handlePrinter(request, response) {
    const path = new URL(request.url ?? "", "http://local").pathname.replace(/\/+$/, "");

    if (request.method === "GET" && path === "/__mock/print") {
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Content-Length": Buffer.byteLength(PRINTER_PAGE), "Cache-Control": "no-store" });
      response.end(PRINTER_PAGE);

      return;
    }

    if (request.method === "GET" && path === "/__mock/print/state") {
      const data = inspectPrint(state, now());

      save();

      return sendJson(response, 200, data);
    }

    if (request.method === "POST" && path === "/__mock/print/fault") {
      const body = await readBody(request);
      const fault = setFault(state, body?.fault);

      save();
      log(`[mock] printer: ${fault ?? "online"}`);

      return sendJson(response, 200, { fault });
    }

    const retry = path.match(/^\/__mock\/print\/jobs\/([^/]+)\/retry$/);

    if (request.method === "POST" && retry) {
      const job = retryJob(state, decodeURIComponent(retry[1]), now());

      if (!job) return sendJson(response, 409, { code: "PRINT_JOB_NOT_FAILED" });

      save();

      return sendJson(response, 200, { id: job.id, status: job.status });
    }

    return sendJson(response, 404, { code: "NOT_FOUND" });
  }

  async function runLocal(kind, match, request, response) {
    const url = request.url ?? "";
    const body = await readBody(request);

    switch (kind) {
      case "geocode": {
        const reply = await geocodeReply(url);

        log(`[mock] geocode → ${reply.status} ${reply.data?.items?.length ?? reply.data?.code}`);

        return sendJson(response, reply.status, reply.data);
      }

      case "checkout": {
        const plan = checkoutPlan(body);

        if (plan.reply) {
          log(`[mock] online payment → ${plan.reply.status} declined (simulator)`);

          return sendJson(response, plan.reply.status, plan.reply.data);
        }

        const reply = await callBackend(request, "POST", url, plan.forward);

        if (plan.paid && reply.status >= 200 && reply.status < 300 && reply.data !== undefined) {
          recordPaid(state, reply.data, now());
          save();
          log("[mock] online payment → approved (simulator), order paid");

          return sendJson(response, reply.status, enrichDirectOrders(state, reply.data) ?? reply.data);
        }

        return sendReply(response, reply);
      }

      case "bookingMessageGet": {
        const reply = messageReply(state, new URL(url, "http://local").searchParams.get("branch_id"));

        return sendJson(response, reply.status, reply.data);
      }

      case "bookingMessagePut": {
        const reply = saveMessage(state, new URL(url, "http://local").searchParams.get("branch_id"), body, now());

        if (reply.status === 200) save();

        return sendJson(response, reply.status, reply.data);
      }

      case "onlineAccept": {
        const reply = acceptOnline(state, decodeURIComponent(match[1]), body, now());

        save();
        log(`[mock] online order accepted → ${reply.status} ${reply.data?.pos_order_id ?? reply.data?.code ?? ""}`);

        return sendJson(response, reply.status, reply.data);
      }

      case "mapLink": {
        const reply = await mapLinkReply(body);

        log(`[mock] map link → ${reply.status} ${reply.data?.code ?? `${reply.data.latitude},${reply.data.longitude}`}`);

        return sendJson(response, reply.status, reply.data);
      }

      case "cardCancel": {
        const reply = cancelHeldCard(state, decodeURIComponent(match[1]));

        if (!reply) return sendJson(response, 409, { code: "KIOSK_ORDER_NOT_AWAITING_PAYMENT" });

        save();
        log(`[mock] card reader: #${reply.order_no ?? ""} cancelled on the kiosk`);

        return sendJson(response, 200, reply);
      }

      case "cardRetry": {
        const reply = retryHeldCard(state, decodeURIComponent(match[1]), body?.payment);

        if (!reply) return sendJson(response, 409, { code: "KIOSK_ORDER_NOT_AWAITING_PAYMENT" });

        const printed = enrichKioskOrderReply(state, reply, { now: now() });

        save();

        return sendJson(response, 200, printed ?? reply);
      }

      case "printerCreate":
      case "printerPatch": {
        const id = kind === "printerPatch" ? decodeURIComponent(match[1]) : null;
        const split = splitPrinterBody(body);
        const key = request.headers["idempotency-key"];
        const reply = await callBackend(request, kind === "printerPatch" ? "PATCH" : "POST", url, split.body, key ? { "Idempotency-Key": String(key) } : {});

        if (!ok(reply.status) || reply.data === undefined) return sendReply(response, reply);

        guard("printer", () => recordPrinterSave(state, reply.data, split.kiosk, now(), id, split.link));

        return sendJson(response, reply.status, rewritePrinterReply(state, reply.data) ?? reply.data);
      }

      case "deviceSettingsGet":
        return sendJson(response, 200, deviceSettingsReply(state, branchOf(url)));

      case "deviceSettingsPut": {
        const result = saveDeviceSettings(state, body);

        if (result.error) return sendJson(response, 422, { code: "PRINTER_DEVICE_SETTINGS_INVALID", message: result.error });

        save();

        return sendJson(response, 200, result.reply);
      }

      case "layoutGet":
        return sendJson(response, 200, layoutReply(state, decodeURIComponent(match[1])));

      case "assignmentsGet":
        return sendJson(response, 200, assignmentsReply(state, decodeURIComponent(match[1])));

      case "layoutPut":
      case "assignmentsPut":
      case "testReceipt": {
        const id = decodeURIComponent(match[1]);
        const work = kind === "layoutPut" ? saveLayout : kind === "assignmentsPut" ? saveAssignments : testReceipt;
        const result = work(state, id, body, now());

        if (result.error) return sendJson(response, 422, { code: kind === "assignmentsPut" ? "PRINTER_ASSIGNMENT_INVALID" : "PRINT_LAYOUT_INVALID", message: result.error });

        save();
        if (kind === "testReceipt") log(`[mock] printer: test receipt on ${id} ${result.reply.status}`);

        return sendJson(response, 200, result.reply);
      }

      case "printerTest": {
        const fault = testFault(state);

        return fault ? sendJson(response, 422, fault) : sendJson(response, 409, { code: "MOCK_PRINTER_ONLINE" });
      }

      case "settingsPut": {
        const branchId = branchOf(url);
        const { rest, patch, error } = splitSettingsBody(body);

        if (error) return sendJson(response, 400, { code: "VALIDATION_ERROR", message: error });

        const reply = await callBackend(request, "PUT", url, rest);

        if (!ok(reply.status)) return sendReply(response, reply);

        guard("settings", () => saveSettings(state, branchId, patch));

        return sendJson(response, reply.status, withSettings(reply.data ?? {}, settingsFor(state, branchId)) ?? reply.data ?? {});
      }

      case "draftItem":
      case "draftSubmit": {
        const token = sessionToken(match);
        const mode = guestMode(state, token);

        if (mode?.table_qr_mode === "menu_and_call") return sendJson(response, 403, ORDERING_DISABLED);

        const plan = { kind, match, url, body };

        if (kind === "draftItem") {
          if (!hasMockPending(state, token)) {
            const reply = await callBackend(request, "POST", url, body);

            if (!notOccupied(reply)) {
              sendReply(response, reply);
              await observe(plan, reply.status, reply.data);

              return undefined;
            }
          }

          await ensureMenu(apiBaseOf(url), token);

          let open = null;

          guard("mock line", () => {
            open = addMockLine(state, token, body);
          });

          return open ? sendJson(response, 201, open) : sendJson(response, 400, { code: "VALIDATION_ERROR", message: "item_id is required" });
        }

        if (!hasMockPending(state, token)) {
          const reply = await callBackend(request, "POST", url, body);

          sendReply(response, reply);
          await observe(plan, reply.status, reply.data);

          return undefined;
        }

        await ensureMenu(apiBaseOf(url), token);

        let draft = null;

        guard("mock submit", () => {
          draft = submitMockDraft(state, token, body, now(), `${MOCK_ID_PREFIX}${randomUUID()}`);
        });

        if (draft) log(`[mock] table pager: empty-table draft ${draft.id} kept for table ${draft.table_code ?? "?"}`);

        return draft ? sendJson(response, 201, submitReply(draft)) : sendJson(response, 422, { code: "QR_DRAFT_EMPTY", message: "The draft is empty." });
      }

      case "mockConvert": {
        const draft = state.drafts[decodeURIComponent(match[1])];

        if (!draft?.mock) return sendJson(response, 404, { code: "QR_DRAFT_NOT_FOUND", message: "Draft not found." });
        if (draft.status !== "submitted") return sendJson(response, 409, { code: "QR_DRAFT_NOT_PENDING", message: `The draft is already ${draft.status}.` });

        try {
          const result = await openTableFor(request, draft, body?.send_to_kitchen === true);

          log(`[mock] table pager: ${draft.id} → order ${result.order_id}`);

          return sendJson(response, 200, result);
        } catch (error) {
          const step = error instanceof StepError ? error.step : "unknown";

          log(`[mock] table pager: opening the table failed at ${step} (${error.message})`);
          save();

          return sendJson(response, 409, { code: "MOCK_OPEN_TABLE_FAILED", message: `Dev mock: opening table ${draft.table_code ?? ""} failed at "${step}": ${error.message}`, step, cause: error instanceof StepError ? error.cause : null });
        }
      }

      case "mockReject": {
        const draft = state.drafts[decodeURIComponent(match[1])];

        if (!draft?.mock) return sendJson(response, 404, { code: "QR_DRAFT_NOT_FOUND", message: "Draft not found." });
        if (draft.status !== "submitted") return sendJson(response, 409, { code: "QR_DRAFT_NOT_PENDING", message: `The draft is already ${draft.status}.` });

        guard("mock reject", () => markMockRejected(state, draft.id, body?.reason));

        return sendJson(response, 200, { id: draft.id, status: "rejected", reject_reason: draft.reject_reason });
      }

      default:
        return sendJson(response, 404, { code: "NOT_FOUND" });
    }
  }

  /*
   * A watched reply the mock changes before the
   * app gets it (null = unchanged).
   */
  function transform(plan, data) {
    const at = now();

    switch (plan.kind) {
      case "tableSession": {
        const token = text(data?.session_token) ?? text(data?.data?.session_token);

        return token ? guestView(state, token, data) : null;
      }

      case "sessionState": {
        const token = sessionToken(plan.match);
        let next = data;
        let changed = false;
        const step = (result) => {
          if (result) {
            next = result;
            changed = true;
          }
        };

        step(guestView(state, token, next));
        step(withMockSentRows(next, mockSentRows(state, token)));
        step(enrichSessionReply(state, token, next, at));

        return changed ? next : null;
      }

      case "qrSettings": {
        const branchId = branchOf(plan.url);

        return branchId ? withSettings(data, settingsFor(state, branchId)) : null;
      }

      case "waiterDrafts":
        return withWaiterRows(data, mockWaiterRows(state, branchOf(plan.url)));

      case "kioskOrder": {
        // the card hold first: a held reply never shows a receipt
        const held = holdCardReply(state, data, at);
        const shown = held ?? data;
        const box = shown && typeof shown === "object" && shown.data && typeof shown.data === "object" ? shown.data : shown;
        const printed = enrichKioskOrderReply(state, shown, { now: at, cardApproved: cardOf(state)[text(box?.id) ?? ""]?.decision === "approved" });

        return printed ?? held;
      }

      case "kioskSetup":
        return enrichSetupReply(state, data);

      case "posInvoice":
        return enrichInvoiceReply(state, data);

      case "posReprint":
        return enrichReprintReply(state, data);

      case "einvoiceQr": {
        const query = new URL(plan.url, "http://local").searchParams;

        return query.get("source_type") === "pos_invoice" ? enrichQrReply(state, query.get("source_id"), data) : null;
      }

      case "printers":
        return rewritePrinterReply(state, data);

      case "tracker":
        return enrichTrackerReply(state, sessionToken(plan.match), data, at);

      case "directOrders":
        return enrichDirectOrders(state, data);

      case "availability":
        return enrichAvailability(state, new URL(plan.url, "http://local").searchParams.get("branch_code"), data);

      case "directTrack":
        return enrichTrack(state, decodeURIComponent(plan.match[1]), data);

      case "board":
        return enrichBoardReply(state, new URL(plan.url, "http://local").searchParams.get("branch"), data, at);

      default:
        return null;
    }
  }

  /*
   * ----------------------------------------
   * After a watched reply arrived
   * ----------------------------------------
   */
  async function observe(plan, status, data) {
    if (!ok(status) || data === undefined) return;

    const { kind, match, body, url } = plan;
    const at = now();

    switch (kind) {
      case "tableSession": {
        const token = typeof data?.session_token === "string" ? data.session_token : data?.data?.session_token;

        if (typeof token === "string") guard("session", () => recordSession(state, token, data));

        break;
      }

      case "draftItem": {
        const token = sessionToken(match);

        await ensureMenu(apiBaseOf(url), token);
        guard("draft item", () => recordDraftItem(state, token, body, data));

        break;
      }

      case "draftLine":
        guard("draft line", () => recordDraftLines(state, sessionToken(match), data));

        break;

      case "draftSubmit": {
        const token = sessionToken(match);

        await ensureMenu(apiBaseOf(url), token);
        guard("submit", () => freezeBatch(state, token, at));

        try {
          const fresh = await fetchJson(`${apiBaseOf(url)}public/qr/s/${encodeURIComponent(token)}`);
          const box = fresh?.data && !Array.isArray(fresh.data) && typeof fresh.data === "object" ? fresh.data : fresh;

          guard("bind", () => {
            recordSession(state, token, box);
            bindBatches(state, token, box?.sent_drafts);
          });
        } catch (error) {
          log(`[mock] table pager: draft id not read yet (${error.message}); bound on the next poll`);
        }

        break;
      }

      case "waiterDrafts":
        guard("waiter drafts", () => recordWaiterDrafts(state, data));

        break;

      case "convert":
        guard("convert", () => recordConvert(state, decodeURIComponent(match[1]), body?.send_to_kitchen === true, data, at));

        break;

      case "reject":
        guard("reject", () => recordReject(state, decodeURIComponent(match[1])));

        break;

      case "orderSend":
        guard("order send", () => recordOrderSent(state, decodeURIComponent(match[1]), at));

        break;

      case "kdsTickets":
        guard("kitchen", () => recordTickets(state, data, at));
        guard("kitchen orders", () => learnKitchenOrders(state, data, branchOf(url), at));

        break;

      case "kdsAction":
        guard("kitchen action", () => recordItemAction(state, decodeURIComponent(match[1]), data, at));

        break;

      case "kioskOrder":
        guard("kiosk order", () => recordKioskOrder(state, data, at, body));

        break;

      case "kioskSetup":
        guard("kiosk menu", () => recordKioskSetup(state, data));

        break;

      case "einvoiceCountries":
        guard("e-invoicing", () => recordEinvoiceCountries(state, data, at));

        break;

      case "bookingSettings":
        guard("booking rules", () => recordBookingSettings(state, new URL(url, "http://local").searchParams.get("branch_id"), data, body));

        break;

      case "publicMenu":
        guard("branch code", () => recordBranchCode(state, data));

        break;

      case "einvoiceSettings":
        guard("e-invoicing", () => recordEinvoiceSettings(state, decodeURIComponent(match[1]), data, body, at));

        break;

      case "posInvoice":
      case "posReprint":
        guard("invoice", () => rememberInvoice(state, data));

        break;

      case "staffKioskOrders":
        guard("kiosk list", () => recordStaffKioskOrders(state, data, branchOf(url), at));

        break;

      case "posTracker":
        guard("receipt tracker", () => recordPosTracker(state, text(body?.order_id), data, at));

        break;

      case "posTrackerByOrder":
        guard("receipt tracker", () => recordPosTracker(state, decodeURIComponent(match[1]), data, at));

        break;

      default:
        break;
    }
  }

  /*
   * `kds` stream events carry the same JSON as
   * GET /kds/tickets.
   */
  function watchStream(proxyRes, url) {
    let pending = "";
    const decoder = new StringDecoder("utf8");

    proxyRes.on("data", (chunk) => {
      pending += typeof chunk === "string" ? chunk : decoder.write(chunk);

      const events = pending.split(/\r?\n\r?\n/);

      pending = events.pop() ?? "";

      for (const event of events) {
        let name = "message";
        const lines = [];

        for (const line of event.split(/\r?\n/)) {
          if (line.startsWith("event:")) name = line.slice(6).trim();
          else if (line.startsWith("data:")) lines.push(line.slice(5).replace(/^ /, ""));
        }

        if ((name !== "kds" && name !== "message") || !lines.length) continue;

        try {
          const data = JSON.parse(lines.join("\n"));

          guard("kitchen stream", () => {
            recordTickets(state, data, now());
            learnKitchenOrders(state, data, branchOf(url), now());
          });
        } catch {
          // not JSON: ignore
        }
      }

      if (pending.length > 2_000_000) pending = "";
    });
  }

  /*
   * ----------------------------------------
   * Gateway hooks
   * ----------------------------------------
   */
  return {
    /*
     * GET /__mock/pager → the state; and the
     * calls the mock answers itself (true =
     * answered here, don't proxy).
     */
    handleLocal(request, response) {
      const url = request.url ?? "";
      const local = LOCAL_ROUTES.find((entry) => entry.method === request.method && entry.pattern.test(url));

      if (local) {
        const match = url.match(local.pattern);

        const ours = local.when
          ? local.when(state, match)
          : local.card
            ? (local.card === "held" ? isHeld : isHeldDecline)(state, decodeURIComponent(match[1]))
            : !local.session || mockHandlesOrdering(state, sessionToken(match));

        if (ours) {
          runLocal(local.kind, match, request, response).catch((error) => {
            log(`[mock] table pager: ${local.kind} failed (${error.message})`);
            sendJson(response, 502, { error: "DEV_GATEWAY_TARGET_UNAVAILABLE", message: error.message });
          });

          return true;
        }
      }

      if (url.startsWith("/__mock/card")) {
        handleCardReader(request, response);

        return true;
      }

      if (url.startsWith("/__mock/print")) {
        handlePrinter(request, response).catch((error) => sendJson(response, 500, { code: "MOCK_FAILED", message: error.message }));

        return true;
      }

      if (!url.startsWith("/__mock/pager")) return false;

      if (new URL(request.url, "http://local").searchParams.get("reset") === "1") {
        state = createState();
        save();
      }

      const json = JSON.stringify({ kiosk: inspectKiosk(state, now()), print: inspectPrint(state, now()), einvoice: inspectEinvoice(state), ...inspect(state) }, null, 2);

      response.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Content-Length": Buffer.byteLength(json), "Cache-Control": "no-store" });
      response.end(json);

      return true;
    },

    /*
     * Before proxying: is this call watched?
     * Returns { selfHandleResponse } for the
     * proxy, or null.
     */
    prepare(request) {
      const url = request.url ?? "";
      const route = ROUTES.find((entry) => entry.method === request.method && entry.pattern.test(url));

      if (!route) return null;

      const plan = { kind: route.kind, match: url.match(route.pattern), url, body: undefined, enrich: route.enrich === true, stream: route.stream === true };

      /*
       * Plain replies (no gzip) so they can be
       * read; the apps don't care.
       */
      if (!plan.stream) delete request.headers["accept-encoding"];

      /*
       * A 304 would make the browser reuse a
       * reply without the mock's fields.
       */
      if (plan.enrich) {
        delete request.headers["if-none-match"];
        delete request.headers["if-modified-since"];
      }

      if (route.body) {
        const chunks = [];

        request.on("data", (chunk) => chunks.push(chunk));
        request.on("end", () => {
          try {
            plan.body = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
          } catch {
            plan.body = {};
          }
        });
      }

      request[MARK] = plan;

      return { selfHandleResponse: plan.enrich };
    },

    /*
     * The backend answered a watched call.
     */
    onProxyRes(proxyRes, request, response) {
      const plan = request[MARK];

      if (!plan) return;

      if (plan.stream) {
        if (ok(proxyRes.statusCode ?? 0)) watchStream(proxyRes, plan.url);

        return;
      }

      const chunks = [];

      proxyRes.on("data", (chunk) => chunks.push(chunk));

      proxyRes.on("error", () => {
        if (plan.enrich && !response.headersSent) {
          response.writeHead(502, { "Content-Type": "application/json" });
          response.end(JSON.stringify({ error: "DEV_GATEWAY_TARGET_UNAVAILABLE" }));
        }
      });

      proxyRes.on("end", () => {
        const raw = Buffer.concat(chunks);
        const status = proxyRes.statusCode ?? 0;
        const encoding = proxyRes.headers["content-encoding"];

        if (!plan.enrich) {
          void observe(plan, status, parseJson(raw, encoding)).catch((error) => log(`[mock] table pager: ${plan.kind} skipped (${error.message})`));

          return;
        }

        /*
         * Session / settings / drafts replies —
         * enrich, or pass through untouched.
         */
        let out = raw;
        let enriched = false;

        if (ok(status)) {
          const data = parseJson(raw, encoding);

          if (data !== undefined) {
            void observe(plan, status, data).catch((error) => log(`[mock] table pager: ${plan.kind} skipped (${error.message})`));

            try {
              const next = transform(plan, data);

              if (next) {
                out = Buffer.from(JSON.stringify(next), "utf8");
                enriched = true;
                save();
              }
            } catch (error) {
              log(`[mock] table pager: reply passed through (${error.message})`);
            }
          }
        }

        const headers = { ...proxyRes.headers };

        delete headers["transfer-encoding"];
        delete headers.connection;

        if (enriched) {
          delete headers["content-encoding"];
          delete headers.etag;
          headers["content-type"] = "application/json; charset=utf-8";
        }

        headers["content-length"] = String(out.length);

        if (response.headersSent) return;

        response.writeHead(status, proxyRes.statusMessage, headers);
        response.end(out);
      });
    },
  };
}
