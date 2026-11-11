import {
  toApiError,
} from "@onsetway/api-client";

/*
 * ==========================================
 * THE GUEST'S DIRECT SESSION — C1 DRC §2
 * ==========================================
 *
 * One session for everything a guest does with
 * the restaurant directly (online order, table
 * booking): `Authorization: Bearer drc_…`, an
 * opaque token (not a JWT).
 *
 * - no session yet → a guest one is opened
 *   (12 h, no refresh token)
 * - phone + code → a customer one (30 min,
 *   refreshed with a 30-day refresh token that
 *   changes on every refresh); the guest's open
 *   cart moves over (merge_guest_token)
 * - a 401 DRC_SESSION_EXPIRED/UNAUTHENTICATED →
 *   refresh (customer) or a new guest session,
 *   then the call runs once more
 *
 * Kept in this browser (localStorage; nothing
 * kept when storage is blocked). Tokens are
 * never shown.
 *
 * Pure apart from the transport and the store
 * handed in, so it is tested on its own.
 */
export interface DirectCustomer {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
}

export interface SessionState {
  kind: "guest" | "customer";
  access: string;
  accessUntil: string;
  refresh: string | null;
  customer: DirectCustomer | null;
}

export type AuthHeaders = Record<string, string>;

export interface SessionTransport {
  post: <T>(path: string, body: unknown, headers?: AuthHeaders) => Promise<T>;
}

export interface KeyValueStore {
  get: (key: string) => string | null;
  set: (key: string, value: string | null) => void;
}

export interface VerifyInput {
  phone: string;
  code: string;
  name?: string;
  consentGiven?: boolean;
}

export interface OtpSent {
  expiresInSeconds: number;
  resendAfterSeconds: number;
}

export interface DirectSession {
  current: () => SessionState | null;
  isCustomer: () => boolean;
  accessToken: () => Promise<string>;
  run: <T>(call: (headers: AuthHeaders) => Promise<T>) => Promise<T>;
  requestOtp: (phone: string, locale: "ar" | "en") => Promise<OtpSent>;
  verifyOtp: (input: VerifyInput) => Promise<SessionState>;
  logout: () => Promise<void>;
  forget: () => void;
  subscribe: (listener: () => void) => () => void;
}

export const SESSION_KEY = "onsetway:store:session";

/*
 * A token that has less than this left is
 * renewed before use.
 */
const MARGIN_MS = 30_000;

const AUTH_CODES = new Set(["DRC_SESSION_EXPIRED", "DRC_UNAUTHENTICATED"]);

/*
 * The session ran out (or is unknown): worth
 * one renewal and one more try.
 */
export function isSessionError(error: unknown): boolean {
  const failure = toApiError(error);

  return failure.status === 401 && (failure.code === null || AUTH_CODES.has(failure.code));
}

function readCustomer(value: unknown): DirectCustomer | null {
  if (!value || typeof value !== "object") return null;

  const box = value as Record<string, unknown>;
  const text = (key: string) => (typeof box[key] === "string" && box[key] ? (box[key] as string) : null);

  return { id: String(box.id ?? ""), name: text("name"), phone: text("phone"), email: text("email") };
}

/*
 * A token reply (guest, verify, refresh) → the
 * kept state. `previous` keeps the customer
 * when a refresh doesn't repeat it.
 */
export function readTokens(data: unknown, previous: SessionState | null = null): SessionState {
  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const access = typeof box.access_token === "string" ? box.access_token : "";

  if (!access) throw new Error("No access token in the reply");

  const refresh = typeof box.refresh_token === "string" && box.refresh_token ? box.refresh_token : null;
  const customer = readCustomer(box.customer) ?? (refresh ? previous?.customer ?? null : null);
  const kind = box.kind === "customer" || (box.kind !== "guest" && refresh) ? "customer" : "guest";

  return {
    kind,
    access,
    accessUntil: typeof box.access_expires_at === "string" ? box.access_expires_at : new Date(0).toISOString(),
    refresh: kind === "customer" ? refresh : null,
    customer: kind === "customer" ? customer : null,
  };
}

function parseState(raw: string | null): SessionState | null {
  if (!raw) return null;

  try {
    const value = JSON.parse(raw) as Partial<SessionState>;

    if (typeof value.access !== "string" || !value.access || (value.kind !== "guest" && value.kind !== "customer")) return null;

    return {
      kind: value.kind,
      access: value.access,
      accessUntil: String(value.accessUntil ?? ""),
      refresh: typeof value.refresh === "string" ? value.refresh : null,
      customer: value.kind === "customer" ? readCustomer(value.customer) : null,
    };
  } catch {
    return null;
  }
}

export function createDirectSession({
  transport,
  storage,
  deviceId,
  channel = "web",
  now = () => Date.now(),
}: {
  transport: SessionTransport;
  storage: KeyValueStore;
  deviceId: () => string;
  channel?: "web" | "app";
  now?: () => number;
}): DirectSession {
  let state: SessionState | null = parseState(storage.get(SESSION_KEY));
  let opening: Promise<string> | null = null;
  let refreshing: Promise<string> | null = null;
  const listeners = new Set<() => void>();

  const save = (next: SessionState | null) => {
    const changed = (next?.kind ?? null) !== (state?.kind ?? null) || next?.customer?.id !== state?.customer?.id || next?.customer?.name !== state?.customer?.name;

    state = next;
    storage.set(SESSION_KEY, next ? JSON.stringify(next) : null);
    if (changed) listeners.forEach((listener) => listener());
  };

  const fresh = (value: SessionState | null) => Boolean(value && new Date(value.accessUntil).getTime() - now() > MARGIN_MS);

  const openGuest = () => {
    opening ??= transport
      .post<unknown>("/public/direct/auth/guest", { channel, device_id: deviceId() })
      .then((data) => {
        const next = readTokens(data);

        save(next);

        return next.access;
      })
      .finally(() => {
        opening = null;
      });

    return opening;
  };

  /*
   * One refresh at a time: the refresh token
   * changes on each use, so a second parallel
   * refresh with the old one would fail.
   */
  const refresh = () => {
    const kept = state;

    if (!kept?.refresh) return openGuest();

    refreshing ??= transport
      .post<unknown>("/public/direct/auth/refresh", { refresh_token: kept.refresh })
      .then((data) => {
        const next = readTokens(data, kept);

        save(next);

        return next.access;
      })
      .catch((error) => {
        // The refresh token is spent or revoked: back to a guest.
        if (toApiError(error).status === 401 || toApiError(error).status === 403) {
          save(null);

          return openGuest();
        }

        throw error;
      })
      .finally(() => {
        refreshing = null;
      });

    return refreshing;
  };

  const accessToken = async () => {
    if (state && fresh(state)) return state.access;
    if (state?.kind === "customer" && state.refresh) return refresh();

    return openGuest();
  };

  const bearer = (token: string): AuthHeaders => ({ Authorization: `Bearer ${token}` });

  return {
    current: () => state,
    isCustomer: () => state?.kind === "customer",
    accessToken,

    async run(call) {
      const used = await accessToken();

      try {
        return await call(bearer(used));
      } catch (error) {
        if (!isSessionError(error)) throw error;

        // Someone else renewed it meanwhile: just use theirs.
        if (state && state.access !== used && fresh(state)) return call(bearer(state.access));

        if (state?.kind === "customer" && state.refresh) return call(bearer(await refresh()));

        save(null);

        return call(bearer(await openGuest()));
      }
    },

    async requestOtp(phone, locale) {
      const data = await transport.post<Record<string, unknown>>("/public/direct/auth/otp/request", { phone, locale });

      return { expiresInSeconds: Number(data?.expires_in_seconds) || 300, resendAfterSeconds: Number(data?.resend_after_seconds) || 60 };
    },

    /*
     * A new number answers 422 DRC_REGISTRATION_
     * REQUIRED (the code stays valid): ask the
     * name and consent, then call again.
     */
    async verifyOtp({ phone, code, name, consentGiven }) {
      const guest = state?.kind === "guest" && fresh(state) ? state.access : undefined;
      const data = await transport.post<unknown>("/public/direct/auth/otp/verify", {
        phone,
        code,
        channel,
        device_id: deviceId(),
        ...(name ? { name } : {}),
        ...(consentGiven !== undefined ? { consent_given: consentGiven } : {}),
        ...(guest ? { merge_guest_token: guest } : {}),
      });
      const next = readTokens(data);

      save(next);

      return next;
    },

    async logout() {
      const kept = state;

      save(null);

      if (kept && fresh(kept)) await transport.post("/public/direct/auth/logout", {}, bearer(kept.access)).catch(() => undefined);
    },

    forget: () => save(null),

    subscribe(listener) {
      listeners.add(listener);

      return () => listeners.delete(listener);
    },
  };
}

/*
 * The browser's localStorage, quietly doing
 * nothing when it is blocked.
 */
export const browserStore: KeyValueStore = {
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      // kept for this page only
    }
  },
};
