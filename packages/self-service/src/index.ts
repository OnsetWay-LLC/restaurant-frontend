/*
 * ==========================================
 * @onsetway/self-service
 * ==========================================
 *
 * The employee's own attendance — punch,
 * schedule, punches and corrections, shift
 * swaps — shared by:
 *
 * - Platform «My account» (/account) and the
 *   punch strip on the apps page, so ANY
 *   employee can punch, whatever app they have
 * - Restaurant's manager screens (same types,
 *   queries, rows and cards)
 *
 * Times are read in the branch's zone:
 * wrap with <BranchZonesProvider>.
 */

// attendance (HR & Attendance v1.0)
export * from "./attendance/attendance.types";
export * from "./attendance/attendance-logic";
export * from "./attendance/attendance.api";
export * from "./attendance/attendance.queries";
export * from "./attendance/attendance-permissions";
export * from "./attendance/components/attendance-ui";
export * from "./attendance/components/PunchRow";
export * from "./attendance/components/CorrectionRow";
export * from "./attendance/components/DaySummaryRow";
export * from "./attendance/me/TodayPunchCard";
export * from "./attendance/me/PunchStrip";
export * from "./attendance/me/MyShiftsSection";
export * from "./attendance/me/MyScheduleSection";
export * from "./attendance/me/MyAttendanceSection";
export * from "./attendance/me/CorrectionRequestSheet";
export * from "./attendance/me/use-punch-action";
export * from "./attendance/me/shift-text";

// shift swaps (v1.2 §4)
export * from "./swaps/swaps.types";
export * from "./swaps/swap-logic";
export * from "./swaps/swaps.api";
export * from "./swaps/swaps.queries";
export * from "./swaps/components/SwapCard";
export * from "./swaps/components/MySwapsSection";
export * from "./swaps/components/RequestSwapSheet";

// branch time zones
export * from "./zone-context";
export * from "./BranchZonesProvider";

// leave, short leave, absence, lateness (HR v1.1 §2–§7)
export * from "./leaves/leaves.types";
export * from "./leaves/leave-logic";
export * from "./leaves/leaves.api";
export * from "./leaves/leaves.queries";
export * from "./leaves/components/leave-ui";
export * from "./leaves/components/LeaveRequestSheet";
export * from "./leaves/components/ShortLeaveSheet";
export * from "./leaves/components/LedgerSheet";
export * from "./leaves/components/MyLeavesPanel";

// HR v1.1 §8 — penalties & incentives
export * from "./discipline/discipline.types";
export * from "./discipline/discipline-logic";
export * from "./discipline/discipline.api";
export * from "./discipline/discipline.queries";
export * from "./discipline/components/discipline-ui";
export * from "./discipline/components/MyDisciplinePanel";

// HR v1.1 §9 — monthly attendance sheet
export * from "./monthly/monthly.types";
export * from "./monthly/monthly-logic";
export * from "./monthly/monthly.api";
export * from "./monthly/monthly.queries";
export * from "./monthly/components/sheet-ui";
export * from "./monthly/components/MySheetPanel";

// HR v1.2 §2 — employee advances
export * from "./advances/advances.types";
export * from "./advances/advance-permissions";
export * from "./advances/advance-logic";
export * from "./advances/advances.api";
export * from "./advances/advances.queries";
export * from "./advances/components/advance-ui";
export * from "./advances/components/RequestAdvanceSheet";
export * from "./advances/components/MyAdvancesPanel";

// HR v1.1 §10 + v1.2 §0, §3 — payroll, payslips, end of service
export * from "./payroll/payroll.types";
export * from "./payroll/payroll-permissions";
export * from "./payroll/payroll-logic";
export * from "./payroll/payroll.api";
export * from "./payroll/payroll.queries";
export * from "./payroll/components/payroll-ui";
export * from "./payroll/components/MyPayslipsPanel";

// Weekly edits v2 §4 — employee account statement
export * from "./statement/statement.types";
export * from "./statement/statement-logic";
export * from "./statement/statement.api";
export * from "./statement/statement.queries";
export * from "./statement/components/AccountStatementView";

// HR v1.2 §5 — performance reviews
export * from "./performance/performance.types";
export * from "./performance/performance-logic";
export * from "./performance/performance.api";
export * from "./performance/performance.queries";
export * from "./performance/components/review-ui";
export * from "./performance/components/MyReviewsPanel";

// printers (K1 + printer setup wizard, 2026-11-23)
export * from "./printer-setup";

// table bookings: call / WhatsApp the guest (2026-11-25)
export * from "./reservations";
