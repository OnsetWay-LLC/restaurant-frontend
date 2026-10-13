/*
 * HR v1.1 §1 — payroll: HR prepares and
 * calculates, the accountant approves (never
 * the one who submitted), the bank file for
 * HR and the accountant.
 */
export const PAY = {
  view: "hr.payroll.view",
  create: "hr.payroll.create",
  calculate: "hr.payroll.calculate",
  approve: "hr.payroll.approve",
  settings: "hr.payroll_settings.configure",
  statutory: "hr.statutory_config.configure",
  bankFile: "hr.bank_transfer.create",
} as const;
