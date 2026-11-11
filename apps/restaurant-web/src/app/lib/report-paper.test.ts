import { describe, expect, it } from "vitest";

import { pickReportPaper, reportPaperCss, withReportPaper } from "./report-paper";

describe("report paper size", () => {
  it("turns the letterhead paper into @page CSS", () => {
    expect(reportPaperCss("A4")).toContain("@page{size:A4;margin:12mm}");
    expect(reportPaperCss("A5")).toContain("size:A5");
    expect(reportPaperCss("Letter")).toContain("size:letter");
  });

  it("adds it last in <head>", () => {
    const html = "<html><head><style>@media print{body{margin:10mm}}</style></head><body>x</body></html>";
    const out = withReportPaper(html, "A5");

    expect(out.indexOf("size:A5")).toBeGreaterThan(out.indexOf("margin:10mm"));
    expect(out).toContain("</head><body>x</body>");
    expect(withReportPaper("<p>x</p>", "A4").startsWith("<style")).toBe(true);
  });

  it("uses the branch's paper, else the restaurant's, else A4", () => {
    const data = { company: { paper_size: "A5" }, branches: [{ branch_id: "b1", paper_size: "Letter" }, { branch_id: "b2", paper_size: null }] };

    expect(pickReportPaper(data, "b1")).toBe("Letter");
    expect(pickReportPaper(data, "b2")).toBe("A5");
    expect(pickReportPaper(data, null)).toBe("A5");
    expect(pickReportPaper([{ branch_id: null, paper_size: "A4" }, { branch_id: "b3", paper_size: "A5" }], "b3")).toBe("A5");
    expect(pickReportPaper(null, "b1")).toBe("A4");
    expect(pickReportPaper({ company: { paper_size: "B5" } }, null)).toBe("A4");
  });
});
