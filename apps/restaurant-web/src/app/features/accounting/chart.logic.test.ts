import { describe, expect, it } from "vitest";

import {
  accountCaps,
  accountFormSchema,
  accountFormValues,
  matchAccounts,
  motherLinkChoices,
  toCreateAccountBody,
  toUpdateAccountBody,
} from "./accounting-logic";

import type { Account, Book } from "./accounting.types";

const account = (extra: Partial<Account>): Account => ({
  id: "a",
  bookId: "b-ho",
  code: "1101001",
  name: "صندوق الكاشير",
  baseName: "صندوق الكاشير",
  names: { en: "Cashier drawer" },
  type: "asset",
  normalBalance: "debit",
  parentId: null,
  level: 4,
  isPostable: true,
  isSystem: false,
  systemKey: null,
  statement: "balance_sheet",
  counterpartBranchId: null,
  isOther: false,
  fromMother: false,
  motherAccountCode: null,
  cashFlowClass: null,
  isActive: true,
  balance: null,
  ...extra,
});

const book = (extra: Partial<Book> = {}): Book => ({
  branchId: "b-ho",
  branchName: "Head office",
  isMother: true,
  initialized: true,
  mode: "semi",
  linkedToMother: false,
  cashAccountMode: "per_branch",
  defaultMode: "semi",
  accountsCount: 1,
  unmappedKeys: [],
  readyToPost: true,
  ...extra,
});

const all = { configure: true, deactivate: true };

describe("what can be done to an account (§4)", () => {
  it("adds only under an active category", () => {
    expect(accountCaps(account({ level: 3 }), book(), all).add).toBe(true);
    expect(accountCaps(account({ level: 3, isActive: false }), book(), all).add).toBe(false);
    expect(accountCaps(account({ level: 4 }), book(), all).add).toBe(false);
  });

  it("locks names in an automatic chart and on what comes from the mother", () => {
    expect(accountCaps(account({}), book({ mode: "auto" }), all)).toMatchObject({ rename: false, remove: false, add: false });
    expect(accountCaps(account({ fromMother: true }), book({ isMother: false, linkedToMother: true }), all)).toMatchObject({ rename: false, remove: false, toggle: false });
    expect(accountCaps(account({}), book(), all)).toMatchObject({ rename: true, remove: true });
  });

  it("turns on / off with its own permission, never a system account", () => {
    expect(accountCaps(account({}), book(), { configure: true, deactivate: false }).toggle).toBe(false);
    expect(accountCaps(account({ isSystem: true }), book(), all)).toMatchObject({ toggle: false, remove: false, rename: true });
  });

  it("links to a mother account only in a branch's own chart", () => {
    expect(accountCaps(account({}), book(), all).motherLink).toBe(false);
    expect(accountCaps(account({}), book({ isMother: false, linkedToMother: true }), all).motherLink).toBe(false);
    expect(accountCaps(account({}), book({ isMother: false, mode: "scratch" }), all).motherLink).toBe(true);
    expect(accountCaps(account({ level: 3 }), book({ isMother: false, mode: "scratch" }), all).motherLink).toBe(false);
  });
});

describe("the account form", () => {
  it("starts from the saved name and its translations", () => {
    const values = accountFormValues(account({}), null);

    expect(values.name).toBe("صندوق الكاشير");
    expect(values.names.en).toBe("Cashier drawer");
    expect(values.names.fr).toBe("");
    expect(values.needsNature).toBe(false);
  });

  it("asks the side and statement under Other", () => {
    const values = { ...accountFormValues(null, account({ type: "other", level: 3 })), name: "Suspense" };
    const result = accountFormSchema.safeParse(values);

    expect(values.needsNature).toBe(true);
    expect(result.success ? [] : result.error.issues.map((issue) => issue.message)).toEqual([
      "accounts.form.errors.natureRequired",
      "accounts.form.errors.statementRequired",
    ]);
    expect(toCreateAccountBody({ ...values, normalBalance: "credit", statement: "balance_sheet", names: { en: " Suspense ", fr: "" } }, "p1")).toEqual({
      parent_account_id: "p1",
      name: "Suspense",
      names: { en: "Suspense" },
      normal_balance: "credit",
      statement: "balance_sheet",
    });
  });

  it("sends only what changed, a new name with its translations", () => {
    const base = account({});
    const caps = accountCaps(base, book({ isMother: false, mode: "scratch" }), all);
    const values = accountFormValues(base, null);

    expect(toUpdateAccountBody(values, base, caps)).toEqual({});
    expect(toUpdateAccountBody({ ...values, names: { ...values.names, fr: "Caisse" } }, base, caps)).toEqual({
      name: "صندوق الكاشير",
      names: { en: "Cashier drawer", fr: "Caisse" },
    });
    expect(toUpdateAccountBody({ ...values, isActive: false, cashFlowClass: "operating", motherCode: "1101001" }, base, caps)).toEqual({
      is_active: false,
      cash_flow_class: "operating",
      mother_account_code: "1101001",
    });
    expect(toUpdateAccountBody({ ...accountFormValues(account({ cashFlowClass: "cash" }), null), cashFlowClass: "" }, account({ cashFlowClass: "cash" }), caps)).toEqual({ cash_flow_class: null });
  });

  it("never sends what the user can't change", () => {
    const base = account({});
    const caps = accountCaps(base, book({ mode: "auto" }), { configure: true, deactivate: false });

    expect(toUpdateAccountBody({ ...accountFormValues(base, null), name: "x", isActive: false, cashFlowClass: "cash" }, base, caps)).toEqual({ cash_flow_class: "cash" });
  });
});

describe("chart helpers", () => {
  it("finds an account by a translated name too", () => {
    const list = [account({ id: "1", code: "1", level: 1, isPostable: false }), account({ id: "x", parentId: "1" })];

    expect(matchAccounts(list, "cashier", false).map((item) => item.id)).toEqual(["1", "x"]);
  });

  it("links to mother accounts of the same type", () => {
    const mother = [account({ id: "m1" }), account({ id: "m2", type: "expense" }), account({ id: "m3", level: 3 }), account({ id: "m4", isActive: false })];

    expect(motherLinkChoices({ type: "asset" }, mother).map((item) => item.id)).toEqual(["m1"]);
  });
});
