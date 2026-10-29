/*
 * TAX v2.1 §1.
 *
 *   config.view            settings, groups, rates; a branch's own screens
 *                          (owner, accountant, auditor, branch manager)
 *   config.configure       everything at the head office + exemption reasons (owner)
 *   branch_rate.configure  a branch changes its own rate (owner, branch manager)
 *   compute.preview        POST /tax/compute
 *   calculation_log.view   the calculation log
 *   exemption.request      ask, attach the certificate, cancel
 *   exemption.approve      approve / reject
 *   exemption.view         the exemptions and their certificates
 */
export const TAX = {
  configView: "tax.config.view",
  configure: "tax.config.configure",
  branchRateConfigure: "tax.branch_rate.configure",
  computePreview: "tax.compute.preview",
  calcLogView: "tax.calculation_log.view",
  exemptionRequest: "tax.exemption.request",
  exemptionApprove: "tax.exemption.approve",
  exemptionView: "tax.exemption.view",
} as const;
