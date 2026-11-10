/*
 * ==========================================
 * GEO SIGN-UP — PURE LOGIC (N2_GEO_MKT §2–4 + G1)
 * ==========================================
 *
 * Readers and checks for the guest pages: the
 * "get our offers" card after a table QR or a
 * poster, "my subscription" and the opt-out
 * link. No React: covered by geo-guest.test.ts.
 */
export const GEO_PURPOSES = ["data_processing", "marketing_sms", "marketing_whatsapp", "marketing_email", "marketing_push", "location_offers", "wallet_pass"] as const;
export type GeoPurpose = (typeof GEO_PURPOSES)[number];

// The order the boxes are shown in: data first, then channels.
export const PURPOSE_ORDER: readonly GeoPurpose[] = ["data_processing", "marketing_whatsapp", "marketing_sms", "marketing_email", "location_offers", "wallet_pass", "marketing_push"];

export const OPTOUT_CHANNELS = ["sms", "whatsapp", "email", "push"] as const;
export type OptoutChannel = (typeof OPTOUT_CHANNELS)[number];

export const PHONE_PURPOSES: readonly GeoPurpose[] = ["marketing_sms", "marketing_whatsapp"];

const record = (value: unknown): Record<string, unknown> => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});

const str = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);

const num = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : typeof value === "string" && value.trim() && Number.isFinite(Number(value)) ? Number(value) : null);

const isPurpose = (value: unknown): value is GeoPurpose => typeof value === "string" && (GEO_PURPOSES as readonly string[]).includes(value);

export interface ConsentText {
  purpose: GeoPurpose;
  version: number;
  text_ar: string;
  text_en: string;
}

export interface GeoOfferInfo {
  id: string | null;
  title: string;
  body: string;
  coupon_code: string | null;
  link_url: string | null;
  valid_to: string | null;
}

export interface Downloads {
  vcard_url: string | null;
  apple_pass_url: string | null;
  google_wallet_url: string | null;
  apple_mode: "real" | "mock" | null;
  google_mode: "real" | "mock" | null;
}

export interface GeoInfo {
  enabled: boolean;
  branchCode: string | null;
  branchName: string;
  phone: string | null;
  address: string | null;
  website: string | null;
  offer: GeoOfferInfo | null;
  texts: ConsentText[];
  phoneVerificationRequired: boolean;
  otpDeliverable: boolean;
  wallet: { apple: "real" | "mock" | null; google: "real" | "mock" | null };
  vcardUrl: string | null;
  subscribed: boolean;
}

export function readConsentTexts(value: unknown): ConsentText[] {
  const rows = Array.isArray(value) ? value : Array.isArray(record(value).items) ? (record(value).items as unknown[]) : [];

  return rows
    .map((row) => {
      const box = record(row);

      return isPurpose(box.purpose) ? { purpose: box.purpose, version: num(box.version) ?? 1, text_ar: str(box.text_ar) ?? "", text_en: str(box.text_en) ?? "" } : null;
    })
    .filter((row): row is ConsentText => row !== null)
    .sort((a, b) => PURPOSE_ORDER.indexOf(a.purpose) - PURPOSE_ORDER.indexOf(b.purpose));
}

export function readOffer(value: unknown): GeoOfferInfo | null {
  if (!value || typeof value !== "object") return null;

  const box = record(value);

  return { id: str(box.id), title: str(box.title) ?? "", body: str(box.body) ?? "", coupon_code: str(box.coupon_code), link_url: str(box.link_url), valid_to: str(box.valid_to) };
}

const mode = (value: unknown): "real" | "mock" | null => (value === "real" || value === "mock" ? value : null);

export function readGeoInfo(data: unknown): GeoInfo {
  const box = record(data);
  const branch = record(box.branch);
  const caps = record(box.capabilities);
  const wallet = record(caps.wallet);

  return {
    enabled: box.enabled === true,
    branchCode: str(branch.code),
    branchName: str(branch.name) ?? "",
    phone: str(branch.phone),
    address: str(branch.address),
    website: str(branch.website),
    offer: readOffer(box.offer),
    texts: readConsentTexts(box.consent_texts),
    phoneVerificationRequired: box.phone_verification_required !== false,
    otpDeliverable: caps.otp_deliverable !== false,
    wallet: { apple: mode(wallet.apple ?? caps["wallet.apple"]), google: mode(wallet.google ?? caps["wallet.google"]) },
    vcardUrl: str(box.vcard_url),
    subscribed: Boolean(box.subscription),
  };
}

export function readDownloads(value: unknown): Downloads {
  const box = record(value);

  return {
    vcard_url: str(box.vcard_url),
    apple_pass_url: str(box.apple_pass_url),
    google_wallet_url: str(box.google_wallet_url),
    apple_mode: mode(box.apple_mode),
    google_mode: mode(box.google_mode),
  };
}

export interface MyConsent {
  purpose: GeoPurpose;
  granted: boolean;
}

export interface MySubscription {
  phoneMasked: string | null;
  phoneVerified: boolean;
  emailMasked: string | null;
  consents: MyConsent[];
}

export function readMe(data: unknown): MySubscription {
  const box = record(data);
  const rows = Array.isArray(box.consents) ? box.consents : [];

  return {
    phoneMasked: str(box.phone_masked),
    phoneVerified: box.phone_verified === true,
    emailMasked: str(box.email_masked),
    consents: rows
      .map((row) => {
        const item = record(row);

        return isPurpose(item.purpose) ? { purpose: item.purpose, granted: item.granted === true } : null;
      })
      .filter((row): row is MyConsent => row !== null),
  };
}

export const grantedPurposes = (me: MySubscription) => me.consents.filter((row) => row.granted).map((row) => row.purpose);

/*
 * The text in the guest's language (Arabic or
 * English; anything else reads English).
 */
export const textFor = (row: Pick<ConsentText, "text_ar" | "text_en">, language: string) => (language.startsWith("ar") ? row.text_ar || row.text_en : row.text_en || row.text_ar);

// ---------- the sign-up form ----------
export interface SignupValues {
  picked: GeoPurpose[];
  name: string;
  phone: string;
  email: string;
}

export const needsPhone = (picked: readonly GeoPurpose[]) => picked.some((purpose) => PHONE_PURPOSES.includes(purpose));

export const needsEmail = (picked: readonly GeoPurpose[]) => picked.includes("marketing_email");

/*
 * Keeping a name, number or email needs the
 * data consent (422 GEO_DATA_CONSENT_REQUIRED).
 */
export const needsDataConsent = (values: SignupValues) => needsPhone(values.picked) || needsEmail(values.picked) || values.name.trim().length > 0;

export const cleanPhone = (raw: string) =>
  raw
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[\s()-]/g, "")
    .trim();

export const isPhone = (raw: string) => /^\+?\d{7,15}$/.test(cleanPhone(raw));

export const isEmail = (raw: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.trim());

export const isCode = (raw: string) => /^\d{6}$/.test(cleanPhone(raw));

export type SignupProblem = "nothing" | "data" | "phone" | "verify" | "email";

export function signupProblem(values: SignupValues, texts: readonly ConsentText[], proof: string | null, verificationRequired: boolean): SignupProblem | null {
  const picked = values.picked.filter((purpose) => purpose !== "data_processing");

  if (picked.length === 0) return "nothing";
  if (needsDataConsent(values) && texts.some((row) => row.purpose === "data_processing") && !values.picked.includes("data_processing")) return "data";
  if (needsPhone(values.picked) && !isPhone(values.phone)) return "phone";
  if (needsPhone(values.picked) && verificationRequired && !proof) return "verify";
  if (needsEmail(values.picked) && !isEmail(values.email)) return "email";

  return null;
}

export function subscribeBody(values: SignupValues, texts: readonly ConsentText[], proof: string | null, locale: string, branchCode?: string): Record<string, unknown> {
  const consents = values.picked
    .map((purpose) => texts.find((row) => row.purpose === purpose))
    .filter((row): row is ConsentText => Boolean(row))
    .map((row) => ({ purpose: row.purpose, version: row.version }));
  const body: Record<string, unknown> = { consents, locale: locale.startsWith("ar") ? "ar" : "en" };

  if (values.name.trim()) body.name = values.name.trim();
  if (needsPhone(values.picked) || (values.phone.trim() && isPhone(values.phone))) {
    body.phone = cleanPhone(values.phone);

    if (proof) body.phone_proof = proof;
  }

  if (needsEmail(values.picked) && values.email.trim()) body.email = values.email.trim();
  if (branchCode) body.branch_code = branchCode;

  return body;
}

/*
 * The OTP goes on WhatsApp only when that's the
 * one channel picked.
 */
export const otpChannel = (picked: readonly GeoPurpose[]): "sms" | "whatsapp" => (picked.includes("marketing_whatsapp") && !picked.includes("marketing_sms") ? "whatsapp" : "sms");

/*
 * 409 GEO_CONSENT_TEXT_CHANGED: swap in the new
 * text and untick that box so the guest reads it
 * again.
 */
export function applyChangedText(texts: readonly ConsentText[], picked: readonly GeoPurpose[], data: unknown): { texts: ConsentText[]; picked: GeoPurpose[] } | null {
  const box = record(data);
  const current = record(box.current);

  if (!isPurpose(box.purpose)) return null;

  const purpose = box.purpose;
  const next: ConsentText = { purpose, version: num(current.version) ?? 1, text_ar: str(current.text_ar) ?? "", text_en: str(current.text_en) ?? "" };
  const has = texts.some((row) => row.purpose === purpose);

  return {
    texts: has ? texts.map((row) => (row.purpose === purpose ? next : row)) : [...texts, next],
    picked: picked.filter((item) => item !== purpose),
  };
}

/*
 * Links come as /api/v1/… on the API host.
 */
export function absoluteUrl(url: string | null, apiHost: string): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;

  return `${apiHost.replace(/\/$/, "")}${url.startsWith("/") ? "" : "/"}${url}`;
}

// ---------- the location ping ----------
export const PING_RESULTS = ["offer", "throttled", "low_accuracy", "outside_radius", "quiet_hours", "no_offer", "cooldown", "daily_cap"] as const;
export type PingResult = (typeof PING_RESULTS)[number];

export interface PingReply {
  result: PingResult;
  retryAfter: number | null;
  branchName: string | null;
  distance: number | null;
  offer: GeoOfferInfo | null;
}

export function readPing(data: unknown): PingReply {
  const box = record(data);
  const branch = record(box.branch);
  const result = (PING_RESULTS as readonly string[]).includes(String(box.result)) ? (box.result as PingResult) : "no_offer";

  return { result, retryAfter: num(box.retry_after_seconds), branchName: str(branch.name), distance: num(branch.distance_m), offer: result === "offer" ? readOffer(box.offer) : null };
}

export const MIN_PING_GAP_SECONDS = 60;

/*
 * Wait at least a minute (or what the server
 * asked for) between two pings.
 */
export function nextPingAt(now: number, reply: Pick<PingReply, "retryAfter"> | null): number {
  const gap = Math.max(MIN_PING_GAP_SECONDS, reply?.retryAfter ?? 0);

  return now + gap * 1000;
}
