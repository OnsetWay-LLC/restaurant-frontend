/*
 * ==========================================
 * ACCOUNTING PERMISSION CODES
 * ==========================================
 *
 * Accounting — full frontend contract v4.0
 * §2. Screens follow these codes, never role
 * names (OWNER, CFO, HQ_ACCOUNTANT,
 * ACCOUNTANT, GENERAL_MANAGER, AUDITOR).
 * Codes marked "tenant" work only when given
 * for the whole restaurant; the rest also
 * per branch (the server checks the book).
 */
export const ACC = {
  chartView: "acc.chart-of-accounts.view",
  chartConfigure: "acc.chart-of-accounts.configure",
  chartDeactivate: "acc.chart-of-accounts.deactivate",
  // tenant
  modeChoose: "acc.coa-mode.choose",
  // tenant
  consolidatedView: "acc.coa-consolidated.view",
  accountantsManage: "acc.accountants.manage",
  branchBooksManage: "acc.branch-books.manage",
  mappingConfigure: "acc.account-mapping.configure",
  // tenant
  settingsConfigure: "acc.settings.configure",
  periodView: "acc.period.view",
  periodUpdate: "acc.period.update",
  periodApprove: "acc.period.approve",
  entryView: "acc.journal-entry.view",
  entryCreate: "acc.journal-entry.create",
  entryApprove: "acc.journal-entry.approve",
  entryVoid: "acc.journal-entry.void",
  ledgerView: "acc.general-ledger.view",
  trialBalanceView: "acc.trial-balance.view",
  voucherView: "acc.cash-voucher.view",
  voucherCreate: "acc.cash-voucher.create",
  voucherVoid: "acc.cash-voucher.void",
} as const;

/*
 * ACC-FX §1: exchange rates (head office).
 * View: general manager, finance manager,
 * accountant, auditor. Manage: finance
 * manager, accountant.
 */
export const FX = {
  view: "org.fx_rate.view",
  manage: "org.fx_rate.manage",
} as const;
