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
} as const;
