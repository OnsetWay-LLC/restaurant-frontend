/*
 * ==========================================
 * THE PAGER LINK ON THE RECEIPT
 * ==========================================
 *
 * The order's tracker page on the guest app
 * (/apps/customer/o/<token>) — the address the
 * guest's phone opens: the dev setup's LAN
 * address (VITE_PUBLIC_ORIGIN, from
 * ONSETWAY_DEV_PUBLIC_ORIGIN) when set, else
 * this page's own (the same gateway serves
 * both apps).
 */
export function publicOrigin(configured: string | undefined = import.meta.env.VITE_PUBLIC_ORIGIN as string | undefined): string {
  const value = (configured ?? "").trim().replace(/\/+$/, "");

  return value || (globalThis.location?.origin ?? "");
}

export function trackerUrl(token: string | null | undefined, origin = publicOrigin()): string | null {
  const value = (token ?? "").trim();

  if (!value || !origin) return null;

  return `${origin}/apps/customer/o/${encodeURIComponent(value)}`;
}
