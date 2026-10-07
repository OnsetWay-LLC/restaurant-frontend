import {
  useState,
} from "react";

import {
  Fingerprint,
  KeyRound,
  MapPinned,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  FormField,
  Input,
  SelectableCardGroup,
  toast,
} from "@onsetway/ui";

import {
  formatDay,
  todayDay,
} from "../../../../lib/calendar-day";

import {
  mapServerError,
} from "../../../../lib/server-errors";

import {
  statusChange,
  terminationProblem,
} from "../employee-logic";

import {
  useSetAttendanceMethod,
  useUpdateEmployee,
} from "../employees.queries";

import {
  ATTENDANCE_METHODS,
  type AttendanceMethod,
  type Employee,
  type EmploymentStatus,
} from "../employees.types";

const METHOD_ICON = {
  biometric: Fingerprint,
  pin: KeyRound,
  geofenced_mobile: MapPinned,
} as const;

function useShowError() {
  const {
    t,
  } =
    useTranslation(
      "errors",
    );

  return (error: unknown) => {
    const mapped =
      mapServerError(error);

    toast.error(
      t(
        mapped.alert?.messageKey ??
          "server.GENERIC",
        mapped.alert?.values,
      ),
    );
  };
}

/*
 * ==========================================
 * CHANGE EMPLOYMENT STATUS (§6)
 * ==========================================
 *
 * PATCH /hr/employees/:id
 * { employment_status[, termination_date] }
 * (hr.employee.update).
 *
 * - On leave / Suspended / Back to work:
 *   one confirmation.
 * - End employment: a required last day —
 *   not before the hire date (checked here
 *   and by the server).
 * - Back from terminated: the server clears
 *   the termination date by itself.
 *
 * Mounted per opening.
 */
export function EmploymentStatusDialog({
  employee,
  target,
  onOpenChange,
}: {
  employee: Employee;
  target: EmploymentStatus;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/hr",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const update =
    useUpdateEmployee(
      employee.id,
    );

  const showError =
    useShowError();

  const [
    lastDay,
    setLastDay,
  ] =
    useState(
      todayDay() <
        employee.hireDate
        ? employee.hireDate
        : todayDay(),
    );

  const [
    serverField,
    setServerField,
  ] =
    useState<string | null>(null);

  const terminating =
    target === "terminated";

  const problem =
    terminating
      ? terminationProblem(
          employee.hireDate,
          lastDay,
        )
      : null;

  const locale =
    i18n.resolvedLanguage ??
    "en";

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t(
        `employees.statusDialog.${target}.title`,
        {
          name: employee.fullName,
        },
      )}
      description={t(
        `employees.statusDialog.${target}.description`,
      )}
      cancelLabel={t("common.cancel")}
      confirmLabel={t(
        `employees.statusDialog.${target}.confirm`,
      )}
      confirmLoadingLabel={t(
        "common.saving",
      )}
      confirmVariant={
        terminating ||
        target === "suspended"
          ? "destructive"
          : "primary"
      }
      confirmDisabled={
        problem !== null
      }
      onConfirm={async () => {
        setServerField(null);

        await update.mutateAsync(
          statusChange(
            target,
            lastDay,
          ),
        );

        toast.success(
          t("employees.statusDialog.saved", {
            name: employee.fullName,
            status: t(
              `employees.status.${target}`,
            ),
          }),
        );
      }}
      onConfirmError={(error) => {
        const mapped =
          mapServerError(error);

        const code =
          mapped.alert?.messageKey;

        if (
          code ===
            "server.INVALID_TERMINATION_DATE" ||
          code ===
            "server.TERMINATION_DATE_REQUIRED"
        ) {
          setServerField(
            tErrors(code),
          );

          return;
        }

        showError(error);
      }}
    >
      {terminating && (
        <FormField
          id="termination-date"
          label={t("employees.fields.terminationDate")}
          required
          description={t(
            "employees.statusDialog.terminated.hint",
            {
              date: formatDay(
                employee.hireDate,
                locale,
              ),
            },
          )}
          error={
            serverField ??
            (problem &&
            problem !== "required"
              ? t(
                  `employees.statusDialog.terminated.problem.${problem}`,
                )
              : undefined)
          }
        >
          <Input
            id="termination-date"
            type="date"
            min={employee.hireDate}
            value={lastDay}
            isInvalid={Boolean(
              serverField ||
                (problem &&
                  problem !== "required"),
            )}
            onChange={(event) => {
              setServerField(null);
              setLastDay(
                event.target.value,
              );
            }}
          />
        </FormField>
      )}
    </ConfirmDialog>
  );
}

/*
 * ==========================================
 * ATTENDANCE METHOD (§7)
 * ==========================================
 *
 * PATCH /hr/employees/:id/attendance-method
 * (hr.employee.update) — the quick action:
 * fingerprint, PIN code, or the mobile app
 * inside the branch's area.
 */
export function AttendanceMethodDialog({
  employee,
  onOpenChange,
}: {
  employee: Employee;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/hr",
    );

  const save =
    useSetAttendanceMethod(
      employee.id,
    );

  const showError =
    useShowError();

  const [
    method,
    setMethod,
  ] =
    useState<AttendanceMethod | "">(
      employee.attendanceMethod ??
        "",
    );

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("employees.attendanceDialog.title", {
        name: employee.fullName,
      })}
      description={t(
        "employees.attendanceDialog.description",
      )}
      cancelLabel={t("common.cancel")}
      confirmLabel={t("common.save")}
      confirmLoadingLabel={t(
        "common.saving",
      )}
      confirmVariant="primary"
      confirmDisabled={
        !method ||
        method ===
          employee.attendanceMethod
      }
      onConfirm={async () => {
        if (!method) {
          return;
        }

        await save.mutateAsync(
          method,
        );

        toast.success(
          t("employees.attendanceDialog.saved", {
            method: t(
              `employees.attendance.${method}`,
            ),
          }),
        );
      }}
      onConfirmError={showError}
    >
      <SelectableCardGroup
        aria-label={t(
          "employees.fields.attendanceMethod",
        )}
        dir={i18n.dir()}
        value={method}
        onValueChange={(value) =>
          setMethod(
            value as AttendanceMethod,
          )
        }
        className="grid gap-2"
        options={ATTENDANCE_METHODS.map(
          (option) => {
            const Icon =
              METHOD_ICON[option];

            return {
              value: option,
              title: (
                <span className="inline-flex items-center gap-2">
                  <Icon
                    aria-hidden="true"
                    className="size-4 text-brand-primary"
                  />
                  {t(
                    `employees.attendance.${option}`,
                  )}
                </span>
              ),
              description: t(
                `employees.attendanceHint.${option}`,
              ),
            };
          },
        )}
      />
    </ConfirmDialog>
  );
}
