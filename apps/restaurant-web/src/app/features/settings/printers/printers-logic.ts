/*
 * ==========================================
 * PRINTERS — LOGIC (K1 /kds/printers)
 * ==========================================
 *
 * The server keeps the branch's kitchen
 * printers: name, provider and one network
 * address ("IP:port"). Connection type, paper
 * and purpose aren't server fields yet — each
 * POS / KDS device chooses its own printer and
 * paper under Device.
 */
export const PRINTERS = {
  view: "kds.print.view",
  manage: "kds.printer.manage",
} as const;

export interface KitchenPrinter {
  id: string;
  name: string;
  provider_key: string;
  address: string | null;
  is_active: boolean;
}

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);

export function printersFrom(data: unknown): KitchenPrinter[] {
  const box = data && typeof data === "object" ? (data as { items?: unknown; data?: unknown }) : null;
  const list = Array.isArray(data) ? data : Array.isArray(box?.items) ? box.items : Array.isArray(box?.data) ? box.data : [];

  return (list as Record<string, unknown>[]).flatMap((raw) => {
    const id = text(raw?.id);

    return id ? [{ id, name: text(raw.name) ?? "", provider_key: text(raw.provider_key) ?? "mock", address: text(raw.address), is_active: raw.is_active !== false }] : [];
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

export type PrinterProblem = "name" | "host" | "port";

export function printerProblems(draft: { name: string; host: string; port: string }): Partial<Record<PrinterProblem, true>> {
  const problems: Partial<Record<PrinterProblem, true>> = {};
  const name = draft.name.trim();
  const host = draft.host.trim();
  const port = draft.port.trim();

  if (name.length < 2 || name.length > 100) problems.name = true;
  if (host && !/^[A-Za-z0-9.-]{1,120}$/.test(host)) problems.host = true;
  if (port && (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535 || !host)) problems.port = true;

  return problems;
}
