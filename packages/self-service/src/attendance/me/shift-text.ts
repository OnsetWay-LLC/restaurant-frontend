import {
  formatBranchTime,
  isolate,
} from "@onsetway/app-kit";

import type {
  ShiftAssignment,
} from "../attendance.types";

type Translate = (key: string, values?: Record<string, unknown>) => string;

/*
 * "Morning · 08:00 AM – 04:00 PM", or just
 * the times when the server sends no name
 * (never "undefined"), or "No shift today".
 */
export function shiftText(
  assignment: Pick<ShiftAssignment, "templateName" | "startAt" | "endAt"> | null,
  zone: string,
  locale: string,
  t: Translate,
): string {
  if (!assignment) {
    return t("today.noShift");
  }

  const from = isolate(formatBranchTime(assignment.startAt, zone, locale));
  const to = isolate(formatBranchTime(assignment.endAt, zone, locale));

  return assignment.templateName
    ? t("today.shift", { name: isolate(assignment.templateName), from, to })
    : t("today.shiftTime", { from, to });
}
