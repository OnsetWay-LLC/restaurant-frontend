import { describe, expect, it } from "vitest";

import { dedupeAccountsByCode } from "./accounting-logic";

import {
  accountFamily,
  accountHintKey,
  accountsForMethod,
  cashListProblem,
  keepAccountFor,
  methodFitsAccount,
  methodsForAccount,
  methodsWithAccounts,
} from "./vouchers/method-accounts";

const box = { id: "box", code: "1101001" };
const bank = { id: "bank", code: "1102001" };
const card = { id: "card", code: "1103001" };
const manual = { id: "manual", code: "1190001" };
const all = [box, bank, card, manual];

describe("payment method ↔ paying account (2026-11-23 §1)", () => {
  it("reads the family from the code's start", () => {
    expect(accountFamily("1101005")).toBe("cash");
    expect(accountFamily("1102")).toBe("bank");
    expect(accountFamily("1103002")).toBe("collection");
    expect(accountFamily("1190001")).toBe("other");
    expect(accountFamily(null)).toBe("other");
  });

  it("cash only from / into a cash box, both ways", () => {
    expect(accountsForMethod(all, "cash", "payment")).toEqual([box, manual]);
    expect(accountsForMethod(all, "cash", "receipt")).toEqual([box, manual]);
  });

  it("transfer, cheque, card, wallet: paying from a bank only; receiving into a bank or collection", () => {
    for (const method of ["bank_transfer", "cheque", "card", "wallet"]) {
      expect(accountsForMethod(all, method, "payment")).toEqual([bank, manual]);
      expect(accountsForMethod(all, method, "receipt")).toEqual([bank, card, manual]);
    }
  });

  it("no method → nothing checked; an account outside 1101/1102/1103 → always fits", () => {
    expect(accountsForMethod(all, "", "payment")).toEqual(all);
    expect(methodFitsAccount("cash", manual.code, "payment")).toBe(true);
    expect(methodFitsAccount("cheque", box.code, "payment")).toBe(false);
    expect(methodFitsAccount("card", card.code, "payment")).toBe(false);
    expect(methodFitsAccount("card", card.code, "receipt")).toBe(true);
  });

  it("the reverse: the methods an account allows", () => {
    expect(methodsForAccount(box.code, "payment")).toEqual(["cash"]);
    expect(methodsForAccount(bank.code, "payment")).toEqual(["bank_transfer", "cheque", "card", "wallet"]);
    expect(methodsForAccount(card.code, "payment")).toEqual([]);
    expect(methodsForAccount(card.code, "receipt")).toEqual(["bank_transfer", "cheque", "card", "wallet"]);
    expect(methodsForAccount(manual.code, "payment")).toHaveLength(5);
    expect(methodsWithAccounts([box], "payment")).toEqual(["cash"]);
  });

  it("a new method keeps the account only when it still fits", () => {
    expect(keepAccountFor(all, "box", "cash", "payment")).toBe("box");
    expect(keepAccountFor(all, "box", "cheque", "payment")).toBe("");
    expect(keepAccountFor(all, "card", "card", "receipt")).toBe("card");
    expect(keepAccountFor(all, "missing", "cash", "payment")).toBe("");
  });

  it("the hint says what the list is limited to", () => {
    expect(accountHintKey("", "payment")).toBe("any");
    expect(accountHintKey("cash", "receipt")).toBe("cash");
    expect(accountHintKey("wallet", "payment")).toBe("bank");
    expect(accountHintKey("wallet", "receipt")).toBe("bankOrCollection");
  });
});

describe("why «pay from» is empty (testing note 2026-11-23)", () => {
  const ok = { bookKnown: true, bookInitialized: true, accountsStatus: "success" as const, allCash: 2, forMethod: 1 };

  it("a branch whose books aren't set up is not «no accounts»", () => {
    expect(cashListProblem({ ...ok, bookInitialized: false, accountsStatus: "error", allCash: 0, forMethod: 0 })).toBe("noBook");
    expect(cashListProblem({ ...ok, bookInitialized: false, allCash: 0, forMethod: 0 })).toBe("noBook");
    expect(cashListProblem({ ...ok, bookKnown: false, bookInitialized: null, allCash: 0, forMethod: 0 })).toBe("noBook");
  });

  it("loading, no permission, a failure, no cash accounts, none for the method", () => {
    expect(cashListProblem({ ...ok, accountsStatus: "pending" })).toBe("loading");
    expect(cashListProblem({ ...ok, accountsStatus: "error", accountsForbidden: true })).toBe("noAccess");
    expect(cashListProblem({ ...ok, accountsStatus: "error" })).toBe("error");
    expect(cashListProblem({ ...ok, allCash: 0, forMethod: 0 })).toBe("noCash");
    expect(cashListProblem({ ...ok, forMethod: 0 })).toBe("noneForMethod");
    expect(cashListProblem(ok)).toBeNull();
  });
});

describe("one account per code («Add service» listed each twice)", () => {
  it("keeps the first copy of each code", () => {
    const mother = { id: "m", code: "5101001" };
    const branch = { id: "b", code: "5101001" };
    const other = { id: "o", code: "5102001" };

    expect(dedupeAccountsByCode([mother, branch, other])).toEqual([mother, other]);
  });
});
