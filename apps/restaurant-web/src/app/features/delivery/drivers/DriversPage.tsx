import {
  useMemo,
  useState,
} from "react";

import {
  Archive,
  Bike,
  CalendarClock,
  History,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Square,
  UserCog,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ChoiceChip,
  ConfirmDialog,
  DataTable,
  FormField,
  RowActionsMenu,
  Select,
  StatusBadge,
  Switch,
  toast,
  type DataTableColumnDef,
  type RowActionItem,
  type StatusBadgeStatus,
} from "@onsetway/ui";

import {
  formatDay,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  ALL_BRANCHES,
} from "../../../branch/branch.types";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  DLV,
} from "../delivery-permissions";

import {
  driverActions,
} from "../delivery-logic";

import {
  useDrivers,
  useRemoveDriver,
  useRestoreDriver,
} from "../delivery.queries";

import {
  AVAILABILITY_STATUSES,
  type AvailabilityStatus,
  type Driver,
} from "../delivery.types";

import {
  DriverFormSheet,
} from "./DriverFormSheet";

import {
  DriverStatusDialog,
  ShiftDialog,
  ShiftsSheet,
} from "./driver-dialogs";

/*
 * ==========================================
 * DRIVERS — /delivery/drivers
 * ==========================================
 *
 * DLV v1 §2. Everyone who delivers: their
 * status (off shift, available, on a
 * delivery, on a break, suspended — with the
 * reason), their open shift, their vehicle
 * and licence (expired in red), the
 * branches they work for. Open / close a
 * shift and change the status from the row.
 *
 * The header's branch narrows the list.
 */
const PAGE_SIZE = 20;

const STATUS_TONE: Record<AvailabilityStatus, StatusBadgeStatus> = {
  off_shift: "inactive",
  available: "active",
  on_delivery: "info",
  on_break: "warning",
  suspended: "error",
};

type Dialog =
  | { kind: "form"; driver: Driver | null }
  | { kind: "status"; driver: Driver }
  | { kind: "shift"; driver: Driver }
  | { kind: "history"; driver: Driver }
  | { kind: "archive"; driver: Driver };

function DriverStatus({
  driver,
}: {
  driver: Driver;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  return (
    <div className="space-y-0.5">
      <StatusBadge status={STATUS_TONE[driver.status]}>{t(`drivers.availability.${driver.status}`)}</StatusBadge>
      {driver.statusReason && driver.status === "suspended" && <p className="type-caption text-danger">«{driver.statusReason}»</p>}
      {driver.openShift && (
        <p className="type-caption text-fg-muted">
          {t("drivers.onShiftSince", { branch: driver.openShift.branchName ?? driver.branches.find((branch) => branch.id === driver.openShift?.branchId)?.name ?? "—" })}{" "}
          <bdi>{formatDateTime(driver.openShift.startedAt, locale)}</bdi>
        </p>
      )}
    </div>
  );
}

export function DriversPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const {
    selectedBranchId,
  } =
    useBranchContext();

  const canManage =
    useCan(DLV.driverManage);

  const canShift =
    useCan(DLV.driverShiftManage);

  const list =
    useListUrlState(["status", "license", "archived"]);

  const status =
    AVAILABILITY_STATUSES.includes(list.filters.status as AvailabilityStatus) ? (list.filters.status as AvailabilityStatus) : undefined;

  const archived =
    list.filters.archived === "archived" || list.filters.archived === "all" ? list.filters.archived : "active";

  const query =
    useDrivers({
      branchId: selectedBranchId && selectedBranchId !== ALL_BRANCHES ? selectedBranchId : undefined,
      status,
      archived,
      licenseExpired: list.filters.license === "expired" ? true : undefined,
      search: list.search,
      page: list.page,
      limit: PAGE_SIZE,
    });

  const remove =
    useRemoveDriver();

  const restore =
    useRestoreDriver();

  const errorToast =
    useErrorToast();

  const [
    dialog,
    setDialog,
  ] =
    useState<Dialog | null>(null);

  const rows =
    query.data?.items ?? [];

  const pageCount =
    Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));

  const menuFor =
    (driver: Driver): RowActionItem[] => {
      const can = driverActions(driver, { manage: canManage, shift: canShift });
      const items: RowActionItem[] = [];

      if (can.openShift) {
        items.push({ id: "open", label: t("drivers.shift.open"), icon: <Play />, onSelect: () => setDialog({ kind: "shift", driver }) });
      }

      if (can.closeShift) {
        items.push({ id: "close", label: t("drivers.shift.close"), icon: <Square />, onSelect: () => setDialog({ kind: "shift", driver }) });
      }

      if (can.changeStatus) {
        items.push({ id: "status", label: t("drivers.status.change"), icon: <UserCog />, onSelect: () => setDialog({ kind: "status", driver }) });
      }

      items.push({ id: "history", label: t("drivers.shift.history"), icon: <History />, onSelect: () => setDialog({ kind: "history", driver }) });

      if (can.edit) {
        items.push({ id: "edit", label: t("common.edit"), icon: <Pencil />, separatorBefore: true, onSelect: () => setDialog({ kind: "form", driver }) });
      }

      if (can.archive) {
        items.push({ id: "archive", label: t("drivers.archive"), icon: <Archive />, destructive: true, onSelect: () => setDialog({ kind: "archive", driver }) });
      }

      if (can.restore) {
        items.push({
          id: "restore",
          label: t("drivers.restore"),
          icon: <RotateCcw />,
          onSelect: () => {
            restore
              .mutateAsync(driver.id)
              .then(() => toast.success(t("drivers.restored", { name: driver.name })))
              .catch(errorToast);
          },
        });
      }

      return items;
    };

  const columns =
    useMemo<DataTableColumnDef<Driver>[]>(
      () => [
        {
          id: "name",
          header: t("drivers.columns.driver"),
          cell: ({ row }) => (
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-1.5 font-semibold text-fg">
                {row.original.name}
                {row.original.archived && <Badge variant="neutral">{t("drivers.archived")}</Badge>}
              </p>
              <bdi
                dir="ltr"
                className="type-caption text-fg-muted"
              >
                {row.original.phone}
              </bdi>
              {row.original.employeeLabel && <p className="type-caption text-fg-muted">{row.original.employeeLabel}</p>}
            </div>
          ),
        },
        {
          id: "status",
          header: t("drivers.columns.status"),
          cell: ({ row }) => <DriverStatus driver={row.original} />,
        },
        {
          id: "vehicle",
          header: t("drivers.columns.vehicle"),
          cell: ({ row }) => (
            <div className="type-body-sm">
              <p className="text-fg">{t(`drivers.vehicle.${row.original.vehicleType}`)}</p>
              {row.original.vehiclePlate && (
                <bdi
                  dir="ltr"
                  className="font-mono type-caption text-fg-muted"
                >
                  {row.original.vehiclePlate}
                </bdi>
              )}
            </div>
          ),
        },
        {
          id: "license",
          header: t("drivers.columns.license"),
          cell: ({ row }) =>
            row.original.licenseExpiry ? (
              <span className={`inline-flex items-center gap-1 type-body-sm ${row.original.licenseExpired ? "font-semibold text-danger" : "text-fg-secondary"}`}>
                <CalendarClock
                  aria-hidden="true"
                  className="size-3.5"
                />
                <bdi>{formatDay(row.original.licenseExpiry, locale)}</bdi>
                {row.original.licenseExpired && <span>· {t("drivers.licenseExpired")}</span>}
              </span>
            ) : (
              <span className="text-fg-muted">—</span>
            ),
        },
        {
          id: "branches",
          header: t("drivers.columns.branches"),
          cell: ({ row }) => <span className="type-body-sm text-fg-secondary">{row.original.branches.map((branch) => branch.name).join("، ") || "—"}</span>,
        },
        {
          id: "actions",
          header: () => <span className="sr-only">{t("common.actions")}</span>,
          cell: ({ row }) => (
            <RowActionsMenu
              label={t("drivers.actionsFor", { name: row.original.name })}
              dir={i18n.dir()}
              items={menuFor(row.original)}
            />
          ),
        },
      ],
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [t, locale, canManage, canShift],
    );

  const addButton =
    canManage ? (
      <Button onClick={() => setDialog({ kind: "form", driver: null })}>
        <Plus
          aria-hidden="true"
          className="size-4"
        />
        {t("drivers.add")}
      </Button>
    ) : undefined;

  return (
    <>
      <ListPageTemplate
        title={t("drivers.title")}
        description={t("drivers.description")}
        total={query.data?.total}
        primaryAction={addButton}
        search={{
          value: list.search,
          onChange: list.setSearch,
          placeholder: t("drivers.searchPlaceholder"),
        }}
        filters={
          <div className="space-y-3">
            <div
              role="group"
              aria-label={t("drivers.columns.status")}
              className="flex flex-wrap gap-2"
            >
              <ChoiceChip
                selected={!status}
                onClick={() => list.setFilter("status", null)}
              >
                {t("drivers.allStatuses")}
              </ChoiceChip>
              {AVAILABILITY_STATUSES.map((value) => (
                <ChoiceChip
                  key={value}
                  selected={status === value}
                  onClick={() => list.setFilter("status", status === value ? null : value)}
                >
                  {t(`drivers.availability.${value}`)}
                </ChoiceChip>
              ))}
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <FormField
                id="drivers-archived"
                label={t("drivers.show")}
                className="gap-1 sm:w-56"
              >
                <Select
                  aria-label={t("drivers.show")}
                  dir={i18n.dir()}
                  value={archived}
                  onValueChange={(value) => list.setFilter("archived", value === "active" ? null : value)}
                  options={[
                    { value: "active", label: t("drivers.showActive") },
                    { value: "archived", label: t("drivers.showArchived") },
                    { value: "all", label: t("drivers.showAll") },
                  ]}
                />
              </FormField>
              <label className="flex h-10 items-center gap-2 type-body-sm text-fg-secondary">
                <Switch
                  checked={list.filters.license === "expired"}
                  onCheckedChange={(on) => list.setFilter("license", on ? "expired" : null)}
                />
                {t("drivers.expiredOnly")}
              </label>
            </div>
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(status || list.filters.license || list.filters.archived || list.search)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{
          icon: (
            <Bike
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("drivers.empty"),
          description: t("drivers.emptyHint"),
          action: addButton,
        }}
        pagination={{
          page: Math.min(list.page, pageCount),
          pageCount,
          onPageChange: list.setPage,
        }}
      >
        <div
          className={`transition-opacity ${query.isPlaceholderData ? "opacity-60" : ""}`}
          aria-busy={query.isFetching}
        >
          <div className="hidden md:block">
            <DataTable
              data={rows}
              columns={columns}
              enableSorting={false}
              className="rounded-none border-0"
            />
          </div>
          <ul className="divide-y divide-table-divider md:hidden">
            {rows.map((driver) => (
              <li
                key={driver.id}
                className="flex items-start gap-3 px-4 py-3"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="font-semibold text-fg">{driver.name}</p>
                  <bdi
                    dir="ltr"
                    className="block type-caption text-fg-muted"
                  >
                    {driver.phone}
                  </bdi>
                  <DriverStatus driver={driver} />
                  {driver.licenseExpired && <p className="type-caption font-semibold text-danger">{t("drivers.licenseExpired")}</p>}
                </div>
                <RowActionsMenu
                  label={t("drivers.actionsFor", { name: driver.name })}
                  dir={i18n.dir()}
                  items={menuFor(driver)}
                />
              </li>
            ))}
          </ul>
        </div>
      </ListPageTemplate>

      {dialog?.kind === "form" && (
        <DriverFormSheet
          driver={dialog.driver}
          onOpenChange={(open) => !open && setDialog(null)}
        />
      )}
      {dialog?.kind === "status" && (
        <DriverStatusDialog
          driver={dialog.driver}
          onOpenChange={(open) => !open && setDialog(null)}
        />
      )}
      {dialog?.kind === "shift" && (
        <ShiftDialog
          driver={dialog.driver}
          onOpenChange={(open) => !open && setDialog(null)}
        />
      )}
      {dialog?.kind === "history" && (
        <ShiftsSheet
          driver={dialog.driver}
          onOpenChange={(open) => !open && setDialog(null)}
        />
      )}
      {dialog?.kind === "archive" && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDialog(null)}
          title={t("drivers.archiveTitle", { name: dialog.driver.name })}
          description={t("drivers.archiveDescription")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("drivers.archive")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            const result = await remove.mutateAsync(dialog.driver.id);

            toast.success(result.deleted ? t("drivers.deleted", { name: dialog.driver.name }) : t("drivers.archivedDone", { name: dialog.driver.name }));
          }}
          onConfirmError={errorToast}
        />
      )}
    </>
  );
}
