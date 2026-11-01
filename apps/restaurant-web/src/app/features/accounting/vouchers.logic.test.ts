import { describe, expect, it } from "vitest";

import { entryActions, isAutomaticEntry, toSaveEntryRequest } from "./accounting-logic";

import { mapBalances } from "./parties/parties.api";

import { canVoidVoucher, toVoucherBody, voucherFormSchema, voucherFormValues } from "./vouchers/vouchers-logic";

const base = voucherFormValues("payment", "2026-10-29");

const issues = (values: typeof base) => {
  const result = voucherFormSchema.safeParse(values);

  return result.success ? [] : result.error.issues.map((issue) => issue.message);
};

describe("cash vouchers (§8)", () => {
  it("starts a receipt from a delivery company and a payment to a supplier", () => {
    expect(voucherFormValues("receipt", "2026-10-29").partyType).toBe("delivery_provider");
    expect(base.partyType).toBe("supplier");
  });

  it("needs the cash account, a party (or an account) and an amount above 0", () => {
    expect(issues(base)).toEqual(["vouchers.errors.cashRequired", "vouchers.errors.amount", "vouchers.errors.partyRequired"]);
    expect(issues({ ...base, cashAccountId: "c", partyType: "account", amount: "5" })).toEqual(["vouchers.errors.counterRequired"]);
    expect(issues({ ...base, cashAccountId: "c", partyType: "account", counterAccountId: "c", amount: "5" })).toEqual(["vouchers.errors.sameAccount"]);
    expect(issues({ ...base, cashAccountId: "c", partyId: "s", amount: "0" })).toEqual(["vouchers.errors.amount"]);
    expect(issues({ ...base, cashAccountId: "c", partyId: "s", amount: "12,5" })).toEqual([]);
  });

  it("sends only the fields of the chosen party, the amount as a 4-decimal string", () => {
    expect(toVoucherBody({ ...base, cashAccountId: "c", partyId: "s", amount: "12,5", reference: "CHQ-1" }, "b-ho")).toEqual({
      kind: "payment",
      book_branch_id: "b-ho",
      voucher_date: "2026-10-29",
      cash_account_id: "c",
      party_type: "supplier",
      party_id: "s",
      amount: "12.5000",
      payment_method: "cash",
      reference: "CHQ-1",
    });
    expect(toVoucherBody({ ...base, cashAccountId: "c", partyType: "employee", partyId: "e", employeePurpose: "salary", amount: "300" }, "b-ho")).toMatchObject({
      party_type: "employee",
      party_id: "e",
      employee_purpose: "salary",
    });
    expect(toVoucherBody({ ...base, cashAccountId: "c", partyType: "account", counterAccountId: "x", amount: "1" }, "b-ho")).not.toHaveProperty("party_id");
  });

  it("voids a posted voucher only, with the permission", () => {
    expect(canVoidVoucher({ status: "posted" }, true)).toBe(true);
    expect(canVoidVoucher({ status: "voided" }, true)).toBe(false);
    expect(canVoidVoucher({ status: "posted" }, false)).toBe(false);
  });
});

describe("entries v4 (§7)", () => {
  const everyone = { canCreate: true, canApprove: true, canVoid: true, isMine: false, allowSelfApproval: false };

  it("reverses manual and opening entries here, automatic ones at their source", () => {
    expect(entryActions({ status: "posted", type: "opening" }, everyone).reverse).toBe(true);
    expect(entryActions({ status: "posted", type: "purchase" }, everyone).reverse).toBe(false);
    expect(entryActions({ status: "posted", type: "closing" }, everyone).reverse).toBe(false);
    expect(isAutomaticEntry("receipt")).toBe(true);
    expect(isAutomaticEntry("opening")).toBe(false);
  });

  it("marks the opening entry", () => {
    const lines = [
      { key: "1", accountId: "a", debit: "5", credit: "", branchId: "", description: "" },
      { key: "2", accountId: "b", debit: "", credit: "5", branchId: "", description: "" },
    ];

    expect(toSaveEntryRequest({ date: "2026-01-01", description: "", isOpening: true, lines })).toMatchObject({ is_opening: true });
    expect(toSaveEntryRequest({ date: "2026-01-01", description: "", isOpening: false, lines })).not.toHaveProperty("is_opening");
  });
});

describe("party balances (§9)", () => {
  it("maps balances and aging", () => {
    const aging = { d0_30: "180.0000", d31_60: "320.0000", d61_90: "300.0000", d91_plus: "0.0000" };

    expect(
      mapBalances({
        party_type: "supplier",
        as_of: "2026-10-29",
        natural_side: "credit",
        items: [{ party_id: "s1", code: "SUP-0001", name: "Fresh", account_id: "a", balance: "800.0000", aging, unapplied: "0.0000" }],
        totals: { balance: "800.0000", aging, unapplied: "0.0000" },
      }).items[0],
    ).toEqual({ partyId: "s1", code: "SUP-0001", name: "Fresh", accountId: "a", balance: "800.0000", aging, unapplied: "0.0000" });
  });
});
