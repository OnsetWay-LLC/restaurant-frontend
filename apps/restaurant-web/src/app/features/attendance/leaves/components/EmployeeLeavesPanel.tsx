import {
  useState,
} from "react";

import {
  CalendarPlus,
  History,
  PencilLine,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  SectionCard,
  Skeleton,
} from "@onsetway/ui";

import {
  ATT,
  BalancesGrid,
  LedgerList,
  LeaveRequestCard,
  useBalances,
  useLedger,
  useLeaveRequests,
  type LeaveBalance,
} from "@onsetway/self-service";

import {
  AdjustSheet,
  AllocateSheet,
} from "./EntitlementSheets";

import {
  CarryOversList,
} from "./CarryOverSheets";

const RECENT = 6;

/*
 * ==========================================
 * ONE EMPLOYEE'S LEAVE
 * ==========================================
 *
 * Balances for a year (GET /attendance/
 * leave-balances), the history (GET /leave-
 * ledger) and the latest requests (GET
 * /leave-requests?employee_id). With
 * att.leave_entitlement.configure: give a
 * balance, change one (with a reason).
 *
 * Used by the Leave balances screen and the
 * employee profile's Leave tab. W3 §6: what
 * was carried over from last year (used
 * first, expires after the type's months).
 */
export function EmployeeLeavesPanel({
  employeeId,
  employeeName,
  year,
}: {
  employeeId: string;
  employeeName: string;
  year: number;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const canConfigure =
    useCan(ATT.entitlementConfigure);

  const balances =
    useBalances(employeeId, year);

  const ledger =
    useLedger({ employeeId, year, page: 1, limit: 50 });

  const requests =
    useLeaveRequests({ employeeId, page: 1, limit: RECENT });

  const [
    allocating,
    setAllocating,
  ] =
    useState<{ typeId: string } | null>(null);

  const [
    adjusting,
    setAdjusting,
  ] =
    useState<LeaveBalance | null>(null);

  return (
    <div className="space-y-5">
      <SectionCard
        title={t("balances.title", { year })}
        icon={<CalendarPlus />}
        actions={
          canConfigure ? (
            <Button
              size="sm"
              onClick={() => setAllocating({ typeId: "" })}
            >
              <CalendarPlus
                aria-hidden="true"
                className="size-4"
              />
              {t("entitlement.open")}
            </Button>
          ) : undefined
        }
      >
        <BalancesGrid
          balances={balances.data ?? []}
          loading={balances.isPending}
          actions={
            canConfigure
              ? (balance) => (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="mt-auto self-start"
                    onClick={() =>
                      balance.entitlementId
                        ? setAdjusting(balance)
                        : setAllocating({ typeId: balance.typeId })
                    }
                  >
                    {balance.entitlementId ? (
                      <PencilLine
                        aria-hidden="true"
                        className="size-4"
                      />
                    ) : (
                      <CalendarPlus
                        aria-hidden="true"
                        className="size-4"
                      />
                    )}
                    {balance.entitlementId ? t("adjust.open") : t("entitlement.open")}
                  </Button>
                )
              : undefined
          }
        />
        <div className="mt-4">
          <CarryOversList
            employeeId={employeeId}
            year={year}
          />
        </div>
      </SectionCard>

      <div className="grid gap-5 xl:grid-cols-2">
        <SectionCard
          title={t("requests.recent")}
          icon={<CalendarPlus />}
        >
          {requests.isPending ? (
            <Skeleton className="h-32 w-full" />
          ) : (requests.data?.items.length ?? 0) === 0 ? (
            <p className="rounded-2xl bg-surface-muted px-4 py-6 text-center type-body-sm text-fg-secondary">
              {t("mine.empty")}
            </p>
          ) : (
            <ul className="space-y-3">
              {requests.data?.items.map((row) => (
                <LeaveRequestCard
                  key={row.id}
                  row={row}
                />
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title={t("ledger.title")}
          icon={<History />}
        >
          {ledger.isPending ? (
            <Skeleton className="h-32 w-full" />
          ) : (
            <LedgerList lines={ledger.data?.items ?? []} />
          )}
        </SectionCard>
      </div>

      {allocating && (
        <AllocateSheet
          employeeId={employeeId}
          employeeName={employeeName}
          year={year}
          typeId={allocating.typeId}
          onOpenChange={(open) => {
            if (!open) setAllocating(null);
          }}
        />
      )}

      {adjusting && (
        <AdjustSheet
          balance={adjusting}
          employeeName={employeeName}
          onOpenChange={(open) => {
            if (!open) setAdjusting(null);
          }}
        />
      )}
    </div>
  );
}
