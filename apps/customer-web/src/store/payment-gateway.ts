/*
 * ==========================================
 * ONLINE PAYMENT — THE GATEWAY ADAPTER
 * ==========================================
 *
 * C1 DRC §5: checkout takes a `payment_token`
 * from the payment gateway — NEVER a card
 * number. In production the gateway's own
 * hosted form takes the card; in mock mode a
 * test card form and a bank simulator stand in
 * (the numbers never leave the page).
 *
 * There is no real gateway SDK yet (the server's
 * gateway is a mock: `tok_success` pays,
 * `tok_declined` is declined; webhooks and 3-D
 * Secure are deferred, §10). So:
 *
 * - in development / mock mode this returns
 *   `tok_success` (set VITE_PAYMENT_MOCK_TOKEN=
 *   tok_declined to try a declined payment)
 * - anywhere else it answers "not available
 *   yet" and the page says so
 *
 * When the real gateway arrives, only this file
 * changes: open its hosted sheet / SDK here and
 * resolve with the token it hands back.
 */
export type PaymentTokenResult =
  | { ok: true; token: string }
  | { ok: false; reason: "unavailable" | "cancelled" };

export interface PaymentRequest {
  amount: string;
  currency: string;
}

export function onlinePaymentReady(env: { DEV?: boolean; MODE?: string; VITE_PAYMENT_MOCK?: string } = import.meta.env): boolean {
  return env.DEV === true || env.MODE === "mock" || env.VITE_PAYMENT_MOCK === "true";
}

export async function getPaymentToken(request: PaymentRequest): Promise<PaymentTokenResult> {
  void request;

  if (!onlinePaymentReady()) return { ok: false, reason: "unavailable" };

  const token = String(import.meta.env.VITE_PAYMENT_MOCK_TOKEN ?? "") || "tok_success";

  return { ok: true, token };
}

/*
 * ------------------------------------------
 * The test card form (mock mode only)
 * ------------------------------------------
 * Checks the card the way a gateway's own form
 * does, so the page can be tried end to end.
 * The numbers stay in this page (never sent,
 * never stored): only the token reaches the
 * server, and the bank simulator decides it.
 */
export interface CardInput {
  number: string;
  name: string;
  expiry: string;
  cvc: string;
}

export const EMPTY_CARD: CardInput = { number: "", name: "", expiry: "", cvc: "" };

export type CardBrand = "visa" | "mastercard" | "amex" | "other";

export const cardDigits = (value: string) => value.replace(/\D/g, "").slice(0, 19);

export function cardBrand(number: string): CardBrand {
  const digits = cardDigits(number);

  if (/^4/.test(digits)) return "visa";
  if (/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(digits)) return "mastercard";
  if (/^3[47]/.test(digits)) return "amex";

  return "other";
}

// "4242424242424242" → "4242 4242 4242 4242" (Amex 4-6-5)
export function formatCardNumber(value: string): string {
  const digits = cardDigits(value);
  const groups = cardBrand(digits) === "amex" ? [4, 6, 5] : [4, 4, 4, 4, 3];
  const parts: string[] = [];
  let at = 0;

  for (const size of groups) {
    if (at >= digits.length) break;
    parts.push(digits.slice(at, at + size));
    at += size;
  }

  return parts.join(" ");
}

export function luhnValid(value: string): boolean {
  const digits = cardDigits(value);

  if (digits.length < 13) return false;

  let sum = 0;

  for (let index = 0; index < digits.length; index += 1) {
    let digit = Number(digits[digits.length - 1 - index]);

    if (index % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }

    sum += digit;
  }

  return sum % 10 === 0;
}

// "1228" / "12/28" → "12/28"
export function formatExpiry(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 4);

  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

export function expiryValid(value: string, now = new Date()): boolean {
  const match = /^(\d{2})\/(\d{2})$/.exec(value);

  if (!match) return false;

  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);

  if (month < 1 || month > 12) return false;

  // valid through the end of that month
  return new Date(year, month, 1).getTime() > now.getTime();
}

export type CardProblem = "number" | "name" | "expiry" | "cvc";

export function cardProblems(card: CardInput, now = new Date()): CardProblem[] {
  const problems: CardProblem[] = [];
  const amex = cardBrand(card.number) === "amex";

  if (!luhnValid(card.number)) problems.push("number");
  if (card.name.trim().length < 2) problems.push("name");
  if (!expiryValid(card.expiry, now)) problems.push("expiry");
  if (!(amex ? /^\d{4}$/ : /^\d{3}$/).test(card.cvc)) problems.push("cvc");

  return problems;
}

export const cardLast4 = (card: CardInput) => cardDigits(card.number).slice(-4);

/*
 * The bank simulator's answer → the token the
 * server's mock gateway knows.
 */
export const tokenFor = (answer: "approve" | "decline") => (answer === "approve" ? "tok_success" : "tok_declined");
