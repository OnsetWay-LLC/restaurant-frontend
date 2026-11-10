import {
  getApiClient,
  toApiError,
} from "@onsetway/api-client";

import {
  readDownloads,
  readGeoInfo,
  readMe,
  readConsentTexts,
  readPing,
  type ConsentText,
  type Downloads,
  type GeoInfo,
  type MySubscription,
  type OptoutChannel,
  type PingReply,
} from "./geo-guest-logic";

/*
 * ==========================================
 * GEO SIGN-UP — PUBLIC CALLS (N2_GEO_MKT §3)
 * ==========================================
 *
 * No JWT. A subscribed phone proves itself with
 * `Authorization: Bearer geo_…` (given once, kept
 * in this browser). The token is never shown.
 */
const TOKEN_KEY = "onsetway:geo:device";

export function deviceToken(): string | null {
  try {
    const kept = localStorage.getItem(TOKEN_KEY);

    return kept && kept.startsWith("geo_") ? kept : null;
  } catch {
    return null;
  }
}

export function keepDeviceToken(token: string | null | undefined): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Private mode: the next visit signs up again.
  }
}

export function forgetDeviceToken(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // nothing kept
  }
}

const auth = (required = false) => {
  const token = deviceToken();

  if (required && !token) throw new Error("GEO_TOKEN_MISSING");

  return token ? { headers: { Authorization: `Bearer ${token}` } } : {};
};

const enc = encodeURIComponent;
const lang = (language: string) => (language.startsWith("ar") ? "ar" : "en");

export type GeoSource = { kind: "qr"; session: string } | { kind: "branch"; code: string };

export async function loadGeo(source: GeoSource, language: string): Promise<GeoInfo> {
  const path = source.kind === "qr" ? `/public/qr/s/${enc(source.session)}/geo` : `/public/geo/branches/${enc(source.code)}`;
  const { data } = await getApiClient().get<unknown>(path, { params: { locale: lang(language) }, ...auth() });

  return readGeoInfo(data);
}

export async function requestCode(phone: string, channel: "sms" | "whatsapp", language: string): Promise<{ resendAfter: number }> {
  const { data } = await getApiClient().post<{ resend_after_seconds?: number }>("/public/geo/phone/request", { phone, channel, locale: lang(language) });

  return { resendAfter: typeof data?.resend_after_seconds === "number" ? data.resend_after_seconds : 60 };
}

export async function verifyCode(phone: string, code: string): Promise<string> {
  const { data } = await getApiClient().post<{ proof?: string }>("/public/geo/phone/verify", { phone, code });

  return String(data?.proof ?? "");
}

export async function subscribe(source: GeoSource, body: Record<string, unknown>): Promise<Downloads> {
  const path = source.kind === "qr" ? `/public/qr/s/${enc(source.session)}/geo/subscribe` : "/public/geo/subscribe";
  const { data } = await getApiClient().post<{ device_token?: string | null; downloads?: unknown }>(path, body, auth());

  keepDeviceToken(data?.device_token);

  return readDownloads(data?.downloads);
}

export async function walletLinks(offerId?: string | null): Promise<Downloads> {
  const { data } = await getApiClient().get<unknown>("/public/geo/me/wallet-links", { params: offerId ? { offer_id: offerId } : {}, ...auth(true) });

  return readDownloads(data);
}

export async function loadMe(): Promise<MySubscription> {
  const { data } = await getApiClient().get<unknown>("/public/geo/me", auth(true));

  return readMe(data);
}

export async function changeConsents(body: { grant?: { purpose: string; version: number }[]; withdraw?: string[] }): Promise<MySubscription> {
  const { data } = await getApiClient().patch<unknown>("/public/geo/me/consents", body, auth(true));

  return readMe(data);
}

export async function eraseMe(): Promise<void> {
  await getApiClient().delete("/public/geo/me", auth(true));
  forgetDeviceToken();
}

export async function consentTexts(): Promise<ConsentText[]> {
  const { data } = await getApiClient().get<unknown>("/public/geo/consent-texts");

  return readConsentTexts(data);
}

export async function sendPing(body: { latitude: number; longitude: number; accuracy_m: number }): Promise<PingReply> {
  const { data } = await getApiClient().post<unknown>("/public/geo/ping", { ...body, client_displays_offer: true }, auth(true));

  return readPing(data);
}

/*
 * Google: the link answers with { save_url }.
 */
export async function googleSaveUrl(url: string): Promise<string | null> {
  const { data } = await getApiClient().get<{ save_url?: string }>(url.replace(/^.*?\/api\/v\d+/, ""));

  return data?.save_url ?? null;
}

// ---------- opt-out link (#15–16) ----------
export async function loadOptout(ticket: string): Promise<MySubscription> {
  const { data } = await getApiClient().get<unknown>(`/public/geo/optout/${enc(ticket)}`);

  return readMe(data);
}

export async function confirmOptout(ticket: string, channels?: OptoutChannel[]): Promise<void> {
  await getApiClient().post(`/public/geo/optout/${enc(ticket)}`, channels && channels.length ? { scope: "channels", channels } : { scope: "all" });
}

export function geoCode(error: unknown): string | null {
  if (error instanceof Error && error.message === "GEO_TOKEN_MISSING") return "GEO_TOKEN_INVALID";

  return toApiError(error).code ?? null;
}

export function geoData(error: unknown): unknown {
  return toApiError(error).data;
}
