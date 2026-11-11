import {
  useEffect,
  useState,
} from "react";

import {
  getApiClient,
} from "@onsetway/api-client";

/*
 * ==========================================
 * REPORT PAPER SIZE (R1 §5 letterhead)
 * ==========================================
 *
 * Pages printed from this app (invoices,
 * statements, receipts) use the paper chosen
 * on the letterhead: the current branch's, else
 * the restaurant's, else A4.
 */
export const REPORT_PAPERS = ["A4", "A5", "Letter"] as const;

export type ReportPaper = (typeof REPORT_PAPERS)[number];

const MARGINS: Record<ReportPaper, string> = { A4: "12mm", A5: "10mm", Letter: "12mm" };

export const isReportPaper = (value: unknown): value is ReportPaper => (REPORT_PAPERS as readonly unknown[]).includes(value);

export function reportPaperCss(paper: ReportPaper): string {
  return `@page{size:${paper === "Letter" ? "letter" : paper};margin:${MARGINS[paper]}}@media print{html body{margin:0}}`;
}

/*
 * The page with the paper size added last in
 * <head>, so it wins over the page's own.
 */
export function withReportPaper(html: string, paper: ReportPaper): string {
  const style = `<style data-ow-paper>${reportPaperCss(paper)}</style>`;

  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${style}</head>`) : `${style}${html}`;
}

interface BrandingLike {
  branch_id?: string | null;
  paper_size?: string | null;
}

/*
 * GET /reports/branding answers { company,
 * branches[] } (or a flat list).
 */
export function pickReportPaper(data: unknown, branchId: string | null): ReportPaper {
  const box = (data && typeof data === "object" && !Array.isArray(data) ? data : {}) as { company?: BrandingLike | null; branches?: BrandingLike[] };
  const list = Array.isArray(data) ? (data as BrandingLike[]) : [];
  const branches = Array.isArray(box.branches) ? box.branches : list.filter((row) => row?.branch_id);
  const company = box.company ?? list.find((row) => !row?.branch_id) ?? null;
  const branch = branchId ? branches.find((row) => row?.branch_id === branchId) : undefined;

  if (isReportPaper(branch?.paper_size)) return branch.paper_size;
  if (isReportPaper(company?.paper_size)) return company.paper_size;

  return "A4";
}

/*
 * The branch picked in the top bar (kept by the
 * branch provider on this device).
 */
function storedBranch(): string | null {
  try {
    const raw = window.localStorage.getItem("onsetway:restaurant:branch");
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    const branchId = parsed && typeof parsed === "object" ? (parsed as { branchId?: unknown }).branchId : null;

    return typeof branchId === "string" ? branchId : null;
  } catch {
    return null;
  }
}

const KEEP_MS = 5 * 60_000;
let cached: { at: number; data: Promise<unknown> } | null = null;

/*
 * The letterhead was saved: read it again on
 * the next print.
 */
export function forgetReportPaper(): void {
  cached = null;
}

export function currentReportPaper(): Promise<ReportPaper> {
  if (!cached || Date.now() - cached.at > KEEP_MS) {
    cached = {
      at: Date.now(),
      data: getApiClient()
        .get("/reports/branding")
        .then((response) => response.data as unknown)
        .catch(() => null),
    };
  }

  return cached.data.then((data) => pickReportPaper(data, storedBranch()));
}

export function useReportPaper(): ReportPaper {
  const [paper, setPaper] = useState<ReportPaper>("A4");

  useEffect(() => {
    let stop = false;

    void currentReportPaper().then((value) => !stop && setPaper(value));

    return () => {
      stop = true;
    };
  }, []);

  return paper;
}
