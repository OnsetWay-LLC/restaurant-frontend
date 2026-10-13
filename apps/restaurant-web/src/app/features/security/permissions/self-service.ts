/*
 * ==========================================
 * SELF-SERVICE PERMISSIONS
 * ==========================================
 *
 * Any user linked to an active employee
 * punches and sends their own requests with
 * no role permission (HR Self-Service §1).
 * The "create" codes of these resources now
 * only mean "for another employee" — the role
 * screen says so, so nobody adds them to every
 * role "so staff can punch".
 */
export const SELF_SERVICE_RESOURCES: readonly string[] = [
  "att.check_in",
  "att.correction",
  "att.leave_request",
  "att.short_leave",
  "hr.shift_swap",
  "hr.advance",
];

export function isSelfServiceResource(resource: string): boolean {
  return SELF_SERVICE_RESOURCES.includes(resource);
}
