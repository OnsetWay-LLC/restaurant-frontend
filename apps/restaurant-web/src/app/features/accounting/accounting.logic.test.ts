import { describe, expect, it } from "vitest";

import {
  emptyLine,
  entryActions,
  entryBalance,
  entryFormSchema,
  entryToForm,
  flattenAccounts,
  isAgainstNature,
  lineProblem,
  mapEntry,
  mapPeriod,
  matchAccounts,
  periodState,
  toSaveEntryRequest,
  type EntryFormValues,
} from "./accounting-logic";

import type { AccountDto, JournalEntryDto } from "./accounting.types";

const account = (
  id: string,
  code: string,
  name: string,
  parent: string | null,
  extra: Partial<AccountDto> = {},
): AccountDto => ({
  id,
  code,
  name,
  account_type: "asset",
  normal_balance: "debit",
  parent_account_id: parent,
  level: code.length <= 2 ? code.length : code.length / 2 + 1,
  is_postable: code.length >= 4,
  is_system: code.length === 1,
  is_active: true,
  ...extra,
});

const line = (debit: string, credit: string, accountId = "a") => ({
  ...emptyLine(),
  accountId,
  debit,
  credit,
});

describe("chart of accounts", () => {
  const tree = [
    {
      ...account("1", "1", "Assets", null),
      children: [
        {
          ...account("11", "11", "Current assets", "1"),
          children: [account("1102", "1102", "Bank", "11"), account("1101", "1101", "Cash", "11")],
        },
      ],
    },
  ];

  it("flattens ?tree=true in code order", () => {
    expect(flattenAccounts(tree).map((row) => row.code)).toEqual(["1", "11", "1101", "1102"]);
  });

  it("search keeps the parents of every match; inactive hidden unless asked", () => {
    const accounts = flattenAccounts(tree);
    const off = accounts.map((row) => (row.code === "1102" ? { ...row, isActive: false } : row));

    expect(matchAccounts(accounts, "cash", false).map((row) => row.code)).toEqual(["1", "11", "1101"]);
    expect(matchAccounts(accounts, "110", false)).toHaveLength(4);
    expect(matchAccounts(off, "", false).map((row) => row.code)).not.toContain("1102");
    expect(matchAccounts(off, "", true).map((row) => row.code)).toContain("1102");
  });
});

describe("periods", () => {
  it("locked wins over the status", () => {
    expect(periodState({ status: "open", is_locked: false })).toBe("open");
    expect(periodState({ status: "closed", is_locked: false })).toBe("closed");
    expect(periodState({ status: "open", is_locked: true })).toBe("locked");
  });

  it("maps a period", () => {
    expect(
      mapPeriod({
        id: "p9",
        fiscal_year: 2026,
        period_number: 9,
        start_date: "2026-09-01",
        end_date: "2026-09-30",
        status: "open",
        closed_at: null,
        reopened_at: null,
        reopen_reason: null,
        editable_until: "2026-11-30",
        is_locked: false,
      }),
    ).toMatchObject({ number: 9, state: "open", editableUntil: "2026-11-30" });
  });
});

describe("what can be done with an entry (§7.1)", () => {
  const everyone = { canCreate: true, canApprove: true, canVoid: true, isMine: false, allowSelfApproval: false };

  it("draft: edit, delete, submit", () => {
    expect(entryActions({ status: "draft", type: "manual" }, everyone)).toMatchObject({
      edit: true,
      remove: true,
      submit: true,
      approve: false,
      reverse: false,
    });
  });

  it("waiting: approve / reject; your own entry is blocked without self-approval", () => {
    expect(entryActions({ status: "pending_approval", type: "manual" }, everyone)).toMatchObject({
      approve: true,
      approveBlocked: false,
      reject: true,
      edit: false,
    });
    expect(
      entryActions({ status: "pending_approval", type: "manual" }, { ...everyone, isMine: true }).approveBlocked,
    ).toBe(true);
    expect(
      entryActions(
        { status: "pending_approval", type: "manual" },
        { ...everyone, isMine: true, allowSelfApproval: true },
      ).approveBlocked,
    ).toBe(false);
  });

  it("posted: reverse manual entries only — never a reversal or an automatic one, never without the void code", () => {
    expect(entryActions({ status: "posted", type: "manual" }, everyone).reverse).toBe(true);
    /*
     * v1.2 §3: an inventory entry is
     * corrected by reversing its movement.
     */
    expect(entryActions({ status: "posted", type: "inventory" }, everyone).reverse).toBe(false);
    expect(entryActions({ status: "posted", type: "reversal" }, everyone).reverse).toBe(false);
    expect(entryActions({ status: "posted", type: "manual" }, { ...everyone, canVoid: false }).reverse).toBe(false);
    expect(Object.values(entryActions({ status: "reversed", type: "manual" }, everyone)).some(Boolean)).toBe(false);
  });
});

describe("journal entry form", () => {
  const values = (lines: EntryFormValues["lines"]): EntryFormValues => ({
    date: "2026-10-01",
    description: "Cash to bank",
    isOpening: false,
    lines,
  });

  it("one amount per line, above zero, max 4 decimals", () => {
    expect(lineProblem({ debit: "500", credit: "" })).toBeNull();
    expect(lineProblem({ debit: "500", credit: "1" })?.message).toBe("entries.form.errors.bothSides");
    // P2: one amount at most 999,999,999,999.9999.
    expect(lineProblem({ debit: "1000000000000", credit: "" })).toEqual({ field: "debit", message: "entries.form.errors.amountTooBig" });
    expect(lineProblem({ debit: "", credit: "" })?.message).toBe("entries.form.errors.amountRequired");
    expect(lineProblem({ debit: "0", credit: "0" })?.message).toBe("entries.form.errors.amountRequired");
    expect(lineProblem({ debit: "1.12345", credit: "" })?.message).toBe("entries.form.errors.amountInvalid");
  });

  it("the live bar adds exactly", () => {
    expect(entryBalance([line("0.1", ""), line("0.2", ""), line("", "0.3")])).toEqual({
      debit: "0.3000",
      credit: "0.3000",
      difference: "0.0000",
      balanced: true,
    });
    expect(entryBalance([line("500", ""), line("", "499.5")]).difference).toBe("0.5000");
    expect(entryBalance([line("", ""), line("", "")]).balanced).toBe(false);
  });

  it("needs 2 lines, accounts, and balance", () => {
    const messages = (input: EntryFormValues) => {
      const result = entryFormSchema.safeParse(input);

      return result.success ? [] : result.error.issues.map((issue) => issue.message);
    };

    expect(messages(values([line("500", "", "a"), line("", "500", "b")]))).toEqual([]);
    expect(messages(values([line("500", "")]))).toContain("entries.form.errors.minLines");
    expect(messages(values([line("500", "", ""), line("", "500")]))).toContain(
      "entries.form.errors.accountRequired",
    );
    expect(messages(values([line("500", ""), line("", "400")]))).toContain("entries.form.errors.unbalanced");
  });

  it("request: one side per line, branch and note only when given", () => {
    expect(
      toSaveEntryRequest(
        values([
          { ...line("500", "", "bank"), description: "deposit" },
          { ...line("", "500", "cash"), branchId: "b1" },
        ]),
      ),
    ).toEqual({
      entry_date: "2026-10-01",
      description: "Cash to bank",
      lines: [
        { account_id: "bank", debit: 500, description: "deposit" },
        { account_id: "cash", credit: 500, branch_id: "b1" },
      ],
    });
  });

  it("a saved draft comes back into the form", () => {
    const dto: JournalEntryDto = {
      id: "j1",
      entry_number: "JE-000001",
      entry_date: "2026-10-01",
      period_id: null,
      entry_type: "manual",
      status: "draft",
      description: null,
      source_module: null,
      total_debit: "500.0000",
      total_credit: "500.0000",
      reverses_entry_id: null,
      reversed_by_entry_id: null,
      created_at: "",
      created_by: "u1",
      updated_at: null,
      submitted_at: null,
      approved_at: null,
      rejected_at: null,
      rejection_reason: null,
      posted_at: null,
      reversed_at: null,
      reversal_reason: null,
      lines: [
        { id: "l2", line_no: 2, account_id: "cash", account_code: "1101", account_name: "Cash", branch_id: null, branch_name: null, debit: "0.0000", credit: "500.0000", description: null },
        { id: "l1", line_no: 1, account_id: "bank", account_code: "1102", account_name: "Bank", branch_id: "b1", branch_name: "Main", debit: "500.0000", credit: "0.0000", description: "x" },
      ],
    };

    const back = entryToForm(mapEntry(dto));

    expect(back.lines.map((row) => [row.accountId, row.debit, row.credit, row.branchId])).toEqual([
      ["bank", "500", "", "b1"],
      ["cash", "", "500", ""],
    ]);
  });
});

describe("reports", () => {
  it("a negative balance is against the account's nature", () => {
    expect(isAgainstNature("-200.0000")).toBe(true);
    expect(isAgainstNature("700.0000")).toBe(false);
    expect(isAgainstNature("0.0000")).toBe(false);
  });
});
