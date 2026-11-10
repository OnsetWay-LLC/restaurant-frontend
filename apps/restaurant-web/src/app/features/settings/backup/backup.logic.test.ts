import { describe, expect, it } from "vitest";

import { backupActions, formatBytes, isEncrypted, requestTone, restoreProblems, restoreStep, scheduleProblems, type RestoreRequest } from "./backup-logic";

const now = new Date("2026-11-09T10:00:00Z");

const request = (patch: Partial<RestoreRequest>): RestoreRequest => ({ id: "r1", backup_id: "b1", status: "pending", expires_at: "2026-11-09T12:00:00Z", ...patch });

describe("restoreStep", () => {
  it("goes straight to restore when no approval is needed", () => {
    expect(restoreStep("b1", false, [request({})], now)).toEqual({ step: "direct" });
  });

  it("asks, waits, then restores with the approval", () => {
    expect(restoreStep("b1", true, [], now)).toEqual({ step: "request" });
    expect(restoreStep("b1", true, [request({})], now).step).toBe("pending");
    expect(restoreStep("b1", true, [request({}), request({ id: "r2", status: "approved" })], now)).toEqual({ step: "approved", request: request({ id: "r2", status: "approved" }) });
    expect(restoreStep("b1", true, [request({ status: "approved", expires_at: "2026-11-09T09:00:00Z" })], now).step).toBe("request");
    expect(restoreStep("b2", true, [request({ status: "approved" })], now).step).toBe("request");
  });
});

describe("helpers", () => {
  it("checks the phrase and password", () => {
    expect(restoreProblems("restore", "")).toEqual({ phrase: "backup.restore.errors.phrase", password: "backup.restore.errors.password" });
    expect(restoreProblems(" RESTORE ", "x")).toEqual({});
  });

  it("formats sizes and reads encryption", () => {
    expect(formatBytes(1536, "en")).toBe("1.5 KB");
    expect(formatBytes(0, "en")).toBeNull();
    expect(isEncrypted({ id: "1", file_name: "a.dump.enc" })).toBe(true);
    expect(isEncrypted({ id: "1", encrypted: false, file_name: "a.dump" })).toBe(false);
    expect(requestTone("rejected")).toBe("error");
    expect(requestTone("cancelled")).toBe("inactive");
  });
});

describe("nightly backup and row actions (SYS §3)", () => {
  it("checks hour and keeping days", () => {
    expect(scheduleProblems("3", "30")).toEqual({});
    expect(scheduleProblems("24", "0")).toEqual({ hour: true, retention: true });
  });

  it("offers download/restore only for a finished backup with its file", () => {
    expect(backupActions({ id: "1", status: "completed" })).toEqual({ download: true, restore: true, remove: true });
    expect(backupActions({ id: "1", status: "running" })).toEqual({ download: false, restore: false, remove: false });
    expect(backupActions({ id: "1", status: "completed", file_exists: false }).download).toBe(false);
  });
});
