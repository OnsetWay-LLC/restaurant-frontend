import {
  getApiClient,
  toApiError,
} from "@onsetway/api-client";

/*
 * ==========================================
 * UNSUBSCRIBE (MKT v1.0 §10) — public, no token
 * ==========================================
 *
 * The link in a marketing message opens
 * /unsubscribe/:token here. No Authorization,
 * no session: the random token is the key.
 */
export const UNSUB_CHANNELS = ["sms", "whatsapp", "email", "push"] as const;
export type UnsubChannel = (typeof UNSUB_CHANNELS)[number];

export interface UnsubscribeInfo {
  restaurantName: string;
  channels: UnsubChannel[];
}

const isChannel = (value: unknown): value is UnsubChannel => typeof value === "string" && (UNSUB_CHANNELS as readonly string[]).includes(value);

function subscribed(row: unknown): UnsubChannel | null {
  if (isChannel(row)) return row;
  if (!row || typeof row !== "object") return null;

  const box = row as Record<string, unknown>;

  if (!isChannel(box.channel)) return null;
  if (box.status === "withdrawn" || box.granted === false || box.subscribed === false || box.valid === false) return null;

  return box.channel;
}

/*
 * The reply isn't spelled out: ["sms", …],
 * { channels: [...] } with strings or rows, or
 * { channels: { sms: true } } all read the same.
 */
export function readUnsubscribeInfo(data: unknown): UnsubscribeInfo {
  const box = (data && typeof data === "object" && !Array.isArray(data) ? data : {}) as Record<string, unknown>;
  const raw = Array.isArray(data) ? data : (box.channels ?? box.current_channels ?? box.consents ?? []);
  const found: UnsubChannel[] = [];

  if (Array.isArray(raw)) {
    for (const row of raw) {
      const channel = subscribed(row);

      if (channel && !found.includes(channel)) found.push(channel);
    }
  } else if (raw && typeof raw === "object") {
    for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
      if (isChannel(key) && (value === true || subscribed({ channel: key, ...(value && typeof value === "object" ? value : {}) }) === key) && !found.includes(key)) found.push(key);
    }
  }

  const restaurant = box.restaurant && typeof box.restaurant === "object" ? (box.restaurant as Record<string, unknown>) : null;

  return {
    restaurantName: String(box.restaurant_name ?? restaurant?.name ?? ""),
    channels: UNSUB_CHANNELS.filter((channel) => found.includes(channel)),
  };
}

const path = (token: string) => `/public/unsubscribe/${encodeURIComponent(token)}`;

export async function loadUnsubscribe(token: string): Promise<UnsubscribeInfo> {
  const { data } = await getApiClient().get<unknown>(path(token));

  return readUnsubscribeInfo(data);
}

/*
 * No channels = withdraw every channel.
 */
export async function confirmUnsubscribe(token: string, channels?: UnsubChannel[]): Promise<void> {
  await getApiClient().post(path(token), channels && channels.length ? { channels } : {});
}

/*
 * Which message to show for a failed call.
 */
export function unsubscribeProblem(error: unknown): "expired" | "notFound" | "general" {
  const failure = toApiError(error);

  if (failure.code === "TOKEN_EXPIRED" || failure.status === 410) return "expired";
  if (failure.code === "UNSUBSCRIBE_TOKEN_NOT_FOUND" || failure.status === 404) return "notFound";

  return "general";
}
