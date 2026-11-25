/*
 * ==========================================
 * ONLINE ORDERS ACCEPTED AT THE POS — DEV MOCK
 * ==========================================
 *
 * The restaurant wants an online order to land
 * on the branch's POS, ring there, and be
 * recorded under the cashier who accepts it and
 * sends it to the kitchen — not under a fixed
 * "service employee" (the server's auto push
 * needs pos_user_id and fails without it:
 * DRC_POS_NOT_CONFIGURED).
 *
 * Until the server does it (proposed
 * POST /pos/online-orders/:id/accept, see
 * docs/backend-requests), the POS builds the POS
 * order itself as the cashier (create + lines +
 * send) and tells the gateway which POS order it
 * became:
 *
 *   POST /api/v1/direct/orders/:id/accept
 *     { pos_order_id, terminal_id }
 *     → 200 { id, status: "accepted", pos_order_id }
 *     → 409 DRC_ORDER_ALREADY_ACCEPTED (another
 *       POS took it first)
 *
 * Every direct-order reply (staff list / detail,
 * the guest's order and its tracking link) then
 * shows the link and a status from the kitchen
 * board the gateway already watches:
 * accepted → preparing → ready → completed.
 *
 * state.online = { [directOrderId]: { pos_order_id,
 *   terminal_id, accepted_at, tracker_token } }
 */
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const text = (value) => (typeof value === "string" && value.trim() ? value.trim() : typeof value === "number" ? String(value) : null);
const unwrap = (data) => (isObject(data) && isObject(data.data) ? data.data : data);
const rewrap = (data, box) => (isObject(data) && isObject(data.data) ? { ...data, data: box } : box);

const FINAL = ["cancelled", "rejected", "completed", "payment_failed"];

export function onlineOf(state) {
  if (!isObject(state.online)) state.online = {};

  return state.online;
}

export function acceptOnline(state, directId, body, now) {
  const id = text(directId);
  const posOrderId = text(body?.pos_order_id);

  if (!id || !posOrderId) return { status: 422, data: { code: "VALIDATION_FAILED", message: "pos_order_id is required" } };

  const kept = onlineOf(state)[id];

  if (kept && kept.pos_order_id !== posOrderId) return { status: 409, data: { code: "DRC_ORDER_ALREADY_ACCEPTED", pos_order_id: kept.pos_order_id } };

  onlineOf(state)[id] = { pos_order_id: posOrderId, terminal_id: text(body?.terminal_id), accepted_at: kept?.accepted_at ?? now, tracker_token: kept?.tracker_token ?? null };

  return { status: 200, data: { id, status: "accepted", pos_order_id: posOrderId } };
}

/*
 * The guest-facing status from the POS order's
 * kitchen items (null = nothing to add).
 */
export function linkedStatus(state, entry) {
  const items = Object.values(state.kitchen ?? {}).filter((item) => isObject(item) && item.order_id === entry.pos_order_id && item.status !== "voided");

  if (!items.length) return "accepted";
  if (items.every((item) => item.status === "bumped")) return "completed";
  if (items.every((item) => item.status === "ready" || item.status === "bumped")) return "ready";

  return "preparing";
}

function withLink(state, row) {
  if (!isObject(row)) return null;

  const id = text(row.id);
  const entry = id ? onlineOf(state)[id] : null;

  if (!entry) return null;
  if (text(row.tracker_token)) entry.tracker_token = text(row.tracker_token);

  const status = FINAL.includes(row.status) ? row.status : linkedStatus(state, entry);

  return { ...row, status, pos_order_id: row.pos_order_id ?? entry.pos_order_id, pos_error: null, accepted_at: entry.accepted_at };
}

// GET /direct/orders (list) and /direct/orders/:id, /public/direct/orders/:id
export function enrichDirectOrders(state, data) {
  const linked = enrichLinks(state, data);
  const paid = enrichPaid(state, linked ?? data);

  return paid ?? linked;
}

function enrichLinks(state, data) {
  const box = unwrap(data);

  if (isObject(box) && Array.isArray(box.items)) {
    let changed = false;
    const items = box.items.map((row) => {
      const next = withLink(state, row);

      if (next) changed = true;

      return next ?? row;
    });

    return changed ? rewrap(data, { ...box, items }) : null;
  }

  const one = withLink(state, box);

  return one ? rewrap(data, one) : null;
}

// GET /public/direct/orders/track/:token → { status, ... }
export function enrichTrack(state, token, data) {
  const box = unwrap(data);
  const entry = Object.values(onlineOf(state)).find((row) => row.tracker_token && row.tracker_token === text(token));

  if (!entry || !isObject(box) || FINAL.includes(box.status)) return null;

  return rewrap(data, { ...box, status: linkedStatus(state, entry) });
}

/*
 * ------------------------------------------
 * Online card payment (until the server's gateway works)
 * ------------------------------------------
 * The server's gateway answers every token with
 * DRC_PAYMENT_DECLINED reason "gateway_error",
 * so the bank simulator's answer is honoured
 * here:
 * - tok_declined → 422 DRC_PAYMENT_DECLINED
 *   (card_declined), nothing reaches the server;
 * - tok_success → the server makes the order
 *   (as cash, the only way it can now) and every
 *   reply shows it paid online;
 * - any other token → the server, untouched.
 */
export const MOCK_TOKENS = { approve: "tok_success", decline: "tok_declined" };

export function checkoutPlan(body) {
  if (!isObject(body) || body.payment_method !== "online") return { forward: body };

  if (body.payment_token === MOCK_TOKENS.decline) {
    return { reply: { status: 422, data: { code: "DRC_PAYMENT_DECLINED", message: "The payment was declined. Try another card or pay on delivery.", reason: "card_declined" } } };
  }

  if (body.payment_token === MOCK_TOKENS.approve) {
    const { payment_token: _token, ...rest } = body;

    return { forward: { ...rest, payment_method: "cod" }, paid: true };
  }

  return { forward: body };
}

function paidOf(state) {
  if (!isObject(state.paidOnline)) state.paidOnline = {};

  return state.paidOnline;
}

export function recordPaid(state, data, now) {
  const box = unwrap(data);
  const id = text(box?.id) ?? text(box?.order?.id);

  if (id) paidOf(state)[id] = { paid_at: now };
}

const asPaid = (state, row) => {
  const id = isObject(row) ? text(row.id) : null;
  const paid = id ? paidOf(state)[id] : null;

  return paid ? { ...row, payment_method: "online", payment_status: "paid", paid_at: row.paid_at ?? paid.paid_at } : null;
};

export function enrichPaid(state, data) {
  const box = unwrap(data);

  if (isObject(box) && Array.isArray(box.items)) {
    let changed = false;
    const items = box.items.map((row) => {
      const next = asPaid(state, row);

      if (next) changed = true;

      return next ?? row;
    });

    return changed ? rewrap(data, { ...box, items }) : null;
  }

  if (isObject(box) && isObject(box.order)) {
    const order = asPaid(state, box.order);

    return order ? rewrap(data, { ...box, order }) : null;
  }

  const one = asPaid(state, box);

  return one ? rewrap(data, one) : null;
}
