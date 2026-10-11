/*
 * ==========================================
 * ATTENDANCE PERMISSION CODES
 * ==========================================
 *
 * HR & Attendance v1.0 §1. Self-service
 * (punch, my corrections) is everyone's;
 * the rest is for managers / HR. Data is
 * filtered by the user's branches.
 */
export const ATT = {
  settingsConfigure: "att.settings.configure",
  templateConfigure: "att.shift_template.configure",
  shiftView: "att.shift.view",
  shiftAssign: "att.shift.assign",
  checkInCreate: "att.check_in.create",
  checkInView: "att.check_in.view",
  correctionCreate: "att.correction.create",
  correctionApprove: "att.correction.approve",
  correctionOverride: "att.correction.override_window",
  summaryView: "att.summary.view",
  summaryRecompute: "att.summary.recompute",
  overtimeApprove: "att.overtime.approve",

  // HR v1.1 §1 — leave, short leave, absence, lateness
  leaveTypeConfigure: "att.leave_type.configure",
  entitlementConfigure: "att.leave_entitlement.configure",
  leaveLedgerView: "att.leave_ledger.view",
  leaveRequestCreate: "att.leave_request.create",
  leaveHrApprove: "att.leave_request.hr_approve",
  leaveApprove: "att.leave_request.approve",
  leaveApproveExcess: "att.leave_request.approve_excess",
  shortLeaveCreate: "att.short_leave.create",
  shortLeaveRetroactive: "att.short_leave.retroactive",
  shortLeaveHrApprove: "att.short_leave.hr_approve",
  shortLeaveApprove: "att.short_leave.approve",
  shortLeaveConversion: "att.short_leave_conversion.run",
  absenceRun: "att.absence.run",
  absenceVoid: "att.absence.void",
  latenessPolicyConfigure: "att.lateness_policy.configure",
  latenessEvaluate: "att.lateness.evaluate",

  // HR v1.1 §9 — monthly sheet (HR approval locks the month)
  monthlySheetView: "att.monthly_sheet.view",
  monthlySheetGenerate: "att.monthly_sheet.generate",
  monthlySheetApprove: "att.monthly_sheet.approve",
  monthlySheetHrApprove: "att.monthly_sheet.hr_approve",
} as const;

/*
 * HR v1.1 §8 — penalties & incentives: the
 * branch manager records, HR approves.
 */
export const DISC = {
  view: "hr.disciplinary_action.view",
  create: "hr.disciplinary_action.create",
  approve: "hr.disciplinary_action.approve",
} as const;
