import {
  useMemo,
  useState,
} from "react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Combobox,
  type ComboboxOption,
} from "@onsetway/ui";

import {
  useDebouncedValue,
} from "../../../../lib/use-debounced-value";

import {
  HR,
} from "../../hr-permissions";

import {
  useEmployees,
} from "../employees.queries";

/*
 * ==========================================
 * EMPLOYEE PICKER
 * ==========================================
 *
 * Server search as people type
 * (GET /hr/employees?search=, hr.employee.view),
 * 20 at a time; finished employees are not
 * offered. `branchId` narrows to one branch.
 *
 * Shows "name · EMP-00002 · position".
 * excludeId hides one employee (e.g. me,
 * when I can't act on myself).
 */
export function EmployeePicker({
  id,
  value,
  selectedLabel,
  onChange,
  branchId,
  isInvalid,
  disabled,
  excludeId,
}: {
  id?: string;
  value: string;
  selectedLabel?: string | null;
  onChange: (employeeId: string, name: string | null) => void;
  branchId?: string | null;
  isInvalid?: boolean;
  disabled?: boolean;
  excludeId?: string | null;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/hr",
    );

  const canView =
    useCan(HR.employeeView);

  const [
    query,
    setQuery,
  ] =
    useState("");

  const search =
    useDebouncedValue(
      query,
      250,
    );

  const remote =
    useEmployees(
      {
        page: 1,
        limit: 20,
        search,
        branchId:
          branchId ??
          undefined,
      },
      canView,
    );

  const rows =
    useMemo(
      () =>
        (remote.data?.items ?? []).filter(
          (row) =>
            row.status !== "terminated" &&
            row.id !== excludeId,
        ),
      [remote.data, excludeId],
    );

  const options =
    useMemo<ComboboxOption[]>(
      () =>
        rows.map(
          (row) => ({
            value: row.id,
            label: row.fullName,
            description: [
              row.code,
              row.positionTitle,
            ]
              .filter(Boolean)
              .join(" · "),
            keywords: [row.code],
          }),
        ),
      [rows],
    );

  return (
    <Combobox
      id={id}
      options={options}
      value={value}
      selectedLabel={
        selectedLabel ??
        undefined
      }
      onValueChange={(next) =>
        onChange(
          next,
          rows.find(
            (row) =>
              row.id === next,
          )?.fullName ?? null,
        )
      }
      onQueryChange={setQuery}
      isLoading={
        remote.isFetching ||
        query !== search
      }
      loadingLabel={t(
        "employees.picker.searching",
      )}
      isInvalid={isInvalid}
      disabled={
        disabled ||
        !canView
      }
      placeholder={t(
        "employees.picker.placeholder",
      )}
      emptyLabel={t(
        "employees.picker.noMatches",
      )}
    />
  );
}
