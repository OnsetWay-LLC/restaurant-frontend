import {
  getApiClient,
} from "@onsetway/api-client";

/*
 * ==========================================
 * FILE DOWNLOAD (fetch + blob)
 * ==========================================
 *
 * Exports (CSV / XLSX / JSON) come back as a
 * file: fetch it with the session token, save
 * it under the server's file name, and hand
 * back the response headers (a certified
 * report's serial and verify code ride on
 * them — W5 §4.1).
 */
export function fileNameFromDisposition(header: string | null | undefined, fallback: string): string {
  if (!header) return fallback;

  const star = /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(header);

  if (star?.[1]) {
    try {
      return decodeURIComponent(star[1].trim().replace(/^"|"$/g, ""));
    } catch {
      // fall through to the plain name
    }
  }

  const plain = /filename\s*=\s*"?([^";]+)"?/i.exec(header);

  return plain?.[1]?.trim() || fallback;
}

/*
 * Drops empty filters so the server never
 * gets `branch_id=`.
 */
export function cleanQuery(params: Record<string, unknown>): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") out[key] = value;
  }

  return out;
}

export interface DownloadResult {
  fileName: string;
  headers: Record<string, string>;
}

/*
 * A failed blob request carries its JSON error
 * as a Blob: read it back so the usual error
 * mapping sees `code`.
 */
async function withJsonError(error: unknown): Promise<never> {
  const response = (error as { response?: { data?: unknown } } | null)?.response;

  if (response && typeof Blob !== "undefined" && response.data instanceof Blob) {
    try {
      response.data = JSON.parse(await response.data.text()) as unknown;
    } catch {
      response.data = {};
    }
  }

  throw error;
}

export async function downloadFile(path: string, params: Record<string, unknown>, fallbackName: string, options: { timeout?: number } = {}): Promise<DownloadResult> {
  const response = await getApiClient()
    .get<Blob>(path, {
      params: cleanQuery(params),
      responseType: "blob",
      timeout: options.timeout ?? 120_000,
    })
    .catch(withJsonError);

  const headers: Record<string, string> = {};

  for (const [key, value] of Object.entries(response.headers ?? {})) {
    if (typeof value === "string") headers[key.toLowerCase()] = value;
  }

  const fileName = fileNameFromDisposition(headers["content-disposition"], fallbackName);
  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");

  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);

  return { fileName, headers };
}
