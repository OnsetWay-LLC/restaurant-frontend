import {
  useState,
} from "react";

import {
  CalendarSync,
  UsersRound,
  WalletCards,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  FormField,
  PageHeader,
  Select,
} from "@onsetway/ui";

import {
  ATT,
} from "@onsetway/self-service";

import {
  todayDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  EmployeePicker,
} from "../../hr/employees/components/EmployeePicker";

import {
  BulkAllocateSheet,
} from "./components/EntitlementSheets";

import {
  EmployeeLeavesPanel,
} from "./components/EmployeeLeavesPanel";

import {
  RolloverSheet,
} from "./components/CarryOverSheets";

/*
 * ==========================================
 * LEAVE BALANCES — /attendance/leave-balances
 * ==========================================
 *
 * att.leave_ledger.view. Pick an employee and
 * a year → their balance per leave type, the
 * history, their latest requests.
 *
 * With att.leave_entitlement.configure:
 * "Give everyone a balance" (start of year),
 * give / change one employee's balance.
 * W3 §6: run the year-end carry-over now (it
 * also runs by itself every 6 hours).
 */
export function LeaveBalancesPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const canConfigure =
    useCan(ATT.entitlementConfigure);

  const list =
    useListUrlState([
      "employee",
      "name",
      "year",
    ]);

  const thisYear =
    Number(todayDay().slice(0, 4));

  const year =
    Number(list.filters.year ?? thisYear);

  const [
    bulk,
    setBulk,
  ] =
    useState(false);

  const [
    rollover,
    setRollover,
  ] =
    useState(false);

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("balances.pageTitle")}
        description={t("balances.pageDescription")}
        actions={
          canConfigure ? (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => setRollover(true)}
              >
                <CalendarSync
                  aria-hidden="true"
                  className="size-4"
                />
                {t("rollover.open")}
              </Button>
              <Button onClick={() => setBulk(true)}>
                <UsersRound
                  aria-hidden="true"
                  className="size-4"
                />
                {t("entitlement.bulkOpen")}
              </Button>
            </div>
          ) : undefined
        }
      />

      <div className="grid gap-3 rounded-[1.25rem] border border-border bg-surface p-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <FormField
          id="balances-employee"
          label={t("form.employee")}
        >
          <EmployeePicker
            id="balances-employee"
            value={list.filters.employee ?? ""}
            selectedLabel={list.filters.name}
            onChange={(id, name) =>
              list.setFilters({
                employee: id || null,
                name: name ?? null,
              })
            }
          />
        </FormField>
        <FormField
          id="balances-year"
          label={t("entitlement.year")}
        >
          <Select
            aria-label={t("entitlement.year")}
            dir={i18n.dir()}
            value={String(year)}
            onValueChange={(next) => list.setFilter("year", next === String(thisYear) ? null : next)}
            options={[thisYear - 1, thisYear, thisYear + 1].map((entry) => ({
              value: String(entry),
              label: String(entry),
            }))}
          />
        </FormField>
      </div>

      {list.filters.employee ? (
        <EmployeeLeavesPanel
          employeeId={list.filters.employee}
          employeeName={list.filters.name ?? ""}
          year={year}
        />
      ) : (
        <div className="rounded-[1.25rem] border border-border bg-surface py-12">
          <EmptyState
            icon={
              <WalletCards
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("balances.pick")}
            description={t("balances.pickHint")}
          />
        </div>
      )}

      {bulk && (
        <BulkAllocateSheet
          year={year}
          onOpenChange={setBulk}
        />
      )}

      {rollover && (
        <RolloverSheet
          year={year}
          onOpenChange={setRollover}
        />
      )}
    </section>
  );
}
