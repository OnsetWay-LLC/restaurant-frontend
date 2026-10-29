import { describe, expect, it } from "vitest";

import {
  bookSetupOptions,
  DEFAULT_ROOT_CODES,
  initializeBookSchema,
  initializeBookValues,
  localName,
  mapAccount,
  mapAccountingSettings,
  mapBook,
  mappingChoices,
  mapMappings,
  pickBook,
  rootCodeProblems,
  toInitializeBody,
} from "./accounting-logic";

import type { Account, Book, BookViewDto } from "./accounting.types";

const bookDto = (extra: Partial<BookViewDto> = {}): BookViewDto => ({
  branch_id: "b-ho",
  branch_name: "Head office",
  is_mother: true,
  initialized: true,
  mode: "semi",
  linked_to_mother: false,
  cash_account_mode: "per_branch",
  default_mode: "semi",
  accounts_count: 74,
  unmapped_keys: [],
  ready_to_post: true,
  ...extra,
});

const book = (extra: Partial<BookViewDto> = {}): Book => mapBook(bookDto(extra));

const account = (extra: Partial<Account>): Account => ({
  id: "a",
  bookId: "b-ho",
  code: "1101001",
  name: "Cash",
  baseName: "Cash",
  names: {},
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

describe("account names (§1)", () => {
  it("shows the reader's language, else the name", () => {
    expect(localName("صندوق", { ar: "صندوق", en: "Cash drawer" }, "en")).toBe("Cash drawer");
    expect(localName("صندوق", { ar: "صندوق", en: "Cash drawer" }, "en-GB")).toBe("Cash drawer");
    expect(localName("صندوق", { ar: "صندوق" }, "fr")).toBe("صندوق");
    expect(localName("صندوق", { fr: "  " }, "fr")).toBe("صندوق");
    expect(localName("صندوق", null, undefined)).toBe("صندوق");
  });

  it("maps the v4 account fields", () => {
    const mapped = mapAccount(
      {
        id: "x",
        book_branch_id: "b-ab",
        code: "1108001",
        name: "جاري عبدون",
        names: { en: "Abdoun current" },
        account_type: "asset",
        normal_balance: "debit",
        parent_account_id: "p",
        level: 4,
        is_postable: true,
        is_system: true,
        counterpart_branch_id: "b-ab",
        from_mother: true,
        cash_flow_class: "operating",
        is_active: true,
      },
      "en",
    );

    expect(mapped).toMatchObject({ bookId: "b-ab", name: "Abdoun current", counterpartBranchId: "b-ab", fromMother: true, cashFlowClass: "operating", systemKey: null });
  });
});

describe("books (§3)", () => {
  const mother = book();
  const abdoun = book({ branch_id: "b-ab", branch_name: "Abdoun", is_mother: false, initialized: false, mode: null });
  const sweifieh = book({ branch_id: "b-sw", branch_name: "Sweifieh", is_mother: false });

  it("opens on the book in the address, else the mother, else the first open one", () => {
    expect(pickBook([mother, abdoun, sweifieh], "b-sw")?.branchId).toBe("b-sw");
    expect(pickBook([mother, abdoun, sweifieh], "b-ab")?.branchId).toBe("b-ho");
    expect(pickBook([mother, sweifieh], null)?.branchId).toBe("b-ho");
    expect(pickBook([book({ initialized: false }), sweifieh], null)?.branchId).toBe("b-sw");
    expect(pickBook([book({ initialized: false })], null)).toBeNull();
  });

  it("opens the mother first; a branch may copy only a semi / scratch mother", () => {
    expect(bookSetupOptions(abdoun, { initialized: false, mode: null })).toMatchObject({ canOpen: false, needsMotherFirst: true, canCopy: false });
    expect(bookSetupOptions(abdoun, { initialized: true, mode: "semi" })).toMatchObject({ canOpen: true, canCopy: true, modeRequired: false });
    expect(bookSetupOptions(abdoun, { initialized: true, mode: "auto" }).canCopy).toBe(false);
    expect(bookSetupOptions(book({ initialized: false }), null)).toMatchObject({ canOpen: true, canCopy: false, modeRequired: true });
  });

  it("checks the from-scratch type numbers", () => {
    expect(rootCodeProblems(DEFAULT_ROOT_CODES)).toEqual({});
    expect(rootCodeProblems({ ...DEFAULT_ROOT_CODES, 1: "0100", 2: "1234567", 3: "x" })).toEqual({ 1: "format", 2: "format", 3: "format" });
    expect(rootCodeProblems({ ...DEFAULT_ROOT_CODES, 1: "100", 2: "100" })).toEqual({ 1: "duplicate", 2: "duplicate" });
  });

  it("starts the mother empty and a branch on the mother's mode", () => {
    expect(initializeBookValues(mother).mode).toBe("");
    expect(initializeBookValues(book({ is_mother: false, default_mode: "scratch" })).mode).toBe("scratch");
  });

  it("needs a mode unless copying, and valid numbers for scratch", () => {
    const base = initializeBookValues(mother);
    const issues = (values: typeof base) => {
      const result = initializeBookSchema.safeParse(values);

      return result.success ? [] : result.error.issues.map((issue) => issue.message);
    };

    expect(issues(base)).toEqual(["books.errors.modeRequired"]);
    expect(issues({ ...base, copy: true })).toEqual([]);
    expect(issues({ ...base, mode: "scratch", rootCodes: { ...DEFAULT_ROOT_CODES, 9: "1" } })).toEqual(["books.errors.root.duplicate", "books.errors.root.duplicate"]);
    expect(issues({ ...base, mode: "semi" })).toEqual([]);
  });

  it("sends the copy, the mode, or the mode with the numbers", () => {
    const values = initializeBookValues(mother);

    expect(toInitializeBody(abdoun, { ...values, copy: true })).toEqual({ copy_from_mother: true });
    expect(toInitializeBody(mother, { ...values, mode: "auto" })).toEqual({ mode: "auto" });
    expect(toInitializeBody(mother, { ...values, mode: "scratch", rootCodes: { ...DEFAULT_ROOT_CODES, 1: " 100 " } })).toEqual({
      mode: "scratch",
      root_codes: { ...DEFAULT_ROOT_CODES, 1: "100" },
    });
  });
});

describe("system accounts (§5)", () => {
  const accounts = [
    account({ id: "cash", type: "asset" }),
    account({ id: "off", type: "asset", isActive: false }),
    account({ id: "group", type: "asset", level: 3, isPostable: false }),
    account({ id: "sales", type: "revenue" }),
    account({ id: "other", type: "other" }),
    account({ id: "suppliers", type: "liability", level: 3, isPostable: false }),
    account({ id: "supplier", type: "liability" }),
  ];

  it("offers active level-4 accounts of the key's type, and Other", () => {
    expect(mappingChoices("cash_drawer", accounts).map((item) => item.id)).toEqual(["cash", "other"]);
    expect(mappingChoices("cash_over", accounts).map((item) => item.id)).toEqual(["sales", "other"]);
  });

  it("lets accounts payable be a parent liability", () => {
    expect(mappingChoices("accounts_payable", accounts).map((item) => item.id)).toEqual(["other", "suppliers", "supplier"]);
  });

  it("maps the book's mappings", () => {
    expect(
      mapMappings({
        book_branch_id: "b-ho",
        mode: "scratch",
        editable: true,
        unmapped_keys: ["cash_main"],
        items: [
          { mapping_key: "cash_drawer", label: "Cash drawer", account: { account_id: "a", account_code: "1101001", account_name: "Cash" } },
          { mapping_key: "cash_main", label: "Cash main", account: null },
        ],
      }),
    ).toEqual({
      bookId: "b-ho",
      mode: "scratch",
      editable: true,
      unmappedKeys: ["cash_main"],
      items: [
        { key: "cash_drawer", label: "Cash drawer", account: { accountId: "a", code: "1101001", name: "Cash" } },
        { key: "cash_main", label: "Cash main", account: null },
      ],
    });
  });
});

describe("settings (§6)", () => {
  it("defaults payroll to the branch and protection off", () => {
    expect(
      mapAccountingSettings({ is_configured: false, fiscal_year_start_month: null, posting_grace_months: 2, allow_self_approval: false, current_fiscal_year: null, updated_at: null }),
    ).toMatchObject({ payrollPostingMode: "branch", protectCurrentAccounts: false });
    expect(
      mapAccountingSettings({ is_configured: true, fiscal_year_start_month: 1, posting_grace_months: 2, allow_self_approval: true, payroll_posting_mode: "mother", protect_current_accounts: true, current_fiscal_year: 2026, updated_at: null }),
    ).toMatchObject({ payrollPostingMode: "mother", protectCurrentAccounts: true, allowSelfApproval: true });
  });
});
