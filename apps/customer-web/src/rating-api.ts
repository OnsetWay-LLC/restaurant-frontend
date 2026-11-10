import {
  getApiClient,
  toApiError,
} from "@onsetway/api-client";

import {
  deviceId,
} from "./guest-api";

/*
 * ==========================================
 * GUEST RATING (N4 RTG §2.1) — public
 * ==========================================
 *
 * Opened from the QR / link on the receipt
 * (`token`) or from the table's QR session.
 * One rating per bill; branch, waiter and time
 * are set by the server.
 */
export type RatingSource = { kind: "token"; token: string } | { kind: "qr"; session: string };

export interface RatingForm {
  orderNo: string | null;
  branchName: string | null;
  businessDate: string | null;
  waiterVisible: boolean;
  items: { id: string; name: string; quantity: number }[];
  expiresAt: string | null;
  commentMax: number;
}

export const AXES = ["food", "service", "ambiance", "waiter"] as const;

export type Axis = (typeof AXES)[number];

export interface RatingDraft {
  overall: number;
  axes: Partial<Record<Axis, number>>;
  comment: string;
  name: string;
  phone: string;
  email: string;
  items: Record<string, number>;
  itemComments: Record<string, string>;
}

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : typeof value === "number" ? String(value) : null);

export function readForm(data: unknown): RatingForm {
  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const items = Array.isArray(box.items) ? (box.items as Record<string, unknown>[]) : [];
  const max = Number(box.comment_max);

  return {
    orderNo: text(box.order_no),
    branchName: text(box.branch_name),
    businessDate: text(box.business_date),
    waiterVisible: box.waiter_visible === true,
    items: items.flatMap((row) => {
      const id = text(row.item_id);
      const name = text(row.name);
      const quantity = Number(row.quantity);

      return id && name ? [{ id, name, quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 1 }] : [];
    }),
    expiresAt: text(box.expires_at),
    commentMax: Number.isFinite(max) && max > 0 ? max : 1000,
  };
}

const PHONE = /^\+?[0-9]{7,15}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type DraftProblem = "overall" | "phone" | "email" | "comment";

export function draftProblems(draft: RatingDraft, form: Pick<RatingForm, "commentMax">): DraftProblem[] {
  const problems: DraftProblem[] = [];
  const phone = draft.phone.replace(/[\s-]/g, "");

  if (draft.overall < 1 || draft.overall > 5) problems.push("overall");
  if (phone && !PHONE.test(phone)) problems.push("phone");
  if (draft.email.trim() && !EMAIL.test(draft.email.trim())) problems.push("email");
  if (draft.comment.length > form.commentMax) problems.push("comment");

  return problems;
}

/*
 * Only what the guest filled in; the waiter
 * axis only when the form shows it.
 */
export function ratingBody(draft: RatingDraft, form: Pick<RatingForm, "waiterVisible">): Record<string, unknown> {
  const body: Record<string, unknown> = { overall: draft.overall };

  for (const axis of AXES) {
    const value = draft.axes[axis];

    if (axis === "waiter" && !form.waiterVisible) continue;
    if (value && value >= 1 && value <= 5) body[axis] = value;
  }

  const put = (key: string, value: string) => {
    if (value.trim()) body[key] = value.trim();
  };

  put("comment", draft.comment);
  put("customer_name", draft.name);
  put("customer_phone", draft.phone.replace(/[\s-]/g, ""));
  put("customer_email", draft.email);

  const items = Object.entries(draft.items)
    .filter(([, rating]) => rating >= 1 && rating <= 5)
    .map(([item_id, rating]) => {
      const comment = (draft.itemComments[item_id] ?? "").trim().slice(0, 500);

      return comment ? { item_id, rating, comment } : { item_id, rating };
    });

  if (items.length) body.items = items;

  return body;
}

const path = (source: RatingSource) => (source.kind === "token" ? `/ratings/public/${encodeURIComponent(source.token)}` : `/ratings/public/qr/${encodeURIComponent(source.session)}`);

export async function loadRatingForm(source: RatingSource): Promise<RatingForm> {
  return readForm((await getApiClient().get<unknown>(path(source))).data);
}

export async function sendRating(source: RatingSource, body: Record<string, unknown>): Promise<void> {
  await getApiClient().post(path(source), { ...body, device_fingerprint: deviceId().slice(0, 100) });
}

/*
 * What to tell the guest when it fails.
 */
export type RatingProblem = "expired" | "already" | "notFound" | "notReady" | "disabled" | "tooMany" | "general";

export function ratingProblem(error: unknown): RatingProblem {
  const failure = toApiError(error);

  switch (failure.code) {
    case "RATING_LINK_EXPIRED":
      return "expired";
    case "RATING_ALREADY_EXISTS":
      return "already";
    case "RATING_LINK_NOT_FOUND":
    case "RATING_SESSION_NOT_FOUND":
      return "notFound";
    case "ORDER_NOT_CLOSED":
    case "RATING_NO_ORDER_YET":
    case "RATING_ORDER_NOT_READY":
      return "notReady";
    case "RATING_DISABLED":
      return "disabled";
    case "RATING_RATE_LIMITED":
      return "tooMany";
    default:
      break;
  }

  if (failure.status === 410) return "expired";
  if (failure.status === 404) return "notFound";
  if (failure.status === 429) return "tooMany";

  return "general";
}
