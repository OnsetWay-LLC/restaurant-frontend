/*
 * HR v1.2 §1 — advances: anyone asks; the
 * branch manager, then HR approve; the
 * accountant pays out; repayments by the
 * accountant or HR.
 */
export const ADV = {
  view: "hr.advance.view",
  create: "hr.advance.create",
  managerApprove: "hr.advance.manager_approve",
  hrApprove: "hr.advance.hr_approve",
  disburse: "hr.advance.disburse",
  repay: "hr.advance.repayment.record",
  // W3 §1 — policy and eligibility override
  policyConfigure: "hr.advance_policy.configure",
  overrideEligibility: "hr.advance.override_eligibility",
  // W3 §4 — change the plan, defer one installment
  planAmend: "hr.advance.repayment_plan.amend",
  installmentDefer: "hr.advance.installment.defer",
} as const;
