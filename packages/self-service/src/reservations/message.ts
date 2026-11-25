/*
 * ==========================================
 * TABLE BOOKINGS — CALL / WHATSAPP THE GUEST
 * ==========================================
 *
 * Staff confirm a booking by calling the guest
 * or by a WhatsApp message opened on their own
 * phone / WhatsApp Web (wa.me — nothing is sent
 * by the server). The message is the branch's
 * own (set by whoever manages the booking
 * settings) or one of the ready ones, with the
 * guest's details filled in.
 */
export const MESSAGE_FIELDS = ["name", "phone", "restaurant", "date", "time", "people", "code", "table"] as const;

export type MessageField = (typeof MESSAGE_FIELDS)[number];

export type MessageValues = Partial<Record<MessageField, string>>;

export const MESSAGE_PRESETS = ["formal", "friendly", "reminder", "short"] as const;

export type MessagePreset = (typeof MESSAGE_PRESETS)[number];

export const MESSAGE_MAX = 1000;

export const token = (field: MessageField) => `{${field}}`;

/*
 * A field dropped into the text gets a space on
 * each side where a word touches it ("مرحبًا" +
 * {phone} → "{phone} مرحبًا"), never doubled.
 */
export function spacedToken(before: string, piece: string, after: string): string {
  const left = before && !/\s$/.test(before) ? " " : "";
  const right = after && !/^[\s،,.!?؟:;)]/.test(after) ? " " : "";

  return `${left}${piece}${right}`;
}

/*
 * "{name}" → the guest's name… A field with no
 * value (no table yet) is dropped with the space
 * before it; unknown {words} stay as typed.
 */
export function fillMessage(template: string, values: MessageValues): string {
  return template
    .replace(/[ \t]?\{(\w+)\}/g, (whole, key: string) => {
      if (!(MESSAGE_FIELDS as readonly string[]).includes(key)) return whole;

      const value = values[key as MessageField]?.trim();

      return value ? whole.replace(`{${key}}`, value) : "";
    })
    .replace(/[ \t]+([،,.!?؟])/g, "$1")
    .trim();
}

/*
 * The number WhatsApp wants: digits only, with
 * the country code ("+962 7…" / "00962 7…" →
 * "9627…"). A local number (07…) gets the
 * branch's country code when known. Too short →
 * null (no link).
 */
export function whatsappNumber(phone: string, countryCode = ""): string | null {
  let digits = phone.trim().replace(/[^\d+]/g, "");

  if (digits.startsWith("+")) digits = digits.slice(1);
  else if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.startsWith("0") && countryCode) digits = `${countryCode.replace(/\D/g, "")}${digits.slice(1)}`;

  digits = digits.replace(/\D/g, "");

  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

export function whatsappLink(phone: string, text: string, countryCode = ""): string | null {
  const number = whatsappNumber(phone, countryCode);

  return number ? `https://wa.me/${number}?text=${encodeURIComponent(text.slice(0, MESSAGE_MAX))}` : null;
}

export function telLink(phone: string): string | null {
  const dial = phone.trim().replace(/[^\d+]/g, "");

  return dial.replace(/\D/g, "").length >= 6 ? `tel:${dial}` : null;
}

/*
 * The booking's values for a message, in the
 * message's own language.
 */
export function bookingValues(
  booking: { name: string; phone: string; partySize: number; startsAt: string; code: string; table: string | null },
  restaurant: string,
  language: string,
  people: (count: number) => string,
): MessageValues {
  const at = new Date(booking.startsAt);
  const valid = !Number.isNaN(at.getTime());
  const format = (options: Intl.DateTimeFormatOptions) => {
    try {
      return new Intl.DateTimeFormat(language, options).format(at);
    } catch {
      return new Intl.DateTimeFormat("en", options).format(at);
    }
  };

  return {
    name: booking.name,
    phone: booking.phone,
    restaurant,
    date: valid ? format({ weekday: "long", day: "numeric", month: "long" }) : "",
    time: valid ? format({ hour: "numeric", minute: "2-digit" }) : "",
    people: people(booking.partySize),
    code: booking.code,
    table: booking.table ?? "",
  };
}

export const hasToken = (template: string, field: MessageField) => template.includes(token(field));

/*
 * Take a field out of the text (every copy), with
 * the space it leaves behind.
 */
export function removeToken(template: string, field: MessageField): string {
  return template
    .split(token(field))
    .join("")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+([،,.!?؟])/g, "$1")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .trim();
}

/*
 * In the editor the fields read in the person's
 * own words ("{name}" ↔ "{اسم الضيف}"); what is
 * saved keeps the short English names, so any
 * screen language can read it.
 */
export function toDisplay(template: string, labels: Record<MessageField, string>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => ((MESSAGE_FIELDS as readonly string[]).includes(key) ? `{${labels[key as MessageField]}}` : whole));
}

export function fromDisplay(display: string, labels: Record<MessageField, string>): string {
  // plain text swaps (a label may hold any character)
  return MESSAGE_FIELDS.reduce((text, field) => text.split(`{${labels[field]}}`).join(token(field)), display);
}
