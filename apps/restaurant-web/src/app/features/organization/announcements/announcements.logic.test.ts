import { describe, expect, it } from "vitest";

import {
  allowedAudiences,
  announcementSchema,
  buildAnnouncementRequest,
  canWithdraw,
  mapAnnouncement,
} from "./announcement-logic";

const base = { title: "Staff meeting", body: "At 5 pm in Khalda", audience: "branches" as const, branchIds: ["b1"], roleIds: [] };

describe("announcements (contract N-5 §3)", () => {
  it("reads an announcement", () => {
    expect(
      mapAnnouncement({
        id: "a1",
        title: "T",
        body: "B",
        audience_type: "roles",
        branch_ids: [],
        role_ids: ["r1"],
        recipients_count: 9,
        created_by: "u1",
        created_by_name: "Owner",
        created_at: "2026-10-14T10:00:00Z",
        withdrawn_at: null,
        withdrawn_by: null,
      }),
    ).toMatchObject({ audience: "roles", roleIds: ["r1"], recipients: 9, createdByName: "Owner", withdrawnAt: null });
  });

  it("needs a title, a text, and branches or roles for those audiences", () => {
    expect(announcementSchema.safeParse(base).success).toBe(true);
    expect(announcementSchema.safeParse({ ...base, title: "  " }).success).toBe(false);
    expect(announcementSchema.safeParse({ ...base, body: "" }).success).toBe(false);
    expect(announcementSchema.safeParse({ ...base, branchIds: [] }).success).toBe(false);
    expect(announcementSchema.safeParse({ ...base, audience: "roles" }).success).toBe(false);
    expect(announcementSchema.safeParse({ ...base, audience: "all", branchIds: [] }).success).toBe(true);
  });

  it("sends only the list that goes with the audience", () => {
    expect(buildAnnouncementRequest({ ...base, title: " Hi ", roleIds: ["r1"] })).toEqual({
      title: "Hi",
      body: "At 5 pm in Khalda",
      audience_type: "branches",
      branch_ids: ["b1"],
    });
    expect(buildAnnouncementRequest({ ...base, audience: "all" })).toEqual({ title: "Staff meeting", body: "At 5 pm in Khalda", audience_type: "all" });
    expect(buildAnnouncementRequest({ ...base, audience: "roles", roleIds: ["r1"] }).role_ids).toEqual(["r1"]);
  });

  it("everyone and roles need the whole restaurant; withdraw: mine, or any with the whole restaurant, never twice", () => {
    expect(allowedAudiences(true)).toEqual(["all", "branches", "roles"]);
    expect(allowedAudiences(false)).toEqual(["branches"]);

    const mine = { createdBy: "me", withdrawnAt: null };

    expect(canWithdraw(mine, "me", false)).toBe(true);
    expect(canWithdraw({ ...mine, createdBy: "other" }, "me", false)).toBe(false);
    expect(canWithdraw({ ...mine, createdBy: "other" }, "me", true)).toBe(true);
    expect(canWithdraw({ ...mine, withdrawnAt: "2026-10-14T10:00:00Z" }, "me", true)).toBe(false);
  });
});
