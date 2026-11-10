import { describe, expect, it } from "vitest";

import { changesOf, describeAction, parseKeys, permissionDeltas, retentionBody, retentionProblem, splitGrant, valueKind } from "./audit-logic";

describe("describeAction", () => {
  it("splits area, things and verb", () => {
    expect(describeAction("security.roles.permissions.update")).toEqual({ area: "security", things: ["roles", "permissions"], verb: "update" });
    expect(describeAction("accounting.journal-entries.approve")).toEqual({ area: "accounting", things: ["journal-entries"], verb: "approve" });
    expect(describeAction("system")).toEqual({ area: "system", things: [], verb: "" });
    expect(describeAction("")).toEqual({ area: "", things: [], verb: "" });
  });
});

describe("changesOf", () => {
  it("lists only changed fields", () => {
    expect(changesOf({ name: "A", code: "X" }, { name: "B", code: "X" })).toEqual([{ field: "name", before: "A", after: "B" }]);
    expect(changesOf(null, { name: "B" })).toEqual([{ field: "name", before: null, after: "B" }]);
    expect(changesOf(null, null)).toEqual([]);
  });
});

describe("valueKind", () => {
  it("names hidden, empty and yes / no values", () => {
    expect(valueKind("[redacted]").kind).toBe("redacted");
    expect(valueKind(null).kind).toBe("empty");
    expect(valueKind([]).kind).toBe("empty");
    expect(valueKind(true).kind).toBe("yes");
    expect(valueKind([{ code: "sec.user.view", effect: "allow" }]).text).toBe("sec.user.view (allow)");
    expect(valueKind({ pin: "[redacted]", branch: "Main" }).text).toBe("Pin: ••• · Branch: Main");
  });
});

describe("permission deltas", () => {
  it("reads added / removed and splits the effect", () => {
    expect(permissionDeltas({ permissions_added: ["a.b.view:allow"], permissions_removed: "x" })).toEqual({ added: ["a.b.view:allow"], removed: [] });
    expect(splitGrant("sec.user.view:deny")).toEqual({ code: "sec.user.view", effect: "deny" });
    expect(splitGrant("sec.user.view")).toEqual({ code: "sec.user.view", effect: null });
  });
});

describe("retention policy", () => {
  it("keeps 90..3650 days and cleans the extra keys", () => {
    expect(retentionProblem({ days: "89", logSensitiveReads: true, extraKeys: "" })).toBe("audit.retention.daysRange");
    expect(retentionProblem({ days: "3650", logSensitiveReads: true, extraKeys: "" })).toBeNull();
    expect(parseKeys("iban, national_id\nnational_id،card")).toEqual(["iban", "national_id", "card"]);
    expect(retentionBody({ days: "365", logSensitiveReads: false, extraKeys: "iban" })).toEqual({ retention_days: 365, log_sensitive_reads: false, extra_redact_keys: ["iban"] });
  });
});
