/*
 * ==========================================
 * ACCOUNTING PERMISSION CODES
 * ==========================================
 *
 * Accounting — Core.md §2 + Reports.md §1,
 * checked against the role editor (13
 * codes). Restaurant-wide only: a role given
 * on one branch gets 403 (head office only).
 *
 * The "Accountant" role is preliminary —
 * screens follow these codes, never role
 * names.
 */
export const ACC = {
  chartView: "acc.chart-of-accounts.view",
  chartConfigure: "acc.chart-of-accounts.configure",
  mappingConfigure: "acc.account-mapping.configure",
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
