import {
  useState,
} from "react";

import {
  ArrowLeftRight,
  Banknote,
  CalendarRange,
  FileSignature,
  Plus,
  RefreshCw,
  XCircle,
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
  ErrorState,
  InfoBanner,
  Skeleton,
  StatTile,
  StatusBadge,
  type StatusBadgeStatus,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../../branch/branch-context";

import {
  formatDay,
} from "../../../../lib/calendar-day";

import {
  currencyDecimals,
  formatMoney,
  sumUnits,
  fromUnits,
} from "../../../../lib/money";

import {
  HR,
} from "../../hr-permissions";

import type {
  Employee,
} from "../../employees/employees.types";

import {
  contractActions,
  sortContracts,
} from "../contract-logic";

import {
  useEmployeeContracts,
} from "../contracts.queries";

import type {
  Contract,
  ContractStatus,
} from "../contracts.types";

import {
  ContractFormSheet,
} from "./ContractFormSheet";

import {
  TerminateContractSheet,
} from "./TerminateContractSheet";

const STATUS_TONE: Record<ContractStatus, StatusBadgeStatus> = {
  active: "active",
  expired: "inactive",
  terminated: "error",
};

/*
 * ==========================================
 * EMPLOYEE CONTRACTS (profile, ?tab=contracts)
 * ==========================================
 *
 * GET /hr/employees/:id/contracts
 * (hr.contract.view, v1.0 §6)
 *
 * - The active contract on top: type, dates,
 *   days left, base salary, allowances and
 *   gross; Renew / End early
 *   (hr.contract.update)
 * - History under it (newest first): status,
 *   "renewed by", why it was ended
 * - New contract (hr.contract.create) only
 *   when none is active (ACTIVE_CONTRACT_EXISTS)
 */
export function EmployeeContractsTab({
  employee,
}: {
  employee: Employee;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/hr",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const {
    branches,
  } =
    useBranchContext();

  const canCreate =
    useCan(HR.contractCreate);

  const canUpdate =
    useCan(HR.contractUpdate);

  const query =
    useEmployeeContracts(
      employee.id,
    );

  const [
    form,
    setForm,
  ] =
    useState<{ renewing: Contract | null } | null>(null);

  const [
    ending,
    setEnding,
  ] =
    useState<Contract | null>(null);

  const currency =
    employee.currencyCode ??
    branches.find(
      (branch) =>
        branch.id ===
        employee.branchId,
    )?.currencyCode ??
    null;

  const money = (value: string) =>
    `${formatMoney(
      value,
      locale,
      currencyDecimals(currency),
    )} ${currency ?? ""}`.trim();

  if (query.isPending) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <ErrorState
        title={t("contracts.error")}
        onRetry={() => {
          void query.refetch();
        }}
        retryLabel={t("contracts.retry")}
      />
    );
  }

  const contracts =
    sortContracts(query.data);

  const active =
    contracts.find(
      (contract) =>
        contract.status ===
        "active",
    ) ?? null;

  const history =
    contracts.filter(
      (contract) =>
        contract !== active,
    );

  const terminated =
    employee.status ===
    "terminated";

  const byId = (id: string | null) =>
    contracts.find(
      (contract) =>
        contract.id === id,
    ) ?? null;

  const dates = (contract: Contract) =>
    `${formatDay(
      contract.startDate,
      locale,
    )} – ${
      contract.endDate
        ? formatDay(
            contract.endDate,
            locale,
          )
        : t("contracts.openEnded")
    }`;

  const actionButtons = (contract: Contract) => {
    const can =
      contractActions(
        contract,
        canUpdate &&
          !terminated,
      );

    if (!can.renew && !can.terminate) {
      return null;
    }

    return (
      <div className="flex flex-wrap gap-2">
        {can.renew && (
          <Button
            size="sm"
            variant={
              contract.status === "active"
                ? "primary"
                : "outline"
            }
            onClick={() =>
              setForm({
                renewing: contract,
              })
            }
          >
            <RefreshCw
              aria-hidden="true"
              className="size-4"
            />
            {t("contracts.actions.renew")}
          </Button>
        )}
        {can.terminate && (
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              setEnding(contract)
            }
          >
            <XCircle
              aria-hidden="true"
              className="size-4"
            />
            {t("contracts.actions.terminate")}
          </Button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {active ? (
        <section className="space-y-4 rounded-card border border-border bg-surface p-4 shadow-xs sm:p-5 dark:shadow-none">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="type-section-title text-fg">
                  {t(`contracts.types.${active.type}`)}
                </h3>
                <StatusBadge status="active">
                  {t("contracts.status.active")}
                </StatusBadge>
              </div>
              <p className="type-body-sm text-fg-secondary">
                {dates(active)}
                {active.daysToEnd !== null &&
                  active.daysToEnd >= 0 && (
                    <>
                      {" · "}
                      <span
                        className={
                          active.daysToEnd <= 30
                            ? "font-semibold text-warning"
                            : undefined
                        }
                      >
                        {t("contracts.daysLeft", {
                          count: active.daysToEnd,
                        })}
                      </span>
                    </>
                  )}
              </p>
            </div>
            {actionButtons(active)}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <StatTile
              icon={<Banknote />}
              label={t("contracts.fields.baseSalary")}
              value={money(active.baseSalary)}
            />
            <StatTile
              icon={<Plus />}
              label={t("contracts.fields.allowances")}
              value={money(active.allowancesTotal)}
            />
            <StatTile
              icon={<FileSignature />}
              label={t("contracts.gross")}
              value={money(
                fromUnits(
                  sumUnits([
                    active.baseSalary,
                    active.allowancesTotal,
                  ]),
                ),
              )}
            />
          </div>

          {active.allowances.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {active.allowances.map(
                (row) => (
                  <li
                    key={row.name}
                    className="rounded-full border border-border bg-surface-muted px-3 py-1 type-caption text-fg-secondary"
                  >
                    {row.name}:{" "}
                    <span className="font-semibold tabular-nums text-fg">
                      {money(row.amount)}
                    </span>
                  </li>
                ),
              )}
            </ul>
          )}

          {active.notes && (
            <p className="type-body-sm text-fg-secondary">
              {active.notes}
            </p>
          )}
        </section>
      ) : (
        <EmptyState
          icon={
            <FileSignature
              aria-hidden="true"
              className="size-6"
            />
          }
          title={t(
            contracts.length > 0
              ? "contracts.noActive.title"
              : "contracts.empty.title",
          )}
          description={t(
            contracts.length > 0
              ? "contracts.noActive.description"
              : "contracts.empty.description",
          )}
          action={
            canCreate &&
            !terminated ? (
              <Button
                onClick={() =>
                  setForm({
                    renewing: null,
                  })
                }
              >
                <Plus
                  aria-hidden="true"
                  className="size-4"
                />
                {t("contracts.add")}
              </Button>
            ) : undefined
          }
        />
      )}

      {active &&
        canCreate &&
        !terminated && (
          <InfoBanner
            tone="neutral"
            icon={<ArrowLeftRight />}
            title={t("contracts.oneActive")}
          />
        )}

      {history.length > 0 && (
        <section className="overflow-hidden rounded-card border border-border bg-surface shadow-xs dark:shadow-none">
          <header className="border-b border-border bg-surface-muted/60 px-4 py-2.5">
            <h3 className="type-label text-fg">
              {t("contracts.history")}
            </h3>
          </header>
          <ul className="divide-y divide-table-divider">
            {history.map(
              (contract) => {
                const next =
                  byId(
                    contract.renewedById,
                  );

                return (
                  <li
                    key={contract.id}
                    className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="flex flex-wrap items-center gap-2 font-semibold text-fg">
                        {t(`contracts.types.${contract.type}`)}
                        <StatusBadge
                          status={
                            STATUS_TONE[
                              contract.status
                            ]
                          }
                        >
                          {t(
                            `contracts.status.${contract.status}`,
                          )}
                        </StatusBadge>
                      </p>
                      <p className="flex items-center gap-1.5 type-caption text-fg-secondary">
                        <CalendarRange
                          aria-hidden="true"
                          className="size-3.5"
                        />
                        {dates(contract)}
                        {" · "}
                        <span className="tabular-nums">
                          {money(
                            contract.baseSalary,
                          )}
                        </span>
                      </p>
                      {contract.status === "terminated" && (
                        <p className="type-caption text-fg-secondary">
                          {t("contracts.endedOn", {
                            date: formatDay(
                              contract.terminationDate,
                              locale,
                            ),
                            reason:
                              contract.terminationReason ??
                              "—",
                          })}
                        </p>
                      )}
                      {next && (
                        <p className="type-caption text-fg-muted">
                          {t("contracts.renewedBy", {
                            date: formatDay(
                              next.startDate,
                              locale,
                            ),
                          })}
                        </p>
                      )}
                    </div>
                    {actionButtons(contract)}
                  </li>
                );
              },
            )}
          </ul>
        </section>
      )}

      {form && (
        <ContractFormSheet
          employee={employee}
          renewing={form.renewing}
          currency={currency}
          onOpenChange={(open) => {
            if (!open) {
              setForm(null);
            }
          }}
        />
      )}

      {ending && (
        <TerminateContractSheet
          contract={ending}
          onOpenChange={(open) => {
            if (!open) {
              setEnding(null);
            }
          }}
        />
      )}
    </div>
  );
}
