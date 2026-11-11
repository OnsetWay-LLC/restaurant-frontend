/*
 * ==========================================
 * ONLINE PAYMENT — THE GATEWAY ADAPTER
 * ==========================================
 *
 * C1 DRC §5: checkout takes a `payment_token`
 * from the payment gateway — NEVER a card
 * number. This app never shows a card form and
 * never touches card details.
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
