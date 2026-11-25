import {
  PRINTER_PURPOSES,
  type PrinterPurpose,
} from "@onsetway/ui";

/*
 * ==========================================
 * PRINTERS — LOGIC (K1 /kds/printers)
 * ==========================================
 *
 * The server keeps the branch's printers:
 * name, provider, network address ("IP:port")
 * or device id, and (2026-11-15) purpose,
 * connection type, paper width, copies and
 * "default printer for this purpose".
 */
export const PRINTERS = {
  view: "kds.print.view",
  manage: "kds.printer.manage",
} as const;

/*
 * The five purposes (2026-11-23 adds
 * kiosk_receipts) come from the shared print
 * layout model, so the wizard, the kiosk and
 * this list agree.
 */
export {
  PRINTER_PURPOSES,
  type PrinterPurpose,
} from "@onsetway/ui";

export const PRINTER_CONNECTIONS = ["network", "usb", "bluetooth"] as const;
export type PrinterConnection = (typeof PRINTER_CONNECTIONS)[number];

export const PAPER_WIDTHS = ["80mm", "58mm", "a4", "a5"] as const;
export type PaperWidth = (typeof PAPER_WIDTHS)[number];

export const COPIES = [1, 2, 3, 4, 5] as const;

export interface KitchenPrinter {
  id: string;
  name: string;
  provider_key: string;
  address: string | null;
  device_id: string | null;
  is_active: boolean;
  purpose: PrinterPurpose;
  connection_type: PrinterConnection;
  paper_width: PaperWidth;
  copies: number;
  is_default_for_purpose: boolean;

  /*
   * The setup wizard's last step was saved
   * (2026-11-23). null: the server doesn't say.
   */
  layout_configured: boolean | null;
}

const oneOf = <T extends string>(list: readonly T[], value: unknown, fallback: T): T => ((list as readonly string[]).includes(String(value)) ? (value as T) : fallback);

const copiesOf = (value: unknown) => {
  const number = Math.trunc(Number(value));

  return number >= 1 && number <= 5 ? number : 1;
};

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);

export function printersFrom(data: unknown): KitchenPrinter[] {
  const box = data && typeof data === "object" ? (data as { items?: unknown; data?: unknown }) : null;
  const list = Array.isArray(data) ? data : Array.isArray(box?.items) ? box.items : Array.isArray(box?.data) ? box.data : [];

  return (list as Record<string, unknown>[]).flatMap((raw) => {
    const id = text(raw?.id);

    return id
      ? [
          {
            id,
            name: text(raw.name) ?? "",
            provider_key: text(raw.provider_key) ?? "mock",
            address: text(raw.address),
            device_id: text(raw.device_id),
            is_active: raw.is_active !== false,
            purpose: oneOf(PRINTER_PURPOSES, raw.purpose, "kitchen_tickets"),
            connection_type: oneOf(PRINTER_CONNECTIONS, raw.connection_type, "network"),
            paper_width: oneOf(PAPER_WIDTHS, raw.paper_width, "80mm"),
            copies: copiesOf(raw.copies),
            is_default_for_purpose: raw.is_default_for_purpose === true,
            layout_configured: typeof raw.layout_configured === "boolean" ? raw.layout_configured : null,
          },
        ]
      : [];
  });
}

/*
 * "192.168.1.50:9100" ⇄ host + port. A bare
 * host keeps the port empty.
 */
export function splitAddress(address: string | null | undefined): { host: string; port: string } {
  const value = (address ?? "").trim();
  const match = /^(.*):(\d{1,5})$/.exec(value);

  return match ? { host: match[1] ?? "", port: match[2] ?? "" } : { host: value, port: "" };
}

export function joinAddress(host: string, port: string): string | null {
  const cleanHost = host.trim();

  if (!cleanHost) return null;

  return port.trim() ? `${cleanHost}:${port.trim()}` : cleanHost;
}

export type PrinterProblem = "name" | "host" | "hostRequired" | "port" | "device";

/*
 * Network needs an address
 * (PRINTER_ADDRESS_REQUIRED); USB / Bluetooth
 * need the device id (PRINTER_DEVICE_REQUIRED).
 */
/*
 * A printer's address: an IPv4 address (four
 * numbers 0–255, e.g. 192.168.1.50) or a host
 * name. "1333.333.3.23" is refused here, with
 * the words under the field, before the server
 * would refuse it.
 */
export function validHost(value: string): boolean {
  const host = value.trim();

  if (/^[\d.]+$/.test(host)) {
    const parts = host.split(".");

    return parts.length === 4 && parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
  }

  return /^(?=.{1,120}$)[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*$/.test(host);
}

const DEVICE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function printerProblems(draft: { name: string; host: string; port: string; connection?: PrinterConnection; deviceId?: string }): Partial<Record<PrinterProblem, true>> {
  const problems: Partial<Record<PrinterProblem, true>> = {};
  const name = draft.name.trim();
  const host = draft.host.trim();
  const port = draft.port.trim();
  const connection = draft.connection ?? "network";

  if (name.length < 2 || name.length > 100) problems.name = true;

  if (connection !== "network") {
    /*
     * The device is a registered kiosk / cashier
     * device (the server wants its UUID), never a
     * name typed by hand ("USB001" → 400).
     */
    if (!DEVICE_ID.test((draft.deviceId ?? "").trim())) problems.device = true;

    return problems;
  }

  if (draft.connection && !host) problems.hostRequired = true;
  if (host && !validHost(host)) problems.host = true;
  /*
   * The port only counts with an address
   * (joinAddress drops it otherwise): the
   * default 9100 must not block a test printer
   * that has no address.
   */
  if (host && port && (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535)) problems.port = true;

  return problems;
}
