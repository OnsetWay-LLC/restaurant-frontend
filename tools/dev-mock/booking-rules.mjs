/*
 * ==========================================
 * TABLE BOOKING RULES ON THE BOOKING LINK — DEV MOCK
 * ==========================================
 *
 * The owner sets, per branch, the largest party
 * and how many days ahead guests may book
 * (/direct/reservation-settings). The server
 * applies them, but its public availability
 * reply doesn't say them, so the booking page
 * can't size its "+" button or its list of days.
 * Until it does (docs/backend-requests), the
 * gateway learns them from the staff screens and
 * adds them to the availability reply:
 *   max_party_size, advance_days, min_notice_minutes
 *
 * The branch id ↔ code comes from the public menu
 * reply the booking page loads first.
 *
 * state.bookingRules = { byBranch: { [branchId]:
 *   settings }, codes: { [code]: branchId } }
 */
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const text = (value) => (typeof value === "string" && value.trim() ? value.trim() : null);
const unwrap = (data) => (isObject(data) && isObject(data.data) ? data.data : data);
const rewrap = (data, box) => (isObject(data) && isObject(data.data) ? { ...data, data: box } : box);
const FIELDS = ["max_party_size", "advance_days", "min_notice_minutes"];

function rulesOf(state) {
  if (!isObject(state.bookingRules)) state.bookingRules = {};

  const box = state.bookingRules;

  if (!isObject(box.byBranch)) box.byBranch = {};
  if (!isObject(box.codes)) box.codes = {};

  return box;
}

// GET (reply) / PUT (reply, else the body) /direct/reservation-settings?branch_id=
export function recordBookingSettings(state, branchId, data, body) {
  const id = text(branchId);

  if (!id) return;

  const reply = unwrap(data);
  const source = isObject(reply) && FIELDS.some((key) => reply[key] !== undefined) ? reply : isObject(body) ? body : null;

  if (!source) return;

  const kept = rulesOf(state).byBranch[id] ?? {};

  for (const key of FIELDS) {
    const value = Number(source[key]);

    if (source[key] !== undefined && Number.isFinite(value) && value >= 0) kept[key] = Math.round(value);
  }

  rulesOf(state).byBranch[id] = kept;
}

// GET /public/menu/:code → { branch: { id, code } }
export function recordBranchCode(state, data) {
  const branch = unwrap(data)?.branch;
  const id = text(branch?.id);
  const code = text(branch?.code);

  if (id && code) rulesOf(state).codes[code] = id;
}

// GET /public/direct/reservations/availability?branch_code=
export function enrichAvailability(state, branchCode, data) {
  const box = unwrap(data);
  const id = rulesOf(state).codes[text(branchCode) ?? ""];
  const rules = id ? rulesOf(state).byBranch[id] : null;

  if (!isObject(box) || !rules) return null;

  const extra = Object.fromEntries(FIELDS.filter((key) => box[key] === undefined && rules[key] !== undefined).map((key) => [key, rules[key]]));

  return Object.keys(extra).length ? rewrap(data, { ...box, ...extra }) : null;
}

/*
 * ------------------------------------------
 * The branch's WhatsApp confirmation message
 * ------------------------------------------
 * Proposed GET/PUT /direct/reservation-message
 * ?branch_id= { template, language } — the
 * server has no field for it yet.
 */
const MESSAGE_MAX = 1000;

function messagesOf(state) {
  if (!isObject(state.bookingMessages)) state.bookingMessages = {};

  return state.bookingMessages;
}

export function messageReply(state, branchId) {
  const id = text(branchId);

  if (!id) return { status: 422, data: { code: "VALIDATION_FAILED", message: "branch_id is required" } };

  const kept = messagesOf(state)[id];

  return { status: 200, data: { branch_id: id, template: kept?.template ?? "", language: kept?.language ?? null, updated_at: kept?.updated_at ?? null } };
}

export function saveMessage(state, branchId, body, now) {
  const id = text(branchId);

  if (!id) return { status: 422, data: { code: "VALIDATION_FAILED", message: "branch_id is required" } };
  if (!isObject(body) || typeof body.template !== "string") return { status: 422, data: { code: "VALIDATION_FAILED", message: "template must be text" } };
  if (body.template.length > MESSAGE_MAX) return { status: 422, data: { code: "VALIDATION_FAILED", message: `template is longer than ${MESSAGE_MAX}` } };

  messagesOf(state)[id] = { template: body.template.trim(), language: text(body.language), updated_at: now };

  return messageReply(state, id);
}
