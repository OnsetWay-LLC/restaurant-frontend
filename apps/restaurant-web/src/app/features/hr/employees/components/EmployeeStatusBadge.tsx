import {
  useTranslation,
} from "@onsetway/i18n";

import {
  StatusBadge,
} from "@onsetway/ui";

import {
  EMPLOYMENT_STATUS_TONE,
} from "../employee-logic";

import type {
  EmploymentStatus,
} from "../employees.types";

/*
 * active green · on leave blue · suspended
 * amber · terminated grey.
 */
export function EmployeeStatusBadge({
  status,
}: {
  status: EmploymentStatus;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/hr",
    );

  return (
    <StatusBadge
      status={
        EMPLOYMENT_STATUS_TONE[status]
      }
    >
      {t(`employees.status.${status}`)}
    </StatusBadge>
  );
}
